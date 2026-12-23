import mongoose, { Schema, type Document, type Types } from 'mongoose';

export type RefreshRevokeReason =
  | 'logout'
  | 'rotated'
  | 'reuse_detected'
  | 'user_blocked'
  | 'password_changed'
  | 'admin_revoke';

export interface IRefreshToken extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  tokenHash: string;
  familyId: string;
  replacedByHash: string | null;
  revokedAt: Date | null;
  revokedReason: RefreshRevokeReason | null;
  userAgent: string;
  ipHash: string;
  expiresAt: Date;
  createdAt: Date;
}

const refreshTokenSchema = new Schema<IRefreshToken>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    tokenHash: { type: String, required: true },
    familyId: { type: String, required: true },
    replacedByHash: { type: String, default: null },
    revokedAt: { type: Date, default: null },
    revokedReason: {
      type: String,
      enum: [
        'logout',
        'rotated',
        'reuse_detected',
        'user_blocked',
        'password_changed',
        'admin_revoke',
      ],
      default: null,
    },
    userAgent: { type: String, maxlength: 256, default: '' },
    ipHash: { type: String, default: '' },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now, required: true },
  },
  { strict: true }
);

refreshTokenSchema.index({ tokenHash: 1 }, { unique: true });
refreshTokenSchema.index({ familyId: 1 });
refreshTokenSchema.index({ user: 1, revokedAt: 1 });
refreshTokenSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RefreshTokenModel =
  (mongoose.models.RefreshToken as mongoose.Model<IRefreshToken>) ||
  mongoose.model<IRefreshToken>('RefreshToken', refreshTokenSchema);
