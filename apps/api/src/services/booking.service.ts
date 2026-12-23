/**
 * Booking service implementing confirmed-only date blocking and ACID transactions
 * with per-listing `bookingVersion` write-conflict serialization.
 * Zero payments are processed — bookings are request/confirm workflows only.
 */
import type { BookingDto, BookingStatus, UserRole } from '@stayfinder/shared';
import { BookingModel } from '../models/Booking.model.js';
import { auditLogRepository } from '../repositories/auditLog.repository.js';
import { bookingRepository } from '../repositories/booking.repository.js';
import { listingRepository } from '../repositories/listing.repository.js';
import {
  computeNights,
  parseUtcMidnight,
  todayUtcMidnight,
  toIsoDate,
} from '../utils/dates.js';
import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { runWithTransactionRetry } from '../utils/transaction.js';

export function toBookingDto(
  doc: Record<string, unknown>,
  includeGuestEmail = false
): BookingDto {
  const listing = (doc.listing || {}) as Record<string, unknown>;
  const guest = (doc.guest || {}) as Record<string, unknown>;
  const host = (doc.host || {}) as Record<string, unknown>;
  const images = (listing.images as Array<{ url: string; isPrimary?: boolean }>) || [];
  const primary = images.find((i) => i.isPrimary) || images[0];

  return {
    id: String(doc._id),
    listing: {
      id: String(listing._id || doc.listing),
      slug: String(listing.slug || ''),
      title: String(listing.title || 'StayFinder Listing'),
      city: String(listing.city || ''),
      coverImageUrl: primary?.url || '/images/listings/lahore-courtyard.jpg',
      pricePerNight: Number(listing.pricePerNight ?? doc.pricePerNightSnapshot),
    },
    guest: {
      id: String(guest._id || doc.guest),
      name: String(guest.name || 'Guest'),
      ...(includeGuestEmail && guest.email ? { email: String(guest.email) } : {}),
    },
    host: {
      id: String(host._id || doc.host),
      name: String(host.name || 'Host'),
    },
    checkIn: toIsoDate(new Date(doc.checkIn as string)),
    checkOut: toIsoDate(new Date(doc.checkOut as string)),
    nights: Number(doc.nights),
    guestCount: Number(doc.guestCount),
    pricePerNightSnapshot: Number(doc.pricePerNightSnapshot),
    total: Number(doc.total),
    currency: 'PKR',
    status: doc.status as BookingStatus,
    guestNote: String(doc.guestNote || ''),
    hostDecisionNote: String(doc.hostDecisionNote || ''),
    createdAt: new Date(doc.createdAt as string).toISOString(),
    updatedAt: new Date(doc.updatedAt as string).toISOString(),
  };
}

