/**
 * Serverless-safe Mongoose 9 connection cache across warm Vercel Fluid Compute invocations.
 * Uses conservative pool sizing to respect MongoDB Atlas M0's 500-connection cluster cap.
 */
import mongoose from 'mongoose';
import { getEnv } from './env.js';
import { logger } from './logger.js';

interface MongooseGlobalCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var __stayfinderMongooseCache: MongooseGlobalCache | undefined;
}

const cache: MongooseGlobalCache = globalThis.__stayfinderMongooseCache ?? {
  conn: null,
  promise: null,
};
globalThis.__stayfinderMongooseCache = cache;

mongoose.set('strictQuery', true);

export async function connectDatabase(overrideUri?: string): Promise<typeof mongoose> {
  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  const uri = overrideUri || getEnv().MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI is not configured');
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(uri, {
        maxPoolSize: 5,
        minPoolSize: 0,
        maxIdleTimeMS: 60_000,
        serverSelectionTimeoutMS: 5_000,
        socketTimeoutMS: 30_000,
        bufferCommands: false,
      })
      .then((m) => {
        logger.info({ dbName: m.connection.name }, 'Connected to MongoDB');
        cache.conn = m;
        return m;
      })
      .catch((err) => {
        cache.promise = null;
        cache.conn = null;
        logger.error({ err }, 'MongoDB connection failed');
        throw err;
      });
  }

  return cache.promise;
}

export async function disconnectDatabase(): Promise<void> {
  cache.promise = null;
  cache.conn = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export async function pingDatabase(): Promise<boolean> {
  if (mongoose.connection.readyState !== 1 || !mongoose.connection.db) {
    return false;
  }
  await mongoose.connection.db.admin().ping();
  return true;
}
