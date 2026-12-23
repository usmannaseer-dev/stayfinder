'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles } from 'lucide-react';
import type {
  AiModerationResponseDto,
  ApiResponse,
  ListingCardDto,
  ListingStatus,
  PaginatedResponse,
} from '@stayfinder/shared';
import { useToast } from '@/components/providers';
import { TableSkeleton } from '@/components/skeletons';
import {
  Badge,
  Button,
  EmptyState,
  ErrorRetryCard,
  Input,
} from '@/components/ui/primitives';
import { formatPkr } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

export default function AdminListingsPage() {
  const [statusFilter, setStatusFilter] = useState<ListingStatus | ''>('pending');
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});
  const [aiAdvice, setAiAdvice] = useState<Record<string, AiModerationResponseDto>>({});
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.adminListings({ status: statusFilter }),
    queryFn: () => {
      const qs = new URLSearchParams({ limit: '25' });
      if (statusFilter) qs.set('status', statusFilter);
      return apiFetch<PaginatedResponse<ListingCardDto>>(
        `/api/v1/admin/listings?${qs.toString()}`
      );
    },
    staleTime: 0,
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/admin/listings/${id}/approve`, { method: 'PATCH' }),
    onSuccess: () => {
      toast({ title: 'Listing approved and published', variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['admin'] });
      void qc.invalidateQueries({ queryKey: ['listings'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch(`/api/v1/admin/listings/${id}/reject`, {
        method: 'PATCH',
        body: { reason },
      }),
    onSuccess: () => {
      toast({ title: 'Listing rejected with reason', variant: 'info' });
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => {
      toast({
        title: 'Rejection failed',
        description: err instanceof Error ? err.message : 'Provide at least 5 characters.',
        variant: 'error',
      });
    },
  });

  const aiModerateMutation = useMutation({
    mutationFn: (listingId: string) =>
      apiFetch<ApiResponse<AiModerationResponseDto>>('/api/v1/ai/moderate', {
        method: 'POST',
        body: { listingId },
      }),
    onSuccess: (res) => {
      setAiAdvice((prev) => ({ ...prev, [res.data.listingId]: res.data }));
      toast({
        title: 'AI moderation recommendation ready',
        description: 'Advisory only — human approval is still required.',
        variant: 'info',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-primary">Listing Moderation Queue</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            AI Moderation Assistant provides advisory risk flags only; admins make all final decisions.
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as ListingStatus | '')}
          className="h-10 rounded-xl border border-border-strong bg-surface px-3 text-sm"
        >
          <option value="pending">Pending review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
          <option value="archived">Archived</option>
          <option value="">All statuses</option>
        </select>
      </div>

      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : isError ? (
        <ErrorRetryCard onRetry={() => void refetch()} />
      ) : !data?.data.length ? (
        <EmptyState
          title="No listings in this queue"
          description="Try switching the status filter above."
        />
      ) : (
        <div className="space-y-4">
          {data.data.map((l) => {
            const advice = aiAdvice[l.id];
            return (
              <div
                key={l.id}
                className="space-y-4 rounded-2xl border border-border bg-surface p-5"
              >
                <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-base font-bold text-ink-primary">{l.title}</h2>
                      <Badge tone="warning">{l.status}</Badge>
                      {l.isSeed && <Badge tone="neutral">Seed</Badge>}
                    </div>
                    <p className="mt-1 text-sm text-ink-secondary tabular-nums">
                      {l.city} · {formatPkr(l.pricePerNight)} / night · {l.guests} guests
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={aiModerateMutation.isPending}
                      onClick={() => aiModerateMutation.mutate(l.id)}
                    >
                      <Sparkles className="h-4 w-4 text-brand-primary" />
                      AI Risk Scan
                    </Button>
                    {l.status !== 'approved' && (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={approveMutation.isPending}
                        onClick={() => approveMutation.mutate(l.id)}
                      >
                        Approve
                      </Button>
                    )}
                  </div>
                </div>

                {advice && (
                  <div className="rounded-xl border border-info/25 bg-info-soft/50 p-4 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge
                        tone={
                          advice.recommendation.riskLevel === 'high'
                            ? 'danger'
                            : advice.recommendation.riskLevel === 'medium'
                              ? 'warning'
                              : 'success'
                        }
                      >
                        AI Risk: {advice.recommendation.riskLevel}
                      </Badge>
                      <span className="font-semibold text-ink-primary">
                        Suggested: {advice.recommendation.suggestedAction}
                      </span>
                      <span className="text-ink-muted">
                        ({advice.trace.provider} · {advice.trace.totalLatencyMs}ms · Human approval required)
                      </span>
                    </div>
                    <ul className="mt-2 list-disc space-y-1 pl-4 text-ink-secondary">
                      {advice.recommendation.reasons.map((r, i) => (
                        <li key={i}>{r}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {l.status !== 'rejected' && (
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Input
                      placeholder="Rejection reason (min 5 chars)…"
                      value={rejectReasons[l.id] || ''}
                      onChange={(e) =>
                        setRejectReasons((prev) => ({ ...prev, [l.id]: e.target.value }))
                      }
                    />
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={rejectMutation.isPending}
                      onClick={() =>
                        rejectMutation.mutate({
                          id: l.id,
                          reason: rejectReasons[l.id] || '',
                        })
                      }
                    >
                      Reject
                    </Button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
