import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { logger } from '../config/logger.js';
import { ragService } from '../ai/rag/rag.service.js';
import { bootstrapAdminUser, seedFiftyListings } from './seedListings.js';

async function main() {
  const resetAdmin = process.argv.includes('--reset-admin-password');
  await connectDatabase();

  const adminRes = await bootstrapAdminUser(resetAdmin);
  logger.info(adminRes, 'Admin account bootstrap complete');

  const seedRes = await seedFiftyListings();
  logger.info(seedRes, 'Idempotent 50-listing seed complete');

  const ragRes = await ragService.ingestKnowledgeCorpus();
  logger.info(ragRes, 'RAG knowledge corpus ingested');

  await disconnectDatabase();
}

main().catch((err) => {
  logger.error({ err }, 'Seed execution failed');
  process.exit(1);
});
