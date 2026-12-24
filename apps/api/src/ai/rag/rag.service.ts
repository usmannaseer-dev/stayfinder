/**
 * RAG ingestion, incremental content-hash re-indexing, role-filtered knowledge retrieval,
 * and listing semantic embedding helpers.
 */
import crypto from 'node:crypto';
import type { UserRole } from '@stayfinder/shared';
import { KnowledgeChunkModel } from '../../models/KnowledgeChunk.model.js';
import { ListingModel, type IListing } from '../../models/Listing.model.js';
import {
  APPROVED_KNOWLEDGE_CORPUS,
  chunkKnowledgeDocuments,
  type KnowledgeDocument,
} from './corpus.js';
import {
  createEmbeddingProvider,
  type EmbeddingProvider,
} from './embedding.adapter.js';
import { AtlasVectorStore, type VectorStore } from './vector-store.js';

export function buildListingEmbeddingText(
  listing: Pick<
    IListing,
    'title' | 'type' | 'city' | 'neighborhood' | 'pricePerNight' | 'guests' | 'bedrooms' | 'amenities' | 'description'
  >
): string {
  return [
    `${listing.title} — ${listing.type} in ${listing.neighborhood ? `${listing.neighborhood}, ` : ''}${listing.city}, Pakistan`,
    `PKR ${listing.pricePerNight} per night, ${listing.guests} guests, ${listing.bedrooms} bedrooms`,
    `Amenities: ${(listing.amenities || []).join(', ')}`,
    listing.description.slice(0, 500),
  ].join('\n');
}

export class RagService {
  private readonly embedder: EmbeddingProvider;
  private readonly vectorStore: VectorStore;

  constructor(embedder?: EmbeddingProvider, vectorStore?: VectorStore) {
    this.embedder = embedder ?? createEmbeddingProvider();
    this.vectorStore = vectorStore ?? new AtlasVectorStore();
  }

  async ingestKnowledgeCorpus(
    docs: readonly KnowledgeDocument[] = APPROVED_KNOWLEDGE_CORPUS
  ): Promise<{ upserted: number; skipped: number; deleted: number }> {
    const chunks = chunkKnowledgeDocuments(
      docs,
      this.embedder.model,
      this.embedder.dimensions
    );
    const validIds = chunks.map((c) => c.chunkId);
    let upserted = 0;
    let skipped = 0;

    for (const chunk of chunks) {
      const existing = await KnowledgeChunkModel.findOne({ chunkId: chunk.chunkId })
        .select('contentHash embeddingModel embeddingDimensions')
        .lean();

      if (
        existing &&
        existing.contentHash === chunk.contentHash &&
        existing.embeddingModel === this.embedder.model &&
        existing.embeddingDimensions === this.embedder.dimensions
      ) {
        skipped++;
        continue;
      }

      const [embedding] = await this.embedder.embed(
        [`${chunk.sourceTitle} — ${chunk.sectionHeading}\n${chunk.text}`],
        'RETRIEVAL_DOCUMENT'
      );
      await KnowledgeChunkModel.updateOne(
        { chunkId: chunk.chunkId },
        {
          $set: {
            ...chunk,
            embedding,
            embeddingModel: this.embedder.model,
            embeddingVersion: this.embedder.version,
            embeddingDimensions: this.embedder.dimensions,
          },
        },
        { upsert: true }
      );
      upserted++;
    }

    const delRes = await KnowledgeChunkModel.deleteMany({
      chunkId: { $nin: validIds },
    });

    return { upserted, skipped, deleted: delRes.deletedCount ?? 0 };
  }

  async ensureCorpusLoaded(): Promise<void> {
    const count = await KnowledgeChunkModel.countDocuments({});
    if (count === 0) {
      await this.ingestKnowledgeCorpus();
    }
  }

  async retrieveKnowledge(
    query: string,
    role: UserRole,
    topK = 4,
    minScore = 0.56
  ) {
    await this.ensureCorpusLoaded();
    const [queryVector] = await this.embedder.embed([query], 'RETRIEVAL_QUERY');
    const candidates = await this.vectorStore.searchKnowledge(queryVector!, {
      role,
      topK: Math.min(10, topK * 2),
      minScore,
    });

    // Hybrid reranking: combine Atlas/cosine vector similarity with lexical heading/content overlap
    const RERANK_STOPWORDS = new Set([
      'the', 'and', 'for', 'are', 'was', 'were', 'with', 'from', 'that', 'this',
      'what', 'when', 'where', 'which', 'how', 'can', 'does', 'will', 'have',
      'has', 'not', 'but', 'all', 'any', 'you', 'your', 'our', 'about', 'into',
    ]);
    const terms = query
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !RERANK_STOPWORDS.has(w));

