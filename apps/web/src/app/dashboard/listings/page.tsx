'use client';

import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Archive, Pencil, PlusCircle } from 'lucide-react';
import type {
  ListingCardDto,
  ListingStatus,
  PaginatedResponse,
} from '@stayfinder/shared';
import { useToast } from '@/components/providers';
import { TableSkeleton } from '@/components/skeletons';
import { Badge, Button, EmptyState, ErrorRetryCard } from '@/components/ui/primitives';
import { formatPkr } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

const STATUS_TONE: Record<ListingStatus, 'warning' | 'success' | 'danger' | 'neutral'> = {
  pending: 'warning',
  approved: 'success',
  rejected: 'danger',
  archived: 'neutral',
};

export default function HostListingsPage() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.myListings(),
    queryFn: () =>
      apiFetch<PaginatedResponse<ListingCardDto>>('/api/v1/listings/mine?limit=30'),
  });

  const archiveMutation = useMutation({
    mutationFn: (id: string) =>
      apiFetch(`/api/v1/listings/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast({ title: 'Listing archived', variant: 'info' });
      void qc.invalidateQueries({ queryKey: queryKeys.myListings() });
    },
    onError: (err) => {
      toast({
        title: 'Could not archive listing',
        description: err instanceof Error ? err.message : 'Action failed.',
        variant: 'error',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-primary">My Listings</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            New stays start in pending status until approved by an administrator.
          </p>
        </div>
        <Link href="/dashboard/listings/new">
          <Button variant="primary">
            <PlusCircle className="h-4 w-4" />
            List a Stay
          </Button>
        </Link>
      </div>

      {isLoading ? (
        <TableSkeleton rows={4} />
      ) : isError ? (
        <ErrorRetryCard onRetry={() => void refetch()} />
      ) : !data?.data.length ? (
        <EmptyState
          title="You haven’t listed a stay yet"
          description="Publish your first property in Pakistan with our AI Listing Writer assistant."
          action={
            <Link href="/dashboard/listings/new">
              <Button variant="primary" size="sm">
                Create your first listing
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {data.data.map((l) => (
            <div
              key={l.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-border bg-surface p-5 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/stays/${l.slug}`}
                    className="text-base font-bold text-ink-primary hover:text-brand-primary"
                  >
                    {l.title}
                  </Link>
                  <Badge tone={STATUS_TONE[l.status]}>{l.status}</Badge>
                </div>
                <p className="mt-1 text-sm text-ink-secondary tabular-nums">
                  {l.city} · {formatPkr(l.pricePerNight)} / night · {l.guests} guests ·{' '}
                  {l.bedrooms} bed
                </p>
              </div>
              <div className="flex items-center gap-2">
                <Link href={`/stays/${l.slug}`}>
                  <Button variant="secondary" size="sm">
                    View
                  </Button>
                </Link>
                <Link href={`/dashboard/listings/${l.id}/edit`}>
                  <Button variant="secondary" size="sm">
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                </Link>
                {l.status !== 'archived' && (
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={archiveMutation.isPending}
                    onClick={() => archiveMutation.mutate(l.id)}
                  >
                    <Archive className="h-4 w-4" />
                    Archive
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
