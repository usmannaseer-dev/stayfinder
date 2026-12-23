'use client';

/**
 * Interactive MapLibre GL JS + OpenFreeMap pin-drop picker for host create/edit listing forms.
 * Hosts can click anywhere on the map or drag the marker to refine coordinates [lng, lat].
 */
import { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

interface LocationPickerMapProps {
  coordinates: [number, number]; // [lng, lat]
  onChange: (coords: [number, number]) => void;
}

const DEFAULT_STYLE_URL =
  process.env.NEXT_PUBLIC_MAP_STYLE_URL ||
  'https://tiles.openfreemap.org/styles/liberty';

if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl('/maplibre/maplibre-gl-worker.mjs');
}

export default function LocationPickerMap({
  coordinates,
  onChange,
}: LocationPickerMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markerRef = useRef<maplibregl.Marker | null>(null);
  const [mapError, setMapError] = useState(false);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    try {
      const map = new maplibregl.Map({
        container: containerRef.current,
        style: DEFAULT_STYLE_URL,
        center: coordinates,
        zoom: 11,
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

      const marker = new maplibregl.Marker({
        color: '#0f6e6e',
        draggable: true,
      })
        .setLngLat(coordinates)
        .addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLngLat();
        onChange([
          Number(pos.lng.toFixed(5)),
          Number(pos.lat.toFixed(5)),
        ]);
      });

      map.on('click', (e) => {
        const next: [number, number] = [
          Number(e.lngLat.lng.toFixed(5)),
          Number(e.lngLat.lat.toFixed(5)),
        ];
        marker.setLngLat(next);
        onChange(next);
      });

      map.on('error', () => setMapError(true));

      mapRef.current = map;
      markerRef.current = marker;
    } catch {
      setMapError(true);
    }

    return () => {
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
    // Mount map once; subsequent coordinate updates sync via the effect below
  }, []);

  useEffect(() => {
    if (!mapRef.current || !markerRef.current) return;
    markerRef.current.setLngLat(coordinates);
    mapRef.current.easeTo({ center: coordinates, duration: 350 });
  }, [coordinates]);

  if (mapError) {
    return (
      <div className="flex h-60 items-center justify-center rounded-xl border border-border bg-muted px-4 text-center text-xs text-ink-secondary">
        Interactive map tiles unavailable in this environment. Coordinates remain editable via
        the Geocode button above ({coordinates[1].toFixed(4)}, {coordinates[0].toFixed(4)}).
      </div>
    );
  }

  return (
    <div className="space-y-1.5">
      <div className="h-64 w-full overflow-hidden rounded-xl border border-border bg-muted">
        <div ref={containerRef} className="h-full w-full" />
      </div>
      <p className="font-mono text-[11px] text-ink-muted">
        Click map or drag pin · Selected: lat {coordinates[1].toFixed(5)}, lng{' '}
        {coordinates[0].toFixed(5)}
      </p>
    </div>
  );
}
