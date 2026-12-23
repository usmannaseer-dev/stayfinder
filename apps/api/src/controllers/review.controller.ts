import type { Request, Response } from 'express';
import { reviewService } from '../services/review.service.js';

export const reviewController = {
  async listForListing(req: Request, res: Response) {
    const page = Number(req.query.page || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 12)));
    const result = await reviewService.listByListing(
      String(req.params.id),
      Number.isFinite(page) && page >= 1 ? page : 1,
      Number.isFinite(limit) ? limit : 12
    );
    res.status(200).json({
      data: result.items,
      meta: result.meta,
      requestId: req.requestId,
    });
  },

  async create(req: Request, res: Response) {
    const body = req.validated!.body as { rating: number; comment: string };
    const review = await reviewService.createReview(
      String(req.params.id),
      req.auth!.userId,
      body
    );
    res.status(201).json({ data: review, requestId: req.requestId });
  },

  async remove(req: Request, res: Response) {
    const result = await reviewService.deleteReview(String(req.params.id), req.auth!);
    res.status(200).json({ data: result, requestId: req.requestId });
  },
};
