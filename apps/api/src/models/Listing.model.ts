import mongoose, { Schema, type Document, type Types } from 'mongoose';
import {
  AMENITIES_ALLOWLIST,
  LISTING_STATUSES,
  LISTING_TYPES,
  type Amenity,
  type ListingStatus,
  type ListingType,
} from '@stayfinder/shared';

export interface IListingImage {
  url: string;
  alt: string;
  storageProvider: 'local' | 'cloudinary';
  publicId?: string;
  isPrimary: boolean;
}

export interface IListing extends Document {
  _id: Types.ObjectId;
  owner: Types.ObjectId;
  slug: string;
  title: string;
  description: string;
  type: ListingType;
  pricePerNight: number;
  currency: 'PKR';
  address: string;
  city: string;
  neighborhood: string;
  location: {
    type: 'Point';
    coordinates: [number, number];
  };
  images: IListingImage[];
  amenities: Amenity[];
  guests: number;
  bedrooms: number;
  bathrooms: number;
  status: ListingStatus;
  rejectionReason?: string;
  ratingAvg: number;
  ratingCount: number;
  /** Incremented inside booking ACID transactions to serialize concurrent overlap checks. */
  bookingVersion: number;
  isSeed: boolean;
  seedKey?: string;
  embedding?: number[];
  embeddingHash?: string;
  embeddingModel?: string;
  embeddingVersion?: string;
  embeddingDimensions?: number;
  embeddingStatus?: 'ready' | 'stale' | 'failed';
  embeddedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const listingImageSchema = new Schema<IListingImage>(
  {
    url: { type: String, required: true, trim: true },
    alt: { type: String, required: true, trim: true, maxlength: 160 },
    storageProvider: {
      type: String,
      enum: ['local', 'cloudinary'],
      default: 'local',
      required: true,
    },
    publicId: { type: String, trim: true },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false }
);

const listingSchema = new Schema<IListing>(
  {
    owner: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    slug: { type: String, required: true, lowercase: true, trim: true },
    title: { type: String, required: true, trim: true, minlength: 5, maxlength: 120 },
    description: {
      type: String,
      required: true,
      trim: true,
      minlength: 20,
      maxlength: 3000,
    },
    type: { type: String, enum: LISTING_TYPES, required: true },
    pricePerNight: { type: Number, required: true, min: 1000, max: 1_000_000 },
    currency: { type: String, enum: ['PKR'], default: 'PKR', immutable: true },
    address: { type: String, required: true, trim: true, maxlength: 250 },
    city: { type: String, required: true, trim: true, maxlength: 80 },
    neighborhood: { type: String, trim: true, maxlength: 100, default: '' },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
        required: true,
      },
      coordinates: {
        type: [Number],
        required: true,
        validate: {
          validator: (coords: number[]) =>
            coords.length === 2 &&
            coords[0]! >= -180 &&
            coords[0]! <= 180 &&
            coords[1]! >= -90 &&
            coords[1]! <= 90,
          message: 'Location coordinates must be [longitude, latitude]',
        },
      },
    },
    images: { type: [listingImageSchema], required: true },
    amenities: { type: [String], enum: AMENITIES_ALLOWLIST, default: [] },
    guests: { type: Number, required: true, min: 1, max: 20 },
    bedrooms: { type: Number, required: true, min: 0, max: 15 },
    bathrooms: { type: Number, default: 1, min: 0.5, max: 15 },
    status: {
      type: String,
      enum: LISTING_STATUSES,
      default: 'pending',
      required: true,
    },
    rejectionReason: { type: String, maxlength: 500, default: '' },
    ratingAvg: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
    bookingVersion: { type: Number, default: 0, required: true },
    isSeed: { type: Boolean, default: false, required: true },
    seedKey: { type: String, trim: true },
    embedding: { type: [Number], select: false },
    embeddingHash: { type: String },
    embeddingModel: { type: String },
    embeddingVersion: { type: String },
    embeddingDimensions: { type: Number },
    embeddingStatus: { type: String, enum: ['ready', 'stale', 'failed'] },
    embeddedAt: { type: Date },
  },
  { timestamps: true, strict: true }
);

listingSchema.index({ slug: 1 }, { unique: true });
listingSchema.index(
  { seedKey: 1 },
  {
    unique: true,
    partialFilterExpression: { isSeed: true, seedKey: { $exists: true } },
  }
);
listingSchema.index({ status: 1, city: 1, type: 1, pricePerNight: 1 });
listingSchema.index({ status: 1, pricePerNight: 1, createdAt: -1 });
listingSchema.index({ status: 1, ratingAvg: -1, ratingCount: -1 });
listingSchema.index({ owner: 1, status: 1, createdAt: -1 });
listingSchema.index({ location: '2dsphere' });

export const ListingModel =
  (mongoose.models.Listing as mongoose.Model<IListing>) ||
  mongoose.model<IListing>('Listing', listingSchema);
