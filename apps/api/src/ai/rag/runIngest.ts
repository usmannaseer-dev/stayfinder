import { connectDatabase, disconnectDatabase } from '../../config/db.js';
import { logger } from '../../config/logger.js';
import { ragService } from './rag.service.js';

async function main() {
  await connectDatabase();
  const result = await ragService.ingestKnowledgeCorpus();
  logger.info(result, 'RAG knowledge corpus ingestion complete');
  await disconnectDatabase();
}

main().catch((err) => {
  logger.error({ err }, 'RAG ingestion failed');
  process.exit(1);
});
