import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { USER_ROLES, type UserRole } from '@stayfinder/shared';

export interface IAuditLog extends Document {
  _id: Types.ObjectId;
  actor: Types.ObjectId;
  actorRole: UserRole;
  action: string;
  targetType: 'User' | 'Listing' | 'Booking' | 'Review' | 'KnowledgeChunk' | 'System';
  targetId: string;
  requestId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const auditLogSchema = new Schema<IAuditLog>(
  {
    actor: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorRole: { type: String, enum: USER_ROLES, required: true },
    action: { type: String, required: true, trim: true, maxlength: 100 },
    targetType: {
      type: String,
      enum: ['User', 'Listing', 'Booking', 'Review', 'KnowledgeChunk', 'System'],
      required: true,
    },
    targetId: { type: String, required: true, trim: true, maxlength: 100 },
    requestId: { type: String, trim: true, maxlength: 100 },
    metadata: { type: Schema.Types.Mixed, default: undefined },
    createdAt: { type: Date, default: Date.now, required: true },
  },
  { strict: true }
);

auditLogSchema.index({ targetType: 1, targetId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ createdAt: -1 });

export const AuditLogModel =
  (mongoose.models.AuditLog as mongoose.Model<IAuditLog>) ||
  mongoose.model<IAuditLog>('AuditLog', auditLogSchema);
