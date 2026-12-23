/**
 * Application-facing AI orchestration service managing user-scoped ChatSessions,
 * MongoDB daily budgets, AgentRun observability records (zero raw prompts/PII), and feedback.
 */
import type {
  AiChatResponseDto,
  AiListingDraftResponseDto,
  AiModerationResponseDto,
  AiUsageResponseDto,
  UserRole,
} from '@stayfinder/shared';
import { AgentRunModel } from '../models/AgentRun.model.js';
import { ChatSessionModel } from '../models/ChatSession.model.js';
import {
  ForbiddenError,
  NotFoundError,
  RateLimitError,
} from '../utils/errors.js';
import { redactPii } from '../ai/llm/pii-redactor.js';
import {
  consumeUserDailyQuota,
  getUserQuotaSnapshot,
  ProviderRouter,
} from '../ai/llm/router.js';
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
    if (session && session.user.toString() !== actor.userId) {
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
    if (run.user.toString() !== userId) {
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

  async listSessions(userId: string) {
    const sessions = await ChatSessionModel.find({ user: userId })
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

  async deleteSession(sessionId: string, userId: string): Promise<void> {
    const session = await ChatSessionModel.findById(sessionId);
    if (!session) throw new NotFoundError('Chat session not found');
    if (session.user.toString() !== userId) {
      throw new ForbiddenError('You can only delete your own chat sessions');
    }
    await ChatSessionModel.findByIdAndDelete(sessionId);
  },
};
