'use client';

import Link from 'next/link';
import { ListingCard } from '@/components/listing/listing-card';
import { ListingGridSkeleton } from '@/components/skeletons';
import { Button, EmptyState, ErrorRetryCard } from '@/components/ui/primitives';
import { useCurrentUser, useFavoritesQuery } from '@/features/auth/hooks';

export default function DashboardFavoritesPage() {
  const { data: user } = useCurrentUser();
  const { data, isLoading, isError, refetch } = useFavoritesQuery(Boolean(user));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-ink-primary">Saved Stays</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Your personal shortlist of approved properties across Pakistan.
        </p>
      </div>

      {isLoading ? (
        <ListingGridSkeleton count={4} />
      ) : isError ? (
        <ErrorRetryCard onRetry={() => void refetch()} />
      ) : !data?.data.length ? (
        <EmptyState
          title="No saved stays yet"
          description="Tap the heart icon on any stay card to save it to your Favorites."
          action={
            <Link href="/stays">
              <Button variant="primary" size="sm">
                Explore Stays
              </Button>
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-3">
          {data.data.map((listing) => (
            <ListingCard key={listing.id} listing={listing} isFavorited />
          ))}
        </div>
      )}
    </div>
  );
}
