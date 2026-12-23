import { Router } from 'express';
import {
  createListingSchema,
  createReviewSchema,
  listingQuerySchema,
  objectIdSchema,
  updateListingSchema,
} from '@stayfinder/shared';
import { z } from 'zod';
import { listingController } from '../controllers/listing.controller.js';
import { reviewController } from '../controllers/review.controller.js';
import {
  authenticate,
  optionalAuthenticate,
} from '../middlewares/auth.middleware.js';
import { writeStandardLimiter } from '../middlewares/rateLimit.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';

export const listingRouter = Router();

listingRouter.get(
  '/',
  validateRequest({ query: listingQuerySchema }),
  listingController.listPublic
);
listingRouter.get('/mine', authenticate, listingController.listMine);
listingRouter.get('/:id', optionalAuthenticate, listingController.getOne);
listingRouter.post(
  '/',
  authenticate,
  writeStandardLimiter,
  validateRequest({ body: createListingSchema }),
  listingController.create
);
listingRouter.patch(
  '/:id',
  authenticate,
  writeStandardLimiter,
  validateRequest({
    params: z.object({ id: objectIdSchema }),
    body: updateListingSchema,
  }),
  listingController.update
);
listingRouter.delete(
  '/:id',
  authenticate,
  writeStandardLimiter,
  validateRequest({ params: z.object({ id: objectIdSchema }) }),
  listingController.remove
);

// Reviews scoped to listing
listingRouter.get(
  '/:id/reviews',
  validateRequest({ params: z.object({ id: objectIdSchema }) }),
  reviewController.listForListing
);
listingRouter.post(
  '/:id/reviews',
  authenticate,
  writeStandardLimiter,
  validateRequest({
    params: z.object({ id: objectIdSchema }),
    body: createReviewSchema,
  }),
  reviewController.create
);
