'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowRight, MapPin, ShieldCheck, Sparkles } from 'lucide-react';
import type {
  ListingCardDto,
  ListingType,
  PaginatedResponse,
} from '@stayfinder/shared';
import { CategoryBar } from '@/components/listing/category-bar';
import { ListingCard } from '@/components/listing/listing-card';
import { SearchPill } from '@/components/listing/search-pill';
import { ListingGridSkeleton } from '@/components/skeletons';
import { Badge, Button, EmptyState, ErrorRetryCard } from '@/components/ui/primitives';
import { useCurrentUser, useFavoritesQuery } from '@/features/auth/hooks';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

const FEATURED_CITIES = [
  { name: 'Lahore', tagline: 'Courtyard villas & DHA stays' },
  { name: 'Islamabad', tagline: 'Margalla views & modern flats' },
  { name: 'Karachi', tagline: 'Clifton & DHA coastal retreats' },
  { name: 'Hunza', tagline: 'Stone cabins & Karakoram peaks' },
  { name: 'Murree', tagline: 'Deodar pine chalets' },
  { name: 'Skardu', tagline: 'Valley lodges & Balti stone homes' },
];

export default function HomePage() {
  const [selectedType, setSelectedType] = useState<ListingType | ''>('');
  const { data: user } = useCurrentUser();
  const { data: favs } = useFavoritesQuery(Boolean(user));
  const favSet = new Set(favs?.meta?.favoriteIds ?? []);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.listings({ home: true, type: selectedType }),
    queryFn: () => {
      const params = new URLSearchParams({ limit: '12', page: '1' });
      if (selectedType) params.set('type', selectedType);
      return apiFetch<PaginatedResponse<ListingCardDto>>(
        `/api/v1/listings?${params.toString()}`
      );
    },
  });

  return (
    <div>
      {/* Hero Discovery Band */}
      <section className="border-b border-border bg-gradient-to-b from-brand-primary-soft/65 via-canvas to-canvas">
        <div className="mx-auto max-w-[1440px] px-4 pt-10 pb-12 sm:px-6 lg:px-10 lg:pt-14 lg:pb-16">
          <div className="mx-auto max-w-3xl text-center">
            <Badge tone="primary" className="mb-4">
              <Sparkles className="h-3.5 w-3.5" />
              Curated Stays Across Pakistan · Priced in PKR
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-ink-primary sm:text-5xl">
              Find calm, architectural stays from{' '}
              <span className="text-brand-primary">Lahore to Hunza</span>
            </h1>
            <p className="mt-4 text-base text-ink-secondary sm:text-lg">
              Browse 50 demo properties across Pakistan, explore interactive vector maps, submit
              conflict-safe booking requests, or ask our AI Search Concierge.
            </p>
          </div>

          <div className="mt-8">
            <SearchPill />
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {FEATURED_CITIES.map((c) => (
              <Link
                key={c.name}
                href={`/stays?city=${encodeURIComponent(c.name)}`}
                className="group rounded-2xl border border-border bg-surface p-3.5 shadow-[var(--shadow-card)] transition-all hover:border-brand-primary hover:shadow-[var(--shadow-card-hover)]"
              >
                <div className="flex items-center gap-1.5 text-sm font-semibold text-ink-primary group-hover:text-brand-primary">
                  <MapPin className="h-3.5 w-3.5 text-brand-primary" />
                  {c.name}
                </div>
                <p className="mt-1 text-xs text-ink-muted">{c.tagline}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Main Discovery Feed */}
      <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              Explore Approved Stays
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Filter by property type or open the split-screen map to explore neighborhoods.
            </p>
          </div>
          <Link href="/stays">
            <Button variant="secondary" size="sm">
              Open Map &amp; All Filters
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </div>

        <div className="mb-6">
          <CategoryBar selected={selectedType} onSelect={setSelectedType} />
        </div>

        {isLoading ? (
          <ListingGridSkeleton count={12} />
        ) : isError ? (
          <ErrorRetryCard
            title="Could not load stays"
            message="Make sure the StayFinder API and MongoDB are running, then retry."
            onRetry={() => void refetch()}
          />
        ) : !data?.data.length ? (
          <EmptyState
            title="No stays in this category yet"
            description="Try viewing all stay categories or explore another Pakistani city."
            action={
              <Button variant="secondary" size="sm" onClick={() => setSelectedType('')}>
                Reset category
              </Button>
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
              {data.data.map((listing, idx) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  isFavorited={favSet.has(listing.id)}
                  priority={idx < 2}
                />
              ))}
            </div>

            <div className="mt-10 text-center">
              <Link
                href={selectedType ? `/stays?type=${selectedType}` : '/stays'}
              >
                <Button variant="primary" size="lg">
                  Browse all {data.meta.total} stays with Interactive Map
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </>
        )}
      </section>

      {/* AI Lab & Trust Band */}
      <section className="mx-auto max-w-[1440px] px-4 pb-8 sm:px-6 lg:px-10">
        <div className="grid grid-cols-1 gap-6 rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-card)] lg:grid-cols-2 lg:p-10">
          <div className="space-y-3">
            <Badge tone="info">
              <Sparkles className="h-3.5 w-3.5" />
              LangGraph.js + Atlas Vector Search
            </Badge>
            <h2 className="text-2xl font-bold text-ink-primary">
              Grounded AI Assistants, Zero Fabricated Data
            </h2>
            <p className="text-sm leading-relaxed text-ink-secondary">
              Inspect real tool calls, RAG policy citations, deterministic fact-checking for host
              drafts, and graceful free-tier quota fallbacks inside StayFinder’s live AI Lab.
            </p>
            <div className="pt-2">
              <Link href="/ai-lab">
                <Button variant="primary">
                  Open AI Lab
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-border bg-canvas p-4">
              <ShieldCheck className="h-5 w-5 text-brand-primary" />
              <h3 className="mt-2 text-sm font-semibold text-ink-primary">
                Request-Only Bookings
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                No payment collection. Confirmed stays lock dates atomically inside MongoDB ACID
                transactions to eliminate double bookings.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-canvas p-4">
              <MapPin className="h-5 w-5 text-brand-accent" />
              <h3 className="mt-2 text-sm font-semibold text-ink-primary">
                Open Vector Maps
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Built with lazy-loaded MapLibre GL JS and OpenFreeMap styles, paired with cached
                server-side Nominatim geocoding.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
