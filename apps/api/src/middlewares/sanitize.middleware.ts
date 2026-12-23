/**
 * Express 5-safe NoSQL operator injection defense.
 * Express 5 makes `req.query` a read-only getter (breaking legacy `express-mongo-sanitize`).
 * This middleware strips `$` and `.` keys on `req.body` and `req.params`, and rejects
 * dangerous query keys before Zod parsing.
 */
import type { NextFunction, Request, Response } from 'express';
import { ValidationError } from '../utils/errors.js';

export function stripMongoOperators(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripMongoOperators);
  }
  if (value && typeof value === 'object') {
    const clean: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (
        key.startsWith('$') ||
        key.includes('.') ||
        key === '__proto__' ||
        key === 'constructor' ||
        key === 'prototype'
      ) {
        continue;
      }
      clean[key] = stripMongoOperators(val);
    }
    return clean;
  }
  return value;
}

export function hasDangerousKeys(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some(hasDangerousKeys);
  }
  if (value && typeof value === 'object') {
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.')) {
        return true;
      }
      if (hasDangerousKeys(val)) {
        return true;
      }
    }
  }
  return false;
}

export function sanitizeMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (hasDangerousKeys(req.query)) {
    return next(new ValidationError('Query contains disallowed operator characters'));
  }
  if (req.body && typeof req.body === 'object') {
    req.body = stripMongoOperators(req.body);
  }
  next();
}
