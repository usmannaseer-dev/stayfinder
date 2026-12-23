import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { USER_ROLES, type UserRole } from '@stayfinder/shared';

export interface IUser extends Document {
  _id: Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  avatar: string | null;
  isBlocked: boolean;
  blockedReason?: string;
  blockedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES, default: 'user', required: true },
    avatar: { type: String, default: null },
    isBlocked: { type: Boolean, default: false, required: true },
    blockedReason: { type: String, maxlength: 300, default: '' },
    blockedAt: { type: Date, default: null },
  },
  { timestamps: true, strict: true }
);

userSchema.index({ email: 1 }, { unique: true });
userSchema.index({ role: 1, isBlocked: 1, createdAt: -1 });

export const UserModel =
  (mongoose.models.User as mongoose.Model<IUser>) ||
  mongoose.model<IUser>('User', userSchema);
