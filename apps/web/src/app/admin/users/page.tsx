'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PaginatedResponse, PublicUserDto } from '@stayfinder/shared';
import { useToast } from '@/components/providers';
import { TableSkeleton } from '@/components/skeletons';
import { Badge, Button, ErrorRetryCard, Input } from '@/components/ui/primitives';
import { useCurrentUser } from '@/features/auth/hooks';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

export default function AdminUsersPage() {
  const [search, setSearch] = useState('');
  const { data: me } = useCurrentUser();
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.adminUsers({ q: search }),
    queryFn: () => {
      const qs = new URLSearchParams({ limit: '30' });
      if (search.trim()) qs.set('q', search.trim());
      return apiFetch<PaginatedResponse<PublicUserDto>>(
        `/api/v1/admin/users?${qs.toString()}`
      );
    },
    staleTime: 0,
  });

  const blockMutation = useMutation({
    mutationFn: ({ id, isBlocked }: { id: string; isBlocked: boolean }) =>
      apiFetch(`/api/v1/admin/users/${id}/block`, {
        method: 'PATCH',
        body: {
          isBlocked,
          reason: isBlocked ? 'Suspended by administrator' : '',
        },
      }),
    onSuccess: (_res, vars) => {
      toast({
        title: vars.isBlocked ? 'User blocked & sessions revoked' : 'User unblocked',
        variant: 'info',
      });
      void qc.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (err) => {
      toast({
        title: 'Action failed',
        description: err instanceof Error ? err.message : 'Could not update user.',
        variant: 'error',
      });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-primary">Users &amp; Access</h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Blocking a user immediately revokes active refresh sessions and writes an audit record.
          </p>
        </div>
        <Input
          className="max-w-xs"
          placeholder="Search name or email…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError ? (
        <ErrorRetryCard onRetry={() => void refetch()} />
      ) : (
        <div className="space-y-3">
          {data?.data.map((u) => (
            <div
              key={u.id}
              className="flex flex-col justify-between gap-3 rounded-2xl border border-border bg-surface p-4 sm:flex-row sm:items-center"
            >
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-ink-primary">{u.name}</span>
                  <Badge tone={u.role === 'admin' ? 'accent' : 'neutral'}>{u.role}</Badge>
                  {u.isBlocked && <Badge tone="danger">Blocked</Badge>}
                </div>
                <p className="text-xs text-ink-secondary">{u.email}</p>
              </div>
              {me?.id !== u.id && (
                <Button
                  variant={u.isBlocked ? 'secondary' : 'danger'}
                  size="sm"
                  disabled={blockMutation.isPending}
                  onClick={() =>
                    blockMutation.mutate({ id: u.id, isBlocked: !u.isBlocked })
                  }
                >
                  {u.isBlocked ? 'Unblock' : 'Block User'}
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
