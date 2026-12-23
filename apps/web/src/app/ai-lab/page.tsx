'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bot,
  Cpu,
  FileText,
  Lock,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type {
  AiChatResponseDto,
  AiListingDraftResponseDto,
  AiModerationResponseDto,
  AiTraceDto,
  AiUsageResponseDto,
  ApiResponse,
} from '@stayfinder/shared';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { ListingCard } from '@/components/listing/listing-card';
import { AiChatSkeleton } from '@/components/skeletons';
import { Badge, Button, Input } from '@/components/ui/primitives';
import { useCurrentUser } from '@/features/auth/hooks';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

function TraceInspector({ trace }: { trace: AiTraceDto }) {
  return (
    <details className="rounded-2xl border border-border bg-canvas p-4 font-mono text-xs">
      <summary className="cursor-pointer font-sans text-xs font-semibold text-ink-primary">
        Live Backend Trace · {trace.provider} ({trace.model}) · {trace.totalLatencyMs}ms ·{' '}
        {trace.stepCount} LangGraph step{trace.stepCount === 1 ? '' : 's'}
        {trace.degradedMode ? ' · DEGRADED FALLBACK' : ''}
      </summary>
      <div className="mt-3 space-y-2 text-ink-secondary">
        <p>Run ID: {trace.runId}</p>
        <p>
          Tokens:{' '}
          {trace.tokenEstimate
            ? `${trace.tokenEstimate.input} in / ${trace.tokenEstimate.output} out`
            : 'Not reported by provider (never fabricated)'}
        </p>
        {trace.toolsCalled.length > 0 ? (
          <div>
            <p className="font-semibold text-ink-primary">Authorized Tool Calls:</p>
            <ul className="mt-1 space-y-1 pl-4">
              {trace.toolsCalled.map((t, i) => (
                <li key={i}>
                  • {t.name} — {t.status} ({t.resultCount} results, {t.durationMs}ms)
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p>Tools called: None (stateless workflow)</p>
        )}
      </div>
    </details>
  );
}

export default function AiLabPage() {
  const { data: user } = useCurrentUser();
  const qc = useQueryClient();
  const [activeTab, setActiveTab] = useState<'search' | 'help' | 'writer' | 'moderate'>(
    'search'
  );

  // Search Concierge state
  const [searchPrompt, setSearchPrompt] = useState(
    'Find a family villa in Lahore under PKR 30,000 with Wi-Fi'
  );
  const [searchResult, setSearchResult] = useState<AiChatResponseDto | null>(null);

  // Help Assistant state
  const [helpPrompt, setHelpPrompt] = useState(
    'Do pending booking requests block dates on the calendar?'
  );
  const [helpResult, setHelpResult] = useState<AiChatResponseDto | null>(null);

  // Listing Writer state
  const [writerCity, setWriterCity] = useState('Islamabad');
  const [writerHighlights, setWriterHighlights] = useState(
    'Quiet Margalla view balcony near Sector F-7 cafes'
  );
  const [writerResult, setWriterResult] = useState<AiListingDraftResponseDto | null>(null);

  // Moderation Assistant state (Admin only)
  const [modListingId, setModListingId] = useState('');
  const [modResult, setModResult] = useState<AiModerationResponseDto | null>(null);

  const { data: usageRes } = useQuery({
    queryKey: queryKeys.aiUsage(user?.role === 'admin'),
    enabled: Boolean(user),
    queryFn: () =>
      apiFetch<ApiResponse<AiUsageResponseDto>>(
        `/api/v1/ai/usage${user?.role === 'admin' ? '?scope=global' : ''}`
      ),
  });

  const searchMutation = useMutation({
    mutationFn: () =>
      apiFetch<ApiResponse<AiChatResponseDto>>('/api/v1/ai/chat', {
        method: 'POST',
        body: { agent: 'search_concierge', message: searchPrompt },
      }),
    onSuccess: (res) => {
      setSearchResult(res.data);
      void qc.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const helpMutation = useMutation({
    mutationFn: () =>
      apiFetch<ApiResponse<AiChatResponseDto>>('/api/v1/ai/chat', {
        method: 'POST',
        body: { agent: 'help_assistant', message: helpPrompt },
      }),
    onSuccess: (res) => {
      setHelpResult(res.data);
      void qc.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const writerMutation = useMutation({
    mutationFn: () =>
      apiFetch<ApiResponse<AiListingDraftResponseDto>>('/api/v1/ai/listing-draft', {
        method: 'POST',
        body: {
          type: 'apartment',
          city: writerCity,
          neighborhood: 'Central',
          guests: 4,
          bedrooms: 2,
          bathrooms: 2,
          pricePerNight: 16500,
          amenities: ['wifi', 'ac', 'kitchen', 'workspace'],
          highlights: writerHighlights,
        },
      }),
    onSuccess: (res) => {
      setWriterResult(res.data);
      void qc.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const modMutation = useMutation({
    mutationFn: () =>
      apiFetch<ApiResponse<AiModerationResponseDto>>('/api/v1/ai/moderate', {
        method: 'POST',
        body: { listingId: modListingId.trim() },
      }),
    onSuccess: (res) => {
      setModResult(res.data);
      void qc.invalidateQueries({ queryKey: ['ai', 'usage'] });
    },
  });

  const quota = usageRes?.data.quota;

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main id="main-content" className="mx-auto w-full max-w-[1440px] flex-1 space-y-8 px-4 py-10 sm:px-6 lg:px-10">
        {/* Header + Quota Status Bar */}
        <div className="flex flex-col justify-between gap-4 rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-card)] lg:flex-row lg:items-center">
          <div>
            <Badge tone="info" className="mb-2">
              <Sparkles className="h-3.5 w-3.5" />
              StayFinder AI Lab — Live Backend Workflows
            </Badge>
            <h1 className="text-2xl font-bold text-ink-primary sm:text-3xl">
              Agents, Tool Calling &amp; Grounded RAG
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-ink-secondary">
              Every demo executes the real Express + LangGraph.js backend with strict Zod tool
              schemas, PII redaction, MongoDB daily free-tier quotas, and zero fabricated traces.
            </p>
          </div>

          {quota ? (
            <div className="rounded-2xl border border-border bg-canvas px-4 py-3 text-xs">
              <div className="flex items-center gap-2 font-semibold text-ink-primary">
                <Cpu className="h-4 w-4 text-brand-primary" />
                {quota.activeProvider} · <span className="font-mono">{quota.activeModel}</span>
              </div>
              <p className="mt-1 text-ink-secondary tabular-nums">
                Daily Quota: <strong>{quota.usedToday}</strong> / {quota.dailyLimit} used (
                {quota.remainingToday} remaining)
              </p>
            </div>
          ) : (
            <Link href="/login?next=/ai-lab">
              <Button variant="primary">Sign in to Run Live Agents</Button>
            </Link>
          )}
        </div>

        {/* Agent Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'search', label: '1. Search Concierge', icon: Search },
            { id: 'help', label: '2. RAG Help Assistant', icon: FileText },
            { id: 'writer', label: '3. Listing Writer', icon: Wrench },
            { id: 'moderate', label: '4. Moderation Assistant (Admin)', icon: ShieldAlert },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as typeof activeTab)}
                className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? 'border-brand-primary bg-brand-primary text-white'
                    : 'border-border bg-surface text-ink-secondary hover:text-ink-primary'
                }`}
              >
                <Icon className="h-4 w-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {!user ? (
          <div className="rounded-3xl border border-border bg-surface p-8 text-center">
            <Bot className="mx-auto h-10 w-10 text-brand-primary" />
            <h2 className="mt-3 text-lg font-bold text-ink-primary">
              Authentication Required for Live AI Execution
            </h2>
            <p className="mx-auto mt-2 max-w-lg text-sm text-ink-secondary">
              To keep StayFinder’s \$0 free-tier quotas protected against anonymous scraping, AI
              endpoints require an authenticated session. Sign in or register to execute all
              agents live.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link href="/login?next=/ai-lab">
                <Button variant="primary">Sign in</Button>
              </Link>
              <Link href="/register">
                <Button variant="secondary">Create free account</Button>
              </Link>
            </div>
          </div>
        ) : (
          <div className="rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]">
            {activeTab === 'search' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-ink-primary">
                    Search Concierge (Read-Only Tool Calling)
                  </h2>
                  <p className="text-sm text-ink-secondary">
                    Extracts structured PKR filters, queries approved MongoDB listings, and strips
                    any hallucinated IDs.
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    searchMutation.mutate();
                  }}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <Input
                    value={searchPrompt}
                    onChange={(e) => setSearchPrompt(e.target.value)}
                    placeholder="e.g. Mountain cabin in Hunza for 4 guests under PKR 25000"
                  />
                  <Button type="submit" disabled={searchMutation.isPending}>
                    <Send className="h-4 w-4" />
                    Run Concierge
                  </Button>
                </form>

                {searchMutation.isPending && <AiChatSkeleton />}

                {searchResult && !searchMutation.isPending && (
                  <div className="space-y-5">
                    <div className="rounded-2xl border border-brand-primary/20 bg-brand-primary-soft/30 p-4 text-sm text-ink-primary">
                      {searchResult.answer}
                    </div>
                    <TraceInspector trace={searchResult.trace} />
                    {searchResult.listings && searchResult.listings.length > 0 && (
                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {searchResult.listings.map((l) => (
                          <ListingCard key={l.id} listing={l} />
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'help' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-ink-primary">
                    RAG Help Assistant (Role-Filtered Retrieval + Citations)
                  </h2>
                  <p className="text-sm text-ink-secondary">
                    Retrieves approved StayFinder knowledge chunks pre-filtered by your session
                    role, cites exact chunk IDs, and refuses unsupported queries.
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    helpMutation.mutate();
                  }}
                  className="flex flex-col gap-2 sm:flex-row"
                >
                  <Input
                    value={helpPrompt}
                    onChange={(e) => setHelpPrompt(e.target.value)}
                    placeholder="Ask about bookings, cancellations, hosting, or test an out-of-scope question…"
                  />
                  <Button type="submit" disabled={helpMutation.isPending}>
                    <Send className="h-4 w-4" />
                    Ask RAG
                  </Button>
                </form>

                {helpMutation.isPending && <AiChatSkeleton />}

                {helpResult && !helpMutation.isPending && (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-brand-primary/20 bg-brand-primary-soft/30 p-4 text-sm text-ink-primary">
                      {helpResult.answer}
                      {helpResult.insufficientEvidence && (
                        <div className="mt-2">
                          <Badge tone="warning">Declined — Insufficient Evidence</Badge>
                        </div>
                      )}
                    </div>
                    {helpResult.citations && helpResult.citations.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {helpResult.citations.map((c) => (
                          <Badge key={c.chunkId} tone="info">
                            {c.sourceTitle} · {c.chunkId} (score {c.score})
                          </Badge>
                        ))}
                      </div>
                    )}
                    <TraceInspector trace={helpResult.trace} />
                  </div>
                )}
              </div>
            )}

            {activeTab === 'writer' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-ink-primary">
                    Listing Writer (Deterministic Fact Audit)
                  </h2>
                  <p className="text-sm text-ink-secondary">
                    Drafts original listing copy strictly from host facts with zero DB write tools
                    and an automated fact-check preventing invented amenities or Superhost claims.
                  </p>
                </div>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    writerMutation.mutate();
                  }}
                  className="grid grid-cols-1 gap-3 sm:grid-cols-3"
                >
                  <Input
                    value={writerCity}
                    onChange={(e) => setWriterCity(e.target.value)}
                    placeholder="City"
                  />
                  <Input
                    className="sm:col-span-2"
                    value={writerHighlights}
                    onChange={(e) => setWriterHighlights(e.target.value)}
                    placeholder="Factual highlights…"
                  />
                  <Button type="submit" disabled={writerMutation.isPending}>
                    Generate Fact-Checked Draft
                  </Button>
                </form>

                {writerMutation.isPending && <AiChatSkeleton />}

                {writerResult && !writerMutation.isPending && (
                  <div className="space-y-4">
                    <div className="space-y-2 rounded-2xl border border-border bg-canvas p-5">
                      <h3 className="text-base font-bold text-ink-primary">
                        {writerResult.draft.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-ink-secondary">
                        {writerResult.draft.description}
                      </p>
                      <ul className="list-disc pl-5 text-xs text-ink-secondary">
                        {writerResult.draft.summaryBullets.map((b, i) => (
                          <li key={i}>{b}</li>
                        ))}
                      </ul>
                    </div>
                    <TraceInspector trace={writerResult.trace} />
                  </div>
                )}
              </div>
            )}

            {activeTab === 'moderate' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-ink-primary">
                    Moderation Assistant (Admin-Only Advisory)
                  </h2>
                  <p className="text-sm text-ink-secondary">
                    Flags suspicious copy and detects duplicate similarity via vector search. Never
                    auto-approves or auto-rejects listings.
                  </p>
                </div>

                {user.role !== 'admin' ? (
                  <div className="flex items-start gap-3 rounded-2xl border border-warning/30 bg-warning-soft p-5 text-sm text-warning">
                    <Lock className="mt-0.5 h-5 w-5 shrink-0" />
                    <div>
                      <p className="font-semibold">Administrator Access Only (RBAC Enforced)</p>
                      <p className="mt-1 text-xs">
                        Your current session has role <strong>{user.role}</strong>. Requests to{' '}
                        <code>POST /api/v1/ai/moderate</code> are rejected with HTTP 403 by the
                        Express backend and inside the LangGraph tool boundary.
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        modMutation.mutate();
                      }}
                      className="flex flex-col gap-2 sm:flex-row"
                    >
                      <Input
                        required
                        value={modListingId}
                        onChange={(e) => setModListingId(e.target.value)}
                        placeholder="Paste 24-char Listing ObjectId (or run directly from /admin/listings)…"
                      />
                      <Button type="submit" disabled={modMutation.isPending}>
                        Run Advisory Scan
                      </Button>
                    </form>
                    {modMutation.isPending && <AiChatSkeleton />}
                    {modResult && !modMutation.isPending && (
                      <div className="space-y-4">
                        <div className="rounded-2xl border border-border bg-canvas p-4 text-sm">
                          <p className="font-bold">
                            Risk: {modResult.recommendation.riskLevel} · Suggested:{' '}
                            {modResult.recommendation.suggestedAction}
                          </p>
                          <ul className="mt-2 list-disc pl-5 text-xs text-ink-secondary">
                            {modResult.recommendation.reasons.map((r, i) => (
                              <li key={i}>{r}</li>
                            ))}
                          </ul>
                        </div>
                        <TraceInspector trace={modResult.trace} />
                      </div>
                    )}
                  </>
                )}
              </div>
            )}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
