/**
 * Application-facing AI orchestration service managing user-scoped ChatSessions,
 * MongoDB daily budgets, AgentRun observability records (zero raw prompts/PII), and feedback.
 */
import type {
  AiChatResponseDto,
  AiListingDraftResponseDto,
  AiModerationResponseDto,
  AiRagDiagnosticsDto,
  AiSessionDetailDto,
  AiSessionSummaryDto,
  AiUsageResponseDto,
  ListingCardDto,
  UserRole,
} from '@stayfinder/shared';
import { getEnv } from '../config/env.js';
import { AgentRunModel } from '../models/AgentRun.model.js';
import { ChatSessionModel } from '../models/ChatSession.model.js';
import { KnowledgeChunkModel } from '../models/KnowledgeChunk.model.js';
import { ListingModel } from '../models/Listing.model.js';
import { toListingCardDto } from './listing.service.js';
import {
  ForbiddenError,
  NotFoundError,
  RateLimitError,
  UnauthorizedError,
} from '../utils/errors.js';
import { redactPii } from '../ai/llm/pii-redactor.js';
import {
  consumeAnonDailyQuota,
  consumeUserDailyQuota,
  getAnonQuotaSnapshot,
  getUserQuotaSnapshot,
  ProviderRouter,
} from '../ai/llm/router.js';
import {
  runConciergeWorkflow,
  type ConciergeListingContext,
} from '../ai/workflows/concierge.workflow.js';
import { runHelpAssistantWorkflow } from '../ai/workflows/helpAssistant.workflow.js';
import {
  runListingWriterWorkflow,
  type ListingWriterFacts,
} from '../ai/workflows/listingWriter.workflow.js';
import { runModerationAssistantWorkflow } from '../ai/workflows/moderationAssistant.workflow.js';
import { runSearchConciergeWorkflow } from '../ai/workflows/searchConcierge.workflow.js';

const CHAT_SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const AGENT_RUN_TTL_MS = 60 * 24 * 60 * 60 * 1000;

