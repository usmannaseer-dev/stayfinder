'use client';

import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MapPin, Sparkles } from 'lucide-react';
import {
  AMENITIES_ALLOWLIST,
  AMENITY_LABELS,
  findCityCentroid,
  LISTING_TYPES,
  LISTING_TYPE_LABELS,
  PAKISTAN_CITY_NAMES,
  type AiListingDraftResponseDto,
  type Amenity,
  type ApiResponse,
  type ListingDetailDto,
  type ListingType,
} from '@stayfinder/shared';
import { useToast } from '@/components/providers';
import { MapSkeleton } from '@/components/skeletons';
import { Badge, Button, Input, Textarea } from '@/components/ui/primitives';
import { queryKeys } from '@/lib/query-keys';
import { apiFetch } from '@/services/api-client';

const LocationPickerMap = dynamic(
  () => import('@/components/map/location-picker-map'),
  { ssr: false, loading: () => <MapSkeleton /> }
);

const DEMO_IMAGE_CHOICES = [
  { label: 'Lahore Courtyard Villa', url: '/images/listings/lahore-courtyard.jpg' },
  { label: 'Islamabad Modern Apartment', url: '/images/listings/islamabad-modern.jpg' },
  { label: 'Karachi Coastal Penthouse', url: '/images/listings/karachi-penthouse.jpg' },
  { label: 'Hunza Mountain Cabin', url: '/images/listings/hunza-cabin.jpg' },
  { label: 'Murree Pine Chalet', url: '/images/listings/murree-chalet.jpg' },
  { label: 'Skardu Stone Guest House', url: '/images/listings/skardu-guesthouse.jpg' },
  { label: 'Swat Riverside Cottage', url: '/images/listings/swat-cottage.jpg' },
  { label: 'Multan Heritage Courtyard', url: '/images/listings/multan-heritage.jpg' },
];

interface ListingEditorFormProps {
  mode: 'create' | 'edit';
  initialListing?: ListingDetailDto;
}

