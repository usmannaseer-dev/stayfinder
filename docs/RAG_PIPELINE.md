# StayFinder — RAG Pipeline

1. **Corpus:** 7 versioned Markdown documents in `apps/api/src/ai/rag/corpus.ts` with explicit `visibility` (`public | admin`) and `allowedRoles`.
2. **Chunking & Hashing:** Section-aware splitting (`800` chars, `120` overlap), deterministic `chunkId` (`sourceId#000`), and SHA-256 `contentHash` skipping unchanged chunks on re-ingest (`pnpm rag:ingest`).
3. **Embeddings:** `EmbeddingProvider` (`gemini-embedding-001` @ 768 dims L2-normalized or deterministic `mock` in CI/offline dev).
4. **Vector Retrieval:** `VectorStore` (`AtlasVectorStore`) pre-filters by `allowedRoles` (`knowledge_vector`) or `status: 'approved'` (`listing_vector`) before vector scoring.
5. **Grounding & Refusal:** Every cited `chunkId` is intersected with retrieved chunks; 0 valid citations or below-threshold retrieval returns a deterministic "I don't know" refusal.
6. **Evaluations:** 22 deterministic Vitest cases in `apps/api/src/ai/evals/deterministic.eval.test.ts`.
