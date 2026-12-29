import { Router } from 'express';
import { geocodeRequestSchema } from '@stayfinder/shared';
import { z } from 'zod';
import { utilityController } from '../controllers/utility.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import {
  geocodeLimiter,
  writeStandardLimiter,
} from '../middlewares/rateLimit.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';
import { adminRouter } from './admin.routes.js';
import { aiRouter } from './ai.routes.js';
import { authRouter } from './auth.routes.js';
import { bookingRouter } from './booking.routes.js';
import { contactRouter } from './contact.routes.js';
import { healthRouter } from './health.routes.js';
import { listingRouter } from './listing.routes.js';
import { favoriteRouter, reviewRouter } from './social.routes.js';

export const apiV1Router = Router();

apiV1Router.use('/health', healthRouter);
apiV1Router.use('/auth', authRouter);
apiV1Router.use('/listings', listingRouter);
apiV1Router.use('/bookings', bookingRouter);
apiV1Router.use('/reviews', reviewRouter);
apiV1Router.use('/favorites', favoriteRouter);
apiV1Router.use('/admin', adminRouter);
apiV1Router.use('/ai', aiRouter);
apiV1Router.use('/contact', contactRouter);

apiV1Router.post(
  '/geocode',
  authenticate,
  geocodeLimiter,
  validateRequest({ body: geocodeRequestSchema }),
  utilityController.geocode
);

apiV1Router.post(
  '/uploads/signature',
  authenticate,
  writeStandardLimiter,
  validateRequest({
    body: z
      .object({
        mimeType: z.string().min(3).max(60),
        fileSize: z.number().int().positive(),
      })
      .strict(),
  }),
  utilityController.uploadSignature
);
