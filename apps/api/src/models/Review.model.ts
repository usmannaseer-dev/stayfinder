import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IReview extends Document {
  _id: Types.ObjectId;
  listing: Types.ObjectId;
  user: Types.ObjectId;
  booking: Types.ObjectId;
  rating: number;
  comment: string;
  createdAt: Date;
  updatedAt: Date;
}

const reviewSchema = new Schema<IReview>(
  {
    listing: { type: Schema.Types.ObjectId, ref: 'Listing', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    booking: { type: Schema.Types.ObjectId, ref: 'Booking', required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true, trim: true, minlength: 10, maxlength: 1500 },
  },
  { timestamps: true, strict: true }
);

reviewSchema.index({ user: 1, listing: 1 }, { unique: true });
reviewSchema.index({ listing: 1, createdAt: -1 });

export const ReviewModel =
  (mongoose.models.Review as mongoose.Model<IReview>) ||
  mongoose.model<IReview>('Review', reviewSchema);