export const bookingService = {
  async checkAvailability(listingId: string, checkInStr: string, checkOutStr: string) {
    const checkIn = parseUtcMidnight(checkInStr);
    const checkOut = parseUtcMidnight(checkOutStr);
    computeNights(checkIn, checkOut);
    const listing = await listingRepository.findByIdRaw(listingId);
    if (!listing || listing.status !== 'approved') {
      throw new NotFoundError('Listing not found');
    }
    const overlap = await bookingRepository.findConfirmedOverlap(listingId, checkIn, checkOut);
    return {
      listingId,
      checkIn: checkInStr,
      checkOut: checkOutStr,
      available: !overlap,
    };
  },

  async createBookingRequest(
    guestId: string,
    input: {
      listingId: string;
      checkIn: string;
      checkOut: string;
      guestCount: number;
      guestNote?: string;
    },
    idempotencyKey?: string
  ): Promise<{ booking: BookingDto; replayed: boolean }> {
    const checkIn = parseUtcMidnight(input.checkIn);
    const checkOut = parseUtcMidnight(input.checkOut);
    if (checkIn < todayUtcMidnight()) {
      throw new ValidationError('Check-in date cannot be in the past');
    }
    const nights = computeNights(checkIn, checkOut);

    if (idempotencyKey) {
      const existing = await bookingRepository.findByGuestAndIdempotencyKey(
        guestId,
        idempotencyKey
      );
      if (existing) {
        const samePayload =
          String((existing.listing as { _id?: unknown })?._id || existing.listing) ===
            input.listingId &&
          toIsoDate(new Date(existing.checkIn)) === input.checkIn &&
          toIsoDate(new Date(existing.checkOut)) === input.checkOut &&
          existing.guestCount === input.guestCount;
        if (!samePayload) {
          throw new AppError(
            'IDEMPOTENCY_KEY_REUSED',
            422,
            'Idempotency-Key was already used with different booking parameters'
          );
        }
        return {
          booking: toBookingDto(existing as unknown as Record<string, unknown>, true),
          replayed: true,
        };
      }
    }

    try {
      const createdId = await runWithTransactionRetry(async (session) => {
        // Step 1: Per-listing write-conflict lock
        const listing = await listingRepository.incrementBookingVersion(
          input.listingId,
          session
        );
        if (!listing) {
          throw new NotFoundError('Approved listing not found');
        }
        if (listing.owner.toString() === guestId) {
          throw new ForbiddenError('Hosts cannot submit booking requests for their own stay');
        }
        if (input.guestCount > listing.guests) {
          throw new ValidationError(
            `This stay accommodates at most ${listing.guests} guests`
          );
        }

        // Step 2: Reject overlap with already confirmed bookings
        const overlap = await bookingRepository.findConfirmedOverlap(
          input.listingId,
          checkIn,
          checkOut,
          session
        );
        if (overlap) {
          throw new ConflictError(
            'Selected dates overlap an existing confirmed booking',
            'DATE_CONFLICT'
          );
        }

        const total = nights * listing.pricePerNight;

        // Step 3: Insert booking request
        const [created] = await BookingModel.create(
          [
            {
              listing: listing._id,
              host: listing.owner,
              guest: guestId,
              checkIn,
              checkOut,
              nights,
              guestCount: input.guestCount,
              pricePerNightSnapshot: listing.pricePerNight,
              total,
              currency: 'PKR',
              status: 'requested',
              guestNote: input.guestNote || '',
              ...(idempotencyKey ? { idempotencyKey } : {}),
            },
          ],
          { session }
        );
        return created!._id.toString();
      });

      const populated = await bookingRepository.findByIdPopulated(createdId);
      return {
        booking: toBookingDto(populated as unknown as Record<string, unknown>, true),
        replayed: false,
      };
    } catch (err) {
      // Handle concurrent idempotency-key race cleanly
      const mongoCode = (err as { code?: number })?.code;
      if (mongoCode === 11000 && idempotencyKey) {
        const existing = await bookingRepository.findByGuestAndIdempotencyKey(
          guestId,
          idempotencyKey
        );
        if (existing) {
          return {
            booking: toBookingDto(existing as unknown as Record<string, unknown>, true),
            replayed: true,
          };
        }
      }
      throw err;
    }
  },

  async listForUser(
    userId: string,
    asRole: 'guest' | 'host',
    status?: BookingStatus,
    page = 1,
    limit = 12
  ) {
    const filter: Record<string, unknown> =
      asRole === 'host' ? { host: userId } : { guest: userId };
    if (status) filter.status = status;

    const { items, total } = await bookingRepository.findPaginated(filter, page, limit);
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: items.map((doc) =>
        toBookingDto(doc as unknown as Record<string, unknown>, asRole === 'guest')
      ),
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

  async getById(bookingId: string, actor: { userId: string; role: UserRole }) {
    const doc = await bookingRepository.findByIdPopulated(bookingId);
    if (!doc) throw new NotFoundError('Booking not found');

    const guestId = String((doc.guest as { _id?: unknown })?._id || doc.guest);
    const hostId = String((doc.host as { _id?: unknown })?._id || doc.host);

    if (
      actor.role !== 'admin' &&
      actor.userId !== guestId &&
      actor.userId !== hostId
    ) {
      throw new ForbiddenError('You do not have access to this booking');
    }

    return toBookingDto(
      doc as unknown as Record<string, unknown>,
      actor.role === 'admin' || actor.userId === guestId
    );
  },

  async confirmBooking(
    bookingId: string,
    actor: { userId: string; role: UserRole },
    note = '',
    requestId?: string
  ): Promise<BookingDto> {
    await runWithTransactionRetry(async (session) => {
      const booking = await bookingRepository.findByIdRaw(bookingId, session);
      if (!booking) throw new NotFoundError('Booking not found');

      if (actor.role !== 'admin' && booking.host.toString() !== actor.userId) {
        throw new ForbiddenError('Only the property host or an admin can confirm this booking');
      }
      if (booking.status !== 'requested') {
        throw new ConflictError(
          `Cannot confirm booking in '${booking.status}' status`,
          'INVALID_STATE'
        );
      }

      // Per-listing write-conflict serialization lock
      await listingRepository.incrementBookingVersionAnyStatus(
        booking.listing.toString(),
        session
      );

      // Verify zero overlap with any existing confirmed booking
      const overlap = await bookingRepository.findConfirmedOverlap(
        booking.listing.toString(),
        booking.checkIn,
        booking.checkOut,
        session,
        booking._id.toString()
      );
      if (overlap) {
        throw new ConflictError(
          'These dates were already confirmed for another booking',
          'DATE_CONFLICT'
        );
      }

      const now = new Date();
      const updated = await BookingModel.findOneAndUpdate(
        { _id: booking._id, status: 'requested' },
        {
          $set: {
            status: 'confirmed',
            confirmedAt: now,
            hostDecisionNote: note,
          },
        },
        { session, returnDocument: 'after' }
      );
      if (!updated) {
        throw new ConflictError('Booking status changed concurrently', 'INVALID_STATE');
      }

      // Atomically auto-decline competing overlapping requested bookings
      await BookingModel.updateMany(
        {
          listing: booking.listing,
          _id: { $ne: booking._id },
          status: 'requested',
          checkIn: { $lt: booking.checkOut },
          checkOut: { $gt: booking.checkIn },
        },
        {
          $set: {
            status: 'declined',
            declinedAt: now,
            hostDecisionNote: 'Dates were confirmed for another guest',
          },
        },
        { session }
      );

      await auditLogRepository.record(
        {
          actorId: actor.userId,
          actorRole: actor.role,
          action: 'booking.confirm',
          targetType: 'Booking',
          targetId: booking._id.toString(),
          requestId,
          metadata: { listingId: booking.listing.toString() },
        },
        session
      );
    });

    const populated = await bookingRepository.findByIdPopulated(bookingId);
    return toBookingDto(populated as unknown as Record<string, unknown>, false);
  },

  async declineBooking(
    bookingId: string,
    actor: { userId: string; role: UserRole },
    note = '',
    requestId?: string
  ): Promise<BookingDto> {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) throw new NotFoundError('Booking not found');

    if (actor.role !== 'admin' && booking.host.toString() !== actor.userId) {
      throw new ForbiddenError('Only the property host or an admin can decline this booking');
    }
    if (booking.status !== 'requested') {
      throw new ConflictError(
        `Cannot decline booking in '${booking.status}' status`,
        'INVALID_STATE'
      );
    }

    booking.status = 'declined';
    booking.declinedAt = new Date();
    booking.hostDecisionNote = note;
    await booking.save();

    await auditLogRepository.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'booking.decline',
      targetType: 'Booking',
      targetId: booking._id.toString(),
      requestId,
    });

    const populated = await bookingRepository.findByIdPopulated(bookingId);
    return toBookingDto(populated as unknown as Record<string, unknown>, false);
  },

  async cancelBooking(
    bookingId: string,
    actor: { userId: string; role: UserRole },
    note = '',
    requestId?: string
  ): Promise<BookingDto> {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) throw new NotFoundError('Booking not found');

    if (actor.role !== 'admin' && booking.guest.toString() !== actor.userId) {
      throw new ForbiddenError('Only the booking guest or an admin can cancel this booking');
    }
    if (booking.status !== 'requested' && booking.status !== 'confirmed') {
      throw new ConflictError(
        `Cannot cancel booking in '${booking.status}' status`,
        'INVALID_STATE'
      );
    }
    if (actor.role !== 'admin' && booking.checkIn <= todayUtcMidnight()) {
      throw new ConflictError(
        'Bookings cannot be cancelled on or after the check-in date',
        'CANCELLATION_WINDOW_CLOSED'
      );
    }

    booking.status = 'cancelled';
    booking.cancelledAt = new Date();
    booking.cancelledBy = actor.userId as unknown as typeof booking.cancelledBy;
    if (note) booking.hostDecisionNote = note;
    await booking.save();

    await auditLogRepository.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'booking.cancel',
      targetType: 'Booking',
      targetId: booking._id.toString(),
      requestId,
    });

    const populated = await bookingRepository.findByIdPopulated(bookingId);
    return toBookingDto(populated as unknown as Record<string, unknown>, true);
  },

  async completeBooking(
    bookingId: string,
    actor: { userId: string; role: UserRole },
    requestId?: string
  ): Promise<BookingDto> {
    const booking = await BookingModel.findById(bookingId);
    if (!booking) throw new NotFoundError('Booking not found');

    if (actor.role !== 'admin' && booking.host.toString() !== actor.userId) {
      throw new ForbiddenError('Only the host or an admin can mark a stay completed');
    }
    if (booking.status !== 'confirmed') {
      throw new ConflictError('Only confirmed bookings can be completed', 'INVALID_STATE');
    }

    booking.status = 'completed';
    booking.completedAt = new Date();
    await booking.save();

    await auditLogRepository.record({
      actorId: actor.userId,
      actorRole: actor.role,
      action: 'booking.complete',
      targetType: 'Booking',
      targetId: booking._id.toString(),
      requestId,
    });

    const populated = await bookingRepository.findByIdPopulated(bookingId);
    return toBookingDto(populated as unknown as Record<string, unknown>, false);
  },
};
