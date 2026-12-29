'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  ListingCardDto,
  ListingType,
  PaginatedResponse,
} from '@stayfinder/shared';
import { CategoryBar } from '@/components/listing/category-bar';
import { ListingCard } from '@/components/listing/listing-card';
import { SearchPill } from '@/components/listing/search-pill';
import { ListingGridSkeleton } from '@/components/skeletons';
import {
  Badge,
  Button,
  EmptyState,
  ErrorRetryCard,
} from '@/components/ui/primitives';
import { useCurrentUser, useFavoritesQuery } from '@/features/auth/hooks';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

const FEATURED_DESTINATIONS = [
  {
    name: 'Islamabad',
    region: 'ICT · Capital',
    tagline: 'Margalla views & modern residences',
    image: '/images/listings/islamabad-modern.jpg',
  },
  {
    name: 'Lahore',
    region: 'Punjab',
    tagline: 'Courtyard villas & DHA sanctuaries',
    image: '/images/listings/lahore-courtyard.jpg',
  },
  {
    name: 'Karachi',
    region: 'Sindh · Coast',
    tagline: 'Clifton & DHA sea-breeze flats',
    image: '/images/listings/karachi-penthouse.jpg',
  },
  {
    name: 'Hunza',
    region: 'Gilgit-Baltistan',
    tagline: 'Stone cabins & Karakoram peaks',
    image: '/images/listings/hunza-cabin.jpg',
  },
  {
    name: 'Murree',
    region: 'Punjab Hills',
    tagline: 'Deodar pine chalets & misty decks',
    image: '/images/listings/murree-chalet.jpg',
  },
  {
    name: 'Skardu',
    region: 'Gilgit-Baltistan',
    tagline: 'Valley lodges & Balti stone homes',
    image: '/images/listings/skardu-guesthouse.jpg',
  },
  {
    name: 'Swat',
    region: 'Khyber Pakhtunkhwa',
    tagline: 'Riverside cottages & orchard retreats',
    image: '/images/listings/swat-cottage.jpg',
  },
  {
    name: 'Multan',
    region: 'South Punjab',
    tagline: 'Heritage courtyards & warm suites',
    image: '/images/listings/multan-heritage.jpg',
  },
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
      {/* Editorial All-Pakistan Hero Section */}
      <section className="relative overflow-hidden border-b border-border bg-gradient-to-b from-[#edf6f5] via-[#faf9f6] to-canvas">
        {/* Subtle decorative hospitality ambience */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 left-1/2 h-80 w-[760px] -translate-x-1/2 rounded-full bg-brand-primary/8 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-28 -right-24 h-72 w-72 rounded-full bg-brand-accent/8 blur-3xl"
        />

        <div className="relative mx-auto max-w-[1440px] px-4 pt-12 pb-14 sm:px-6 sm:pt-16 sm:pb-16 lg:px-10 lg:pt-20 lg:pb-18">
          <div className="mx-auto max-w-3xl text-center">
            <Badge
              tone="primary"
              className="mb-5 inline-flex items-center gap-1.5 border border-brand-primary/15 bg-surface/90 px-3.5 py-1.5 text-xs shadow-xs"
            >
              <Compass className="h-3.5 w-3.5 text-brand-primary" />
              Every City, Coast &amp; Valley in Pakistan · Priced in PKR
            </Badge>

            <h1 className="text-3xl leading-[1.12] font-extrabold tracking-tight text-ink-primary sm:text-5xl lg:text-[54px]">
              Discover calm, architectural stays{' '}
              <span className="bg-gradient-to-r from-[#0b5555] via-[#0f6e6e] to-[#c85a32] bg-clip-text text-transparent">
                anywhere across Pakistan
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">
              From coastal penthouses in the south to alpine lodges in the north
              and courtyard homes across every province — search verified stays
              with live maps, conflict-safe requests, and our AI Concierge.
            </p>
          </div>

          {/* Elevated Segmented Search Bar */}
          <div className="mt-9 sm:mt-10">
            <SearchPill />
          </div>

          {/* Quick Trust & Capability Strip */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs font-medium text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-brand-primary" />
              50 curated stays across 10+ destinations
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-primary" />
              Request-to-book · Zero online payment fees
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-brand-accent" />
              Live Gemini AI Concierge &amp; RAG Help
            </span>
          </div>

          {/* Photo-Backed Destinations Across Pakistan */}
          <div className="mt-10">
            <div className="mb-3.5 flex items-center justify-between">
              <p className="text-xs font-bold tracking-wider text-ink-muted uppercase">
                Explore Regions Across Pakistan
              </p>
              <Link
                href="/stays"
                className="inline-flex items-center gap-1 text-xs font-semibold text-brand-primary hover:underline"
              >
                View all destinations
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8">
              {FEATURED_DESTINATIONS.map((c) => (
                <Link
                  key={c.name}
                  href={`/stays?city=${encodeURIComponent(c.name)}`}
                  className="group flex items-center gap-3 rounded-2xl border border-border bg-surface p-2.5 shadow-[var(--shadow-card)] transition-all hover:-translate-y-0.5 hover:border-brand-primary hover:shadow-[var(--shadow-card-hover)] xl:flex-col xl:items-stretch xl:gap-2 xl:p-2"
                >
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-muted xl:h-20 xl:w-full">
                    <img
                      src={c.image}
                      alt={`${c.name} stays`}
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="min-w-0 flex-1 xl:px-1 xl:pb-1">
                    <div className="flex items-center gap-1 text-sm font-bold text-ink-primary group-hover:text-brand-primary">
                      <MapPin className="h-3 w-3 shrink-0 text-brand-accent" />
                      <span className="truncate">{c.name}</span>
                    </div>
                    <p className="truncate text-[11px] text-ink-muted">
                      {c.region}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Main Discovery Feed */}
      <section className="mx-auto max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-ink-primary">
              Explore Approved Stays Across Pakistan
            </h2>
            <p className="mt-1 text-sm text-ink-secondary">
              Filter by property type or open the split-screen map to explore
              neighborhoods nationwide.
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
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSelectedType('')}
              >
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
              Inspect real tool calls, RAG policy citations, deterministic
              fact-checking for host drafts, and graceful free-tier quota
              fallbacks inside StayFinder’s live AI Lab — or click the floating
              AI Concierge anywhere on the site.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/ai-lab">
                <Button variant="primary">
                  Open AI Lab
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Link href="/about">
                <Button variant="secondary">Learn About StayFinder</Button>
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
                No payment collection. Confirmed stays lock dates atomically
                inside MongoDB ACID transactions to eliminate double bookings.
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-canvas p-4">
              <MapPin className="h-5 w-5 text-brand-accent" />
              <h3 className="mt-2 text-sm font-semibold text-ink-primary">
                Open Vector Maps
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
                Built with lazy-loaded MapLibre GL JS and OpenFreeMap styles,
                paired with cached server-side Nominatim geocoding.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
