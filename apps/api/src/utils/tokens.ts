/**
 * Access JWT + Opaque 256-bit Refresh Token helpers and proxy-safe cookie utilities.
 * Cookies intentionally omit `Domain=` (host-only) and responses set `Cache-Control: private, no-store`
 * so Vercel Edge never caches `Set-Cookie` across same-origin Next.js rewrites.
 */
import crypto from 'node:crypto';
import type { CookieOptions, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRole } from '@stayfinder/shared';
import { getEnv } from '../config/env.js';

export const ACCESS_COOKIE_NAME = 'sf_access';
export const REFRESH_COOKIE_NAME = 'sf_refresh';
/**
 * Non-sensitive boolean presence hint (`1`) scoped to `path: '/'` with the 7-day refresh TTL.
 * Contains zero tokens, secrets, or PII; allows Next.js proxy and client auth bootstrap to
 * avoid unauthenticated `/auth/me` and `/auth/refresh` 401 calls for logged-out visitors.
 */
export const SESSION_HINT_COOKIE_NAME = 'sf_session';

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60; // 15 minutes
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  jti: string;
  iss: string;
  aud: string;
}

export function signAccessToken(userId: string, role: UserRole): string {
  const env = getEnv();
  return jwt.sign(
    { role, jti: crypto.randomUUID() },
    env.JWT_ACCESS_SECRET,
    {
      algorithm: 'HS256',
      subject: userId,
      issuer: 'stayfinder-api',
      audience: 'stayfinder-web',
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    }
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const env = getEnv();
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET, {
    algorithms: ['HS256'],
    issuer: 'stayfinder-api',
    audience: 'stayfinder-web',
  });
  if (typeof decoded === 'string' || !decoded.sub || !decoded.role) {
    throw new Error('Invalid access token claims');
  }
  return decoded as unknown as AccessTokenPayload;
}

export function generateOpaqueRefreshToken(): string {
  return crypto.randomBytes(32).toString('base64url');
}

export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function hashIp(ip: string): string {
  return sha256Hex(`${getEnv().RATE_LIMIT_IP_SALT}:${ip}`);
}

export function applyNoStoreAuthHeaders(res: Response): void {
  res.setHeader('Cache-Control', 'private, no-cache, no-store, max-age=0');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Vary', 'Cookie, Origin');
}

function baseCookieOptions(): CookieOptions {
  const isProd = getEnv().NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    // Omit `domain` intentionally so cookies remain host-only on stayfinder-web
  };
}

export function setAuthCookies(
  res: Response,
  accessToken: string,
  refreshToken: string
): void {
  applyNoStoreAuthHeaders(res);
  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...baseCookieOptions(),
    path: '/',
    maxAge: ACCESS_TOKEN_TTL_SECONDS * 1000,
  });
  res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
    ...baseCookieOptions(),
    path: '/api/v1/auth',
    maxAge: REFRESH_TOKEN_TTL_SECONDS * 1000,
  });
  res.cookie(SESSION_HINT_COOKIE_NAME, '1', {
    ...baseCookieOptions(),
    httpOnly: false,
    path: '/',
    maxAge: REFRESH_TOKEN_TTL_SECONDS * 1000,
  });
}

export function clearAuthCookies(res: Response): void {
  applyNoStoreAuthHeaders(res);
  res.clearCookie(ACCESS_COOKIE_NAME, {
    ...baseCookieOptions(),
    path: '/',
  });
  res.clearCookie(REFRESH_COOKIE_NAME, {
    ...baseCookieOptions(),
    path: '/api/v1/auth',
  });
  res.clearCookie(SESSION_HINT_COOKIE_NAME, {
    ...baseCookieOptions(),
    httpOnly: false,
    path: '/',
  });
}
