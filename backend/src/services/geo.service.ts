import { config } from '@/config';
import { logger } from '@/config/logger';
import { AppError } from '@/utils/app.error';
import { RouteRequestDto, WaypointDto } from '@/validators/geo.validator';

export interface RouteLeg {
  fromIndex: number;
  toIndex: number;
  distanceKm: number;
  durationMins: number;
}

export interface RouteResult {
  profile: 'driving-car' | 'foot-walking';
  totalDistanceKm: number;
  totalDurationMins: number;
  legs: RouteLeg[];
  geometry: {
    type: 'LineString';
    coordinates: [number, number][];
  };
  isApproximate: boolean;
  provider: 'openrouteservice' | 'haversine_fallback';
  cached: boolean;
  notice?: string;
}

export interface GeocodeResult {
  displayName: string;
  lat: number;
  lng: number;
  type: string;
}

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const ROUTE_CACHE_TTL_MS = 6 * 60 * 60 * 1000;
const GEOCODE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_SIZE = 250;
const NOMINATIM_MIN_INTERVAL_MS = 1100;

const routeCache = new Map<string, CacheEntry<RouteResult>>();
const geocodeCache = new Map<string, CacheEntry<GeocodeResult[]>>();
let lastNominatimRequestAt = 0;
let nominatimQueue: Promise<void> = Promise.resolve();

export function clearGeoCaches(): void {
  routeCache.clear();
  geocodeCache.clear();
  lastNominatimRequestAt = 0;
  nominatimQueue = Promise.resolve();
}

function enqueueNominatimSlot(): Promise<void> {
  const slot = nominatimQueue.then(async () => {
    const elapsed = Date.now() - lastNominatimRequestAt;
    if (elapsed < NOMINATIM_MIN_INTERVAL_MS) {
      await new Promise((resolve) =>
        setTimeout(resolve, NOMINATIM_MIN_INTERVAL_MS - elapsed)
      );
    }
    lastNominatimRequestAt = Date.now();
  });
  nominatimQueue = slot.catch(() => {});
  return slot;
}

function setBoundedCache<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string,
  value: T,
  ttlMs: number
): void {
  if (cache.size >= MAX_CACHE_SIZE) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function getCached<T>(
  cache: Map<string, CacheEntry<T>>,
  key: string
): T | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    cache.delete(key);
    return null;
  }
  return entry.value;
}

function toRadians(deg: number): number {
  return (deg * Math.PI) / 180;
}

