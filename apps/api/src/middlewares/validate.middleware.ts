/**
 * Zod 4 request validation middleware attaching strongly typed results to `req.validated`.
 */
import type { NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import { ValidationError } from '../utils/errors.js';

interface ValidationSchemas {
  body?: z.ZodTypeAny;
  query?: z.ZodTypeAny;
  params?: z.ZodTypeAny;
}

export function validateRequest(schemas: ValidationSchemas) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const validated: Record<string, unknown> = {};

    if (schemas.params) {
      const parsed = schemas.params.safeParse(req.params);
      if (!parsed.success) {
        return next(
          new ValidationError('Invalid route parameters', {
            fields: z.flattenError(parsed.error).fieldErrors,
          })
        );
      }
      validated.params = parsed.data;
    }

    if (schemas.query) {
      const parsed = schemas.query.safeParse(req.query);
      if (!parsed.success) {
        return next(
          new ValidationError('Invalid query parameters', {
            fields: z.flattenError(parsed.error).fieldErrors,
          })
        );
      }
      validated.query = parsed.data;
    }

    if (schemas.body) {
      const parsed = schemas.body.safeParse(req.body);
      if (!parsed.success) {
        return next(
          new ValidationError('Invalid request body', {
            fields: z.flattenError(parsed.error).fieldErrors,
          })
        );
      }
      validated.body = parsed.data;
    }

    req.validated = validated;
    next();
  };
}
