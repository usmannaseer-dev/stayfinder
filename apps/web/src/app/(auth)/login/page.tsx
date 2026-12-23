'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '@stayfinder/shared';
import type { z } from 'zod';
import { Button, Input } from '@/components/ui/primitives';
import { useAuthMutations } from '@/features/auth/hooks';

type LoginFormValues = z.infer<typeof loginSchema>;

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { login } = useAuthMutations();

  const nextParam = searchParams.get('next');
  const safeNext =
    nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//')
      ? nextParam
      : '/dashboard';

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
  });

  async function onSubmit(values: LoginFormValues) {
    try {
      await login.mutateAsync(values);
      router.push(safeNext);
    } catch {
      // Error surfaced cleanly below
    }
  }

  return (
    <div className="rounded-3xl border border-border bg-surface p-7 shadow-[var(--shadow-card-hover)]">
      <h1 className="text-2xl font-bold text-ink-primary">Sign in to StayFinder</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Manage booking requests, saved stays, listings, and AI assistants.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
        <div>
          <label htmlFor="email" className="mb-1.5 block text-xs font-semibold text-ink-secondary uppercase">
            Email address
          </label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            {...register('email')}
          />
          {errors.email && (
            <p className="mt-1 text-xs text-danger">{errors.email.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="password" className="mb-1.5 block text-xs font-semibold text-ink-secondary uppercase">
            Password
          </label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            placeholder="••••••••"
            {...register('password')}
          />
          {errors.password && (
            <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
          )}
        </div>

        {login.isError && (
          <div role="alert" className="rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
            {login.error instanceof Error ? login.error.message : 'Invalid email or password'}
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={login.isPending}
        >
          {login.isPending ? 'Signing in…' : 'Sign in'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-secondary">
        New to StayFinder?{' '}
        <Link href="/register" className="font-semibold text-brand-primary hover:underline">
          Create an account
        </Link>
      </p>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-3xl bg-muted" />}>
      <LoginFormInner />
    </Suspense>
  );
}
