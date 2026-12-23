/**
 * Review service enforcing stay eligibility (completed or past confirmed booking),
 * unique { user, listing } reviews, and aggregate rating recalculation.
 */
import type { ReviewDto, UserRole } from '@stayfinder/shared';
import { BookingModel } from '../models/Booking.model.js';
import { ListingModel } from '../models/Listing.model.js';
import { ReviewModel } from '../models/Review.model.js';
import { listingRepository } from '../repositories/listing.repository.js';
import { reviewRepository } from '../repositories/review.repository.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from '../utils/errors.js';

function toReviewDto(doc: Record<string, unknown>): ReviewDto {
  const userObj = (doc.user || {}) as Record<string, unknown>;
  return {
    id: String(doc._id),
    listingId: String(doc.listing),
    user: {
      id: String(userObj._id || doc.user),
      name: String(userObj.name || 'Guest'),
      avatar: (userObj.avatar as string | null) ?? null,
    },
    rating: Number(doc.rating),
    comment: String(doc.comment),
    createdAt: new Date(doc.createdAt as string).toISOString(),
  };
}

async function syncListingRatings(listingId: string): Promise<void> {
  const agg = await reviewRepository.computeListingAggregate(listingId);
  await ListingModel.findByIdAndUpdate(listingId, {
    $set: { ratingAvg: agg.ratingAvg, ratingCount: agg.ratingCount },
  });
}

export const reviewService = {
  async listByListing(listingId: string, page = 1, limit = 12) {
    const listing = await listingRepository.findByIdRaw(listingId);
    if (!listing) throw new NotFoundError('Listing not found');

    const { items, total } = await reviewRepository.findByListingPaginated(
      listingId,
      page,
      limit
    );
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: items.map((doc) => toReviewDto(doc as unknown as Record<string, unknown>)),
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

  async createReview(
    listingId: string,
    userId: string,
    input: { rating: number; comment: string }
  ): Promise<ReviewDto> {
    const listing = await listingRepository.findByIdRaw(listingId);
    if (!listing || listing.status !== 'approved') {
      throw new NotFoundError('Listing not found');
    }
    if (listing.owner.toString() === userId) {
      throw new ForbiddenError('Hosts cannot review their own listing');
    }

    // Eligibility: user must have a completed booking OR a confirmed booking whose checkout has passed
    const eligibleBooking = await BookingModel.findOne({
      listing: listingId,
      guest: userId,
      $or: [
        { status: 'completed' },
        { status: 'confirmed', checkOut: { $lte: new Date() } },
      ],
    }).lean();

    if (!eligibleBooking) {
      throw new ForbiddenError(
        'Only guests who have completed a confirmed stay at this property can leave a review',
        'REVIEW_INELIGIBLE'
      );
    }

    try {
      const created = await ReviewModel.create({
        listing: listingId,
        user: userId,
        booking: eligibleBooking._id,
        rating: input.rating,
        comment: input.comment,
      });

      await syncListingRatings(listingId);

      const populated = await ReviewModel.findById(created._id)
        .populate('user', 'name avatar')
        .lean();
      return toReviewDto(populated as unknown as Record<string, unknown>);
    } catch (err) {
      if ((err as { code?: number })?.code === 11000) {
        throw new ConflictError(
          'You have already submitted a review for this stay',
          'DUPLICATE_REVIEW'
        );
      }
      throw err;
    }
  },

  async deleteReview(
    reviewId: string,
    actor: { userId: string; role: UserRole }
  ): Promise<{ id: string }> {
    const review = await reviewRepository.findById(reviewId);
    if (!review) throw new NotFoundError('Review not found');

    if (actor.role !== 'admin' && review.user.toString() !== actor.userId) {
      throw new ForbiddenError('You can only delete your own reviews');
    }

    await ReviewModel.findByIdAndDelete(reviewId);
    await syncListingRatings(review.listing.toString());
    return { id: reviewId };
  },
};
