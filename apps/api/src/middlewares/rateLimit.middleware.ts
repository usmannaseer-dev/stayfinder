/**
 * Serverless-safe MongoDB TTL atomic rate limiter.
 * Applied strictly to high-risk/costly routes (auth, writes, geocode, AI) rather than
 * public read endpoints to stay well within MongoDB Atlas M0's 100 ops/sec cap.
 */
import type { NextFunction, Request, Response } from 'express';
import { logger } from '../config/logger.js';
import { RateLimitBucketModel } from '../models/RateLimitBucket.model.js';
import { RateLimitError } from '../utils/errors.js';
import { hashIp } from '../utils/tokens.js';

export interface RateLimitConfig {
  tier: string;
  maxRequests: number;
  windowSeconds: number;
  scope?: 'ip' | 'user' | 'ip_and_email';
  failClosed?: boolean;
}

export async function incrementBucket(
  key: string,
  windowSeconds: number,
  extraTokens = 0
): Promise<{ count: number; tokens: number }> {
  const expiresAt = new Date(Date.now() + (windowSeconds + 60) * 1000);
  const doc = await RateLimitBucketModel.findOneAndUpdate(
    { key },
    {
      $inc: { count: 1, tokens: extraTokens },
      $setOnInsert: { expiresAt },
    },
    { upsert: true, returnDocument: 'after' }
  ).lean();
  return { count: doc?.count ?? 1, tokens: doc?.tokens ?? extraTokens };
}

export function createRateLimiter(config: RateLimitConfig) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const ipHashed = hashIp(ip);
      let scopeKey = ipHashed;

      if (config.scope === 'user' && req.auth?.userId) {
        scopeKey = req.auth.userId;
      } else if (config.scope === 'ip_and_email') {
        const email =
          typeof req.body?.email === 'string'
            ? req.body.email.trim().toLowerCase()
            : 'anon';
        scopeKey = `${ipHashed}:${email}`;
      }

      const windowBucket = Math.floor(Date.now() / (config.windowSeconds * 1000));
      const key = `rl:${config.tier}:${scopeKey}:${windowBucket}`;

      const { count } = await incrementBucket(key, config.windowSeconds);
      const remaining = Math.max(0, config.maxRequests - count);
      res.setHeader('X-RateLimit-Limit', String(config.maxRequests));
      res.setHeader('X-RateLimit-Remaining', String(remaining));

      if (count > config.maxRequests) {
        const retryAfter = config.windowSeconds;
        res.setHeader('Retry-After', String(retryAfter));
        return next(new RateLimitError('Too many requests. Please slow down.', retryAfter));
      }

      next();
    } catch (err) {
      logger.warn({ err, tier: config.tier }, 'Rate limiter check failed');
      if (config.failClosed) {
        return next(
          new RateLimitError('Rate limit verification temporarily unavailable', 60)
        );
      }
      next();
    }
  };
}

export const authStrictLimiter = createRateLimiter({
  tier: 'auth_strict',
  maxRequests: process.env.NODE_ENV === 'test' ? 100 : 12,
  windowSeconds: 15 * 60,
  scope: 'ip_and_email',
  failClosed: true,
});

export const authRegisterLimiter = createRateLimiter({
  tier: 'auth_register',
  maxRequests: process.env.NODE_ENV === 'test' ? 100 : 8,
  windowSeconds: 60 * 60,
  scope: 'ip',
  failClosed: true,
});

export const authRefreshLimiter = createRateLimiter({
  tier: 'auth_refresh',
  maxRequests: process.env.NODE_ENV === 'test' ? 200 : 30,
  windowSeconds: 15 * 60,
  scope: 'ip',
});

export const writeStandardLimiter = createRateLimiter({
  tier: 'write_std',
  maxRequests: process.env.NODE_ENV === 'test' ? 200 : 40,
  windowSeconds: 15 * 60,
  scope: 'user',
});

export const geocodeLimiter = createRateLimiter({
  tier: 'geocode',
  maxRequests: process.env.NODE_ENV === 'test' ? 50 : 10,
  windowSeconds: 15 * 60,
  scope: 'user',
});

export const aiBurstLimiter = createRateLimiter({
  tier: 'ai_burst',
  maxRequests: process.env.NODE_ENV === 'test' ? 100 : 8,
  windowSeconds: 60,
  scope: 'user',
  failClosed: true,
});

export const contactLimiter = createRateLimiter({
  tier: 'contact_submit',
  maxRequests: process.env.NODE_ENV === 'test' ? 100 : 5,
  windowSeconds: 15 * 60,
  scope: 'ip',
  failClosed: true,
});
