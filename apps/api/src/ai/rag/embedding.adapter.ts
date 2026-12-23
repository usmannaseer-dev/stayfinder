/**
 * Configurable EmbeddingProvider abstraction supporting `gemini-embedding-001` (768-dim Matryoshka + L2 norm)
 * and a deterministic token-hash embedding adapter for zero-cost offline testing and local dev.
 */
import { getEnv } from '../../config/env.js';
import { redactPii } from '../llm/pii-redactor.js';
import { AiProviderError } from '../llm/types.js';

export interface EmbeddingProvider {
  readonly id: 'gemini' | 'mock';
  readonly model: string;
  readonly version: string;
  readonly dimensions: number;
  embed(
    texts: string[],
    taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY',
    signal?: AbortSignal
  ): Promise<number[][]>;
}

export function l2Normalize(vec: number[]): number[] {
  let sumSq = 0;
  for (const v of vec) sumSq += v * v;
  const norm = Math.sqrt(sumSq);
  if (norm === 0) return vec;
  return vec.map((v) => v / norm);
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < len; i++) {
    const va = a[i]!;
    const vb = b[i]!;
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export class GeminiEmbeddingAdapter implements EmbeddingProvider {
  readonly id = 'gemini' as const;
  readonly model: string;
  readonly version = '001';
  readonly dimensions: number;
  private readonly apiKey: string;

  constructor(apiKey?: string, model?: string, dimensions?: number) {
    const env = getEnv();
    this.apiKey = apiKey ?? env.GEMINI_API_KEY;
    this.model = model ?? env.EMBEDDING_MODEL;
    this.dimensions = dimensions ?? env.EMBEDDING_DIMENSIONS;
  }

  async embed(
    texts: string[],
    taskType: 'RETRIEVAL_DOCUMENT' | 'RETRIEVAL_QUERY',
    signal?: AbortSignal
  ): Promise<number[][]> {
    if (!this.apiKey) {
      throw new AiProviderError(
        'PROVIDER_UNAVAILABLE',
        'gemini',
        'GEMINI_API_KEY not configured for embeddings'
      );
    }

    const results: number[][] = [];
    for (const raw of texts) {
      const clean = redactPii(raw).slice(0, 6000);
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(this.model)}:embedContent`;
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': this.apiKey,
        },
        body: JSON.stringify({
          model: `models/${this.model}`,
          content: { parts: [{ text: clean }] },
          taskType,
          outputDimensionality: this.dimensions,
        }),
        signal,
      });

      if (response.status === 429) {
        throw new AiProviderError(
          'RATE_LIMITED',
          'gemini',
          'Gemini embedding free-tier limit reached'
        );
      }
      if (!response.ok) {
        throw new AiProviderError(
          'PROVIDER_UNAVAILABLE',
          'gemini',
          `Gemini embedding HTTP ${response.status}`
        );
      }

      const payload = (await response.json()) as {
        embedding?: { values?: number[] };
      };
      const values = payload.embedding?.values;
      if (!values || values.length !== this.dimensions) {
        throw new AiProviderError(
          'PROVIDER_UNAVAILABLE',
          'gemini',
          'Unexpected embedding dimensions returned by Gemini'
        );
      }
      results.push(l2Normalize(values));
    }
    return results;
  }
}

/**
 * Deterministic bag-of-tokens + char-trigram hashed L2-normalized embedding adapter.
 * Produces real cosine similarity ranking across domain terms in local/CI test environments
 * without calling external APIs.
 */
const STOPWORDS = new Set([
  'the', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
  'do', 'does', 'did', 'will', 'would', 'could', 'should', 'can', 'may', 'might',
  'what', 'which', 'who', 'whom', 'how', 'when', 'where', 'why', 'this', 'that',
  'these', 'those', 'and', 'or', 'but', 'if', 'then', 'for', 'from', 'with', 'about',
  'into', 'through', 'during', 'before', 'after', 'above', 'below', 'to', 'of', 'in',
  'on', 'at', 'by', 'as', 'an', 'my', 'your', 'our', 'their', 'it', 'its', 'me', 'we',
]);

export class MockEmbeddingAdapter implements EmbeddingProvider {
  readonly id = 'mock' as const;
  readonly model = 'mock-hash-embedding-v1';
  readonly version = '001';
  readonly dimensions: number;

  constructor(dimensions?: number) {
    this.dimensions = dimensions ?? getEnv().EMBEDDING_DIMENSIONS;
  }

  private hashIndex(token: string): number {
    let h = 2166136261;
    for (let i = 0; i < token.length; i++) {
      h ^= token.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return Math.abs(h) % this.dimensions;
  }

  async embed(texts: string[]): Promise<number[][]> {
    return texts.map((raw) => {
      const vec = new Array<number>(this.dimensions).fill(0);
      const tokens = redactPii(raw)
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

      for (const token of tokens) {
        const idx = this.hashIndex(token);
        vec[idx] = (vec[idx] ?? 0) + 2.0;
        // Stem prefix boosts matching words (e.g. cancel / cancellation / cancelled)
        if (token.length >= 4) {
          const stemIdx = this.hashIndex(`stem:${token.slice(0, 4)}`);
          vec[stemIdx] = (vec[stemIdx] ?? 0) + 1.0;
        }
      }
      return l2Normalize(vec);
    });
  }
}

export function createEmbeddingProvider(): EmbeddingProvider {
  const env = getEnv();
  if (env.EMBEDDING_PROVIDER === 'gemini' && env.GEMINI_API_KEY) {
    return new GeminiEmbeddingAdapter();
  }
  return new MockEmbeddingAdapter();
}
