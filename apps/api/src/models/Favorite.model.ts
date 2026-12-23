import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IFavorite extends Document {
  _id: Types.ObjectId;
  user: Types.ObjectId;
  listing: Types.ObjectId;
  createdAt: Date;
}

const favoriteSchema = new Schema<IFavorite>(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    listing: { type: Schema.Types.ObjectId, ref: 'Listing', required: true },
    createdAt: { type: Date, default: Date.now, required: true },
  },
  { strict: true }
);

favoriteSchema.index({ user: 1, listing: 1 }, { unique: true });
favoriteSchema.index({ user: 1, createdAt: -1 });

export const FavoriteModel =
  (mongoose.models.Favorite as mongoose.Model<IFavorite>) ||
  mongoose.model<IFavorite>('Favorite', favoriteSchema);
