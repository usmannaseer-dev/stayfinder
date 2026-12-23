/**
 * Server Component shell for /stays/[id] providing dynamic SEO & OpenGraph metadata
 * via Next.js 16 async `params` and server-side API lookup (with graceful offline fallback).
 */
import type { Metadata } from 'next';
import type { ApiResponse, ListingDetailDto } from '@stayfinder/shared';
import { StayDetailClient } from './stay-detail-client';

async function fetchPublicListingForSeo(
  idOrSlug: string
): Promise<ListingDetailDto | null> {
  const apiUrl = (process.env.API_URL || 'http://localhost:4000').replace(/\/$/, '');
  try {
    const res = await fetch(
      `${apiUrl}/api/v1/listings/${encodeURIComponent(idOrSlug)}`,
      { cache: 'no-store' }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as ApiResponse<ListingDetailDto>;
    return json.data ?? null;
  } catch {
    return null;
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const listing = await fetchPublicListingForSeo(id);
  if (!listing) {
    return {
      title: 'Stay Details',
      description: 'Explore curated stays across Pakistan on StayFinder.',
    };
  }

  const title = `${listing.title} — ${listing.city}`;
  const description = `${listing.guests} guests · ${listing.bedrooms} bedrooms · PKR ${listing.pricePerNight.toLocaleString('en-PK')}/night in ${listing.city}, Pakistan. ${listing.description.slice(0, 140)}`;

  return {
    title,
    description,
    openGraph: {
      title,
      description,
      images: listing.images[0] ? [{ url: listing.images[0].url }] : undefined,
    },
  };
}

export default async function StayDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const initialListing = await fetchPublicListingForSeo(id);
  return <StayDetailClient idOrSlug={id} initialListing={initialListing} />;
}
