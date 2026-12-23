/**
 * Listings business logic: public discovery search/filter/sort/map-bounds,
 * host CRUD with strict allowlisting, and soft-archiving.
 */
import {
  findCityCentroid,
  type Amenity,
  type ListingCardDto,
  type ListingDetailDto,
  type ListingSortOption,
  type ListingStatus,
  type ListingType,
  type UserRole,
} from '@stayfinder/shared';
import { BookingModel } from '../models/Booking.model.js';
import type { IListing } from '../models/Listing.model.js';
import { bookingRepository } from '../repositories/booking.repository.js';
import { listingRepository } from '../repositories/listing.repository.js';
import { ragService } from '../ai/rag/rag.service.js';
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from '../utils/errors.js';
import { parseUtcMidnight, todayUtcMidnight, toIsoDate } from '../utils/dates.js';
import { slugifyTitle } from '../utils/slug.js';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function toListingCardDto(doc: Record<string, unknown>): ListingCardDto {
  const images = (doc.images as ListingCardDto['coverImage'][]) || [];
  const primary = images.find((img) => img.isPrimary) ||
    images[0] || {
      url: '/images/listings/lahore-courtyard.jpg',
      alt: String(doc.title || 'StayFinder property'),
      storageProvider: 'local' as const,
      isPrimary: true,
    };

  return {
    id: String(doc._id),
    slug: String(doc.slug),
    title: String(doc.title),
    type: doc.type as ListingType,
    pricePerNight: Number(doc.pricePerNight),
    currency: 'PKR',
    city: String(doc.city),
    neighborhood: String(doc.neighborhood || ''),
    location: doc.location as ListingCardDto['location'],
    coverImage: primary,
    guests: Number(doc.guests),
    bedrooms: Number(doc.bedrooms),
    bathrooms: Number(doc.bathrooms ?? 1),
    status: doc.status as ListingStatus,
    ratingAvg: Number(doc.ratingAvg ?? 0),
    ratingCount: Number(doc.ratingCount ?? 0),
    isSeed: Boolean(doc.isSeed),
    amenities: (doc.amenities as Amenity[]) || [],
  };
}

export function toListingDetailDto(
  doc: Record<string, unknown>,
  bookedRanges: Array<{ checkIn: string; checkOut: string }>
): ListingDetailDto {
  const card = toListingCardDto(doc);
  const ownerObj = (doc.owner || {}) as Record<string, unknown>;
  const images = (doc.images as ListingDetailDto['images']) || [card.coverImage];

  return {
    id: card.id,
    slug: card.slug,
    title: card.title,
    description: String(doc.description || ''),
    type: card.type,
    pricePerNight: card.pricePerNight,
    currency: 'PKR',
    address: String(doc.address || ''),
    city: card.city,
    neighborhood: card.neighborhood,
    location: card.location,
    images,
    amenities: card.amenities,
    guests: card.guests,
    bedrooms: card.bedrooms,
    bathrooms: card.bathrooms,
    status: card.status,
    rejectionReason: doc.rejectionReason ? String(doc.rejectionReason) : undefined,
    ratingAvg: card.ratingAvg,
    ratingCount: card.ratingCount,
    isSeed: card.isSeed,
    owner: {
      id: String(ownerObj._id || doc.owner),
      name: String(ownerObj.name || 'StayFinder Host'),
      avatar: (ownerObj.avatar as string | null) ?? null,
      memberSince: ownerObj.createdAt
        ? new Date(ownerObj.createdAt as string).toISOString()
        : new Date().toISOString(),
    },
    bookedRanges,
    createdAt: new Date(doc.createdAt as string).toISOString(),
    updatedAt: new Date(doc.updatedAt as string).toISOString(),
  };
}

export interface SearchListingsParams {
  q?: string;
  city?: string;
  type?: ListingType;
  minPrice?: number;
  maxPrice?: number;
  guests?: number;
  bedrooms?: number;
  amenities?: Amenity[];
  bbox?: string;
  checkIn?: string;
  checkOut?: string;
  sort?: ListingSortOption;
  page?: number;
  limit?: number;
}

