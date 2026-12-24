/**
 * Capability-aware ProviderRouter with MongoDB atomic per-user and global daily budgets,
 * explicit opt-in free fallback chain, bounded retries, and 0-retry immediate 429 failover.
 */
import type { AiQuotaSnapshotDto, UserRole } from '@stayfinder/shared';
import { getEnv } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { RateLimitBucketModel } from '../../models/RateLimitBucket.model.js';
import { nextUtcMidnightIso, utcDateKey } from '../../utils/dates.js';
import {
  GeminiLlmAdapter,
  GroqLlmAdapter,
  MockLlmAdapter,
  OpenRouterLlmAdapter,
} from './adapters.js';
import {
  AiProviderError,
  type AiProviderId,
  type LlmGenerateRequest,
  type LlmGenerateResponse,
  type LlmProvider,
} from './types.js';

const DAILY_BUCKET_TTL_MS = 48 * 60 * 60 * 1000;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function buildProvider(id: AiProviderId): LlmProvider {
  switch (id) {
    case 'gemini':
      return new GeminiLlmAdapter();
    case 'groq':
      return new GroqLlmAdapter();
    case 'openrouter':
      return new OpenRouterLlmAdapter();
    default:
      return new MockLlmAdapter();
  }
}

export function getConfiguredProviderChain(): LlmProvider[] {
  const env = getEnv();
  const ids: AiProviderId[] = [env.LLM_PROVIDER];
  const fallbacks = env.LLM_FALLBACK_PROVIDERS.split(',')
    .map((s) => s.trim())
    .filter((s): s is AiProviderId =>
      ['gemini', 'groq', 'openrouter', 'mock'].includes(s)
    );
  for (const fb of fallbacks) {
    if (!ids.includes(fb)) ids.push(fb);
  }
  return ids.map(buildProvider);
}

function getGlobalCapForProvider(id: AiProviderId): number {
  const env = getEnv();
  switch (id) {
    case 'gemini':
      return env.AI_GLOBAL_GEMINI_DAILY_LIMIT;
    case 'groq':
      return env.AI_GLOBAL_GROQ_DAILY_LIMIT;
    case 'openrouter':
      return env.AI_GLOBAL_OPENROUTER_DAILY_LIMIT;
    default:
      return 10_000;
  }
}

export async function consumeUserDailyQuota(
  userId: string,
  role: UserRole
): Promise<{ allowed: boolean; used: number; limit: number }> {
  const env = getEnv();
  const limit = role === 'admin' ? env.AI_ADMIN_DAILY_LIMIT : env.AI_USER_DAILY_LIMIT;
  const key = `ai:user:${userId}:${utcDateKey()}`;
  const expiresAt = new Date(Date.now() + DAILY_BUCKET_TTL_MS);

  const existing = await RateLimitBucketModel.findOne({ key }).lean();
  if (existing && existing.count >= limit) {
    return { allowed: false, used: existing.count, limit };
  }

  const updated = await RateLimitBucketModel.findOneAndUpdate(
    { key },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt, tokens: 0 } },
    { upsert: true, returnDocument: 'after' }
  ).lean();

  const used = updated?.count ?? 1;
  return { allowed: used <= limit, used, limit };
}

async function consumeGlobalProviderQuota(providerId: AiProviderId): Promise<boolean> {
  if (providerId === 'mock') return true;
  const limit = getGlobalCapForProvider(providerId);
  const key = `ai:global:${providerId}:${utcDateKey()}`;
  const expiresAt = new Date(Date.now() + DAILY_BUCKET_TTL_MS);

  const existing = await RateLimitBucketModel.findOne({ key }).lean();
  if (existing && existing.count >= limit) {
    return false;
  }

  const updated = await RateLimitBucketModel.findOneAndUpdate(
    { key },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt, tokens: 0 } },
    { upsert: true, returnDocument: 'after' }
  ).lean();
  return (updated?.count ?? 1) <= limit;
}

