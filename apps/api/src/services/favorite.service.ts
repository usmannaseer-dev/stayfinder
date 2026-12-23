import { FavoriteModel } from '../models/Favorite.model.js';
import { favoriteRepository } from '../repositories/favorite.repository.js';
import { listingRepository } from '../repositories/listing.repository.js';
import { NotFoundError } from '../utils/errors.js';
import { toListingCardDto } from './listing.service.js';

export const favoriteService = {
  async listByUser(userId: string, page = 1, limit = 12) {
    const { items, total } = await favoriteRepository.findByUserPaginated(
      userId,
      page,
      limit
    );
    const validCards = items
      .filter((item) => item.listing && typeof item.listing === 'object')
      .map((item) =>
        toListingCardDto(item.listing as unknown as Record<string, unknown>)
      );
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: validCards,
      meta: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    };
  },

  async listIds(userId: string): Promise<string[]> {
    const rows = await favoriteRepository.findListingIdsByUser(userId);
    return rows.map((r) => r.listing.toString());
  },

  async addFavorite(
    userId: string,
    listingId: string
  ): Promise<{ listingId: string; created: boolean }> {
    const listing = await listingRepository.findByIdRaw(listingId);
    if (!listing || listing.status !== 'approved') {
      throw new NotFoundError('Approved listing not found');
    }

    const res = await FavoriteModel.updateOne(
      { user: userId, listing: listingId },
      { $setOnInsert: { user: userId, listing: listingId, createdAt: new Date() } },
      { upsert: true }
    );
    return { listingId, created: res.upsertedCount > 0 };
  },

  async removeFavorite(userId: string, listingId: string): Promise<void> {
    await FavoriteModel.deleteOne({ user: userId, listing: listingId });
  },
};
