import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { CONTACT_CATEGORIES } from '@stayfinder/shared';

export interface IContactMessage extends Document {
  _id: Types.ObjectId;
  referenceCode: string;
  user?: Types.ObjectId | null;
  name: string;
  email: string;
  category: (typeof CONTACT_CATEGORIES)[number];
  subject: string;
  message: string;
  status: 'received' | 'reviewed';
  ipHash: string;
  createdAt: Date;
  updatedAt: Date;
}

const contactMessageSchema = new Schema<IContactMessage>(
  {
    referenceCode: { type: String, required: true, unique: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, trim: true, lowercase: true, maxlength: 160 },
    category: {
      type: String,
      enum: CONTACT_CATEGORIES,
      default: 'general',
      required: true,
    },
    subject: { type: String, required: true, trim: true, maxlength: 140 },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    status: {
      type: String,
      enum: ['received', 'reviewed'],
      default: 'received',
      required: true,
    },
    ipHash: { type: String, required: true },
  },
  { timestamps: true, strict: true }
);

contactMessageSchema.index({ createdAt: -1 });
contactMessageSchema.index({ status: 1, createdAt: -1 });

export const ContactMessageModel =
  (mongoose.models.ContactMessage as mongoose.Model<IContactMessage>) ||
  mongoose.model<IContactMessage>('ContactMessage', contactMessageSchema);
