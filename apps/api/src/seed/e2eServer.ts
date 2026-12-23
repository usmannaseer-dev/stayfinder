/**
 * Self-contained local E2E backend runner backed by MongoMemoryReplSet (MongoDB 7.0 replica set).
 * Bootstraps admin, seeds all 50 Pakistan demo stays, ingests the 7-doc RAG corpus,
 * and serves the real Express 5 API on port 4000 without requiring external Atlas credentials.
 */
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { ragService } from '../ai/rag/rag.service.js';
import { createApp } from '../app.js';
import { resetEnvCacheForTests } from '../config/env.js';
import { BookingModel } from '../models/Booking.model.js';
import { ListingModel } from '../models/Listing.model.js';
import { UserModel } from '../models/User.model.js';
import { bootstrapAdminUser, seedFiftyListings } from './seedListings.js';

async function start() {
  process.env.NODE_ENV = 'development';
  process.env.PORT = process.env.PORT || '4000';
  process.env.CLIENT_URL = 'http://localhost:3000';
  process.env.API_URL = 'http://localhost:4000';
  process.env.LLM_PROVIDER = 'mock';
  process.env.EMBEDDING_PROVIDER = 'mock';
  process.env.ATLAS_VECTOR_SEARCH_ENABLED = 'false';
  process.env.ADMIN_EMAIL = 'admin@stayfinder.local';
  process.env.ADMIN_PASSWORD = 'AdminPassword123!';
  resetEnvCacheForTests();

  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  const uri = replSet.getUri('stayfinder_e2e');
  process.env.MONGODB_URI = uri;
  resetEnvCacheForTests();

  await mongoose.connect(uri);
  await Promise.all([
    UserModel.syncIndexes(),
    ListingModel.syncIndexes(),
    BookingModel.syncIndexes(),
  ]);

  await bootstrapAdminUser(true);
  await seedFiftyListings();
  await ragService.ingestKnowledgeCorpus();

  const app = createApp();
  const port = Number(process.env.PORT);
  const server = app.listen(port, () => {
    console.log(`E2E_API_READY http://localhost:${port}`);
  });

  const cleanup = async () => {
    server.close(async () => {
      await mongoose.disconnect();
      await replSet.stop();
      process.exit(0);
    });
  };
  process.on('SIGINT', () => void cleanup());
  process.on('SIGTERM', () => void cleanup());
}

start().catch((err) => {
  console.error('E2E API startup failed:', err);
  process.exit(1);
});
