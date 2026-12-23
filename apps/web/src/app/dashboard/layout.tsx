'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, type ReactNode } from 'react';
import {
  Building2,
  CalendarCheck,
  Heart,
  LayoutDashboard,
  PlusCircle,
  UserCog,
} from 'lucide-react';
import { SiteFooter } from '@/components/layout/site-footer';
import { SiteHeader } from '@/components/layout/site-header';
import { TableSkeleton } from '@/components/skeletons';
import { useCurrentUser } from '@/features/auth/hooks';
import { cn } from '@/lib/utils';

const NAV_LINKS = [
  { href: '/dashboard', label: 'Overview', icon: LayoutDashboard, exact: true },
  { href: '/dashboard/bookings', label: 'Bookings & Requests', icon: CalendarCheck },
  { href: '/dashboard/listings', label: 'My Listings', icon: Building2 },
  { href: '/dashboard/listings/new', label: 'List a Stay', icon: PlusCircle },
  { href: '/dashboard/favorites', label: 'Favorites', icon: Heart },
  { href: '/dashboard/profile', label: 'Profile & Security', icon: UserCog },
];

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: user, isLoading } = useCurrentUser();

  useEffect(() => {
    if (!isLoading && !user) {
      router.replace(`/login?next=${encodeURIComponent(pathname)}`);
    }
  }, [isLoading, user, pathname, router]);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <div className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-4 py-8 sm:px-6 lg:flex-row lg:px-10">
        <aside className="w-full shrink-0 lg:w-60">
          <nav
            aria-label="Dashboard navigation"
            className="flex gap-1.5 overflow-x-auto rounded-2xl border border-border bg-surface p-2 lg:flex-col"
          >
            {NAV_LINKS.map((item) => {
              const Icon = item.icon;
              const active = item.exact
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    'inline-flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors',
                    active
                      ? 'bg-brand-primary-soft text-brand-primary'
                      : 'text-ink-secondary hover:bg-muted hover:text-ink-primary'
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        <main id="main-content" className="min-w-0 flex-1">
          {isLoading || !user ? <TableSkeleton rows={5} /> : children}
        </main>
      </div>
      <SiteFooter />
    </div>
  );
}
