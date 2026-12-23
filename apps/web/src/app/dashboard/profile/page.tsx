'use client';

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiResponse, PublicUserDto } from '@stayfinder/shared';
import { useToast } from '@/components/providers';
import { Button, Input } from '@/components/ui/primitives';
import { useCurrentUser } from '@/features/auth/hooks';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

export default function DashboardProfilePage() {
  const { data: user } = useCurrentUser();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [name, setName] = useState(user?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const profileMutation = useMutation({
    mutationFn: () =>
      apiFetch<ApiResponse<{ user: PublicUserDto }>>('/api/v1/auth/me', {
        method: 'PATCH',
        body: { name },
      }),
    onSuccess: (res) => {
      qc.setQueryData(queryKeys.authMe, res.data.user);
      toast({ title: 'Profile updated', variant: 'success' });
    },
    onError: (err) => {
      toast({
        title: 'Update failed',
        description: err instanceof Error ? err.message : 'Unable to save profile.',
        variant: 'error',
      });
    },
  });

  const passwordMutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/v1/auth/change-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      }),
    onSuccess: () => {
      setCurrentPassword('');
      setNewPassword('');
      toast({
        title: 'Password changed',
        description: 'All other active sessions were revoked.',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({
        title: 'Password change failed',
        description: err instanceof Error ? err.message : 'Check your current password.',
        variant: 'error',
      });
    },
  });

  return (
    <div className="max-w-xl space-y-8">
      <div>
        <h1 className="text-2xl font-bold text-ink-primary">Profile &amp; Security</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Account email: <strong className="text-ink-primary">{user?.email}</strong> · Role:{' '}
          <strong className="text-ink-primary">{user?.role}</strong>
        </p>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          profileMutation.mutate();
        }}
        className="space-y-4 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 className="text-base font-bold text-ink-primary">Display Name</h2>
        <Input
          required
          minLength={2}
          maxLength={80}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Button type="submit" disabled={profileMutation.isPending}>
          {profileMutation.isPending ? 'Saving…' : 'Save Profile'}
        </Button>
      </form>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          passwordMutation.mutate();
        }}
        className="space-y-4 rounded-2xl border border-border bg-surface p-6"
      >
        <h2 className="text-base font-bold text-ink-primary">Change Password</h2>
        <p className="text-xs text-ink-secondary">
          Updating your password automatically revokes all other refresh sessions.
        </p>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
            Current Password
          </label>
          <Input
            type="password"
            required
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
            New Password (8–72 characters)
          </label>
          <Input
            type="password"
            required
            minLength={8}
            maxLength={72}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" disabled={passwordMutation.isPending}>
          {passwordMutation.isPending ? 'Updating…' : 'Update Password'}
        </Button>
      </form>
    </div>
  );
}
