import { Router } from 'express';
import { contactMessageSchema } from '@stayfinder/shared';
import { contactController } from '../controllers/contact.controller.js';
import {
  authenticate,
  optionalAuthenticate,
  requireRole,
} from '../middlewares/auth.middleware.js';
import { contactLimiter } from '../middlewares/rateLimit.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';

export const contactRouter = Router();

contactRouter.post(
  '/',
  optionalAuthenticate,
  contactLimiter,
  validateRequest({ body: contactMessageSchema }),
  contactController.submit
);

contactRouter.get(
  '/',
  authenticate,
  requireRole('admin'),
  contactController.listAdmin
);
