import { Router } from 'express';
import {
  aiChatRequestSchema,
  aiCreateSessionSchema,
  aiFeedbackRequestSchema,
  aiListingDraftRequestSchema,
  aiModerateRequestSchema,
  objectIdSchema,
} from '@stayfinder/shared';
import { z } from 'zod';
import { aiController } from '../controllers/ai.controller.js';
import {
  authenticate,
  optionalAuthenticate,
  requireRole,
} from '../middlewares/auth.middleware.js';
import {
  aiBurstLimiter,
  writeStandardLimiter,
} from '../middlewares/rateLimit.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';

export const aiRouter = Router();

// Public suggested questions for StayFinder AI Concierge
aiRouter.get('/suggested-questions', aiController.suggestedQuestions);

// Unified AI Chat: `concierge` supports both public visitors (IP-throttled, public data only)
// and authenticated users (own bookings/favorites/listings); AI Lab agents require auth.
aiRouter.post(
  '/chat',
  optionalAuthenticate,
  aiBurstLimiter,
  validateRequest({ body: aiChatRequestSchema }),
  aiController.chat
);

// Conversation session management (scoped strictly by authenticated user OR httpOnly anon cookie)
aiRouter.post(
  '/sessions',
  optionalAuthenticate,
  writeStandardLimiter,
  validateRequest({ body: aiCreateSessionSchema }),
  aiController.createSession
);
aiRouter.get('/sessions', optionalAuthenticate, aiController.listSessions);
aiRouter.get(
  '/sessions/:id',
  optionalAuthenticate,
  validateRequest({ params: z.object({ id: objectIdSchema }) }),
  aiController.getSession
);
aiRouter.delete(
  '/sessions/:id',
  optionalAuthenticate,
  writeStandardLimiter,
  validateRequest({ params: z.object({ id: objectIdSchema }) }),
  aiController.deleteSession
);

// Strictly authenticated endpoints
aiRouter.post(
  '/listing-draft',
  authenticate,
  aiBurstLimiter,
  validateRequest({ body: aiListingDraftRequestSchema }),
  aiController.listingDraft
);
aiRouter.post(
  '/moderate',
  authenticate,
  requireRole('admin'),
  aiBurstLimiter,
  validateRequest({ body: aiModerateRequestSchema }),
  aiController.moderate
);
aiRouter.post(
  '/feedback',
  authenticate,
  writeStandardLimiter,
  validateRequest({ body: aiFeedbackRequestSchema }),
  aiController.feedback
);
aiRouter.get('/usage', authenticate, aiController.usage);
aiRouter.get(
  '/diagnostics',
  authenticate,
  requireRole('admin'),
  aiController.diagnostics
);