export async function consumeAnonDailyQuota(
  ipHash: string
): Promise<{ allowed: boolean; used: number; limit: number }> {
  const limit = 12;
  const key = `ai:anon:${ipHash}:${utcDateKey()}`;
  const expiresAt = new Date(Date.now() + DAILY_BUCKET_TTL_MS);

  const existing = await RateLimitBucketModel.findOne({ key }).lean();
  if (existing && existing.count >= limit) {
    return { allowed: false, used: existing.count, limit };
  }

  const updated = await RateLimitBucketModel.findOneAndUpdate(
    { key },
    { $inc: { count: 1 }, $setOnInsert: { expiresAt, tokens: 0 } },
    { upsert: true, returnDocument: 'after' }
  ).lean();

  const used = updated?.count ?? 1;
  return { allowed: used <= limit, used, limit };
}

export async function getAnonQuotaSnapshot(ipHash: string): Promise<AiQuotaSnapshotDto> {
  const limit = 12;
  const key = `ai:anon:${ipHash}:${utcDateKey()}`;
  const doc = await RateLimitBucketModel.findOne({ key }).lean();
  const used = doc?.count ?? 0;
  const primary = getConfiguredProviderChain()[0]!;

  return {
    usedToday: used,
    dailyLimit: limit,
    remainingToday: Math.max(0, limit - used),
    resetsAtUtc: nextUtcMidnightIso(),
    activeProvider: primary.id,
    activeModel: primary.model,
  };
}

export async function getUserQuotaSnapshot(
  userId: string,
  role: UserRole
): Promise<AiQuotaSnapshotDto> {
  const env = getEnv();
  const limit = role === 'admin' ? env.AI_ADMIN_DAILY_LIMIT : env.AI_USER_DAILY_LIMIT;
  const key = `ai:user:${userId}:${utcDateKey()}`;
  const doc = await RateLimitBucketModel.findOne({ key }).lean();
  const used = doc?.count ?? 0;
  const primary = getConfiguredProviderChain()[0]!;

  return {
    usedToday: used,
    dailyLimit: limit,
    remainingToday: Math.max(0, limit - used),
    resetsAtUtc: nextUtcMidnightIso(),
    activeProvider: primary.id,
    activeModel: primary.model,
  };
}

export class ProviderRouter {
  private readonly providers: LlmProvider[];

  constructor(providers?: LlmProvider[]) {
    this.providers = providers ?? getConfiguredProviderChain();
  }

  async generate(
    req: LlmGenerateRequest,
    options: { timeoutMs?: number; skipGlobalQuota?: boolean } = {}
  ): Promise<LlmGenerateResponse> {
    const timeoutMs = options.timeoutMs ?? 8_000;
    let lastError: AiProviderError | null = null;

    for (const provider of this.providers) {
      if (req.expectJson && !provider.capabilities.structuredJson) {
        continue;
      }

      if (!options.skipGlobalQuota) {
        const hasBudget = await consumeGlobalProviderQuota(provider.id);
        if (!hasBudget) {
          lastError = new AiProviderError(
            'QUOTA_EXHAUSTED',
            provider.id,
            `Global daily free quota cap reached for ${provider.id}`
          );
          continue;
        }
      }

      // Max 1 retry on transient 5xx; 0 retries on 429/rate-limit -> fail over immediately
      for (let attempt = 0; attempt < 2; attempt++) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), timeoutMs);
        try {
          const result = await provider.generate(req, controller.signal);
          clearTimeout(timer);
          return result;
        } catch (err) {
          clearTimeout(timer);
          const aiErr =
            err instanceof AiProviderError
              ? err
              : (err as { name?: string })?.name === 'AbortError'
                ? new AiProviderError('TIMEOUT', provider.id, 'LLM request timed out', true)
                : new AiProviderError(
                    'PROVIDER_UNAVAILABLE',
                    provider.id,
                    err instanceof Error ? err.message : 'Unknown provider error',
                    false
                  );

          lastError = aiErr;
          logger.warn(
            { provider: provider.id, code: aiErr.code, attempt },
            'LLM provider call failed'
          );

          if (aiErr.retryable && attempt === 0) {
            await sleep(400 + Math.floor(Math.random() * 300));
            continue;
          }
          break;
        }
      }
    }

    throw (
      lastError ??
      new AiProviderError(
        'QUOTA_EXHAUSTED',
        'deterministic',
        'All configured free AI providers are currently unavailable or exhausted'
      )
    );
  }
}
