import { Router } from 'express';
import { objectIdSchema } from '@stayfinder/shared';
import { z } from 'zod';
import { favoriteController } from '../controllers/favorite.controller.js';
import { reviewController } from '../controllers/review.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { writeStandardLimiter } from '../middlewares/rateLimit.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';

export const reviewRouter = Router();
reviewRouter.delete(
  '/:id',
  authenticate,
  writeStandardLimiter,
  validateRequest({ params: z.object({ id: objectIdSchema }) }),
  reviewController.remove
);

export const favoriteRouter = Router();
favoriteRouter.use(authenticate);
favoriteRouter.get('/', favoriteController.list);
favoriteRouter.post(
  '/:listingId',
  writeStandardLimiter,
  validateRequest({ params: z.object({ listingId: objectIdSchema }) }),
  favoriteController.add
);
favoriteRouter.delete(
  '/:listingId',
  writeStandardLimiter,
  validateRequest({ params: z.object({ listingId: objectIdSchema }) }),
  favoriteController.remove
);
