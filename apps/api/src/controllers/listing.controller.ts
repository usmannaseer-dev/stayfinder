import type { Request, Response } from 'express';
import type { ListingStatus } from '@stayfinder/shared';
import { listingService, type SearchListingsParams } from '../services/listing.service.js';

export const listingController = {
  async listPublic(req: Request, res: Response) {
    const query = req.validated!.query as SearchListingsParams;
    const result = await listingService.searchApproved(query);
    res.status(200).json({
      data: result.items,
      meta: result.meta,
      requestId: req.requestId,
    });
  },

  async listMine(req: Request, res: Response) {
    const query = (req.validated?.query || {}) as {
      status?: ListingStatus;
      page?: number;
      limit?: number;
    };
    const result = await listingService.listByOwner(
      req.auth!.userId,
      query.status,
      query.page ?? 1,
      query.limit ?? 12
    );
    res.status(200).json({
      data: result.items,
      meta: result.meta,
      requestId: req.requestId,
    });
  },

  async getOne(req: Request, res: Response) {
    const idOrSlug = String(req.params.id);
    const listing = await listingService.getByIdOrSlug(idOrSlug, req.auth);
    res.status(200).json({ data: listing, requestId: req.requestId });
  },

  async create(req: Request, res: Response) {
    const body = req.validated!.body as Parameters<typeof listingService.createListing>[1];
    const created = await listingService.createListing(req.auth!.userId, body);
    res.status(201).json({ data: created, requestId: req.requestId });
  },

  async update(req: Request, res: Response) {
    const id = String(req.params.id);
    const body = req.validated!.body as Parameters<typeof listingService.updateListing>[2];
    const updated = await listingService.updateListing(id, req.auth!, body);
    res.status(200).json({ data: updated, requestId: req.requestId });
  },

  async remove(req: Request, res: Response) {
    const id = String(req.params.id);
    const archived = await listingService.archiveListing(id, req.auth!);
    res.status(200).json({ data: archived, requestId: req.requestId });
  },
};
