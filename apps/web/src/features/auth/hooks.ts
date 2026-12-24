'use client';

import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ApiResponse, ListingCardDto, PublicUserDto } from '@stayfinder/shared';
import { useToast } from '@/components/providers';
import { queryKeys } from '@/lib/query-keys';
import {
  apiFetch,
  clearClientSessionHint,
  hasSessionHintCookie,
  onSessionExpired,
} from '@/services/api-client';

export function useCurrentUser() {
  const qc = useQueryClient();

  useEffect(() => {
    return onSessionExpired(() => {
      qc.setQueryData(queryKeys.authMe, null);
      qc.removeQueries({ queryKey: queryKeys.favorites });
      qc.removeQueries({ queryKey: ['bookings'] });
    });
  }, [qc]);

  return useQuery({
    queryKey: queryKeys.authMe,
    queryFn: async () => {
      // Logged-out visitors without an active session hint are treated immediately as anonymous
      // without triggering unnecessary 401 network calls to /api/v1/auth/me or /auth/refresh.
      if (!hasSessionHintCookie()) {
        return null;
      }
      try {
        const res = await apiFetch<ApiResponse<{ user: PublicUserDto }>>('/api/v1/auth/me');
        return res.data.user;
      } catch {
        clearClientSessionHint();
        return null;
      }
    },
    staleTime: 5 * 60_000,
    retry: false,
  });
}

export function useAuthMutations() {
  const qc = useQueryClient();
  const { toast } = useToast();

  const login = useMutation({
    mutationFn: (payload: { email: string; password: string }) =>
      apiFetch<ApiResponse<{ user: PublicUserDto }>>('/api/v1/auth/login', {
        method: 'POST',
        body: payload,
        skipAuthRefresh: true,
      }),
    onSuccess: (res) => {
      qc.setQueryData(queryKeys.authMe, res.data.user);
      void qc.invalidateQueries({ queryKey: queryKeys.favorites });
      toast({ title: `Welcome back, ${res.data.user.name}`, variant: 'success' });
    },
  });

  const register = useMutation({
    mutationFn: (payload: { name: string; email: string; password: string }) =>
      apiFetch<ApiResponse<{ user: PublicUserDto }>>('/api/v1/auth/register', {
        method: 'POST',
        body: payload,
        skipAuthRefresh: true,
      }),
    onSuccess: (res) => {
      qc.setQueryData(queryKeys.authMe, res.data.user);
      toast({ title: 'Account created', description: 'Welcome to StayFinder.', variant: 'success' });
    },
  });

  const logout = useMutation({
    mutationFn: () =>
      apiFetch<void>('/api/v1/auth/logout', {
        method: 'POST',
        skipAuthRefresh: true,
      }),
    onSuccess: () => {
      clearClientSessionHint();
      qc.setQueryData(queryKeys.authMe, null);
      qc.removeQueries({ queryKey: queryKeys.favorites });
      qc.removeQueries({ queryKey: ['bookings'] });
      qc.removeQueries({ queryKey: ['ai', 'concierge-sessions'] });
      toast({ title: 'Signed out', variant: 'info' });
    },
  });

  return { login, register, logout };
}

export function useFavoritesQuery(enabled: boolean) {
  return useQuery({
    queryKey: queryKeys.favorites,
    enabled,
    queryFn: () =>
      apiFetch<{
        data: ListingCardDto[];
        meta: { favoriteIds?: string[]; total: number };
      }>('/api/v1/favorites?limit=50'),
    staleTime: 2 * 60_000,
  });
}

export function useToggleFavorite() {
  const qc = useQueryClient();
  const { toast } = useToast();

  return useMutation({
    mutationFn: async ({
      listingId,
      currentlySaved,
    }: {
      listingId: string;
      currentlySaved: boolean;
    }) => {
      if (currentlySaved) {
        await apiFetch<void>(`/api/v1/favorites/${listingId}`, { method: 'DELETE' });
      } else {
        await apiFetch(`/api/v1/favorites/${listingId}`, { method: 'POST' });
      }
      return { listingId, saved: !currentlySaved };
    },
    onSuccess: (res) => {
      void qc.invalidateQueries({ queryKey: queryKeys.favorites });
      toast({
        title: res.saved ? 'Saved to Favorites' : 'Removed from Favorites',
        variant: 'info',
      });
    },
    onError: (err) => {
      toast({
        title: 'Could not update Favorites',
        description: err instanceof Error ? err.message : 'Please sign in first.',
        variant: 'error',
      });
    },
  });
}
