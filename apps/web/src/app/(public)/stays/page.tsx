'use client';

import dynamic from 'next/dynamic';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ChevronLeft,
  ChevronRight,
  List,
  Map as MapIcon,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  AMENITIES_ALLOWLIST,
  AMENITY_LABELS,
  LISTING_SORT_OPTIONS,
  PAKISTAN_CITY_NAMES,
  type Amenity,
  type ListingCardDto,
  type ListingSortOption,
  type ListingType,
  type PaginatedResponse,
} from '@stayfinder/shared';
import { CategoryBar } from '@/components/listing/category-bar';
import { ListingCard } from '@/components/listing/listing-card';
import { SearchPill } from '@/components/listing/search-pill';
import { ListingGridSkeleton, MapSkeleton } from '@/components/skeletons';
import {
  Badge,
  Button,
  EmptyState,
  ErrorRetryCard,
  Input,
} from '@/components/ui/primitives';
import { useCurrentUser, useFavoritesQuery } from '@/features/auth/hooks';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';
import { useUiStore } from '@/stores/ui.store';

const ListingsMap = dynamic(() => import('@/components/map/listings-map'), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

const SORT_LABELS: Record<ListingSortOption, string> = {
  newest: 'Newest stays',
  price_asc: 'Price: Low to High',
  price_desc: 'Price: High to Low',
  rating_desc: 'Highest Rated',
};

function StaysWorkspaceInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { data: user } = useCurrentUser();
  const { data: favs } = useFavoritesQuery(Boolean(user));
  const favSet = useMemo(() => new Set(favs?.meta?.favoriteIds ?? []), [favs]);

  const mobileView = useUiStore((s) => s.mobileView);
  const setMobileView = useUiStore((s) => s.setMobileView);
  const filterDrawerOpen = useUiStore((s) => s.filterDrawerOpen);
  const setFilterDrawerOpen = useUiStore((s) => s.setFilterDrawerOpen);

  const city = searchParams.get('city') || '';
  const q = searchParams.get('q') || '';
  const type = (searchParams.get('type') || '') as ListingType | '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const guests = searchParams.get('guests') || '';
  const bedrooms = searchParams.get('bedrooms') || '';
  const checkIn = searchParams.get('checkIn') || '';
  const checkOut = searchParams.get('checkOut') || '';
  const bbox = searchParams.get('bbox') || '';
  const sort = (searchParams.get('sort') || 'newest') as ListingSortOption;
  const page = Math.max(1, Number(searchParams.get('page') || 1));
  const amenitiesParam = searchParams.get('amenities') || '';
  const selectedAmenities = useMemo(
    () =>
      amenitiesParam
        .split(',')
        .filter((a): a is Amenity =>
          (AMENITIES_ALLOWLIST as readonly string[]).includes(a)
        ),
    [amenitiesParam]
  );

  const [draftMin, setDraftMin] = useState(minPrice);
  const [draftMax, setDraftMax] = useState(maxPrice);
  const [draftBeds, setDraftBeds] = useState(bedrooms);
  const [draftCity, setDraftCity] = useState(city);
  const [draftAmenities, setDraftAmenities] = useState<Amenity[]>(selectedAmenities);

  function updateParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(searchParams.toString());
    for (const [k, v] of Object.entries(patch)) {
      if (!v) next.delete(k);
      else next.set(k, v);
    }
    if (!('page' in patch)) next.set('page', '1');
    router.replace(`/stays?${next.toString()}`);
  }

  function clearAllFilters() {
    setDraftMin('');
    setDraftMax('');
    setDraftBeds('');
    setDraftCity('');
    setDraftAmenities([]);
    router.replace('/stays');
  }

  const queryString = searchParams.toString();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.listings({ qs: queryString }),
    queryFn: () => {
      const qs = new URLSearchParams(queryString);
      if (!qs.has('limit')) qs.set('limit', '12');
      return apiFetch<PaginatedResponse<ListingCardDto>>(
        `/api/v1/listings?${qs.toString()}`
      );
    },
  });

  const activeFilterCount = [
    city,
    q,
    type,
    minPrice,
    maxPrice,
    guests,
    bedrooms,
    bbox,
    selectedAmenities.length > 0 ? '1' : '',
  ].filter(Boolean).length;

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-10">
      <div className="mb-6">
        <SearchPill
          initialCity={city || q}
          initialCheckIn={checkIn}
          initialCheckOut={checkOut}
          initialGuests={guests ? Number(guests) : 2}
        />
      </div>

      <div className="mb-5 flex flex-col gap-3 border-b border-border/70 pb-4 md:flex-row md:items-center md:justify-between">
        <div className="min-w-0 flex-1">
          <CategoryBar
            selected={type}
            onSelect={(nextType) => updateParams({ type: nextType || null })}
          />
        </div>

        <div className="flex shrink-0 items-center gap-2.5 md:pl-2">
          <select
            aria-label="Sort stays"
            value={sort}
            onChange={(e) => updateParams({ sort: e.target.value })}
            className="h-10 cursor-pointer rounded-full border border-border-strong bg-surface px-4 text-sm font-medium text-ink-primary shadow-xs transition-colors hover:border-brand-primary/60 focus:border-brand-primary focus:outline-none"
          >
            {LISTING_SORT_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {SORT_LABELS[opt]}
              </option>
            ))}
          </select>

          <Button
            type="button"
            variant="secondary"
            className="h-10 rounded-full px-4 shadow-xs"
            onClick={() => {
              setDraftMin(minPrice);
              setDraftMax(maxPrice);
              setDraftBeds(bedrooms);
              setDraftCity(city);
              setDraftAmenities(selectedAmenities);
              setFilterDrawerOpen(true);
            }}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filters
            {activeFilterCount > 0 && (
              <Badge tone="primary" className="ml-1 px-1.5">
                {activeFilterCount}
              </Badge>
            )}
          </Button>
        </div>
      </div>

      {/* Results Header */}
      <div
        aria-live="polite"
        className="mb-5 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-secondary"
      >
        <p className="tabular-nums">
          {isLoading
            ? 'Searching stays…'
            : `${data?.meta.total ?? 0} approved stay${(data?.meta.total ?? 0) === 1 ? '' : 's'} found`}
          {city ? ` in ${city}` : ''}
          {bbox ? ' within map bounds' : ''}
        </p>
        {activeFilterCount > 0 && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="cursor-pointer text-xs font-semibold text-brand-primary hover:underline"
          >
            Clear all filters
          </button>
        )}
      </div>

      {/* Desktop Split View (>=1024px) & Mobile Toggle View (<1024px) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <div className={mobileView === 'map' ? 'hidden lg:block' : 'block'}>
          {isLoading ? (
            <ListingGridSkeleton count={6} />
          ) : isError ? (
            <ErrorRetryCard onRetry={() => void refetch()} />
          ) : !data?.data.length ? (
            <EmptyState
              title="No stays match your filters"
              description="Try widening your PKR price range, choosing another city, or clearing map bounds."
              action={
                <Button variant="primary" size="sm" onClick={clearAllFilters}>
                  Reset all filters
                </Button>
              }
            />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                {data.data.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    isFavorited={favSet.has(listing.id)}
                  />
                ))}
              </div>

              {/* Numbered Pagination */}
              {data.meta.totalPages > 1 && (
                <nav
                  aria-label="Pagination"
                  className="mt-8 flex items-center justify-center gap-2"
                >
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!data.meta.hasPrev}
                    onClick={() => updateParams({ page: String(page - 1) })}
                  >
                    <ChevronLeft className="h-4 w-4" />
                    Previous
                  </Button>
                  <span className="px-3 text-sm font-medium text-ink-secondary tabular-nums">
                    Page {data.meta.page} of {data.meta.totalPages}
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={!data.meta.hasNext}
                    onClick={() => updateParams({ page: String(page + 1) })}
                  >
                    Next
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </nav>
              )}
            </>
          )}
        </div>

        {/* Sticky Map Pane */}
        <div
          className={
            mobileView === 'map'
              ? 'h-[70vh] lg:sticky lg:top-20 lg:h-[calc(100vh-7rem)]'
              : 'hidden lg:sticky lg:top-20 lg:block lg:h-[calc(100vh-7rem)]'
          }
        >
          <ListingsMap
            listings={data?.data ?? []}
            onSearchBounds={(nextBbox) => updateParams({ bbox: nextBbox })}
            onSelectListing={(slug) => router.push(`/stays/${slug}`)}
          />
        </div>
      </div>

      {/* Mobile Floating Map/List Toggle (375px Ergonomic Thumb Zone) */}
      <div className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2 lg:hidden">
        <Button
          type="button"
          variant="primary"
          onClick={() => setMobileView(mobileView === 'list' ? 'map' : 'list')}
          className="rounded-full px-5 shadow-[var(--shadow-modal)]"
        >
          {mobileView === 'list' ? (
            <>
              <MapIcon className="h-4 w-4" />
              Show Map
            </>
          ) : (
            <>
              <List className="h-4 w-4" />
              Show List
            </>
          )}
        </Button>
      </div>

      {/* Filter Drawer Modal */}
      {filterDrawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter stays"
          className="fixed inset-0 z-50 flex items-end justify-center bg-ink-primary/40 backdrop-blur-xs sm:items-center"
        >
          <div className="flex max-h-[88vh] w-full max-w-lg flex-col rounded-t-3xl bg-surface shadow-[var(--shadow-modal)] sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-border px-6 py-4">
              <h2 className="text-base font-bold text-ink-primary">Filters</h2>
              <button
                type="button"
                onClick={() => setFilterDrawerOpen(false)}
                aria-label="Close filters"
                className="rounded-lg p-1.5 text-ink-muted hover:bg-muted"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-6 overflow-y-auto px-6 py-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-secondary uppercase">
                  City
                </label>
                <select
                  value={draftCity}
                  onChange={(e) => setDraftCity(e.target.value)}
                  className="h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
                >
                  <option value="">All Pakistani cities</option>
                  {PAKISTAN_CITY_NAMES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-secondary uppercase">
                    Min PKR / night
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={1000}
                    placeholder="5000"
                    value={draftMin}
                    onChange={(e) => setDraftMin(e.target.value)}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-ink-secondary uppercase">
                    Max PKR / night
                  </label>
                  <Input
                    type="number"
                    min={0}
                    step={1000}
                    placeholder="50000"
                    value={draftMax}
                    onChange={(e) => setDraftMax(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-ink-secondary uppercase">
                  Minimum Bedrooms
                </label>
                <Input
                  type="number"
                  min={0}
                  max={15}
                  placeholder="Any"
                  value={draftBeds}
                  onChange={(e) => setDraftBeds(e.target.value)}
                />
              </div>

              <div>
                <span className="mb-2 block text-xs font-semibold text-ink-secondary uppercase">
                  Amenities
                </span>
                <div className="grid grid-cols-2 gap-2">
                  {AMENITIES_ALLOWLIST.map((amenity) => {
                    const checked = draftAmenities.includes(amenity);
                    return (
                      <label
                        key={amenity}
                        className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium text-ink-primary hover:bg-muted/60"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setDraftAmenities((prev) =>
                              checked
                                ? prev.filter((a) => a !== amenity)
                                : [...prev, amenity]
                            )
                          }
                          className="accent-brand-primary"
                        />
                        {AMENITY_LABELS[amenity]}
                      </label>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-border px-6 py-4">
              <button
                type="button"
                onClick={() => {
                  clearAllFilters();
                  setFilterDrawerOpen(false);
                }}
                className="cursor-pointer text-sm font-semibold text-ink-secondary hover:text-ink-primary"
              >
                Clear all
              </button>
              <Button
                type="button"
                variant="primary"
                onClick={() => {
                  updateParams({
                    city: draftCity || null,
                    minPrice: draftMin || null,
                    maxPrice: draftMax || null,
                    bedrooms: draftBeds || null,
                    amenities:
                      draftAmenities.length > 0 ? draftAmenities.join(',') : null,
                  });
                  setFilterDrawerOpen(false);
                }}
              >
                Apply Filters
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function StaysPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-[1440px] px-4 py-8 sm:px-6 lg:px-10">
          <ListingGridSkeleton count={6} />
        </div>
      }
    >
      <StaysWorkspaceInner />
    </Suspense>
  );
}