export function ListingEditorForm({
  mode,
  initialListing,
}: ListingEditorFormProps) {
  const router = useRouter();
  const qc = useQueryClient();
  const { toast } = useToast();

  const [title, setTitle] = useState(initialListing?.title ?? '');
  const [description, setDescription] = useState(initialListing?.description ?? '');
  const [type, setType] = useState<ListingType>(initialListing?.type ?? 'apartment');
  const [city, setCity] = useState(initialListing?.city ?? 'Lahore');
  const [neighborhood, setNeighborhood] = useState(initialListing?.neighborhood ?? '');
  const [address, setAddress] = useState(initialListing?.address ?? '');
  const [pricePerNight, setPricePerNight] = useState(
    initialListing?.pricePerNight ?? 14500
  );
  const [guests, setGuests] = useState(initialListing?.guests ?? 4);
  const [bedrooms, setBedrooms] = useState(initialListing?.bedrooms ?? 2);
  const [bathrooms, setBathrooms] = useState(initialListing?.bathrooms ?? 2);
  const [amenities, setAmenities] = useState<Amenity[]>(
    initialListing?.amenities ?? ['wifi', 'ac', 'kitchen']
  );
  const [selectedImage, setSelectedImage] = useState(
    initialListing?.images?.[0]?.url ?? DEMO_IMAGE_CHOICES[0]!.url
  );
  const [coordinates, setCoordinates] = useState<[number, number]>(
    initialListing?.location?.coordinates ?? findCityCentroid(initialListing?.city ?? 'Lahore')
  );
  const [geocodeNote, setGeocodeNote] = useState('');
  const [highlights, setHighlights] = useState('');

  const geocodeMutation = useMutation({
    mutationFn: () =>
      apiFetch<
        ApiResponse<{
          coordinates: [number, number];
          displayName: string;
          source: string;
        }>
      >('/api/v1/geocode', {
        method: 'POST',
        body: { address, city },
      }),
    onSuccess: (res) => {
      setCoordinates(res.data.coordinates);
      setGeocodeNote(`Resolved via ${res.data.source}: ${res.data.displayName}`);
    },
    onError: (err) => {
      toast({
        title: 'Geocoding notice',
        description: err instanceof Error ? err.message : 'Using map pin / city center.',
        variant: 'info',
      });
    },
  });

  const aiDraftMutation = useMutation({
    mutationFn: () =>
      apiFetch<ApiResponse<AiListingDraftResponseDto>>('/api/v1/ai/listing-draft', {
        method: 'POST',
        body: {
          type,
          city,
          neighborhood,
          guests,
          bedrooms,
          bathrooms,
          pricePerNight,
          amenities,
          highlights,
        },
      }),
    onSuccess: (res) => {
      setTitle(res.data.draft.title);
      setDescription(res.data.draft.description);
      toast({
        title: 'Fact-checked AI draft applied',
        description: 'Review and edit the copy before saving.',
        variant: 'success',
      });
    },
    onError: (err) => {
      toast({
        title: 'AI Listing Writer unavailable',
        description: err instanceof Error ? err.message : 'Continue editing manually.',
        variant: 'error',
      });
    },
  });

  const saveMutation = useMutation({
    mutationFn: () => {
      const payload = {
        title,
        description,
        type,
        city,
        neighborhood,
        address,
        pricePerNight: Number(pricePerNight),
        guests: Number(guests),
        bedrooms: Number(bedrooms),
        bathrooms: Number(bathrooms),
        amenities,
        location: { type: 'Point' as const, coordinates },
        images: [
          {
            url: selectedImage,
            alt: title || `${type} in ${city}`,
            storageProvider: 'local' as const,
            isPrimary: true,
          },
        ],
      };

      if (mode === 'edit' && initialListing) {
        return apiFetch<ApiResponse<ListingDetailDto>>(
          `/api/v1/listings/${initialListing.id}`,
          { method: 'PATCH', body: payload }
        );
      }
      return apiFetch<ApiResponse<ListingDetailDto>>('/api/v1/listings', {
        method: 'POST',
        body: payload,
      });
    },
    onSuccess: () => {
      toast({
        title:
          mode === 'edit'
            ? 'Listing updated'
            : 'Listing submitted for approval',
        description:
          mode === 'edit'
            ? 'Your stay changes have been saved.'
            : 'An administrator will review your stay before it appears publicly.',
        variant: 'success',
      });
      void qc.invalidateQueries({ queryKey: queryKeys.myListings() });
      if (initialListing) {
        void qc.invalidateQueries({
          queryKey: queryKeys.listingDetail(initialListing.id),
        });
        void qc.invalidateQueries({
          queryKey: queryKeys.listingDetail(initialListing.slug),
        });
      }
      router.push('/dashboard/listings');
    },
    onError: (err) => {
      toast({
        title: mode === 'edit' ? 'Could not update listing' : 'Could not create listing',
        description: err instanceof Error ? err.message : 'Check your form inputs.',
        variant: 'error',
      });
    },
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        saveMutation.mutate();
      }}
      className="space-y-6 rounded-3xl border border-border bg-surface p-6 shadow-[var(--shadow-card)]"
    >
      {mode === 'edit' && initialListing?.status === 'rejected' && (
        <div className="rounded-xl border border-warning/30 bg-warning-soft px-4 py-3 text-xs text-warning">
          This listing was rejected{initialListing.rejectionReason ? `: "${initialListing.rejectionReason}"` : ''}. Saving edits will resubmit it for moderation review.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
            Property Type
          </label>
          <select
            value={type}
            onChange={(e) => setType(e.target.value as ListingType)}
            className="h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
          >
            {LISTING_TYPES.map((t) => (
              <option key={t} value={t}>
                {LISTING_TYPE_LABELS[t]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
            City
          </label>
          <select
            value={city}
            onChange={(e) => {
              const nextCity = e.target.value;
              setCity(nextCity);
              setCoordinates(findCityCentroid(nextCity));
            }}
            className="h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
          >
            {PAKISTAN_CITY_NAMES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
            Neighborhood
          </label>
          <Input
            value={neighborhood}
            onChange={(e) => setNeighborhood(e.target.value)}
            placeholder="e.g. Gulberg III, Sector F-7"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
            Nightly Rate (PKR)
          </label>
          <Input
            type="number"
            required
            min={1000}
            max={1000000}
            value={pricePerNight}
            onChange={(e) => setPricePerNight(Number(e.target.value))}
          />
        </div>
      </div>

      <div className="space-y-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
            Street Address &amp; Map Location
          </label>
          <div className="flex gap-2">
            <Input
              required
              minLength={4}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Street 12, Sector F-7/2, Islamabad"
            />
            <Button
              type="button"
              variant="secondary"
              disabled={!address.trim() || geocodeMutation.isPending}
              onClick={() => geocodeMutation.mutate()}
            >
              <MapPin className="h-4 w-4" />
              Geocode
            </Button>
          </div>
          {geocodeNote && (
            <p className="mt-1.5 text-xs text-brand-primary">{geocodeNote}</p>
          )}
        </div>

        <LocationPickerMap coordinates={coordinates} onChange={setCoordinates} />
      </div>

      <div className="grid grid-cols-3 gap-3">
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
            Max Guests
          </label>
          <Input
            type="number"
            min={1}
            max={20}
            value={guests}
            onChange={(e) => setGuests(Number(e.target.value))}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
            Bedrooms
          </label>
          <Input
            type="number"
            min={0}
            max={15}
            value={bedrooms}
            onChange={(e) => setBedrooms(Number(e.target.value))}
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
            Bathrooms
          </label>
          <Input
            type="number"
            min={0.5}
            max={15}
            step={0.5}
            value={bathrooms}
            onChange={(e) => setBathrooms(Number(e.target.value))}
          />
        </div>
      </div>

      <div>
        <span className="mb-2 block text-xs font-semibold text-ink-secondary uppercase">
          Amenities
        </span>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {AMENITIES_ALLOWLIST.map((a) => {
            const checked = amenities.includes(a);
            return (
              <label
                key={a}
                className="flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() =>
                    setAmenities((prev) =>
                      checked ? prev.filter((x) => x !== a) : [...prev, a]
                    )
                  }
                  className="accent-brand-primary"
                />
                {AMENITY_LABELS[a]}
              </label>
            );
          })}
        </div>
      </div>

      {/* AI Listing Writer Assistant Box */}
      <div className="space-y-3 rounded-2xl border border-brand-primary/25 bg-brand-primary-soft/40 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-brand-primary" />
            <span className="text-sm font-semibold text-ink-primary">
              AI Listing Writer (Fact-Checked)
            </span>
            <Badge tone="info">Never invents amenities</Badge>
          </div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={aiDraftMutation.isPending}
            onClick={() => aiDraftMutation.mutate()}
          >
            {aiDraftMutation.isPending ? 'Drafting…' : 'Generate Editable Draft'}
          </Button>
        </div>
        <Input
          value={highlights}
          onChange={(e) => setHighlights(e.target.value)}
          placeholder="Optional factual notes for the AI writer (e.g. 5 min walk to Jinnah Super)…"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
          Listing Title
        </label>
        <Input
          required
          minLength={5}
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Sunlit 2-Bedroom Apartment in Sector F-7"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
          Description
        </label>
        <Textarea
          required
          rows={4}
          minLength={20}
          maxLength={3000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Describe your property accurately without unverified badges or claims…"
        />
      </div>

      <div>
        <label className="mb-1 block text-xs font-semibold text-ink-secondary uppercase">
          Licensed Local Demo Cover Photo
        </label>
        <select
          value={selectedImage}
          onChange={(e) => setSelectedImage(e.target.value)}
          className="h-10 w-full rounded-lg border border-border-strong bg-surface px-3 text-sm"
        >
          {DEMO_IMAGE_CHOICES.map((img) => (
            <option key={img.url} value={img.url}>
              {img.label}
            </option>
          ))}
        </select>
      </div>

      <Button
        type="submit"
        variant="primary"
        size="lg"
        disabled={saveMutation.isPending}
      >
        {saveMutation.isPending
          ? 'Saving…'
          : mode === 'edit'
            ? 'Save Listing Changes'
            : 'Submit Listing for Review'}
      </Button>
    </form>
  );
}
