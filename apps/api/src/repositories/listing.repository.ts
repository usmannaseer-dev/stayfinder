import mongoose, { type ClientSession } from 'mongoose';
import { ListingModel, type IListing } from '../models/Listing.model.js';

export const listingRepository = {
  findById(id: string) {
    if (!mongoose.isValidObjectId(id)) return Promise.resolve(null);
    return ListingModel.findById(id)
      .populate('owner', 'name avatar createdAt')
      .lean();
  },

  findByIdRaw(id: string) {
    if (!mongoose.isValidObjectId(id)) return Promise.resolve(null);
    return ListingModel.findById(id).lean();
  },

  findBySlug(slug: string) {
    return ListingModel.findOne({ slug: slug.toLowerCase() })
      .populate('owner', 'name avatar createdAt')
      .lean();
  },

  async findByIdOrSlug(idOrSlug: string) {
    if (mongoose.isValidObjectId(idOrSlug)) {
      const byId = await this.findById(idOrSlug);
      if (byId) return byId;
    }
    return this.findBySlug(idOrSlug);
  },

  async findPaginated(
    filter: Record<string, unknown>,
    sort: Record<string, 1 | -1>,
    page: number,
    limit: number
  ) {
    const skip = (page - 1) * limit;
    const [items, total] = await Promise.all([
      ListingModel.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .select('-embedding -description')
        .lean(),
      ListingModel.countDocuments(filter),
    ]);
    return { items, total };
  },

  create(data: Partial<IListing>) {
    return ListingModel.create(data);
  },

  updateById(id: string, update: Record<string, unknown>, session?: ClientSession) {
    return ListingModel.findByIdAndUpdate(id, update, { returnDocument: 'after', session })
      .populate('owner', 'name avatar createdAt')
      .lean();
  },

  incrementBookingVersion(listingId: string, session: ClientSession) {
    return ListingModel.findOneAndUpdate(
      { _id: listingId, status: 'approved' },
      { $inc: { bookingVersion: 1 } },
      { returnDocument: 'after', session }
    );
  },

  incrementBookingVersionAnyStatus(listingId: string, session: ClientSession) {
    return ListingModel.findByIdAndUpdate(
      listingId,
      { $inc: { bookingVersion: 1 } },
      { returnDocument: 'after', session }
    );
  },
};
