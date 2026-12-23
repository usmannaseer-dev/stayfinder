import type { Request, Response } from 'express';
import { favoriteService } from '../services/favorite.service.js';

export const favoriteController = {
  async list(req: Request, res: Response) {
    const page = Number(req.query.page || 1);
    const limit = Math.min(50, Math.max(1, Number(req.query.limit || 12)));
    const [result, ids] = await Promise.all([
      favoriteService.listByUser(
        req.auth!.userId,
        Number.isFinite(page) && page >= 1 ? page : 1,
        Number.isFinite(limit) ? limit : 12
      ),
      favoriteService.listIds(req.auth!.userId),
    ]);
    res.status(200).json({
      data: result.items,
      meta: { ...result.meta, favoriteIds: ids },
      requestId: req.requestId,
    });
  },

  async add(req: Request, res: Response) {
    const result = await favoriteService.addFavorite(
      req.auth!.userId,
      String(req.params.listingId)
    );
    res
      .status(result.created ? 201 : 200)
      .json({ data: result, requestId: req.requestId });
  },

  async remove(req: Request, res: Response) {
    await favoriteService.removeFavorite(
      req.auth!.userId,
      String(req.params.listingId)
    );
    res.status(204).send();
  },
};