export const listingService = {
  async searchApproved(params: SearchListingsParams) {
    const page = params.page ?? 1;
    const limit = params.limit ?? 12;
    const filter: Record<string, unknown> = { status: 'approved' };

    if (params.city) {
      filter.city = new RegExp(`^${escapeRegex(params.city.trim())}$`, 'i');
    }
    if (params.type) {
      filter.type = params.type;
    }
    if (params.minPrice !== undefined || params.maxPrice !== undefined) {
      const priceFilter: Record<string, number> = {};
      if (params.minPrice !== undefined) priceFilter.$gte = params.minPrice;
      if (params.maxPrice !== undefined) priceFilter.$lte = params.maxPrice;
      filter.pricePerNight = priceFilter;
    }
    if (params.guests !== undefined) {
      filter.guests = { $gte: params.guests };
    }
    if (params.bedrooms !== undefined) {
      filter.bedrooms = { $gte: params.bedrooms };
    }
    if (params.amenities && params.amenities.length > 0) {
      filter.amenities = { $all: params.amenities };
    }
    if (params.q && params.q.trim()) {
      const rx = new RegExp(escapeRegex(params.q.trim()), 'i');
      filter.$or = [
        { title: rx },
        { city: rx },
        { neighborhood: rx },
        { description: rx },
      ];
    }

    if (params.bbox) {
      const parts = params.bbox.split(',').map(Number);
      if (parts.length !== 4 || parts.some((n) => !Number.isFinite(n))) {
        throw new ValidationError('Invalid map bounds format');
      }
      const [swLng, swLat, neLng, neLat] = parts as [number, number, number, number];
      filter.location = {
        $geoWithin: {
          $box: [
            [swLng, swLat],
            [neLng, neLat],
          ],
        },
      };
    }

    if (params.checkIn && params.checkOut) {
      const checkInDate = parseUtcMidnight(params.checkIn);
      const checkOutDate = parseUtcMidnight(params.checkOut);
      if (checkOutDate <= checkInDate) {
        throw new ValidationError('Check-out date must be after check-in date');
      }
      const unavailableIds = await bookingRepository.findConfirmedListingIdsInRange(
        checkInDate,
        checkOutDate
      );
      if (unavailableIds.length > 0) {
        filter._id = { $nin: unavailableIds };
      }
    }

    const sortMap: Record<ListingSortOption, Record<string, 1 | -1>> = {
      newest: { createdAt: -1 },
      price_asc: { pricePerNight: 1, createdAt: -1 },
      price_desc: { pricePerNight: -1, createdAt: -1 },
      rating_desc: { ratingAvg: -1, ratingCount: -1, createdAt: -1 },
    };
    const sortSpec = sortMap[params.sort ?? 'newest'];

    const { items, total } = await listingRepository.findPaginated(
      filter,
      sortSpec,
      page,
      limit
    );

    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: items.map((doc) => toListingCardDto(doc as unknown as Record<string, unknown>)),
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

  async getByIdOrSlug(
    idOrSlug: string,
    viewer?: { userId: string; role: UserRole }
  ): Promise<ListingDetailDto> {
    const doc = await listingRepository.findByIdOrSlug(idOrSlug);
    if (!doc) {
      throw new NotFoundError('Listing not found');
    }

    const ownerObj = doc.owner as unknown as { _id?: { toString(): string } };
    const ownerId = ownerObj?._id ? ownerObj._id.toString() : String(doc.owner);
    const isOwnerOrAdmin =
      viewer && (viewer.role === 'admin' || viewer.userId === ownerId);

    if (doc.status !== 'approved' && !isOwnerOrAdmin) {
      throw new NotFoundError('Listing not found');
    }

    const from = todayUtcMidnight();
    const to = new Date(from.getTime() + 180 * 24 * 60 * 60 * 1000);
    const booked = await bookingRepository.findUpcomingConfirmedRanges(
      doc._id.toString(),
      from,
      to
    );

    return toListingDetailDto(
      doc as unknown as Record<string, unknown>,
      booked.map((b) => ({
        checkIn: toIsoDate(new Date(b.checkIn)),
        checkOut: toIsoDate(new Date(b.checkOut)),
      }))
    );
  },

  async listByOwner(ownerId: string, status?: ListingStatus, page = 1, limit = 12) {
    const filter: Record<string, unknown> = { owner: ownerId };
    if (status) filter.status = status;
    const { items, total } = await listingRepository.findPaginated(
      filter,
      { createdAt: -1 },
      page,
      limit
    );
    const totalPages = Math.max(1, Math.ceil(total / limit));
    return {
      items: items.map((doc) => toListingCardDto(doc as unknown as Record<string, unknown>)),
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

  async createListing(
    ownerId: string,
    input: {
      title: string;
      description: string;
      type: ListingType;
      pricePerNight: number;
      address: string;
      city: string;
      neighborhood?: string;
      location?: { type: 'Point'; coordinates: [number, number] };
      images: IListing['images'];
      amenities: Amenity[];
      guests: number;
      bedrooms: number;
      bathrooms: number;
    }
  ): Promise<ListingDetailDto> {
    const normalizedImages = input.images.map((img, index) => ({
      ...img,
      isPrimary: index === 0 ? true : Boolean(img.isPrimary),
    }));

    const location = input.location ?? {
      type: 'Point' as const,
      coordinates: findCityCentroid(input.city),
    };

    const created = await listingRepository.create({
      owner: ownerId as unknown as IListing['owner'],
      slug: slugifyTitle(input.title),
      title: input.title,
      description: input.description,
      type: input.type,
      pricePerNight: input.pricePerNight,
      currency: 'PKR',
      address: input.address,
      city: input.city,
      neighborhood: input.neighborhood || '',
      location,
      images: normalizedImages,
      amenities: input.amenities,
      guests: input.guests,
      bedrooms: input.bedrooms,
      bathrooms: input.bathrooms,
      // Security: new user listings always start as pending moderation
      status: 'pending',
      isSeed: false,
      ratingAvg: 0,
      ratingCount: 0,
      bookingVersion: 0,
      embeddingStatus: 'stale',
    });

    // Non-fatal request-bounded embedding sync (leaves status 'stale' if quota exhausted)
    await ragService.embedListingById(created._id.toString()).catch(() => {});

    const populated = await listingRepository.findById(created._id.toString());
    return toListingDetailDto(populated as unknown as Record<string, unknown>, []);
  },

  async updateListing(
    listingId: string,
    actor: { userId: string; role: UserRole },
    input: Partial<{
      title: string;
      description: string;
      type: ListingType;
      pricePerNight: number;
      address: string;
      city: string;
      neighborhood: string;
      location: { type: 'Point'; coordinates: [number, number] };
      images: IListing['images'];
      amenities: Amenity[];
      guests: number;
      bedrooms: number;
      bathrooms: number;
    }>
  ): Promise<ListingDetailDto> {
    const existing = await listingRepository.findByIdRaw(listingId);
    if (!existing) throw new NotFoundError('Listing not found');

    const isOwner = existing.owner.toString() === actor.userId;
    if (!isOwner && actor.role !== 'admin') {
      throw new ForbiddenError('You can only edit your own listings');
    }

    // Strict allowlist: never allow changing owner, status->approved, isSeed, ratings, or bookingVersion
    const allowlistedUpdate: Record<string, unknown> = {};
    if (input.title !== undefined) allowlistedUpdate.title = input.title;
    if (input.description !== undefined) allowlistedUpdate.description = input.description;
    if (input.type !== undefined) allowlistedUpdate.type = input.type;
    if (input.pricePerNight !== undefined) allowlistedUpdate.pricePerNight = input.pricePerNight;
    if (input.address !== undefined) allowlistedUpdate.address = input.address;
    if (input.city !== undefined) allowlistedUpdate.city = input.city;
    if (input.neighborhood !== undefined) allowlistedUpdate.neighborhood = input.neighborhood;
    if (input.location !== undefined) allowlistedUpdate.location = input.location;
    if (input.images !== undefined) allowlistedUpdate.images = input.images;
    if (input.amenities !== undefined) allowlistedUpdate.amenities = input.amenities;
    if (input.guests !== undefined) allowlistedUpdate.guests = input.guests;
    if (input.bedrooms !== undefined) allowlistedUpdate.bedrooms = input.bedrooms;
    if (input.bathrooms !== undefined) allowlistedUpdate.bathrooms = input.bathrooms;

    // Resubmitting a rejected listing returns it to pending moderation
    if (existing.status === 'rejected' && actor.role !== 'admin') {
      allowlistedUpdate.status = 'pending';
      allowlistedUpdate.rejectionReason = '';
    }
    allowlistedUpdate.embeddingStatus = 'stale';

    const updated = await listingRepository.updateById(listingId, {
      $set: allowlistedUpdate,
    });
    if (!updated) throw new NotFoundError('Listing not found');
    await ragService.embedListingById(listingId).catch(() => {});
    return toListingDetailDto(updated as unknown as Record<string, unknown>, []);
  },

  async archiveListing(
    listingId: string,
    actor: { userId: string; role: UserRole }
  ): Promise<{ id: string; status: ListingStatus }> {
    const existing = await listingRepository.findByIdRaw(listingId);
    if (!existing) throw new NotFoundError('Listing not found');

    const isOwner = existing.owner.toString() === actor.userId;
    if (!isOwner && actor.role !== 'admin') {
      throw new ForbiddenError('You can only archive your own listings');
    }

    if (actor.role !== 'admin') {
      const activeBooking = await BookingModel.findOne({
        listing: listingId,
        status: 'confirmed',
        checkOut: { $gt: todayUtcMidnight() },
      }).lean();
      if (activeBooking) {
        throw new ConflictError(
          'Cannot archive a listing with upcoming confirmed bookings',
          'ACTIVE_BOOKINGS_EXIST'
        );
      }
    }

    await listingRepository.updateById(listingId, { $set: { status: 'archived' } });
    return { id: listingId, status: 'archived' };
  },
};
