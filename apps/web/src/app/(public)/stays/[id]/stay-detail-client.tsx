'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  Bath,
  BedDouble,
  Calendar,
  Check,
  Heart,
  Images,
  MapPin,
  ShieldCheck,
  Star,
  Users,
  X,
} from 'lucide-react';
import {
  AMENITY_LABELS,
  LISTING_TYPE_LABELS,
  type ApiResponse,
  type BookingDto,
  type ListingDetailDto,
  type PaginatedResponse,
  type ReviewDto,
} from '@stayfinder/shared';
import { useToast } from '@/components/providers';
import { ListingDetailSkeleton, MapSkeleton } from '@/components/skeletons';
import {
  Badge,
  Button,
  ErrorRetryCard,
  Input,
  Textarea,
} from '@/components/ui/primitives';
import {
  useCurrentUser,
  useFavoritesQuery,
  useToggleFavorite,
} from '@/features/auth/hooks';
import { formatDateShort, formatPkr, getDefaultDateRange } from '@/lib/format';
import { queryKeys } from '@/lib/query-keys';
import { cn } from '@/lib/utils';
import { apiFetch } from '@/services/api-client';

const ListingsMap = dynamic(() => import('@/components/map/listings-map'), {
  ssr: false,
  loading: () => <MapSkeleton />,
});

interface StayDetailClientProps {
  idOrSlug: string;
  initialListing?: ListingDetailDto | null;
}

