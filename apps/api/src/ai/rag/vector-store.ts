/**
 * VectorStore interface decouples RAG/semantic retrieval from the underlying vector engine
 * (MongoDB Atlas Vector Search initially, Qdrant-swappable later without changing agents).
 *
 * Uses Atlas `$vectorSearch` (`listing_vector` and `knowledge_vector`, 2 of 3 Atlas M0 slots)
 * when ATLAS_VECTOR_SEARCH_ENABLED=true, and deterministic cosine similarity over stored
 * vectors for local MongoDB / MongoMemoryReplSet test runs.
 */
import type { UserRole } from '@stayfinder/shared';
import { getEnv } from '../../config/env.js';
import { KnowledgeChunkModel } from '../../models/KnowledgeChunk.model.js';
import { ListingModel } from '../../models/Listing.model.js';
import { cosineSimilarity } from './embedding.adapter.js';

export interface KnowledgeSearchHit {
  chunkId: string;
  sourceId: string;
  sourceTitle: string;
  sourcePath: string;
  sectionHeading: string;
  text: string;
  score: number;
}

export interface ListingVectorHit {
  listingId: string;
  title: string;
  city: string;
  score: number;
}

export interface VectorStore {
  searchKnowledge(
    queryVector: number[],
    opts: { role: UserRole; topK: number; minScore: number }
  ): Promise<KnowledgeSearchHit[]>;

  searchSimilarListings(
    queryVector: number[],
    opts: {
      topK: number;
      minScore: number;
      excludeListingId?: string;
      statusFilter?: string;
      city?: string;
    }
  ): Promise<ListingVectorHit[]>;
}

/** Maps raw cosine similarity [-1, 1] to Atlas's normalized [0, 1] cosine score `(1 + cos) / 2`. */
function toAtlasCosineScore(cos: number): number {
  return (1 + cos) / 2;
}

export class AtlasVectorStore implements VectorStore {
  async searchKnowledge(
    queryVector: number[],
    opts: { role: UserRole; topK: number; minScore: number }
  ): Promise<KnowledgeSearchHit[]> {
    if (getEnv().ATLAS_VECTOR_SEARCH_ENABLED) {
      const results = await KnowledgeChunkModel.aggregate<KnowledgeSearchHit>([
        {
          $vectorSearch: {
            index: 'knowledge_vector',
            path: 'embedding',
            queryVector,
            numCandidates: opts.topK * 10,
            limit: opts.topK,
            filter: {
              allowedRoles: { $eq: opts.role },
            },
          },
        },
        {
          $project: {
            _id: 0,
            chunkId: 1,
            sourceId: 1,
            sourceTitle: 1,
            sourcePath: 1,
            sectionHeading: 1,
            text: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ]);
      return results.filter((r) => r.score >= opts.minScore);
    }

    // Local/CI fallback with identical RBAC pre-filtering before similarity scoring
    const permitted = await KnowledgeChunkModel.find({
      allowedRoles: opts.role,
    })
      .select('+embedding')
      .lean();

    return permitted
      .map((chunk) => ({
        chunkId: chunk.chunkId,
        sourceId: chunk.sourceId,
        sourceTitle: chunk.sourceTitle,
        sourcePath: chunk.sourcePath,
        sectionHeading: chunk.sectionHeading,
        text: chunk.text,
        score: toAtlasCosineScore(cosineSimilarity(queryVector, chunk.embedding || [])),
      }))
      .filter((r) => r.score >= opts.minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, opts.topK);
  }

  async searchSimilarListings(
    queryVector: number[],
    opts: {
      topK: number;
      minScore: number;
      excludeListingId?: string;
      statusFilter?: string;
      city?: string;
    }
  ): Promise<ListingVectorHit[]> {
    if (getEnv().ATLAS_VECTOR_SEARCH_ENABLED) {
      const filter: Record<string, unknown> = {};
      if (opts.statusFilter) filter.status = { $eq: opts.statusFilter };
      if (opts.city) filter.city = { $eq: opts.city };

      const rows = await ListingModel.aggregate<{
        _id: { toString(): string };
        title: string;
        city: string;
        score: number;
      }>([
        {
          $vectorSearch: {
            index: 'listing_vector',
            path: 'embedding',
            queryVector,
            numCandidates: opts.topK * 10,
            limit: opts.topK + 1,
            ...(Object.keys(filter).length > 0 ? { filter } : {}),
          },
        },
        {
          $project: {
            title: 1,
            city: 1,
            score: { $meta: 'vectorSearchScore' },
          },
        },
      ]);

      return rows
        .filter((r) => r._id.toString() !== opts.excludeListingId && r.score >= opts.minScore)
        .slice(0, opts.topK)
        .map((r) => ({
          listingId: r._id.toString(),
          title: r.title,
          city: r.city,
          score: r.score,
        }));
    }

    const query: Record<string, unknown> = { embedding: { $exists: true, $ne: [] } };
    if (opts.statusFilter) query.status = opts.statusFilter;
    if (opts.city) query.city = opts.city;
    if (opts.excludeListingId) query._id = { $ne: opts.excludeListingId };

    const docs = await ListingModel.find(query)
      .select('_id title city +embedding')
      .lean();

    return docs
      .map((doc) => ({
        listingId: doc._id.toString(),
        title: doc.title,
        city: doc.city,
        score: toAtlasCosineScore(cosineSimilarity(queryVector, doc.embedding || [])),
      }))
      .filter((r) => r.score >= opts.minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, opts.topK);
  }
}
