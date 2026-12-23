'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { Building2, CalendarCheck, Heart, PlusCircle } from 'lucide-react';
import type {
  BookingDto,
  ListingCardDto,
  PaginatedResponse,
} from '@stayfinder/shared';
import { Button } from '@/components/ui/primitives';
import { useCurrentUser, useFavoritesQuery } from '@/features/auth/hooks';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

export default function DashboardOverviewPage() {
  const { data: user } = useCurrentUser();
  const { data: guestBookings } = useQuery({
    queryKey: queryKeys.bookings('guest'),
    queryFn: () =>
      apiFetch<PaginatedResponse<BookingDto>>('/api/v1/bookings/mine?as=guest&limit=5'),
  });
  const { data: hostBookings } = useQuery({
    queryKey: queryKeys.bookings('host'),
    queryFn: () =>
      apiFetch<PaginatedResponse<BookingDto>>('/api/v1/bookings/mine?as=host&limit=5'),
  });
  const { data: myListings } = useQuery({
    queryKey: queryKeys.myListings(),
    queryFn: () =>
      apiFetch<PaginatedResponse<ListingCardDto>>('/api/v1/listings/mine?limit=5'),
  });
  const { data: favs } = useFavoritesQuery(Boolean(user));

  const cards = [
    {
      label: 'My Trips (Guest)',
      value: guestBookings?.meta.total ?? 0,
      href: '/dashboard/bookings',
      icon: CalendarCheck,
    },
    {
      label: 'Host Requests',
      value: hostBookings?.meta.total ?? 0,
      href: '/dashboard/bookings',
      icon: CalendarCheck,
    },
    {
      label: 'My Listings',
      value: myListings?.meta.total ?? 0,
      href: '/dashboard/listings',
      icon: Building2,
    },
    {
      label: 'Saved Stays',
      value: favs?.meta.total ?? 0,
      href: '/dashboard/favorites',
      icon: Heart,
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-ink-primary">
            Welcome back, {user?.name}
          </h1>
          <p className="mt-1 text-sm text-ink-secondary">
            Manage your Pakistan stays, incoming host requests, and saved properties.
          </p>
        </div>
        <Link href="/dashboard/listings/new">
          <Button variant="primary">
            <PlusCircle className="h-4 w-4" />
            List a Stay
          </Button>
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => {
          const Icon = c.icon;
          return (
            <Link
              key={c.label}
              href={c.href}
              className="rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-card)] transition-shadow hover:shadow-[var(--shadow-card-hover)]"
            >
              <Icon className="h-5 w-5 text-brand-primary" />
              <p className="mt-3 text-2xl font-bold text-ink-primary tabular-nums">
                {c.value}
              </p>
              <p className="mt-0.5 text-xs font-medium text-ink-secondary">{c.label}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