export function StayDetailClient({
  idOrSlug,
  initialListing,
}: StayDetailClientProps) {
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();

  const { data: user } = useCurrentUser();
  const { data: favs } = useFavoritesQuery(Boolean(user));
  const toggleFavorite = useToggleFavorite();

  const defaults = useMemo(() => getDefaultDateRange(), []);
  const [checkIn, setCheckIn] = useState(defaults.checkIn);
  const [checkOut, setCheckOut] = useState(defaults.checkOut);
  const [guestCount, setGuestCount] = useState(2);
  const [guestNote, setGuestNote] = useState('');
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  const {
    data: listingRes,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: queryKeys.listingDetail(idOrSlug),
    queryFn: () =>
      apiFetch<ApiResponse<ListingDetailDto>>(`/api/v1/listings/${idOrSlug}`),
    initialData: initialListing
      ? { data: initialListing, requestId: 'ssr' }
      : undefined,
  });

  const listing = listingRes?.data;

  const { data: reviewsRes } = useQuery({
    queryKey: queryKeys.listingReviews(listing?.id ?? '', 1),
    enabled: Boolean(listing?.id),
    queryFn: () =>
      apiFetch<PaginatedResponse<ReviewDto>>(
        `/api/v1/listings/${listing!.id}/reviews?limit=12`
      ),
  });

  const bookingMutation = useMutation({
    mutationFn: () => {
      const idempotencyKey =
        typeof crypto !== 'undefined' && 'randomUUID' in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
      return apiFetch<ApiResponse<BookingDto>>('/api/v1/bookings', {
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: {
          listingId: listing!.id,
          checkIn,
          checkOut,
          guestCount,
          guestNote,
        },
      });
    },
    onSuccess: () => {
      toast({
        title: 'Booking request submitted',
        description:
          'Your request is now pending host confirmation. No payment was collected.',
        variant: 'success',
      });
      void qc.invalidateQueries({ queryKey: ['bookings'] });
      router.push('/dashboard/bookings');
    },
    onError: (err) => {
      toast({
        title: 'Booking request failed',
        description: err instanceof Error ? err.message : 'Unable to submit booking.',
        variant: 'error',
      });
    },
  });

  const reviewMutation = useMutation({
    mutationFn: () =>
      apiFetch<ApiResponse<ReviewDto>>(`/api/v1/listings/${listing!.id}/reviews`, {
        method: 'POST',
        body: { rating: reviewRating, comment: reviewComment },
      }),
    onSuccess: () => {
      setReviewComment('');
      toast({ title: 'Review published', variant: 'success' });
      void qc.invalidateQueries({ queryKey: queryKeys.listingReviews(listing!.id, 1) });
      void qc.invalidateQueries({ queryKey: queryKeys.listingDetail(idOrSlug) });
    },
    onError: (err) => {
      toast({
        title: 'Cannot submit review',
        description: err instanceof Error ? err.message : 'Review failed.',
        variant: 'error',
      });
    },
  });

  if (isLoading && !listing) return <ListingDetailSkeleton />;
  if (isError || !listing) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <ErrorRetryCard
          title="Stay not found"
          message="This property may have been archived or is still pending moderation."
          onRetry={() => void refetch()}
        />
      </div>
    );
  }

  const isFavorited = (favs?.meta?.favoriteIds ?? []).includes(listing.id);
  const nights = Math.max(
    0,
    Math.round(
      (new Date(`${checkOut}T00:00:00Z`).getTime() -
        new Date(`${checkIn}T00:00:00Z`).getTime()) /
        (24 * 60 * 60 * 1000)
    )
  );
  const estimatedTotal = nights > 0 ? nights * listing.pricePerNight : 0;

  function handleBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/stays/${listing!.slug}`)}`);
      return;
    }
    bookingMutation.mutate();
  }

  const galleryImages = listing.images.length > 0 ? listing.images : [];

  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pb-12">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/stays"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-brand-primary"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to stays
        </Link>

        <Button
          type="button"
          variant="secondary"
          size="sm"
          onClick={() => {
            if (!user) {
              router.push(`/login?next=${encodeURIComponent(`/stays/${listing.slug}`)}`);
              return;
            }
            toggleFavorite.mutate({ listingId: listing.id, currentlySaved: isFavorited });
          }}
        >
          <Heart
            className={cn(
              'h-4 w-4',
              isFavorited ? 'fill-brand-accent text-brand-accent' : ''
            )}
          />
          {isFavorited ? 'Saved' : 'Save'}
        </Button>
      </div>

      {/* Header */}
      <div className="mb-6 space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="primary">{LISTING_TYPE_LABELS[listing.type]}</Badge>
          {listing.isSeed && <Badge tone="neutral">Demo Stay</Badge>}
          {listing.status !== 'approved' && (
            <Badge tone="warning">Status: {listing.status}</Badge>
          )}
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-ink-primary sm:text-3xl">
          {listing.title}
        </h1>
        <div className="flex flex-wrap items-center gap-4 text-sm text-ink-secondary">
          <span className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4 text-brand-primary" />
            {listing.neighborhood ? `${listing.neighborhood}, ` : ''}
            {listing.city}, Pakistan
          </span>
          {listing.ratingCount > 0 ? (
            <span className="inline-flex items-center gap-1 font-semibold text-ink-primary tabular-nums">
              <Star className="h-4 w-4 fill-brand-accent text-brand-accent" />
              {listing.ratingAvg.toFixed(1)} · {listing.ratingCount} review
              {listing.ratingCount === 1 ? '' : 's'}
            </span>
          ) : (
            <span className="text-ink-muted">No guest reviews yet</span>
          )}
        </div>
      </div>

      {/* 5-Photo Bento Gallery Hero */}
      <div className="relative mb-8 grid grid-cols-1 gap-3 overflow-hidden rounded-2xl lg:grid-cols-4">
        <div className="relative aspect-[16/10] bg-muted lg:col-span-2 lg:row-span-2 lg:aspect-auto lg:h-[420px]">
          {galleryImages[0] && (
            <Image
              src={galleryImages[0].url}
              alt={galleryImages[0].alt}
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover"
            />
          )}
        </div>
        {[1, 2, 3, 4].map((slot) => {
          const img = galleryImages[slot] ?? galleryImages[slot % galleryImages.length];
          return (
            <div key={slot} className="relative hidden h-[204px] bg-muted lg:block">
              {img && (
                <Image
                  src={img.url}
                  alt={img.alt}
                  fill
                  sizes="25vw"
                  className="object-cover"
                />
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={() => setLightboxOpen(true)}
          className="absolute right-4 bottom-4 inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-surface/95 px-3.5 py-2 text-xs font-semibold text-ink-primary shadow-sm backdrop-blur-xs hover:bg-surface"
        >
          <Images className="h-4 w-4" />
          Show all {galleryImages.length} photos
        </button>
      </div>

      {/* Main 2-Column Body */}
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-6">
            <div>
              <h2 className="text-lg font-bold text-ink-primary">
                Hosted by {listing.owner.name}
              </h2>
              <p className="mt-1 flex flex-wrap items-center gap-3 text-sm text-ink-secondary tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-4 w-4 text-brand-primary" />
                  Up to {listing.guests} guests
                </span>
                <span className="inline-flex items-center gap-1">
                  <BedDouble className="h-4 w-4 text-brand-primary" />
                  {listing.bedrooms} bedroom{listing.bedrooms === 1 ? '' : 's'}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Bath className="h-4 w-4 text-brand-primary" />
                  {listing.bathrooms} bath
                </span>
              </p>
            </div>
          </div>

          <section className="space-y-3 border-b border-border pb-6">
            <h2 className="text-lg font-bold text-ink-primary">About this stay</h2>
            <p className="leading-relaxed text-ink-secondary">{listing.description}</p>
          </section>

          <section className="space-y-4 border-b border-border pb-6">
            <h2 className="text-lg font-bold text-ink-primary">What this stay offers</h2>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {listing.amenities.map((amenity) => (
                <div
                  key={amenity}
                  className="flex items-center gap-2 rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-ink-primary"
                >
                  <Check className="h-4 w-4 shrink-0 text-brand-primary" />
                  {AMENITY_LABELS[amenity]}
                </div>
              ))}
            </div>
          </section>

          <section className="space-y-3 border-b border-border pb-6">
            <h2 className="text-lg font-bold text-ink-primary">Calendar Availability</h2>
            {listing.bookedRanges.length === 0 ? (
              <p className="text-sm text-ink-secondary">
                No confirmed bookings block upcoming dates yet. Only confirmed bookings reserve dates.
              </p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {listing.bookedRanges.map((range, i) => (
                  <Badge key={i} tone="warning">
                    <Calendar className="h-3 w-3" />
                    Booked: {formatDateShort(range.checkIn)} – {formatDateShort(range.checkOut)}
                  </Badge>
                ))}
              </div>
            )}
          </section>

          <section className="space-y-3 border-b border-border pb-6">
            <h2 className="text-lg font-bold text-ink-primary">Location</h2>
            <p className="text-sm text-ink-secondary">{listing.address}</p>
            <div className="h-72">
              <ListingsMap
                listings={[
                  {
                    ...listing,
                    coverImage: galleryImages[0]!,
                  },
                ]}
                interactiveBounds={false}
                center={listing.location.coordinates}
                zoom={12}
              />
            </div>
          </section>

          <section className="space-y-5">
            <h2 className="text-lg font-bold text-ink-primary">
              Guest Reviews ({listing.ratingCount})
            </h2>

            {reviewsRes?.data?.length ? (
              <div className="space-y-4">
                {reviewsRes.data.map((rev) => (
                  <div
                    key={rev.id}
                    className="rounded-2xl border border-border bg-surface p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-ink-primary">
                        {rev.user.name}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-accent tabular-nums">
                        <Star className="h-3.5 w-3.5 fill-brand-accent" />
                        {rev.rating}/5
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-ink-secondary">{rev.comment}</p>
                    <p className="mt-2 text-xs text-ink-muted">
                      {formatDateShort(rev.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-sm text-ink-secondary">
                No verified reviews yet. StayFinder never fabricates reviews; guests may leave a
                review after completing a confirmed stay.
              </p>
            )}

            {user && user.id !== listing.owner.id && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  reviewMutation.mutate();
                }}
                className="space-y-3 rounded-2xl border border-border bg-surface p-5"
              >
                <h3 className="text-sm font-semibold text-ink-primary">
                  Leave a Review (Eligible Guests)
                </h3>
                <div className="flex items-center gap-3">
                  <label className="text-xs font-medium text-ink-secondary">Rating:</label>
                  <select
                    value={reviewRating}
                    onChange={(e) => setReviewRating(Number(e.target.value))}
                    className="h-9 rounded-lg border border-border-strong bg-surface px-2.5 text-sm"
                  >
                    {[5, 4, 3, 2, 1].map((n) => (
                      <option key={n} value={n}>
                        {n} Star{n === 1 ? '' : 's'}
                      </option>
                    ))}
                  </select>
                </div>
                <Textarea
                  rows={3}
                  required
                  minLength={10}
                  value={reviewComment}
                  onChange={(e) => setReviewComment(e.target.value)}
                  placeholder="Share honest feedback about your completed stay (at least 10 characters)…"
                />
                <Button
                  type="submit"
                  variant="secondary"
                  size="sm"
                  disabled={reviewMutation.isPending}
                >
                  {reviewMutation.isPending ? 'Submitting…' : 'Submit Review'}
                </Button>
              </form>
            )}
          </section>
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <form
            id="booking-form"
            onSubmit={handleBookingSubmit}
            className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-[var(--shadow-card-hover)]"
          >
            <div className="flex items-baseline justify-between">
              <div>
                <span className="text-2xl font-bold text-ink-primary tabular-nums">
                  {formatPkr(listing.pricePerNight)}
                </span>
                <span className="text-sm text-ink-secondary"> / night</span>
              </div>
              <Badge tone="primary">Request Only</Badge>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
                  Check-in
                </label>
                <Input
                  type="date"
                  required
                  value={checkIn}
                  onChange={(e) => setCheckIn(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
                  Check-out
                </label>
                <Input
                  type="date"
                  required
                  min={checkIn}
                  value={checkOut}
                  onChange={(e) => setCheckOut(e.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
                Guests (max {listing.guests})
              </label>
              <Input
                type="number"
                min={1}
                max={listing.guests}
                value={guestCount}
                onChange={(e) => setGuestCount(Number(e.target.value))}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
                Message for Host (Optional)
              </label>
              <Textarea
                rows={2}
                maxLength={500}
                value={guestNote}
                onChange={(e) => setGuestNote(e.target.value)}
                placeholder="Arrival timing or special requests…"
              />
            </div>

            {nights > 0 && (
              <div className="space-y-2 rounded-xl bg-muted/70 p-3.5 text-sm">
                <div className="flex justify-between text-ink-secondary tabular-nums">
                  <span>
                    {formatPkr(listing.pricePerNight)} × {nights} night
                    {nights === 1 ? '' : 's'}
                  </span>
                  <span>{formatPkr(estimatedTotal)}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-2 font-bold text-ink-primary tabular-nums">
                  <span>Estimated Total</span>
                  <span>{formatPkr(estimatedTotal)}</span>
                </div>
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full"
              disabled={bookingMutation.isPending || nights < 1}
            >
              {bookingMutation.isPending
                ? 'Submitting request…'
                : user
                  ? 'Request Booking'
                  : 'Sign in to Request Booking'}
            </Button>

            <p className="flex items-start gap-2 text-xs text-ink-muted">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand-primary" />
              No payment or card is collected. Only confirmed bookings block calendar dates.
            </p>
          </form>
        </aside>
      </div>

      {/* Mobile Sticky Bottom Booking Bar (375px) */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between border-t border-border bg-surface px-4 py-3 shadow-[var(--shadow-modal)] lg:hidden">
        <div>
          <span className="text-base font-bold text-ink-primary tabular-nums">
            {formatPkr(listing.pricePerNight)}
          </span>
          <span className="text-xs text-ink-secondary"> / night</span>
        </div>
        <a href="#booking-form">
          <Button variant="primary" size="sm">
            Request Booking
          </Button>
        </a>
      </div>

      {lightboxOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Property photos"
          className="fixed inset-0 z-50 flex flex-col bg-ink-primary/95 p-4 text-white"
        >
          <div className="mx-auto flex w-full max-w-5xl items-center justify-between pb-4">
            <h2 className="text-sm font-semibold">{listing.title} — Gallery</h2>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              className="rounded-lg bg-white/10 p-2 hover:bg-white/20"
              aria-label="Close gallery"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 gap-4 overflow-y-auto sm:grid-cols-2">
            {galleryImages.map((img, i) => (
              <div key={i} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-black">
                <Image
                  src={img.url}
                  alt={img.alt}
                  fill
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
