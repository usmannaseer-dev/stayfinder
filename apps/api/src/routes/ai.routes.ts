import { Router } from 'express';
import {
  aiChatRequestSchema,
  aiFeedbackRequestSchema,
  aiListingDraftRequestSchema,
  aiModerateRequestSchema,
  objectIdSchema,
} from '@stayfinder/shared';
import { z } from 'zod';
import { aiController } from '../controllers/ai.controller.js';
import { authenticate, requireRole } from '../middlewares/auth.middleware.js';
import {
  aiBurstLimiter,
  writeStandardLimiter,
} from '../middlewares/rateLimit.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';

export const aiRouter = Router();

aiRouter.use(authenticate);

aiRouter.post(
  '/chat',
  aiBurstLimiter,
  validateRequest({ body: aiChatRequestSchema }),
  aiController.chat
);
aiRouter.post(
  '/listing-draft',
  aiBurstLimiter,
  validateRequest({ body: aiListingDraftRequestSchema }),
  aiController.listingDraft
);
aiRouter.post(
  '/moderate',
  requireRole('admin'),
  aiBurstLimiter,
  validateRequest({ body: aiModerateRequestSchema }),
  aiController.moderate
);
aiRouter.post(
  '/feedback',
  writeStandardLimiter,
  validateRequest({ body: aiFeedbackRequestSchema }),
  aiController.feedback
);
aiRouter.get('/usage', aiController.usage);
aiRouter.get('/sessions', aiController.listSessions);
aiRouter.delete(
  '/sessions/:id',
  writeStandardLimiter,
  validateRequest({ params: z.object({ id: objectIdSchema }) }),
  aiController.deleteSession
);
