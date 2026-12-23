import type { ClientSession } from 'mongoose';
import { UserModel, type IUser } from '../models/User.model.js';

export const userRepository = {
  findByEmailWithPassword(email: string) {
    return UserModel.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash');
  },

  findByEmail(email: string) {
    return UserModel.findOne({ email: email.trim().toLowerCase() }).lean();
  },

  findById(id: string) {
    return UserModel.findById(id).lean();
  },

  findByIdWithPassword(id: string) {
    return UserModel.findById(id).select('+passwordHash');
  },

  create(data: Partial<IUser>) {
    return UserModel.create(data);
  },

  updateById(id: string, update: Record<string, unknown>, session?: ClientSession) {
    return UserModel.findByIdAndUpdate(id, update, { returnDocument: 'after', session }).lean();
  },

  async findPaginated(
    filter: Record<string, unknown>,
    page: number,
    limit: number
  ) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      UserModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      UserModel.countDocuments(filter),
    ]);
    return { items, total };
  },
};
