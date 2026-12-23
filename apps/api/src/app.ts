/**
 * Express 5 application factory & default export for Vercel serverless Node.js runtime.
 * Does NOT call `app.listen()` so it can be imported cleanly by Vercel Functions and Supertest.
 */
import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import { getEnv } from './config/env.js';
import { ensureDbMiddleware } from './middlewares/ensureDb.middleware.js';
import {
  globalErrorHandler,
  notFoundMiddleware,
} from './middlewares/error.middleware.js';
import { originCsrfMiddleware } from './middlewares/originCsrf.middleware.js';
import { requestIdMiddleware } from './middlewares/requestId.middleware.js';
import { sanitizeMiddleware } from './middlewares/sanitize.middleware.js';
import { apiV1Router } from './routes/index.js';

export function createApp(): Express {
  const app = express();
  const env = getEnv();

  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(requestIdMiddleware);
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'none'"],
          frameAncestors: ["'none'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
    })
  );
  const allowedOrigins = new Set<string>([
    env.CLIENT_URL,
    ...env.CLIENT_ALLOWED_ORIGINS.split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  ]);

  app.use(
    cors({
      origin(origin, cb) {
        if (!origin || allowedOrigins.has(origin)) {
          return cb(null, true);
        }
        return cb(null, false);
      },
      credentials: true,
      methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-Request-Id', 'X-Requested-With', 'Idempotency-Key'],
    })
  );
  app.use(express.json({ limit: '100kb' }));
  app.use(cookieParser());
  app.use(sanitizeMiddleware);
  app.use(ensureDbMiddleware);
  app.use(originCsrfMiddleware);

  app.use('/api/v1', apiV1Router);

  app.use(notFoundMiddleware);
  app.use(globalErrorHandler);

  return app;
}

const app = createApp();
export default app;
