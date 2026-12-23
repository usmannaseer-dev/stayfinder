import type { ClientSession } from 'mongoose';
import { BookingModel } from '../models/Booking.model.js';

export const bookingRepository = {
  findByIdPopulated(id: string) {
    return BookingModel.findById(id)
      .populate('listing', 'slug title city images pricePerNight owner')
      .populate('guest', 'name email')
      .populate('host', 'name')
      .lean();
  },

  findByIdRaw(id: string, session?: ClientSession) {
    return BookingModel.findById(id, null, { session });
  },

  findByGuestAndIdempotencyKey(guestId: string, idempotencyKey: string) {
    return BookingModel.findOne({ guest: guestId, idempotencyKey })
      .populate('listing', 'slug title city images pricePerNight owner')
      .populate('guest', 'name email')
      .populate('host', 'name')
      .lean();
  },

  findConfirmedOverlap(
    listingId: string,
    checkIn: Date,
    checkOut: Date,
    session?: ClientSession,
    excludeBookingId?: string
  ) {
    const query: Record<string, unknown> = {
      listing: listingId,
      status: 'confirmed',
      checkIn: { $lt: checkOut },
      checkOut: { $gt: checkIn },
    };
    if (excludeBookingId) {
      query._id = { $ne: excludeBookingId };
    }
    return BookingModel.findOne(query, { _id: 1 }, { session }).lean();
  },

  findConfirmedListingIdsInRange(checkIn: Date, checkOut: Date) {
    return BookingModel.distinct('listing', {
      status: 'confirmed',
      checkIn: { $lt: checkOut },
      checkOut: { $gt: checkIn },
    });
  },

  findUpcomingConfirmedRanges(listingId: string, fromDate: Date, toDate: Date) {
    return BookingModel.find({
      listing: listingId,
      status: 'confirmed',
      checkOut: { $gt: fromDate },
      checkIn: { $lt: toDate },
    })
      .select('checkIn checkOut')
      .sort({ checkIn: 1 })
      .lean();
  },

  async findPaginated(
    filter: Record<string, unknown>,
    page: number,
    limit: number
  ) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      BookingModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('listing', 'slug title city images pricePerNight owner')
        .populate('guest', 'name email')
        .populate('host', 'name')
        .lean(),
      BookingModel.countDocuments(filter),
    ]);
    return { items, total };
  },
};
