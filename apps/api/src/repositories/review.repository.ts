import mongoose from 'mongoose';
import { ReviewModel } from '../models/Review.model.js';

export const reviewRepository = {
  async findByListingPaginated(listingId: string, page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      ReviewModel.find({ listing: listingId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('user', 'name avatar')
        .lean(),
      ReviewModel.countDocuments({ listing: listingId }),
    ]);
    return { items, total };
  },

  findById(id: string) {
    return ReviewModel.findById(id).lean();
  },

  async computeListingAggregate(listingId: string) {
    const result = await ReviewModel.aggregate<{ avg: number; count: number }>([
      { $match: { listing: new mongoose.Types.ObjectId(listingId) } },
      {
        $group: {
          _id: '$listing',
          avg: { $avg: '$rating' },
          count: { $sum: 1 },
        },
      },
    ]);
    const row = result[0];
    return {
      ratingAvg: row ? Math.round(row.avg * 100) / 100 : 0,
      ratingCount: row ? row.count : 0,
    };
  },
};