export function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = toRadians(lat2 - lat1);
  const dLng = toRadians(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function buildHaversineFallbackRoute(
  waypoints: WaypointDto[],
  profile: 'driving-car' | 'foot-walking',
  notice?: string
): RouteResult {
  const tortuosityFactor = profile === 'driving-car' ? 1.35 : 1.2;
  const avgSpeedKmh = profile === 'driving-car' ? 40 : 5;

  const legs: RouteLeg[] = [];
  let totalDistanceKm = 0;
  let totalDurationMins = 0;

  for (let i = 0; i < waypoints.length - 1; i++) {
    const start = waypoints[i];
    const end = waypoints[i + 1];
    const straightKm = haversineKm(start.lat, start.lng, end.lat, end.lng);
    const roadKm = Math.round(straightKm * tortuosityFactor * 10) / 10;
    const durationMins = Math.max(1, Math.round((roadKm / avgSpeedKmh) * 60));

    legs.push({
      fromIndex: i,
      toIndex: i + 1,
      distanceKm: roadKm,
      durationMins,
    });

    totalDistanceKm += roadKm;
    totalDurationMins += durationMins;
  }

  return {
    profile,
    totalDistanceKm: Math.round(totalDistanceKm * 10) / 10,
    totalDurationMins,
    legs,
    geometry: {
      type: 'LineString',
      coordinates: waypoints.map((w) => [w.lng, w.lat]),
    },
    isApproximate: true,
    provider: 'haversine_fallback',
    cached: false,
    ...(notice && { notice }),
  };
}

function buildRouteCacheKey(
  waypoints: WaypointDto[],
  profile: 'driving-car' | 'foot-walking'
): string {
  const coordKey = waypoints
    .map((w) => `${w.lat.toFixed(4)},${w.lng.toFixed(4)}`)
    .join('|');
  return `${profile}:${coordKey}`;
}

interface OrsSegment {
  distance: number;
  duration: number;
}

interface OrsDirectionsResponse {
  features?: Array<{
    geometry?: {
      type?: string;
      coordinates?: [number, number][];
    };
    properties?: {
      segments?: OrsSegment[];
      summary?: {
        distance?: number;
        duration?: number;
      };
    };
  }>;
}

export const geoService = {
  async calculateRoute(dto: RouteRequestDto): Promise<RouteResult> {
    const { waypoints, profile } = dto;
    const cacheKey = buildRouteCacheKey(waypoints, profile);

    const cached = getCached(routeCache, cacheKey);
    if (cached) {
      return { ...cached, cached: true };
    }

    const orsApiKey = config.external.orsApiKey;
    if (!orsApiKey) {
      const fallback = buildHaversineFallbackRoute(
        waypoints,
        profile,
        'Estimated straight-line road approximation (ORS_API_KEY not configured).'
      );
      setBoundedCache(routeCache, cacheKey, fallback, ROUTE_CACHE_TTL_MS);
      return fallback;
    }

    try {
      const response = await fetch(
        `https://api.openrouteservice.org/v2/directions/${profile}/geojson`,
        {
          method: 'POST',
          headers: {
            Authorization: orsApiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            coordinates: waypoints.map((w) => [w.lng, w.lat]),
          }),
          signal: AbortSignal.timeout(8000),
        }
      );

      if (!response.ok) {
        throw new Error(`OpenRouteService responded with status ${response.status}`);
      }

      const data = (await response.json()) as OrsDirectionsResponse;
      const feature = data.features?.[0];
      const coordinates = feature?.geometry?.coordinates;
      const segments = feature?.properties?.segments;

      if (!coordinates?.length || !segments?.length) {
        throw new Error('Incomplete OpenRouteService route payload');
      }

      const legs: RouteLeg[] = segments.map((seg, idx) => ({
        fromIndex: idx,
        toIndex: idx + 1,
        distanceKm: Math.round((seg.distance / 1000) * 10) / 10,
        durationMins: Math.max(1, Math.round(seg.duration / 60)),
      }));

      const totalDistanceKm =
        Math.round(
          ((feature?.properties?.summary?.distance ??
            segments.reduce((acc, s) => acc + s.distance, 0)) /
            1000) *
            10
        ) / 10;

      const totalDurationMins = Math.max(
        1,
        Math.round(
          (feature?.properties?.summary?.duration ??
            segments.reduce((acc, s) => acc + s.duration, 0)) / 60
        )
      );

      const result: RouteResult = {
        profile,
        totalDistanceKm,
        totalDurationMins,
        legs,
        geometry: {
          type: 'LineString',
          coordinates,
        },
        isApproximate: false,
        provider: 'openrouteservice',
        cached: false,
      };

      setBoundedCache(routeCache, cacheKey, result, ROUTE_CACHE_TTL_MS);
      return result;
    } catch (error) {
      logger.warn(
        { err: error instanceof Error ? error.message : String(error) },
        'OpenRouteService failed; falling back to Haversine approximation'
      );

      const fallback = buildHaversineFallbackRoute(
        waypoints,
        profile,
        'Routing API unavailable; showing estimated road distance & travel time.'
      );
      setBoundedCache(routeCache, cacheKey, fallback, 15 * 60 * 1000);
      return fallback;
    }
  },

  async geocodeLocation(query: string, limit: number): Promise<GeocodeResult[]> {
    const cacheKey = `${query.toLowerCase()}:${limit}`;
    const cached = getCached(geocodeCache, cacheKey);
    if (cached) {
      return cached;
    }

    await enqueueNominatimSlot();

    const params = new URLSearchParams({
      q: query,
      format: 'jsonv2',
      countrycodes: 'in',
      limit: String(limit),
    });

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?${params.toString()}`,
        {
          headers: {
            'User-Agent': config.external.nominatimUserAgent,
            Accept: 'application/json',
          },
          signal: AbortSignal.timeout(8000),
        }
      );

      if (!response.ok) {
        throw new Error(`Nominatim responded with status ${response.status}`);
      }

      const raw = (await response.json()) as Array<{
        display_name: string;
        lat: string;
        lon: string;
        type?: string;
      }>;

      const results: GeocodeResult[] = raw.map((item) => ({
        displayName: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
        type: item.type || 'place',
      }));

      setBoundedCache(geocodeCache, cacheKey, results, GEOCODE_CACHE_TTL_MS);
      return results;
    } catch (error) {
      logger.warn(
        { err: error instanceof Error ? error.message : String(error) },
        'Nominatim geocoding failed'
      );
      throw new AppError(
        'Location search service is temporarily unavailable.',
        503
      );
    }
  },
};
