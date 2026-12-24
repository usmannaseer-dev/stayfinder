/**
 * Authentication and RBAC middleware.
 * Verifies httpOnly `sf_access` JWT cookie and checks live `isBlocked` status on
 * mutations and admin routes so blocked accounts are cut off immediately.
 */
import type { NextFunction, Request, Response } from 'express';
import type { UserRole } from '@stayfinder/shared';
import { UserModel } from '../models/User.model.js';
import { ForbiddenError, UnauthorizedError } from '../utils/errors.js';
import {
  ACCESS_COOKIE_NAME,
  applyNoStoreAuthHeaders,
  verifyAccessToken,
} from '../utils/tokens.js';

export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const token = req.cookies?.[ACCESS_COOKIE_NAME];
  if (!token || typeof token !== 'string') {
    return next();
  }
  try {
    const payload = verifyAccessToken(token);
    const user = await UserModel.findById(payload.sub)
      .select('_id role isBlocked')
      .lean();
    if (user && !user.isBlocked) {
      req.auth = { userId: user._id.toString(), role: user.role };
    }
  } catch {
    // Ignore expired/invalid token on optional public routes
  }
  next();
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  applyNoStoreAuthHeaders(res);
  const token = req.cookies?.[ACCESS_COOKIE_NAME];
  if (!token || typeof token !== 'string') {
    return next(new UnauthorizedError('Please sign in to continue'));
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch {
    return next(new UnauthorizedError('Session expired or invalid', 'TOKEN_INVALID'));
  }

  // Live DB check ensures blocked users or role changes take effect immediately
  const user = await UserModel.findById(payload.sub)
    .select('_id role isBlocked')
    .lean();

  if (!user) {
    return next(new UnauthorizedError('Account not found'));
  }
  if (user.isBlocked) {
    return next(new ForbiddenError('Your account has been suspended', 'ACCOUNT_BLOCKED'));
  }

  req.auth = {
    userId: user._id.toString(),
    role: user.role,
  };
  next();
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.auth) {
      return next(new UnauthorizedError());
    }
    if (!roles.includes(req.auth.role)) {
      return next(new ForbiddenError('Administrator privileges required'));
    }
    next();
  };
}
