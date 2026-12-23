import { FavoriteModel } from '../models/Favorite.model.js';

export const favoriteRepository = {
  async findByUserPaginated(userId: string, page: number, limit: number) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      FavoriteModel.find({ user: userId })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: 'listing',
          match: { status: 'approved' },
          select: '-embedding -description',
        })
        .lean(),
      FavoriteModel.countDocuments({ user: userId }),
    ]);
    return { items, total };
  },

  findListingIdsByUser(userId: string) {
    return FavoriteModel.find({ user: userId }).select('listing').lean();
  },
};
