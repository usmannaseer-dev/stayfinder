/**
 * Policy-compliant server-side Nominatim geocoding service:
 * - Never used for live autocomplete (form submit only)
 * - Persistent MongoDB GeocodeCache (30d found, 24h miss)
 * - Cross-instance 1 req/sec global throttle via RateLimitBucket
 * - Graceful non-fatal fallback to Pakistani city centroid coordinates
 */
import { findCityCentroid } from '@stayfinder/shared';
import { getEnv } from '../config/env.js';
import { logger } from '../config/logger.js';
import { incrementBucket } from '../middlewares/rateLimit.middleware.js';
import { GeocodeCacheModel } from '../models/GeocodeCache.model.js';

export interface GeocodeResult {
  coordinates: [number, number]; // [lng, lat]
  displayName: string;
  source: 'cache' | 'nominatim' | 'city_fallback';
}

const FOUND_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const MISS_TTL_MS = 24 * 60 * 60 * 1000;

export const geocodeService = {
  async geocodePakistanAddress(address: string, city: string): Promise<GeocodeResult> {
    const queryKey = `${address.trim().toLowerCase()}, ${city.trim().toLowerCase()}, pakistan`;

    // 1. Persistent cache check
    const cached = await GeocodeCacheModel.findOne({ queryKey }).lean();
    if (cached) {
      if (cached.status === 'found' && cached.location?.coordinates?.length === 2) {
        return {
          coordinates: [cached.location.coordinates[0]!, cached.location.coordinates[1]!],
          displayName: cached.displayName || `${address}, ${city}, Pakistan`,
          source: 'cache',
        };
      }
      return {
        coordinates: findCityCentroid(city),
        displayName: `${city}, Pakistan (approximate city center)`,
        source: 'city_fallback',
      };
    }

    // 2. Skip external network calls in test environment
    const env = getEnv();
    if (env.NODE_ENV === 'test') {
      return {
        coordinates: findCityCentroid(city),
        displayName: `${city}, Pakistan (test fallback)`,
        source: 'city_fallback',
      };
    }

    // 3. Global 1 req/sec Nominatim usage-policy throttle across serverless instances
    try {
      const secBucket = Math.floor(Date.now() / 1000);
      const { count } = await incrementBucket(`nominatim:global:${secBucket}`, 60);
      if (count > 1) {
        return {
          coordinates: findCityCentroid(city),
          displayName: `${city}, Pakistan (rate-limited fallback)`,
          source: 'city_fallback',
        };
      }
    } catch {
      return {
        coordinates: findCityCentroid(city),
        displayName: `${city}, Pakistan (fallback)`,
        source: 'city_fallback',
      };
    }

    // 4. Controlled server-side Nominatim lookup with mandatory User-Agent & 3.5s timeout
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const url = new URL('/search', env.NOMINATIM_BASE_URL);
      url.searchParams.set('q', `${address}, ${city}, Pakistan`);
      url.searchParams.set('countrycodes', 'pk');
      url.searchParams.set('limit', '1');
      url.searchParams.set('format', 'jsonv2');

      const response = await fetch(url.toString(), {
        headers: {
          'User-Agent': env.NOMINATIM_USER_AGENT,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });

      if (!response.ok) {
        throw new Error(`Nominatim returned HTTP ${response.status}`);
      }

      const rows = (await response.json()) as Array<{
        lat?: string;
        lon?: string;
        display_name?: string;
      }>;
      const first = rows[0];
      if (first?.lat && first?.lon) {
        const lng = Number(first.lon);
        const lat = Number(first.lat);
        if (Number.isFinite(lng) && Number.isFinite(lat)) {
          await GeocodeCacheModel.updateOne(
            { queryKey },
            {
              $set: {
                queryKey,
                displayName: first.display_name || `${address}, ${city}`,
                location: { type: 'Point', coordinates: [lng, lat] },
                status: 'found',
                provider: 'nominatim',
                expiresAt: new Date(Date.now() + FOUND_TTL_MS),
              },
            },
            { upsert: true }
          );
          return {
            coordinates: [lng, lat],
            displayName: first.display_name || `${address}, ${city}`,
            source: 'nominatim',
          };
        }
      }

      await GeocodeCacheModel.updateOne(
        { queryKey },
        {
          $set: {
            queryKey,
            displayName: null,
            location: null,
            status: 'not_found',
            provider: 'nominatim',
            expiresAt: new Date(Date.now() + MISS_TTL_MS),
          },
        },
        { upsert: true }
      );
    } catch (err) {
      logger.warn({ err, city }, 'Nominatim lookup failed; falling back to city centroid');
    } finally {
      clearTimeout(timer);
    }

    return {
      coordinates: findCityCentroid(city),
      displayName: `${city}, Pakistan (approximate city center)`,
      source: 'city_fallback',
    };
  },
};
