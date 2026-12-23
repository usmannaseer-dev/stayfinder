/**
 * Origin / Referer CSRF protection for cookie-authenticated state-changing requests.
 * Same-origin Next.js rewrites reduce browser CORS friction, but server-side Origin
 * validation remains mandatory to block cross-site form/fetch CSRF attacks.
 */
import type { NextFunction, Request, Response } from 'express';
import { getEnv } from '../config/env.js';
import { ForbiddenError } from '../utils/errors.js';
import { ACCESS_COOKIE_NAME, REFRESH_COOKIE_NAME } from '../utils/tokens.js';

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function extractOrigin(urlStr: string): string | null {
  try {
    return new URL(urlStr).origin;
  } catch {
    return null;
  }
}

export function originCsrfMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!MUTATION_METHODS.has(req.method.toUpperCase())) {
    return next();
  }

  const hasAuthCookie = Boolean(
    req.cookies?.[ACCESS_COOKIE_NAME] || req.cookies?.[REFRESH_COOKIE_NAME]
  );
  if (!hasAuthCookie) {
    return next();
  }

  const allowedOrigin = extractOrigin(getEnv().CLIENT_URL);
  const originHeader = req.header('origin');
  const refererHeader = req.header('referer');

  // Allow non-browser automated test clients that send no Origin/Referer only in test env,
  // unless they explicitly send an Origin header (which must still match).
  if (!originHeader && !refererHeader) {
    if (getEnv().NODE_ENV === 'test') {
      return next();
    }
    return next(
      new ForbiddenError('Missing Origin header on authenticated request', 'CSRF_REJECTED')
    );
  }

  const candidate = originHeader
    ? extractOrigin(originHeader)
    : refererHeader
      ? extractOrigin(refererHeader)
      : null;

  if (!candidate || candidate !== allowedOrigin) {
    return next(
      new ForbiddenError('Invalid request origin', 'CSRF_REJECTED')
    );
  }

  next();
}
