/**
 * Shared serverless-safe atomic counter collection with TTL expiry.
 * Used for high-risk route rate limits, Nominatim 1 req/s throttle, and daily AI budgets.
 */
import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IRateLimitBucket extends Document {
  _id: Types.ObjectId;
  key: string;
  count: number;
  tokens: number;
  expiresAt: Date;
}

const rateLimitBucketSchema = new Schema<IRateLimitBucket>(
  {
    key: { type: String, required: true },
    count: { type: Number, default: 0, required: true },
    tokens: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
  },
  { strict: true }
);

rateLimitBucketSchema.index({ key: 1 }, { unique: true });
rateLimitBucketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RateLimitBucketModel =
  (mongoose.models.RateLimitBucket as mongoose.Model<IRateLimitBucket>) ||
  mongoose.model<IRateLimitBucket>('RateLimitBucket', rateLimitBucketSchema);
