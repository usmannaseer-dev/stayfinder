import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { BOOKING_STATUSES, type BookingStatus } from '@stayfinder/shared';

export interface IBooking extends Document {
  _id: Types.ObjectId;
  listing: Types.ObjectId;
  host: Types.ObjectId;
  guest: Types.ObjectId;
  checkIn: Date;
  checkOut: Date;
  nights: number;
  guestCount: number;
  pricePerNightSnapshot: number;
  total: number;
  currency: 'PKR';
  status: BookingStatus;
  guestNote: string;
  hostDecisionNote: string;
  cancelledBy?: Types.ObjectId | null;
  cancelledAt?: Date | null;
  confirmedAt?: Date | null;
  declinedAt?: Date | null;
  completedAt?: Date | null;
  idempotencyKey?: string;
  createdAt: Date;
  updatedAt: Date;
}

const bookingSchema = new Schema<IBooking>(
  {
    listing: { type: Schema.Types.ObjectId, ref: 'Listing', required: true },
    host: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    guest: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, required: true },
    nights: { type: Number, required: true, min: 1, max: 90 },
    guestCount: { type: Number, required: true, min: 1, max: 20 },
    pricePerNightSnapshot: { type: Number, required: true, min: 1000 },
    total: { type: Number, required: true, min: 1000 },
    currency: { type: String, enum: ['PKR'], default: 'PKR', immutable: true },
    status: {
      type: String,
      enum: BOOKING_STATUSES,
      default: 'requested',
      required: true,
    },
    guestNote: { type: String, maxlength: 500, default: '' },
    hostDecisionNote: { type: String, maxlength: 500, default: '' },
    cancelledBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    cancelledAt: { type: Date, default: null },
    confirmedAt: { type: Date, default: null },
    declinedAt: { type: Date, default: null },
    completedAt: { type: Date, default: null },
    idempotencyKey: { type: String, trim: true },
  },
  { timestamps: true, strict: true }
);

bookingSchema.index({ listing: 1, status: 1, checkIn: 1, checkOut: 1 });
bookingSchema.index({ guest: 1, status: 1, createdAt: -1 });
bookingSchema.index({ host: 1, status: 1, createdAt: -1 });
bookingSchema.index(
  { guest: 1, idempotencyKey: 1 },
  {
    unique: true,
    partialFilterExpression: { idempotencyKey: { $exists: true, $type: 'string' } },
  }
);

export const BookingModel =
  (mongoose.models.Booking as mongoose.Model<IBooking>) ||
  mongoose.model<IBooking>('Booking', bookingSchema);
