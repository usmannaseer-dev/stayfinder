'use client';

import { useQuery } from '@tanstack/react-query';
import type { BookingDto, PaginatedResponse } from '@stayfinder/shared';
import { TableSkeleton } from '@/components/skeletons';
import { Badge, EmptyState, ErrorRetryCard } from '@/components/ui/primitives';
import { formatDateShort, formatPkr } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

export default function AdminBookingsPage() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.adminBookings(),
    queryFn: () =>
      apiFetch<PaginatedResponse<BookingDto>>('/api/v1/admin/bookings?limit=30'),
    staleTime: 0,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-primary">Platform Bookings</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Oversight view across all StayFinder booking requests and confirmations.
        </p>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <ErrorRetryCard onRetry={() => void refetch()} />
      ) : !data?.data.length ? (
        <EmptyState
          title="No bookings recorded yet"
          description="Booking requests submitted by guests will appear here."
        />
      ) : (
        <div className="space-y-3">
          {data.data.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between gap-2 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-ink-primary">{b.listing.title}</span>
                  <Badge tone="primary">{b.status}</Badge>
                </div>
                <p className="text-xs text-ink-secondary tabular-nums">
                  Guest: {b.guest.name} · Host: {b.host.name} · {formatDateShort(b.checkIn)} →{' '}
                  {formatDateShort(b.checkOut)} · {formatPkr(b.total)}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
