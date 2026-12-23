import { Router } from 'express';
import {
  adminBlockUserSchema,
  adminListingQuerySchema,
  adminRejectListingSchema,
  adminUserQuerySchema,
  objectIdSchema,
} from '@stayfinder/shared';
import { z } from 'zod';
import { adminController } from '../controllers/admin.controller.js';
import { authenticate, requireRole } from '../middlewares/auth.middleware.js';
import { writeStandardLimiter } from '../middlewares/rateLimit.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole('admin'));

adminRouter.get('/stats', adminController.stats);
adminRouter.get(
  '/users',
  validateRequest({ query: adminUserQuerySchema }),
  adminController.listUsers
);
adminRouter.patch(
  '/users/:id/block',
  writeStandardLimiter,
  validateRequest({
    params: z.object({ id: objectIdSchema }),
    body: adminBlockUserSchema,
  }),
  adminController.blockUser
);
adminRouter.get(
  '/listings',
  validateRequest({ query: adminListingQuerySchema }),
  adminController.listListings
);
adminRouter.patch(
  '/listings/:id/approve',
  writeStandardLimiter,
  validateRequest({ params: z.object({ id: objectIdSchema }) }),
  adminController.approveListing
);
adminRouter.patch(
  '/listings/:id/reject',
  writeStandardLimiter,
  validateRequest({
    params: z.object({ id: objectIdSchema }),
    body: adminRejectListingSchema,
  }),
  adminController.rejectListing
);
adminRouter.get('/bookings', adminController.listBookings);
adminRouter.get('/audit-logs', adminController.listAuditLogs);
