import { Router } from 'express';
import {
  bookingDecisionSchema,
  bookingListQuerySchema,
  createBookingSchema,
  objectIdSchema,
} from '@stayfinder/shared';
import { z } from 'zod';
import { bookingController } from '../controllers/booking.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import { writeStandardLimiter } from '../middlewares/rateLimit.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';

export const bookingRouter = Router();

bookingRouter.use(authenticate);

bookingRouter.post(
  '/',
  writeStandardLimiter,
  validateRequest({ body: createBookingSchema }),
  bookingController.create
);
bookingRouter.get(
  '/mine',
  validateRequest({ query: bookingListQuerySchema }),
  bookingController.listMine
);
bookingRouter.get(
  '/:id',
  validateRequest({ params: z.object({ id: objectIdSchema }) }),
  bookingController.getOne
);
bookingRouter.post(
  '/:id/confirm',
  writeStandardLimiter,
  validateRequest({
    params: z.object({ id: objectIdSchema }),
    body: bookingDecisionSchema.optional().default({ note: '' }),
  }),
  bookingController.confirm
);
bookingRouter.post(
  '/:id/decline',
  writeStandardLimiter,
  validateRequest({
    params: z.object({ id: objectIdSchema }),
    body: bookingDecisionSchema.optional().default({ note: '' }),
  }),
  bookingController.decline
);
bookingRouter.post(
  '/:id/cancel',
  writeStandardLimiter,
  validateRequest({
    params: z.object({ id: objectIdSchema }),
    body: bookingDecisionSchema.optional().default({ note: '' }),
  }),
  bookingController.cancel
);
bookingRouter.post(
  '/:id/complete',
  writeStandardLimiter,
  validateRequest({ params: z.object({ id: objectIdSchema }) }),
  bookingController.complete
);
