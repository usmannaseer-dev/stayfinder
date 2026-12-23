import type { ClientSession } from 'mongoose';
import type { UserRole } from '@stayfinder/shared';
import { AuditLogModel } from '../models/AuditLog.model.js';

export interface AuditWriteInput {
  actorId: string;
  actorRole: UserRole;
  action: string;
  targetType: 'User' | 'Listing' | 'Booking' | 'Review' | 'KnowledgeChunk' | 'System';
  targetId: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
}

export const auditLogRepository = {
  async record(input: AuditWriteInput, session?: ClientSession): Promise<void> {
    await AuditLogModel.create(
      [
        {
          actor: input.actorId,
          actorRole: input.actorRole,
          action: input.action,
          targetType: input.targetType,
          targetId: input.targetId,
          requestId: input.requestId,
          metadata: input.metadata,
        },
      ],
      session ? { session } : undefined
    );
  },

  async findPaginated(
    filter: Record<string, unknown>,
    page: number,
    limit: number
  ) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      AuditLogModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('actor', 'name role')
        .lean(),
      AuditLogModel.countDocuments(filter),
    ]);
    return { items, total };
  },
};
