import type { Request, Response } from 'express';
import { pingDatabase } from '../config/db.js';
import { getEnv } from '../config/env.js';

export const healthController = {
  live(req: Request, res: Response) {
    res.status(200).json({
      data: {
        status: 'ok',
        service: 'stayfinder-api',
        env: getEnv().NODE_ENV,
        timestamp: new Date().toISOString(),
      },
      requestId: req.requestId,
    });
  },

  async ready(req: Request, res: Response) {
    try {
      const dbOk = await pingDatabase();
      if (!dbOk) {
        res.status(503).json({
          error: {
            code: 'DATABASE_UNAVAILABLE',
            message: 'MongoDB connection is not ready',
            requestId: req.requestId,
          },
        });
        return;
      }
      res.status(200).json({
        data: {
          status: 'ready',
          database: 'connected',
          timestamp: new Date().toISOString(),
        },
        requestId: req.requestId,
      });
    } catch {
      res.status(503).json({
        error: {
          code: 'DATABASE_UNAVAILABLE',
          message: 'MongoDB ping failed',
          requestId: req.requestId,
        },
      });
    }
  },
};
