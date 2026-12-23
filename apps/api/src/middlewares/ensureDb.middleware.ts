/**
 * Ensures MongoDB is connected on warm/cold serverless invocations while letting
 * /api/v1/health/live succeed without a database connection.
 */
import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { connectDatabase } from '../config/db.js';
import { AppError } from '../utils/errors.js';

export async function ensureDbMiddleware(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  if (req.path === '/health/live' || req.path === '/api/v1/health/live') {
    return next();
  }
  if (mongoose.connection.readyState === 1) {
    return next();
  }
  try {
    await connectDatabase();
    next();
  } catch {
    next(
      new AppError(
        'DATABASE_UNAVAILABLE',
        503,
        'Database is temporarily unavailable. If using MongoDB Atlas Free, verify the cluster is active.'
      )
    );
  }
}
