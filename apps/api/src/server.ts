/**
 * Local standalone development listener.
 * On Vercel serverless deployments, `src/app.ts` is imported directly without calling `app.listen()`.
 */
import app from './app.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { getEnv } from './config/env.js';
import { logger } from './config/logger.js';

async function bootstrap() {
  const env = getEnv();
  if (env.MONGODB_URI) {
    try {
      await connectDatabase();
    } catch (err) {
      logger.warn({ err }, 'Starting API without initial MongoDB connection; /health/ready will report 503');
    }
  } else {
    logger.warn('MONGODB_URI not set; /health/live will pass while DB-backed routes return 503');
  }

  const server = app.listen(env.PORT, () => {
    logger.info({ port: env.PORT, env: env.NODE_ENV }, 'StayFinder API listening');
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
}

void bootstrap();
