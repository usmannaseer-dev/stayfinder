/**
 * Live Gemini API + MongoDB Atlas M0 Verification Script (`pnpm verify:live`).
 * Never uses mock providers as a substitute for live verification and NEVER prints
 * API keys, MongoDB URIs, or secrets to stdout/stderr.
 */
import mongoose from 'mongoose';
import { connectDatabase, disconnectDatabase, pingDatabase } from '../../config/db.js';
import { getEnv } from '../../config/env.js';
import { GeminiLlmAdapter } from '../llm/adapters.js';
import { ProviderRouter } from '../llm/router.js';
import { AiProviderError } from '../llm/types.js';
import { GeminiEmbeddingAdapter } from '../rag/embedding.adapter.js';
import { RagService } from '../rag/rag.service.js';
import { AtlasVectorStore } from '../rag/vector-store.js';
import { runConciergeWorkflow } from '../workflows/concierge.workflow.js';
import { runHelpAssistantWorkflow } from '../workflows/helpAssistant.workflow.js';
import { runSearchConciergeWorkflow } from '../workflows/searchConcierge.workflow.js';

type CheckStatus = 'PASS' | 'FAIL' | 'BLOCKED';

interface CheckRow {
  name: string;
  status: CheckStatus;
  detail: string;
}

async function main() {
  const env = getEnv();
  const results: CheckRow[] = [];

  const hasGeminiKey = Boolean(env.GEMINI_API_KEY && env.GEMINI_API_KEY.trim().length >= 10);
  const hasMongoUri = Boolean(env.MONGODB_URI && env.MONGODB_URI.trim().length >= 10);

  let liveLlmPassed = false;
  let liveEmbedPassed = false;
  let atlasPassed = false;

  // 1. Live Gemini Text Generation
  if (!hasGeminiKey) {
    results.push({
      name: 'Live Gemini generation',
      status: 'BLOCKED',
      detail: 'GEMINI_API_KEY is not configured in local .env (dedicated free-tier key required).',
    });
  } else {
    const adapter = new GeminiLlmAdapter(env.GEMINI_API_KEY, env.LLM_MODEL);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const res = await adapter.generate(
        {
          systemPrompt: 'Reply concisely with valid JSON: {"status":"ok","service":"stayfinder"}',
          userPrompt: 'Confirm live connectivity.',
          expectJson: true,
          maxOutputTokens: 64,
        },
        controller.signal
      );
      clearTimeout(timer);
      liveLlmPassed = Boolean(res.text && res.provider === 'gemini');
      results.push({
        name: 'Live Gemini generation',
        status: liveLlmPassed ? 'PASS' : 'FAIL',
        detail: `Model=${res.model}, responseLength=${res.text.length}, tokens=${res.tokenEstimate ? `${res.tokenEstimate.input}/${res.tokenEstimate.output}` : 'n/a'}`,
      });
    } catch (err) {
      clearTimeout(timer);
      const code = err instanceof AiProviderError ? err.code : 'ERROR';
      const isQuota = code === 'RATE_LIMITED' || code === 'QUOTA_EXHAUSTED';
      results.push({
        name: 'Live Gemini generation',
        status: isQuota ? 'BLOCKED' : 'FAIL',
        detail: `Code=${code}: ${err instanceof Error ? err.message : 'Unknown error'}`,
      });
    }
  }

  // 2. Invalid Key / Error Handling (does not consume quota)
  {
    const badAdapter = new GeminiLlmAdapter('AIzaInvalidTestKey0000000000000000000', env.LLM_MODEL);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10_000);
    try {
      await badAdapter.generate(
        { systemPrompt: 'Test', userPrompt: 'Ping', maxOutputTokens: 16 },
        controller.signal
      );
      clearTimeout(timer);
      results.push({
        name: 'Quota/error handling (invalid key)',
        status: 'FAIL',
        detail: 'Expected invalid API key to be rejected, but call succeeded.',
      });
    } catch (err) {
      clearTimeout(timer);
      const msg = err instanceof Error ? err.message : String(err);
      const leakedKey = msg.includes('AIzaInvalidTestKey');
      results.push({
        name: 'Quota/error handling (invalid key)',
        status: !leakedKey ? 'PASS' : 'FAIL',
        detail: leakedKey
          ? 'SECURITY FAILURE: API key appeared in error message!'
          : `Rejected safely (${err instanceof AiProviderError ? err.code : 'ERROR'}) with zero key leakage.`,
      });
    }
  }

  // 3. Live Gemini Embeddings
  if (!hasGeminiKey) {
    results.push({
      name: 'Live Gemini embeddings',
      status: 'BLOCKED',
      detail: 'GEMINI_API_KEY is not configured in local .env.',
    });
  } else {
    const embedder = new GeminiEmbeddingAdapter(
      env.GEMINI_API_KEY,
      env.EMBEDDING_MODEL,
      env.EMBEDDING_DIMENSIONS
    );
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    try {
      const [vec] = await embedder.embed(
        ['StayFinder booking requests in Pakistan priced in PKR'],
        'RETRIEVAL_QUERY',
        controller.signal
      );
      clearTimeout(timer);
      const norm = Math.sqrt((vec || []).reduce((acc, v) => acc + v * v, 0));
      liveEmbedPassed =
        Array.isArray(vec) &&
        vec.length === env.EMBEDDING_DIMENSIONS &&
        Math.abs(norm - 1) < 0.01;
      results.push({
        name: 'Live Gemini embeddings',
        status: liveEmbedPassed ? 'PASS' : 'FAIL',
        detail: `Model=${embedder.model}, dims=${vec?.length ?? 0}/${env.EMBEDDING_DIMENSIONS}, L2Norm=${norm.toFixed(4)}`,
      });
    } catch (err) {
      clearTimeout(timer);
      const code = err instanceof AiProviderError ? err.code : 'ERROR';
      const isQuota = code === 'RATE_LIMITED' || code === 'QUOTA_EXHAUSTED';
      results.push({
        name: 'Live Gemini embeddings',
        status: isQuota ? 'BLOCKED' : 'FAIL',
        detail: `Code=${code}: ${err instanceof Error ? err.message : 'Unknown error'}`,
      });
    }
  }

  // 4. MongoDB Atlas Connection & Vector Retrieval + Grounded RAG
  if (!hasMongoUri) {
    results.push({
      name: 'MongoDB Atlas M0 connection',
      status: 'BLOCKED',
      detail: 'MONGODB_URI is not configured in local .env.',
    });
    results.push({
      name: 'Atlas vector retrieval',
      status: 'BLOCKED',
      detail: 'MONGODB_URI is not configured in local .env.',
    });
    results.push({
      name: 'RAG grounded responses (live)',
      status: 'BLOCKED',
      detail: 'Requires both dedicated MONGODB_URI and GEMINI_API_KEY in local .env.',
    });
  } else {
    try {
      await connectDatabase();
      const pingOk = await pingDatabase();
      const dbName = mongoose.connection.name;
      atlasPassed = pingOk && Boolean(dbName);
      results.push({
        name: 'MongoDB Atlas M0 connection',
        status: atlasPassed ? 'PASS' : 'FAIL',
        detail: `Connected to db="${dbName}", ping=${pingOk}`,
      });

      if (atlasPassed && liveEmbedPassed) {
        const liveEmbedder = new GeminiEmbeddingAdapter(
          env.GEMINI_API_KEY,
          env.EMBEDDING_MODEL,
          env.EMBEDDING_DIMENSIONS
        );
        const liveRag = new RagService(liveEmbedder, new AtlasVectorStore());
        await liveRag.ingestKnowledgeCorpus();
        const hits = await liveRag.retrieveKnowledge(
          'Do pending booking requests block dates?',
          'user',
          4,
          0.58
        );
        results.push({
          name: 'Atlas vector retrieval',
          status: hits.length > 0 ? 'PASS' : 'FAIL',
          detail: `AtlasVectorSearchEnabled=${env.ATLAS_VECTOR_SEARCH_ENABLED}, retrieved=${hits.length} chunks (top=${hits[0]?.chunkId ?? 'none'})`,
        });

        if (liveLlmPassed) {
          const liveRouter = new ProviderRouter([
            new GeminiLlmAdapter(env.GEMINI_API_KEY, env.LLM_MODEL),
          ]);
          const ragRes = await runHelpAssistantWorkflow(
            'Do pending booking requests block dates on StayFinder?',
            'user',
            { router: liveRouter, rag: liveRag }
          );
          const searchRes = await runSearchConciergeWorkflow(
            'Find a stay in Lahore under PKR 20000',
            liveRouter
          );
          const conciergeRes = await runConciergeWorkflow(
            {
              query: 'What is the cancellation policy on StayFinder?',
              actor: { role: 'user', isAuthenticated: false },
            },
            { router: liveRouter, rag: liveRag }
          );
          const groundedOk =
            !ragRes.insufficientEvidence &&
            ragRes.citations.length > 0 &&
            ragRes.provider === 'gemini' &&
            searchRes.provider === 'gemini' &&
            conciergeRes.provider === 'gemini' &&
            conciergeRes.citations.length > 0;
          results.push({
            name: 'RAG grounded responses (live)',
            status: groundedOk ? 'PASS' : 'FAIL',
            detail: `RAG provider=${ragRes.provider}, citations=${ragRes.citations.map((c) => c.chunkId).join(',') || 'none'}; Concierge listings=${searchRes.listings.length}; FloatingConcierge citations=${conciergeRes.citations.map((c) => c.chunkId).join(',') || 'none'}`,
          });
        } else {
          results.push({
            name: 'RAG grounded responses (live)',
            status: 'BLOCKED',
            detail: 'Live Gemini generation did not pass.',
          });
        }
      } else {
        results.push({
          name: 'Atlas vector retrieval',
          status: 'BLOCKED',
          detail: 'Requires live Gemini embeddings and Atlas connection.',
        });
        results.push({
          name: 'RAG grounded responses (live)',
          status: 'BLOCKED',
          detail: 'Requires live Gemini generation, live embeddings, and Atlas connection.',
        });
      }
    } catch (err) {
      results.push({
        name: 'MongoDB Atlas M0 connection',
        status: 'FAIL',
        detail: err instanceof Error ? err.message : 'Connection failed',
      });
    } finally {
      await disconnectDatabase();
    }
  }

  console.log('\n=== StayFinder Live Verification Report ===');
  for (const row of results) {
    console.log(`[${row.status}] ${row.name} — ${row.detail}`);
  }

  const hasFail = results.some((r) => r.status === 'FAIL');
  const hasBlocked = results.some((r) => r.status === 'BLOCKED');
  if (hasFail) process.exit(1);
  if (hasBlocked) process.exit(2);
}

main().catch((err) => {
  console.error('Live verification crashed:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
