'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, MapPin, Star, Users } from 'lucide-react';
import { LISTING_TYPE_LABELS, type ListingCardDto } from '@stayfinder/shared';
import { Badge } from '@/components/ui/primitives';
import { useCurrentUser, useToggleFavorite } from '@/features/auth/hooks';
import { formatPkr } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui.store';

interface ListingCardProps {
  listing: ListingCardDto;
  isFavorited?: boolean;
  priority?: boolean;
}

export function ListingCard({
  listing,
  isFavorited = false,
  priority = false,
}: ListingCardProps) {
  const router = useRouter();
  const { data: user } = useCurrentUser();
  const toggleFavorite = useToggleFavorite();
  const setHoveredListingId = useUiStore((s) => s.setHoveredListingId);
  const isHighlighted = useUiStore(
    (s) => s.hoveredListingId === listing.id || s.selectedPinId === listing.id
  );

  function handleFavoriteClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!user) {
      router.push(`/login?next=${encodeURIComponent(`/stays/${listing.slug}`)}`);
      return;
    }
    toggleFavorite.mutate({ listingId: listing.id, currentlySaved: isFavorited });
  }

  return (
    <article
      onMouseEnter={() => setHoveredListingId(listing.id)}
      onMouseLeave={() => setHoveredListingId(null)}
      className={cn(
        'group overflow-hidden rounded-2xl border bg-surface transition-all duration-150',
        isHighlighted
          ? 'border-brand-primary shadow-[var(--shadow-card-hover)]'
          : 'border-border shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)]'
      )}
    >
      <Link href={`/stays/${listing.slug}`} className="block">
        <div className="relative aspect-[4/3] w-full overflow-hidden bg-muted">
          <Image
            src={listing.coverImage.url}
            alt={listing.coverImage.alt || listing.title}
            fill
            priority={priority}
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute top-3 left-3 flex gap-1.5">
            <Badge tone="neutral" className="bg-surface/90 backdrop-blur-xs">
              {LISTING_TYPE_LABELS[listing.type]}
            </Badge>
            {listing.isSeed && (
              <Badge tone="primary" className="bg-surface/90 backdrop-blur-xs">
                Demo
              </Badge>
            )}
          </div>
          <button
            type="button"
            onClick={handleFavoriteClick}
            aria-label={isFavorited ? 'Remove from favorites' : 'Save to favorites'}
            className="absolute top-3 right-3 flex h-9 w-9 items-center justify-center rounded-full bg-surface/90 text-ink-primary shadow-xs backdrop-blur-xs transition-transform hover:scale-105"
          >
            <Heart
              className={cn(
                'h-4 w-4 transition-colors',
                isFavorited
                  ? 'fill-brand-accent text-brand-accent'
                  : 'text-ink-secondary hover:text-brand-accent'
              )}
            />
          </button>
        </div>

        <div className="space-y-1.5 p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1 truncate">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-primary" />
              {listing.neighborhood ? `${listing.neighborhood}, ${listing.city}` : listing.city}
            </span>
            {listing.ratingCount > 0 ? (
              <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-ink-primary tabular-nums">
                <Star className="h-3.5 w-3.5 fill-brand-accent text-brand-accent" />
                {listing.ratingAvg.toFixed(1)} ({listing.ratingCount})
              </span>
            ) : (
              <span className="shrink-0 text-[11px] font-medium text-ink-muted">New stay</span>
            )}
          </div>

          <h3 className="truncate text-base font-semibold text-ink-primary group-hover:text-brand-primary">
            {listing.title}
          </h3>

          <p className="flex items-center gap-2 text-xs text-ink-muted tabular-nums">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {listing.guests} guests
            </span>
            <span>·</span>
            <span>{listing.bedrooms} bed{listing.bedrooms === 1 ? '' : 's'}</span>
            <span>·</span>
            <span>{listing.bathrooms} bath</span>
          </p>

          <div className="pt-1.5">
            <span className="text-base font-bold text-ink-primary tabular-nums">
              {formatPkr(listing.pricePerNight)}
            </span>
            <span className="text-xs text-ink-secondary"> / night</span>
          </div>
        </div>
      </Link>
    </article>
  );
}
