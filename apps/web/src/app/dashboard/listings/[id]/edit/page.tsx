'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import type { ApiResponse, ListingDetailDto } from '@stayfinder/shared';
import { TableSkeleton } from '@/components/skeletons';
import { ErrorRetryCard } from '@/components/ui/primitives';
import { ListingEditorForm } from '@/features/listings/listing-editor-form';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

export default function EditListingPage() {
  const params = useParams<{ id: string }>();
  const listingId = params.id;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: queryKeys.listingDetail(listingId),
    queryFn: () =>
      apiFetch<ApiResponse<ListingDetailDto>>(`/api/v1/listings/${listingId}`),
    staleTime: 0,
  });

  return (
    <div className="max-w-3xl space-y-6">
      <Link
        href="/dashboard/listings"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-secondary hover:text-brand-primary"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to My Listings
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-ink-primary">Edit Stay Listing</h1>
        <p className="mt-1 text-sm text-ink-secondary">
          Update pricing, amenities, description, or map pin location.
        </p>
      </div>

      {isLoading ? (
        <TableSkeleton rows={5} />
      ) : isError || !data?.data ? (
        <ErrorRetryCard
          title="Could not load listing"
          message="Verify you own this listing and try again."
          onRetry={() => void refetch()}
        />
      ) : (
        <ListingEditorForm mode="edit" initialListing={data.data} />
      )}
    </div>
  );
}
