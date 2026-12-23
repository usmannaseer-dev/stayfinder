import { Router } from 'express';
import {
  changePasswordSchema,
  loginSchema,
  registerSchema,
  updateProfileSchema,
} from '@stayfinder/shared';
import { authController } from '../controllers/auth.controller.js';
import { authenticate } from '../middlewares/auth.middleware.js';
import {
  authRefreshLimiter,
  authRegisterLimiter,
  authStrictLimiter,
  writeStandardLimiter,
} from '../middlewares/rateLimit.middleware.js';
import { validateRequest } from '../middlewares/validate.middleware.js';

export const authRouter = Router();

authRouter.post(
  '/register',
  authRegisterLimiter,
  validateRequest({ body: registerSchema }),
  authController.register
);
authRouter.post(
  '/login',
  authStrictLimiter,
  validateRequest({ body: loginSchema }),
  authController.login
);
authRouter.post('/refresh', authRefreshLimiter, authController.refresh);
authRouter.post('/logout', authRefreshLimiter, authController.logout);
authRouter.get('/me', authenticate, authController.me);
authRouter.patch(
  '/me',
  authenticate,
  writeStandardLimiter,
  validateRequest({ body: updateProfileSchema }),
  authController.updateMe
);
authRouter.post(
  '/change-password',
  authenticate,
  authStrictLimiter,
  validateRequest({ body: changePasswordSchema }),
  authController.changePassword
);