    if (terms.length === 0 || candidates.length === 0) {
      return candidates.slice(0, topK);
    }

    return candidates
      .map((hit) => {
        const headingText = `${hit.sourceTitle} ${hit.sectionHeading}`.toLowerCase();
        const bodyText = hit.text.toLowerCase();
        const headingMatches = terms.filter((t) => headingText.includes(t)).length;
        const bodyMatches = terms.filter((t) => bodyText.includes(t)).length;
        const uniqueMatches = terms.filter(
          (t) => headingText.includes(t) || bodyText.includes(t)
        ).length;
        const lexicalBoost =
          (headingMatches * 0.65 + bodyMatches * 0.35) / terms.length;
        let rerankedScore = Math.min(1, hit.score + lexicalBoost * 0.08);
        // Penalize marginal single-word collisions on multi-term off-topic queries
        if (terms.length >= 4 && uniqueMatches <= 1 && hit.score < 0.72) {
          rerankedScore = hit.score * 0.84;
        }
        return { ...hit, score: rerankedScore };
      })
      .filter((hit) => hit.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);
  }

  async keywordFallbackKnowledge(query: string, role: UserRole, limit = 3) {
    await this.ensureCorpusLoaded();
    const words = query
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3);
    if (words.length === 0) return [];

    const permitted = await KnowledgeChunkModel.find({ allowedRoles: role }).lean();
    return permitted
      .map((chunk) => {
        const lower = `${chunk.sourceTitle} ${chunk.sectionHeading} ${chunk.text}`.toLowerCase();
        const hits = words.filter((w) => lower.includes(w)).length;
        return {
          chunkId: chunk.chunkId,
          sourceId: chunk.sourceId,
          sourceTitle: chunk.sourceTitle,
          sourcePath: chunk.sourcePath,
          sectionHeading: chunk.sectionHeading,
          text: chunk.text,
          score: hits / words.length,
        };
      })
      .filter((item) => item.score > 0.25)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  async embedListingById(listingId: string): Promise<boolean> {
    const listing = await ListingModel.findById(listingId).lean();
    if (!listing) return false;

    const text = buildListingEmbeddingText(listing);
    const hash = crypto
      .createHash('sha256')
      .update(`${text}|${this.embedder.model}|${this.embedder.dimensions}`)
      .digest('hex');

    if (
      listing.embeddingHash === hash &&
      listing.embeddingModel === this.embedder.model &&
      listing.embeddingDimensions === this.embedder.dimensions &&
      listing.embeddingStatus === 'ready'
    ) {
      return true;
    }

    try {
      const [embedding] = await this.embedder.embed([text], 'RETRIEVAL_DOCUMENT');
      await ListingModel.findByIdAndUpdate(listingId, {
        $set: {
          embedding,
          embeddingHash: hash,
          embeddingModel: this.embedder.model,
          embeddingVersion: this.embedder.version,
          embeddingDimensions: this.embedder.dimensions,
          embeddingStatus: 'ready',
          embeddedAt: new Date(),
        },
      });
      return true;
    } catch {
      await ListingModel.findByIdAndUpdate(listingId, {
        $set: { embeddingStatus: 'stale' },
      });
      return false;
    }
  }

  async findSimilarListings(listingId: string, topK = 4) {
    const target = await ListingModel.findById(listingId).select('+embedding').lean();
    if (!target) return [];

    let vector = target.embedding;
    if (!vector || vector.length !== this.embedder.dimensions) {
      const text = buildListingEmbeddingText(target);
      const [computed] = await this.embedder.embed([text], 'RETRIEVAL_QUERY');
      vector = computed;
    }

    return this.vectorStore.searchSimilarListings(vector!, {
      topK,
      minScore: 0.65,
      excludeListingId: listingId,
    });
  }
}

export const ragService = new RagService();
