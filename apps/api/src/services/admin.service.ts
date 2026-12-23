/**
 * Admin moderation, user governance, platform stats, and audit log service.
 * Every state-changing admin action writes an immutable AuditLog entry.
 */
import mongoose from 'mongoose';
import type { AuditLogDto, ListingStatus, UserRole } from '@stayfinder/shared';
import { AgentRunModel } from '../models/AgentRun.model.js';
import { BookingModel } from '../models/Booking.model.js';
import { ListingModel } from '../models/Listing.model.js';
import { RefreshTokenModel } from '../models/RefreshToken.model.js';
import { UserModel } from '../models/User.model.js';
import { auditLogRepository } from '../repositories/auditLog.repository.js';
import { bookingRepository } from '../repositories/booking.repository.js';
import { listingRepository } from '../repositories/listing.repository.js';
import { userRepository } from '../repositories/user.repository.js';
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { toPublicUser } from './auth.service.js';
import { toBookingDto } from './booking.service.js';
import { toListingCardDto } from './listing.service.js';

function escapeRegex(val: string): string {
  return val.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const adminService = {
  async getStats() {
    const startOfDay = new Date();
    startOfDay.setUTCHours(0, 0, 0, 0);

    const [
      totalUsers,
      blockedUsers,
      totalListings,
      pendingListings,
      approvedListings,
      rejectedListings,
      seedListings,
      totalBookings,
      requestedBookings,
      confirmedBookings,
      aiRunsToday,
    ] = await Promise.all([
      UserModel.countDocuments({}),
      UserModel.countDocuments({ isBlocked: true }),
      ListingModel.countDocuments({}),
      ListingModel.countDocuments({ status: 'pending' }),
      ListingModel.countDocuments({ status: 'approved' }),
      ListingModel.countDocuments({ status: 'rejected' }),
      ListingModel.countDocuments({ isSeed: true }),
      BookingModel.countDocuments({}),
      BookingModel.countDocuments({ status: 'requested' }),
      BookingModel.countDocuments({ status: 'confirmed' }),
      AgentRunModel.countDocuments({ createdAt: { $gte: startOfDay } }),
    ]);

    let dbSizeMb: number | null = null;
    try {
      const stats = await mongoose.connection.db?.stats();
      if (stats && typeof stats.dataSize === 'number' && typeof stats.indexSize === 'number') {
        dbSizeMb = Math.round(((stats.dataSize + stats.indexSize) / (1024 * 1024)) * 100) / 100;
      }
    } catch {
      dbSizeMb = null;
    }

    return {
      users: { total: totalUsers, blocked: blockedUsers },
      listings: {
        total: totalListings,
        pending: pendingListings,
        approved: approvedListings,
        rejected: rejectedListings,
        seedOwned: seedListings,
      },
      bookings: {
        total: totalBookings,
        requested: requestedBookings,
        confirmed: confirmedBookings,
      },
      ai: { runsToday: aiRunsToday },
      storage: { estimatedDbMb: dbSizeMb, atlasM0LimitMb: 512 },
    };
  },

  async listUsers(params: {
    q?: string;
    role?: UserRole;
    isBlocked?: boolean;
    page?: number;
    limit?: number;
  }) {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const filter: Record<string, unknown> = {};
    if (params.role) filter.role = params.role;
    if (params.isBlocked !== undefined) filter.isBlocked = params.isBlocked;
    if (params.q?.trim()) {
      const rx = new RegExp(escapeRegex(params.q.trim()), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const { items, total } = await userRepository.findPaginated(filter, page, limit);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: items.map((u) => toPublicUser(u)),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  },

  async setUserBlocked(
    targetUserId: string,
    actorId: string,
    input: { isBlocked: boolean; reason?: string },
    requestId?: string
  ) {
    if (targetUserId === actorId) {
      throw new ForbiddenError('Administrators cannot block their own account');
    }

    const updated = await userRepository.updateById(targetUserId, {
      $set: {
        isBlocked: input.isBlocked,
        blockedReason: input.isBlocked ? input.reason || '' : '',
        blockedAt: input.isBlocked ? new Date() : null,
      },
    });
    if (!updated) throw new NotFoundError('User not found');

    if (input.isBlocked) {
      await RefreshTokenModel.updateMany(
        { user: targetUserId, revokedAt: null },
        { $set: { revokedAt: new Date(), revokedReason: 'user_blocked' } }
      );
    }

    await auditLogRepository.record({
      actorId,
      actorRole: 'admin',
      action: input.isBlocked ? 'admin.user.block' : 'admin.user.unblock',
      targetType: 'User',
      targetId: targetUserId,
      requestId,
      metadata: { reason: input.reason || '' },
    });

    return toPublicUser(updated);
  },

  async listListings(params: {
    status?: ListingStatus;
    city?: string;
    q?: string;
    page?: number;
    limit?: number;
  }) {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const filter: Record<string, unknown> = {};
    if (params.status) filter.status = params.status;
    if (params.city) filter.city = new RegExp(`^${escapeRegex(params.city.trim())}$`, 'i');
    if (params.q?.trim()) {
      const rx = new RegExp(escapeRegex(params.q.trim()), 'i');
      filter.$or = [{ title: rx }, { city: rx }, { address: rx }];
    }

    const { items, total } = await listingRepository.findPaginated(
      filter,
      { createdAt: -1 },
      page,
      limit
    );
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: items.map((doc) => toListingCardDto(doc as unknown as Record<string, unknown>)),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  },

  async approveListing(listingId: string, actorId: string, requestId?: string) {
    const updated = await listingRepository.updateById(listingId, {
      $set: { status: 'approved', rejectionReason: '' },
    });
    if (!updated) throw new NotFoundError('Listing not found');

    await auditLogRepository.record({
      actorId,
      actorRole: 'admin',
      action: 'admin.listing.approve',
      targetType: 'Listing',
      targetId: listingId,
      requestId,
    });

    return toListingCardDto(updated as unknown as Record<string, unknown>);
  },

  async rejectListing(
    listingId: string,
    actorId: string,
    reason: string,
    requestId?: string
  ) {
    if (!reason || reason.trim().length < 5) {
      throw new ValidationError('Rejection reason must be at least 5 characters');
    }
    const updated = await listingRepository.updateById(listingId, {
      $set: { status: 'rejected', rejectionReason: reason.trim() },
    });
    if (!updated) throw new NotFoundError('Listing not found');

    await auditLogRepository.record({
      actorId,
      actorRole: 'admin',
      action: 'admin.listing.reject',
      targetType: 'Listing',
      targetId: listingId,
      requestId,
      metadata: { reason: reason.trim() },
    });

    return toListingCardDto(updated as unknown as Record<string, unknown>);
  },

  async listBookings(params: { status?: string; page?: number; limit?: number }) {
    const page = params.page ?? 1;
    const limit = params.limit ?? 20;
    const filter: Record<string, unknown> = {};
    if (params.status) filter.status = params.status;

    const { items, total } = await bookingRepository.findPaginated(filter, page, limit);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: items.map((doc) => toBookingDto(doc as unknown as Record<string, unknown>, true)),
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  },

  async listAuditLogs(page = 1, limit = 25) {
    const { items, total } = await auditLogRepository.findPaginated({}, page, limit);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const mapped: AuditLogDto[] = items.map((item) => {
      const actorObj = (item.actor || {}) as unknown as Record<string, unknown>;
      return {
        id: item._id.toString(),
        actor: {
          id: String(actorObj._id || item.actor),
          name: String(actorObj.name || 'System'),
          role: item.actorRole,
        },
        action: item.action,
        targetType: item.targetType,
        targetId: item.targetId,
        requestId: item.requestId,
        metadata: item.metadata,
        createdAt: new Date(item.createdAt).toISOString(),
      };
    });

    return {
      items: mapped,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  },
};
