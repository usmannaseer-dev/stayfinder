import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IGeocodeCache extends Document {
  _id: Types.ObjectId;
  queryKey: string;
  displayName: string | null;
  location: {
    type: 'Point';
    coordinates: [number, number];
  } | null;
  status: 'found' | 'not_found';
  provider: string;
  expiresAt: Date;
  createdAt: Date;
}

const geocodeCacheSchema = new Schema<IGeocodeCache>(
  {
    queryKey: { type: String, required: true, trim: true },
    displayName: { type: String, default: null },
    location: {
      type: {
        type: String,
        enum: ['Point'],
      },
      coordinates: { type: [Number] },
    },
    status: { type: String, enum: ['found', 'not_found'], required: true },
    provider: { type: String, default: 'nominatim', required: true },
    expiresAt: { type: Date, required: true },
    createdAt: { type: Date, default: Date.now, required: true },
  },
  { strict: true }
);

geocodeCacheSchema.index({ queryKey: 1 }, { unique: true });
geocodeCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const GeocodeCacheModel =
  (mongoose.models.GeocodeCache as mongoose.Model<IGeocodeCache>) ||
  mongoose.model<IGeocodeCache>('GeocodeCache', geocodeCacheSchema);
