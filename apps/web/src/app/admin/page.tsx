'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import type { ApiResponse } from '@stayfinder/shared';
import { TableSkeleton } from '@/components/skeletons';
import { Button, ErrorRetryCard } from '@/components/ui/primitives';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

interface AdminStatsDto {
  users: { total: number; blocked: number };
  listings: {
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    seedOwned: number;
  };
  bookings: { total: number; requested: number; confirmed: number };
  ai: { runsToday: number };
  storage: { estimatedDbMb: number | null; atlasM0LimitMb: number };
}

export default function AdminOverviewPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.adminStats,
    queryFn: () => apiFetch<ApiResponse<AdminStatsDto>>('/api/v1/admin/stats'),
    staleTime: 0,
  });

  if (isLoading) return <TableSkeleton rows={4} />;
  if (isError || !data) return <ErrorRetryCard onRetry={() => void refetch()} />;

  const s = data.data;
  const metrics = [
    { label: 'Total Users', value: s.users.total, sub: `${s.users.blocked} blocked` },
    {
      label: 'Listings',
      value: s.listings.total,
      sub: `${s.listings.pending} pending · ${s.listings.approved} approved · ${s.listings.seedOwned} seed`,
    },
    {
      label: 'Bookings',
      value: s.bookings.total,
      sub: `${s.bookings.requested} requested · ${s.bookings.confirmed} confirmed`,
    },
    {
      label: 'AI Runs Today',
      value: s.ai.runsToday,
      sub:
        s.storage.estimatedDbMb !== null
          ? `DB ~${s.storage.estimatedDbMb} MB / ${s.storage.atlasM0LimitMb} MB M0`
          : 'Atlas M0 Free (512 MB cap)',
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-primary">Admin Overview</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Real-time operational stats, pending moderation queue, and Atlas M0 storage posture.
          </p>
        </div>
        <Link href="/admin/listings">
          <Button variant="accent">Review Pending Listings ({s.listings.pending})</Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((m) => (
          <div
            key={m.label}
            className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)]"
          >
            <p className="text-xs font-semibold text-ink-muted uppercase">{m.label}</p>
            <p className="mt-2 text-3xl font-bold text-ink-primary tabular-nums">{m.value}</p>
            <p className="mt-1 text-xs text-ink-secondary">{m.sub}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
