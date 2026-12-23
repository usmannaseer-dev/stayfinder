'use client';

/**
 * Interactive MapLibre GL JS vector map backed by OpenFreeMap public styles.
 * Loaded lazily (`ssr: false`) to protect mobile Lighthouse scores and Atlas/network overhead.
 * Displays mandatory OpenFreeMap & OpenStreetMap attribution and graceful error fallback.
 */
import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { ListingCardDto } from '@stayfinder/shared';
import { Button } from '@/components/ui/primitives';
import { formatCompactPkr } from '@/lib/format';
import { useUiStore } from '@/stores/ui.store';

interface ListingsMapProps {
  listings: ListingCardDto[];
  onSearchBounds?: (bbox: string) => void;
  onSelectListing?: (slug: string) => void;
  interactiveBounds?: boolean;
  center?: [number, number];
  zoom?: number;
}

const DEFAULT_STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
  'https://tiles.openfreemap.org/styles/liberty';

if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');
}

export default function ListingsMap({
  listings,
  onSearchBounds,
  onSelectListing,
  interactiveBounds = true,
  center = [73.0479, 32.5],
  zoom = 5.2,
}: ListingsMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [mapError, setMapError] = useState(false);
  const [boundsMoved, setBoundsMoved] = useState(false);

  const hoveredListingId = useUiStore((s) => s.hoveredListingId);
  const selectedPinId = useUiStore((s) => s.selectedPinId);
  const setSelectedPinId = useUiStore((s) => s.setSelectedPinId);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: DEFAULT_STYLE_URL,
        center,
        zoom,
        attributionControl: false,
      });

      map.addControl(new maplibregl.NavigationControl(), 'top-right');
      map.addControl(
        new maplibregl.AttributionControl({
          compact: true,
          customAttribution: '© OpenFreeMap · © OpenStreetMap contributors',
        }),
        'bottom-right'
      );

      map.on('error', () => {
        setMapError(true);
      });

      map.on('moveend', () => {
        if (interactiveBounds) setBoundsMoved(true);
      });

      mapRef.current = map;
    } catch {
      setMapError(true);
    }

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [center, zoom, interactiveBounds]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    for (const listing of listings) {
      const [lng, lat] = listing.location.coordinates;
      const isActive =
        hoveredListingId === listing.id || selectedPinId === listing.id;

      const el = document.createElement('button');
      el.type = 'button';
      el.textContent = formatCompactPkr(listing.pricePerNight);
      el.className = isActive
        ? 'rounded-full bg-[#0f6e6e] px-2.5 py-1 text-xs font-bold text-white shadow-md ring-2 ring-white scale-110 transition-transform cursor-pointer'
        : 'rounded-full bg-white px-2.5 py-1 text-xs font-semibold text-[#1c1917] shadow-md border border-[#e5e2da] hover:bg-[#0f6e6e] hover:text-white transition-colors cursor-pointer';

      el.addEventListener('click', (e) => {
        e.stopPropagation();
        setSelectedPinId(listing.id);
        if (onSelectListing) onSelectListing(listing.slug);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([lng, lat])
        .addTo(map);
      markersRef.current.push(marker);
    }

    if (listings.length > 0 && !boundsMoved) {
      const bounds = new maplibregl.LngLatBounds();
      for (const l of listings) bounds.extend(l.location.coordinates);
      if (!bounds.isEmpty()) {
        map.fitBounds(bounds, { padding: 48, maxZoom: 12, duration: 400 });
      }
    }
  }, [listings, hoveredListingId, selectedPinId, setSelectedPinId, onSelectListing, boundsMoved]);

  function handleSearchThisArea() {
    const map = mapRef.current;
    if (!map || !onSearchBounds) return;
    const b = map.getBounds();
    const bbox = [
      b.getWest().toFixed(5),
      b.getSouth().toFixed(5),
      b.getEast().toFixed(5),
      b.getNorth().toFixed(5),
    ].join(',');
    setBoundsMoved(false);
    onSearchBounds(bbox);
  }

  if (mapError) {
    return (
      <div className="flex h-full min-h-[380px] flex-col items-center justify-center rounded-2xl border border-border bg-muted p-6 text-center">
        <p className="text-sm font-semibold text-ink-primary">
          Map tiles temporarily unavailable
        </p>
        <p className="mt-1 max-w-xs text-xs text-ink-secondary">
          OpenFreeMap vector styles could not load in this environment. You can continue
          browsing and filtering all stays in the list view.
        </p>
      </div>
    );
  }

  return (
    <div className="relative h-full min-h-[380px] w-full overflow-hidden rounded-2xl border border-border bg-muted">
      <div ref={containerRef} className="h-full w-full" />
      {interactiveBounds && boundsMoved && onSearchBounds && (
        <div className="absolute top-3 left-1/2 z-10 -translate-x-1/2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleSearchThisArea}
            className="rounded-full shadow-[var(--shadow-pill)]"
          >
            Search this area
          </Button>
        </div>
      )}
    </div>
  );
}
