'use client';

import { useQuery } from '@tanstack/react-query';
import type { AuditLogDto, PaginatedResponse } from '@stayfinder/shared';
import { TableSkeleton } from '@/components/skeletons';
import { Badge, EmptyState, ErrorRetryCard } from '@/components/ui/primitives';
import { formatDateShort } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

export default function AdminAuditPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.adminAudit(1),
    queryFn: () =>
      apiFetch<PaginatedResponse<AuditLogDto>>('/api/v1/admin/audit-logs?limit=30'),
    staleTime: 0,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-primary">Audit Logs</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Append-only record of moderation decisions, user blocks, booking actions, and token security alerts.
        </p>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <ErrorRetryCard onRetry={() => void refetch()} />
      ) : !data?.data.length ? (
        <EmptyState title="No audit events yet" description="Admin actions will be logged here." />
      ) : (
        <div className="space-y-2.5">
          {data.data.map((log) => (
            <div
              key={log.id}
              className="rounded-2xl border border-border bg-surface p-4 font-mono text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Badge tone="info">{log.action}</Badge>
                  <span className="font-sans font-semibold text-ink-primary">
                    {log.actor.name} ({log.actor.role})
                  </span>
                </div>
                <span className="text-ink-muted">{formatDateShort(log.createdAt)}</span>
              </div>
              <p className="mt-2 text-ink-secondary">
                Target: {log.targetType} / {log.targetId}
                {log.requestId ? ` · Req: ${log.requestId}` : ''}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
