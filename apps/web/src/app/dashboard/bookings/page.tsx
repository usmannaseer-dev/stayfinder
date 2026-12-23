'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BookingDto, BookingStatus, PaginatedResponse } from '@stayfinder/shared';
import { useToast } from '@/components/providers';
import { TableSkeleton } from '@/components/skeletons';
import { Badge, Button, EmptyState, ErrorRetryCard } from '@/components/ui/primitives';
import { formatDateShort, formatPkr } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

const STATUS_TONE: Record<BookingStatus, 'warning' | 'success' | 'danger' | 'neutral' | 'info'> = {
  requested: 'warning',
  confirmed: 'success',
  declined: 'danger',
  cancelled: 'neutral',
  completed: 'info',
};

export default function DashboardBookingsPage() {
  const [tab, setTab] = useState<'guest' | 'host'>('guest');
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.bookings(tab),
    queryFn: () =>
      apiFetch<PaginatedResponse<BookingDto>>(
        `/api/v1/bookings/mine?as=${tab}&limit=25`
      ),
    staleTime: 0,
  });

  const actionMutation = useMutation({
    mutationFn: ({
      id,
      action,
    }: {
      id: string;
      action: 'confirm' | 'decline' | 'cancel' | 'complete';
    }) =>
      apiFetch(`/api/v1/bookings/${id}/${action}`, {
        method: 'POST',
        body: {},
      }),
    onSuccess: (_res, vars) => {
      toast({ title: `Booking ${vars.action}ed`, variant: 'success' });
      void qc.invalidateQueries({ queryKey: ['bookings'] });
    },
    onError: (err) => {
      toast({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Unable to update booking.',
        variant: 'error',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-primary">Bookings &amp; Requests</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Only confirmed bookings lock listing dates. No online payments are processed.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-border bg-surface p-1">
          <button
            type="button"
            onClick={() => setTab('guest')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'guest'
                ? 'bg-brand-primary text-white'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            My Trips (Guest)
          </button>
          <button
            type="button"
            onClick={() => setTab('host')}
            className={`cursor-pointer rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'host'
                ? 'bg-brand-primary text-white'
                : 'text-ink-secondary hover:text-ink-primary'
            }`}
          >
            Incoming Requests (Host)
          </button>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : isError ? (
        <ErrorRetryCard onRetry={() => void refetch()} />
      ) : !data?.data.length ? (
        <EmptyState
          title={tab === 'guest' ? 'No booking requests yet' : 'No incoming host requests'}
          description={
            tab === 'guest'
              ? 'Explore approved stays across Pakistan and submit a request.'
              : 'When guests request your approved listings, you can confirm or decline them here.'
          }
          action={
            <Link href="/stays">
              <Button variant="primary" size="sm">
                Explore Stays
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-4">
          {data.data.map((b) => (
            <div
              key={b.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/stays/${b.listing.slug || b.listing.id}`}
                    className="text-base font-bold text-ink-primary hover:text-brand-primary"
                  >
                    {b.listing.title}
                  </Link>
                  <Badge tone={STATUS_TONE[b.status]}>{b.status}</Badge>
                </div>
                <p className="text-sm text-ink-secondary tabular-nums">
                  {formatDateShort(b.checkIn)} → {formatDateShort(b.checkOut)} ({b.nights} night
                  {b.nights === 1 ? '' : 's'}) · {b.guestCount} guest
                  {b.guestCount === 1 ? '' : 's'} ·{' '}
                  <strong className="text-ink-primary">{formatPkr(b.total)}</strong>
                </p>
                <p className="text-xs text-ink-muted">
                  {tab === 'guest' ? `Host: ${b.host.name}` : `Guest: ${b.guest.name}`}
                  {b.guestNote ? ` · Note: "${b.guestNote}"` : ''}
                  {b.hostDecisionNote ? ` · Decision: "${b.hostDecisionNote}"` : ''}
                </p>
              </div>

              <div className="flex flex-wrap gap-2">
                {tab === 'guest' && (b.status === 'requested' || b.status === 'confirmed') && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={actionMutation.isPending}
                    onClick={() => actionMutation.mutate({ id: b.id, action: 'cancel' })}
                  >
                    Cancel Request
                  </Button>
                )}

                {tab === 'host' && b.status === 'requested' && (
                  <>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={actionMutation.isPending}
                      onClick={() => actionMutation.mutate({ id: b.id, action: 'confirm' })}
                    >
                      Confirm
                    </Button>
                    <Button
                      variant="danger"
                      size="sm"
                      disabled={actionMutation.isPending}
                      onClick={() => actionMutation.mutate({ id: b.id, action: 'decline' })}
                    >
                      Decline
                    </Button>
                  </>
                )}

                {tab === 'host' && b.status === 'confirmed' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={actionMutation.isPending}
                    onClick={() => actionMutation.mutate({ id: b.id, action: 'complete' })}
                  >
                    Mark Completed
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