export const aiService = {
  async runConciergeChat(
    actor: {
      userId?: string;
      role: UserRole;
      isAuthenticated: boolean;
      anonSessionHash?: string;
      ipHash: string;
      requestId: string;
    },
    input: {
      message: string;
      sessionId?: string;
      listingContext?: ConciergeListingContext;
    },
    router = new ProviderRouter()
  ): Promise<AiChatResponseDto> {
    const t0 = Date.now();
    const budget = actor.isAuthenticated && actor.userId
      ? await consumeUserDailyQuota(actor.userId, actor.role)
      : await consumeAnonDailyQuota(actor.ipHash);

    let session = input.sessionId
      ? await ChatSessionModel.findById(input.sessionId)
      : null;

    if (session) {
      const ownsAsUser =
        actor.isAuthenticated &&
        actor.userId &&
        session.user &&
        session.user.toString() === actor.userId;
      const ownsAsAnon =
        !actor.isAuthenticated &&
        actor.anonSessionHash &&
        !session.user &&
        session.anonSessionHash === actor.anonSessionHash;

      if (!ownsAsUser && !ownsAsAnon) {
        throw new ForbiddenError('Cannot access another user’s chat session');
      }
    }

    const cleanMessage = redactPii(input.message).trim().slice(0, 500);
    if (!session) {
      session = await ChatSessionModel.create({
        user: actor.isAuthenticated && actor.userId ? actor.userId : null,
        anonSessionHash: actor.isAuthenticated ? null : actor.anonSessionHash || null,
        agent: 'concierge',
        title: cleanMessage.slice(0, 80) || 'StayFinder Concierge',
        messages: [],
        expiresAt: new Date(Date.now() + CHAT_SESSION_TTL_MS),
      });
    } else if (session.messages.length === 0 && session.title === 'New conversation') {
      await ChatSessionModel.findByIdAndUpdate(session._id, {
        $set: { title: cleanMessage.slice(0, 80) },
      });
    }

    // Bounded history passed to LLM (last 6 turns max)
    const recentHistory = (session.messages || []).slice(-6).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const effectiveRouter = budget.allowed ? router : new ProviderRouter([]);
    const state = await runConciergeWorkflow(
      {
        query: cleanMessage,
        actor: {
          userId: actor.isAuthenticated ? actor.userId : undefined,
          role: actor.isAuthenticated ? actor.role : 'user',
          isAuthenticated: actor.isAuthenticated,
        },
        history: recentHistory,
        listingContext: input.listingContext,
      },
      { router: effectiveRouter }
    );
    const latencyMs = Date.now() - t0;

    const run = await AgentRunModel.create({
      requestId: actor.requestId,
      user: actor.isAuthenticated && actor.userId ? actor.userId : null,
      agent: 'concierge',
      provider: state.provider,
      model: state.model,
      toolNames: state.toolsCalled.map((t) => t.name),
      stepCount: state.stepCount,
      promptTokens: state.tokenEstimate?.input ?? null,
      completionTokens: state.tokenEstimate?.output ?? null,
      latencyMs,
      outcome: !budget.allowed
        ? 'quota_exhausted'
        : state.degradedMode
          ? 'fallback'
          : 'success',
      degradedMode: !budget.allowed || state.degradedMode,
      errorCode: !budget.allowed ? 'USER_DAILY_QUOTA_EXCEEDED' : state.errorCode,
      expiresAt: new Date(Date.now() + AGENT_RUN_TTL_MS),
    });

    await ChatSessionModel.findByIdAndUpdate(session._id, {
      $push: {
        messages: {
          $each: [
            { role: 'user', content: cleanMessage, createdAt: new Date() },
            {
              role: 'assistant',
              content: state.answer,
              citations:
                state.citations.length > 0
                  ? state.citations.map((c) => ({
                      chunkId: c.chunkId,
                      sourceTitle: c.sourceTitle,
                      sectionHeading: c.sectionHeading,
                    }))
                  : undefined,
              listingIds:
                state.listings.length > 0
                  ? state.listings.map((l) => l.id)
                  : undefined,
              createdAt: new Date(),
            },
          ],
          $slice: -12,
        },
      },
      $set: { expiresAt: new Date(Date.now() + CHAT_SESSION_TTL_MS) },
    });

    const quota =
      actor.isAuthenticated && actor.userId
        ? await getUserQuotaSnapshot(actor.userId, actor.role)
        : await getAnonQuotaSnapshot(actor.ipHash);

    return {
      sessionId: session._id.toString(),
      runId: run._id.toString(),
      agent: 'concierge',
      intent: state.intent,
      answer: state.answer,
      listings: state.listings.length > 0 ? state.listings : undefined,
      citations: state.citations.length > 0 ? state.citations : undefined,
      insufficientEvidence: state.insufficientEvidence,
      requiresAuthPrompt: state.requiresAuthPrompt,
      trace: {
        runId: run._id.toString(),
        provider: state.provider,
        model: state.model,
        stepCount: state.stepCount,
        toolsCalled: state.toolsCalled,
        totalLatencyMs: latencyMs,
        tokenEstimate: state.tokenEstimate,
        degradedMode: !budget.allowed || state.degradedMode,
      },
      quota,
    };
  },

  async runChat(
    actor: { userId: string; role: UserRole; requestId: string },
    input: {
      agent: 'search_concierge' | 'help_assistant';
      message: string;
      sessionId?: string;
    },
    router = new ProviderRouter()
  ): Promise<AiChatResponseDto> {
    const t0 = Date.now();
    const budget = await consumeUserDailyQuota(actor.userId, actor.role);

    // Ensure user owns session if continuing an existing one
    let session = input.sessionId
      ? await ChatSessionModel.findById(input.sessionId)
      : null;
    if (session && (!session.user || session.user.toString() !== actor.userId)) {
      throw new ForbiddenError('Cannot access another user’s chat session');
    }

    const cleanMessage = redactPii(input.message).trim().slice(0, 500);
    if (!session) {
      session = await ChatSessionModel.create({
        user: actor.userId,
        agent: input.agent,
        title: cleanMessage.slice(0, 80),
        messages: [],
        expiresAt: new Date(Date.now() + CHAT_SESSION_TTL_MS),
      });
    }

    // If user daily quota is exhausted, gracefully degrade to deterministic path (zero paid fallback)
    const effectiveRouter = budget.allowed
      ? router
      : new ProviderRouter([]);

    if (input.agent === 'search_concierge') {
      const state = await runSearchConciergeWorkflow(cleanMessage, effectiveRouter);
      const latencyMs = Date.now() - t0;

      const run = await AgentRunModel.create({
        requestId: actor.requestId,
        user: actor.userId,
        agent: 'search_concierge',
        provider: state.provider,
        model: state.model,
        toolNames: state.toolsCalled.map((t) => t.name),
        stepCount: state.stepCount,
        promptTokens: state.tokenEstimate?.input ?? null,
        completionTokens: state.tokenEstimate?.output ?? null,
        latencyMs,
        outcome: !budget.allowed
          ? 'quota_exhausted'
          : state.degradedMode
            ? 'fallback'
            : 'success',
        degradedMode: !budget.allowed || state.degradedMode,
        errorCode: !budget.allowed ? 'USER_DAILY_QUOTA_EXCEEDED' : state.errorCode,
        expiresAt: new Date(Date.now() + AGENT_RUN_TTL_MS),
      });

      await ChatSessionModel.findByIdAndUpdate(session._id, {
        $push: {
          messages: {
            $each: [
              { role: 'user', content: cleanMessage, createdAt: new Date() },
              {
                role: 'assistant',
                content: state.answer,
                listingIds: state.listings.map((l) => l.id),
                createdAt: new Date(),
              },
            ],
            $slice: -12,
          },
        },
        $set: { expiresAt: new Date(Date.now() + CHAT_SESSION_TTL_MS) },
      });

      const quota = await getUserQuotaSnapshot(actor.userId, actor.role);
      return {
        sessionId: session._id.toString(),
        runId: run._id.toString(),
        agent: 'search_concierge',
        answer: state.answer,
        listings: state.listings,
        trace: {
          runId: run._id.toString(),
          provider: state.provider,
          model: state.model,
          stepCount: state.stepCount,
          toolsCalled: state.toolsCalled,
          totalLatencyMs: latencyMs,
          tokenEstimate: state.tokenEstimate,
          degradedMode: !budget.allowed || state.degradedMode,
        },
        quota,
      };
    }

    // Help Assistant (RAG)
    const state = await runHelpAssistantWorkflow(cleanMessage, actor.role, {
      router: effectiveRouter,
    });
    const latencyMs = Date.now() - t0;

    const run = await AgentRunModel.create({
      requestId: actor.requestId,
      user: actor.userId,
      agent: 'help_assistant',
      provider: state.provider,
      model: state.model,
      toolNames: state.toolsCalled.map((t) => t.name),
      stepCount: state.stepCount,
      promptTokens: state.tokenEstimate?.input ?? null,
      completionTokens: state.tokenEstimate?.output ?? null,
      latencyMs,
      outcome: !budget.allowed
        ? 'quota_exhausted'
        : state.degradedMode
          ? 'fallback'
          : 'success',
      degradedMode: !budget.allowed || state.degradedMode,
      errorCode: !budget.allowed ? 'USER_DAILY_QUOTA_EXCEEDED' : undefined,
      expiresAt: new Date(Date.now() + AGENT_RUN_TTL_MS),
    });

    await ChatSessionModel.findByIdAndUpdate(session._id, {
      $push: {
        messages: {
          $each: [
            { role: 'user', content: cleanMessage, createdAt: new Date() },
            {
              role: 'assistant',
              content: state.answer,
              citations: state.citations.map((c) => ({
                chunkId: c.chunkId,
                sourceTitle: c.sourceTitle,
                sectionHeading: c.sectionHeading,
              })),
              createdAt: new Date(),
            },
          ],
          $slice: -12,
        },
      },
      $set: { expiresAt: new Date(Date.now() + CHAT_SESSION_TTL_MS) },
    });

    const quota = await getUserQuotaSnapshot(actor.userId, actor.role);
    return {
      sessionId: session._id.toString(),
      runId: run._id.toString(),
      agent: 'help_assistant',
      answer: state.answer,
      citations: state.citations,
      insufficientEvidence: state.insufficientEvidence,
      trace: {
        runId: run._id.toString(),
        provider: state.provider,
        model: state.model,
        stepCount: state.stepCount,
        toolsCalled: state.toolsCalled,
        totalLatencyMs: latencyMs,
        tokenEstimate: state.tokenEstimate,
        degradedMode: !budget.allowed || state.degradedMode,
      },
      quota,
    };
  },

  async generateListingDraft(
    actor: { userId: string; role: UserRole; requestId: string },
    facts: ListingWriterFacts,
    router = new ProviderRouter()
  ): Promise<AiListingDraftResponseDto> {
    const t0 = Date.now();
    const budget = await consumeUserDailyQuota(actor.userId, actor.role);
    if (!budget.allowed) {
      throw new RateLimitError(
        'Daily AI draft quota reached. You can continue writing your listing manually.',
        3600
      );
    }

    const state = await runListingWriterWorkflow(facts, router);
    const latencyMs = Date.now() - t0;

    const run = await AgentRunModel.create({
      requestId: actor.requestId,
      user: actor.userId,
      agent: 'listing_writer',
      provider: state.provider,
      model: state.model,
      toolNames: [],
      stepCount: state.stepCount,
      promptTokens: state.tokenEstimate?.input ?? null,
      completionTokens: state.tokenEstimate?.output ?? null,
      latencyMs,
      outcome: state.degradedMode ? 'fallback' : 'success',
      degradedMode: state.degradedMode,
      expiresAt: new Date(Date.now() + AGENT_RUN_TTL_MS),
    });

    const quota = await getUserQuotaSnapshot(actor.userId, actor.role);
    return {
      runId: run._id.toString(),
      draft: state.draft,
      auditWarnings: state.auditWarnings,
      trace: {
        runId: run._id.toString(),
        provider: state.provider,
        model: state.model,
        stepCount: state.stepCount,
        toolsCalled: [],
        totalLatencyMs: latencyMs,
        tokenEstimate: state.tokenEstimate,
        degradedMode: state.degradedMode,
      },
      quota,
    };
  },

  async moderateListing(
    actor: { userId: string; role: UserRole; requestId: string },
    listingId: string,
    router = new ProviderRouter()
  ): Promise<AiModerationResponseDto> {
    if (actor.role !== 'admin') {
      throw new ForbiddenError('Moderation Assistant requires administrator privileges');
    }

    const t0 = Date.now();
    const budget = await consumeUserDailyQuota(actor.userId, actor.role);
    const effectiveRouter = budget.allowed ? router : new ProviderRouter([]);

    const state = await runModerationAssistantWorkflow(
      {
        listingId,
        actorId: actor.userId,
        actorRole: actor.role,
        requestId: actor.requestId,
      },
      { router: effectiveRouter }
    );
    const latencyMs = Date.now() - t0;

    const run = await AgentRunModel.create({
      requestId: actor.requestId,
      user: actor.userId,
      agent: 'moderation_assistant',
      provider: state.provider,
      model: state.model,
      toolNames: state.toolsCalled.map((t) => t.name),
      stepCount: state.stepCount,
      promptTokens: state.tokenEstimate?.input ?? null,
      completionTokens: state.tokenEstimate?.output ?? null,
      latencyMs,
      outcome: !budget.allowed
        ? 'quota_exhausted'
        : state.degradedMode
          ? 'fallback'
          : 'success',
      degradedMode: !budget.allowed || state.degradedMode,
      expiresAt: new Date(Date.now() + AGENT_RUN_TTL_MS),
    });

    const quota = await getUserQuotaSnapshot(actor.userId, actor.role);
    return {
      runId: run._id.toString(),
      listingId,
      recommendation: {
        riskLevel: state.recommendation.riskLevel,
        suggestedAction: state.recommendation.suggestedAction,
        reasons: state.recommendation.reasons,
        heuristicFlags: state.heuristicFlags,
        duplicateSuspects: state.duplicateSuspects,
      },
      requiresHumanApproval: true,
      trace: {
        runId: run._id.toString(),
        provider: state.provider,
        model: state.model,
        stepCount: state.stepCount,
        toolsCalled: state.toolsCalled,
        totalLatencyMs: latencyMs,
        tokenEstimate: state.tokenEstimate,
        degradedMode: !budget.allowed || state.degradedMode,
      },
      quota,
    };
  },

  async submitFeedback(
    userId: string,
    input: { runId: string; rating: 'helpful' | 'unhelpful'; comment?: string }
  ): Promise<{ saved: true }> {
    const run = await AgentRunModel.findById(input.runId);
    if (!run) throw new NotFoundError('AI run not found');
    if (!run.user || run.user.toString() !== userId) {
      throw new ForbiddenError('You can only rate your own AI runs');
    }
    run.feedback = {
      rating: input.rating,
      comment: input.comment ? redactPii(input.comment) : undefined,
      submittedAt: new Date(),
    };
    await run.save();
    return { saved: true };
  },

  async getUsage(
    userId: string,
    role: UserRole,
    includeGlobal = false
  ): Promise<AiUsageResponseDto> {
    if (includeGlobal && role !== 'admin') {
      throw new ForbiddenError('Global AI usage metrics require administrator privileges');
    }

    const [quota, runs] = await Promise.all([
      getUserQuotaSnapshot(userId, role),
      AgentRunModel.find({ user: userId })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
    ]);

    const response: AiUsageResponseDto = {
      quota,
      recentRuns: runs.map((r) => ({
        id: r._id.toString(),
        agent: r.agent,
        provider: r.provider,
        model: r.model,
        toolNames: r.toolNames,
        stepCount: r.stepCount,
        latencyMs: r.latencyMs,
        outcome: r.outcome,
        degradedMode: r.degradedMode,
        createdAt: new Date(r.createdAt).toISOString(),
      })),
    };

    if (includeGlobal && role === 'admin') {
      const startOfDay = new Date();
      startOfDay.setUTCHours(0, 0, 0, 0);
      const todayRuns = await AgentRunModel.find({ createdAt: { $gte: startOfDay } })
        .select('provider outcome')
        .lean();

      const byProvider: Record<string, number> = {};
      let errorCountToday = 0;
      for (const r of todayRuns) {
        byProvider[r.provider] = (byProvider[r.provider] || 0) + 1;
        if (r.outcome !== 'success' && r.outcome !== 'fallback') {
          errorCountToday++;
        }
      }
      response.globalSummary = {
        totalRunsToday: todayRuns.length,
        byProvider,
        errorCountToday,
      };
    }

    return response;
  },

  async createSession(
    owner: { userId?: string; anonSessionHash?: string },
    input: { agent?: 'concierge' | 'search_concierge' | 'help_assistant'; title?: string }
  ): Promise<AiSessionSummaryDto> {
    if (!owner.userId && !owner.anonSessionHash) {
      throw new UnauthorizedError('Session context required');
    }
    const created = await ChatSessionModel.create({
      user: owner.userId || null,
      anonSessionHash: owner.userId ? null : owner.anonSessionHash || null,
      agent: input.agent ?? 'concierge',
      title: (input.title || 'New conversation').slice(0, 100),
      messages: [],
      expiresAt: new Date(Date.now() + CHAT_SESSION_TTL_MS),
    });
    return {
      id: created._id.toString(),
      agent: created.agent,
      title: created.title,
      messageCount: 0,
      updatedAt: new Date(created.updatedAt).toISOString(),
    };
  },

  async listSessions(owner: string | { userId?: string; anonSessionHash?: string }): Promise<AiSessionSummaryDto[]> {
    const filter =
      typeof owner === 'string'
        ? { user: owner }
        : owner.userId
          ? { user: owner.userId }
          : owner.anonSessionHash
            ? { user: null, anonSessionHash: owner.anonSessionHash }
            : null;
    if (!filter) return [];

    const sessions = await ChatSessionModel.find(filter)
      .sort({ updatedAt: -1 })
      .limit(15)
      .lean();
    return sessions.map((s) => ({
      id: s._id.toString(),
      agent: s.agent,
      title: s.title,
      messageCount: s.messages.length,
      updatedAt: new Date(s.updatedAt).toISOString(),
    }));
  },

  async getSession(
    sessionId: string,
    owner: { userId?: string; anonSessionHash?: string }
  ): Promise<AiSessionDetailDto> {
    const session = await ChatSessionModel.findById(sessionId).lean();
    if (!session) throw new NotFoundError('Chat session not found');

    const ownsAsUser =
      Boolean(owner.userId) &&
      Boolean(session.user) &&
      session.user!.toString() === owner.userId;
    const ownsAsAnon =
      !owner.userId &&
      Boolean(owner.anonSessionHash) &&
      !session.user &&
      session.anonSessionHash === owner.anonSessionHash;

    if (!ownsAsUser && !ownsAsAnon) {
      throw new ForbiddenError('You can only view your own chat sessions');
    }

    // Hydrate approved listing cards referenced by assistant turns
    const allListingIds = new Set<string>();
    for (const msg of session.messages) {
      for (const lid of msg.listingIds || []) {
        allListingIds.add(lid.toString());
      }
    }

    const listingMap = new Map<string, ListingCardDto>();
    if (allListingIds.size > 0) {
      const docs = await ListingModel.find({
        _id: { $in: Array.from(allListingIds) },
        status: 'approved',
      }).lean();
      for (const d of docs) {
        const card = toListingCardDto(d as unknown as Record<string, unknown>);
        listingMap.set(card.id, card);
      }
    }

    return {
      id: session._id.toString(),
      agent: session.agent,
      title: session.title,
      messageCount: session.messages.length,
      updatedAt: new Date(session.updatedAt).toISOString(),
      messages: session.messages.map((m) => {
        const hydrated = (m.listingIds || [])
          .map((id) => listingMap.get(id.toString()))
          .filter((x): x is ListingCardDto => Boolean(x));
        return {
          role: m.role,
          content: m.content,
          ...(m.citations && m.citations.length > 0 ? { citations: m.citations } : {}),
          ...(hydrated.length > 0 ? { listings: hydrated } : {}),
          createdAt: new Date(m.createdAt).toISOString(),
        };
      }),
    };
  },

  async deleteSession(
    sessionId: string,
    owner: string | { userId?: string; anonSessionHash?: string }
  ): Promise<void> {
    const session = await ChatSessionModel.findById(sessionId);
    if (!session) throw new NotFoundError('Chat session not found');

    const userId = typeof owner === 'string' ? owner : owner.userId;
    const anonSessionHash = typeof owner === 'string' ? undefined : owner.anonSessionHash;

    const ownsAsUser =
      Boolean(userId) && Boolean(session.user) && session.user!.toString() === userId;
    const ownsAsAnon =
      !userId &&
      Boolean(anonSessionHash) &&
      !session.user &&
      session.anonSessionHash === anonSessionHash;

    if (!ownsAsUser && !ownsAsAnon) {
      throw new ForbiddenError('You can only delete your own chat sessions');
    }
    await ChatSessionModel.findByIdAndDelete(sessionId);
  },

  async getRagDiagnostics(): Promise<AiRagDiagnosticsDto> {
    const env = getEnv();
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000);

    const [
      knowledgeChunkCount,
      publicChunkCount,
      adminChunkCount,
      approvedListingsCount,
      embeddedListingsCount,
      recentRuns,
    ] = await Promise.all([
      KnowledgeChunkModel.countDocuments({}),
      KnowledgeChunkModel.countDocuments({ visibility: 'public' }),
      KnowledgeChunkModel.countDocuments({ visibility: 'admin' }),
      ListingModel.countDocuments({ status: 'approved' }),
      ListingModel.countDocuments({ status: 'approved', embeddingStatus: 'ready' }),
      AgentRunModel.find({ createdAt: { $gte: since } })
        .select('agent provider degradedMode')
        .lean(),
    ]);

    const vectorIndexes: AiRagDiagnosticsDto['vectorIndexes'] = [];
    try {
      const [lIdx, kIdx] = await Promise.all([
        ListingModel.collection.listSearchIndexes().toArray(),
        KnowledgeChunkModel.collection.listSearchIndexes().toArray(),
      ]);
      for (const idx of lIdx) {
        const rec = idx as { name?: string; status?: string; queryable?: boolean };
        vectorIndexes.push({
          collection: 'listings',
          name: rec.name || 'unknown',
          status: rec.status || 'UNKNOWN',
          queryable: Boolean(rec.queryable),
        });
      }
      for (const idx of kIdx) {
        const rec = idx as { name?: string; status?: string; queryable?: boolean };
        vectorIndexes.push({
          collection: 'knowledgechunks',
          name: rec.name || 'unknown',
          status: rec.status || 'UNKNOWN',
          queryable: Boolean(rec.queryable),
        });
      }
    } catch {
      // Non-Atlas / MongoMemoryReplSet instances do not implement $listSearchIndexes
    }

    const byAgent: Record<string, number> = {};
    const byProvider: Record<string, number> = {};
    let degradedCount = 0;
    for (const r of recentRuns) {
      byAgent[r.agent] = (byAgent[r.agent] || 0) + 1;
      byProvider[r.provider] = (byProvider[r.provider] || 0) + 1;
      if (r.degradedMode) degradedCount++;
    }

    return {
      knowledgeChunkCount,
      publicChunkCount,
      adminChunkCount,
      approvedListingsCount,
      embeddedListingsCount,
      embeddingProvider: env.EMBEDDING_PROVIDER,
      embeddingModel: env.EMBEDDING_MODEL,
      embeddingDimensions: env.EMBEDDING_DIMENSIONS,
      llmProvider: env.LLM_PROVIDER,
      llmModel: env.LLM_MODEL,
      atlasVectorSearchEnabled: env.ATLAS_VECTOR_SEARCH_ENABLED,
      vectorIndexes,
      runsLast24h: {
        total: recentRuns.length,
        byAgent,
        byProvider,
        degradedCount,
      },
    };
  },
};
