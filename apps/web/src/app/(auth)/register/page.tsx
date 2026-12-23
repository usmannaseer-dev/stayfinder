'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema } from '@stayfinder/shared';
import type { z } from 'zod';
import { Button, Input } from '@/components/ui/primitives';
import { useAuthMutations } from '@/features/auth/hooks';

type RegisterFormValues = z.infer<typeof registerSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const { register: registerMutation } = useAuthMutations();

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
  });

  async function onSubmit(values: RegisterFormValues) {
    try {
      await registerMutation.mutateAsync(values);
      router.push('/dashboard');
    } catch {
      // Handled inline
    }
  }

  return (
    <div className="rounded-3xl border border-border bg-surface p-7 shadow-[var(--shadow-card-hover)]">
      <h1 className="text-2xl font-bold text-ink-primary">Create your account</h1>
      <p className="mt-1 text-sm text-ink-secondary">
        Request stays across Pakistan, host your own property, and explore AI Lab.
      </p>

      <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4">
        <div>
          <label htmlFor="name" className="mb-1.5 block text-xs font-semibold text-ink-secondary uppercase">
            Full name
          </label>
          <Input
            id="name"
            type="text"
            autoComplete="name"
            placeholder="Amina Tariq"
            {...register('name')}
          />
          {errors.name && (
            <p className="mt-1 text-xs text-danger">{errors.name.message}</p>
          )}
        </div>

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
            Password (8–72 characters)
          </label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="At least 8 characters"
            {...register('password')}
          />
          {errors.password && (
            <p className="mt-1 text-xs text-danger">{errors.password.message}</p>
          )}
        </div>

        {registerMutation.isError && (
          <div role="alert" className="rounded-xl border border-danger/20 bg-danger-soft px-3.5 py-2.5 text-xs font-medium text-danger">
            {registerMutation.error instanceof Error
              ? registerMutation.error.message
              : 'Registration failed'}
          </div>
        )}

        <Button
          type="submit"
          variant="primary"
          size="lg"
          className="w-full"
          disabled={registerMutation.isPending}
        >
          {registerMutation.isPending ? 'Creating account…' : 'Create account'}
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-secondary">
        Already have an account?{' '}
        <Link href="/login" className="font-semibold text-brand-primary hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
