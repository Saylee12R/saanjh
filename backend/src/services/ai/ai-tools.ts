import { BudgetTier, ContentStatus, HeritageCategory } from '@prisma/client';
import { prisma } from '@/config/database';
import { heritageRepository } from '@/repositories/heritage.repository';
import { budgetService } from '@/services/budget.service';
import { geoService, haversineKm } from '@/services/geo.service';
import { LlmToolDeclaration } from '@/services/ai/llm-client';

export const AI_TOOL_DECLARATIONS: LlmToolDeclaration[] = [
  {
    name: 'search_heritage_sites',
    description:
      'Search published Indian heritage destinations in Saanjh database by keyword query, state, category, or UNESCO status.',
    parameters: {
      type: 'OBJECT',
      properties: {
        query: {
          type: 'STRING',
          description: 'Keyword search across title, city, state, or description',
        },
        state: {
          type: 'STRING',
          description: 'Indian state name (e.g. Rajasthan, Maharashtra, Uttar Pradesh)',
        },
        category: {
          type: 'STRING',
          enum: Object.values(HeritageCategory),
          description: 'Optional heritage category enum',
        },
        isUnesco: {
          type: 'BOOLEAN',
          description: 'Filter for UNESCO World Heritage sites',
        },
        limit: {
          type: 'INTEGER',
          description: 'Maximum results (1-15)',
        },
      },
    },
  },
  {
    name: 'get_heritage_details',
    description:
      'Fetch full visitor logistics, timings, entry fees, highlights, and coordinates for a specific heritage destination by slug or ID.',
    parameters: {
      type: 'OBJECT',
      properties: {
        slugOrId: {
          type: 'STRING',
          description: 'Heritage item slug (e.g. amber-fort) or CUID id',
        },
      },
      required: ['slugOrId'],
    },
  },
  {
    name: 'find_nearby_heritage',
    description:
      'Find published heritage sites within a radius (km) around given coordinates to cluster stops logically.',
    parameters: {
      type: 'OBJECT',
      properties: {
        latitude: { type: 'NUMBER', description: 'Center latitude' },
        longitude: { type: 'NUMBER', description: 'Center longitude' },
        radiusKm: {
          type: 'NUMBER',
          description: 'Search radius in kilometers (default 150)',
        },
        limit: { type: 'INTEGER', description: 'Max sites (default 6)' },
      },
      required: ['latitude', 'longitude'],
    },
  },
  {
    name: 'calculate_route',
    description:
      'Calculate driving or walking distances and travel durations across ordered coordinates.',
    parameters: {
      type: 'OBJECT',
      properties: {
        waypoints: {
          type: 'ARRAY',
          description: 'Ordered waypoints with lat, lng, and optional label',
          items: {
            type: 'OBJECT',
            properties: {
              lat: { type: 'NUMBER' },
              lng: { type: 'NUMBER' },
              label: { type: 'STRING' },
            },
            required: ['lat', 'lng'],
          },
        },
        profile: {
          type: 'STRING',
          enum: ['driving-car', 'foot-walking'],
        },
      },
      required: ['waypoints'],
    },
  },
  {
    name: 'estimate_budget',
    description:
      'Compute deterministic INR trip budget estimates (transport, stay, food, entry tickets, local transit, buffer) and detect budget shortfalls with cheaper alternatives.',
    parameters: {
      type: 'OBJECT',
      properties: {
        destinationRegion: {
          type: 'STRING',
          description: 'City or state name (e.g. Jaipur, Rajasthan)',
        },
        originCity: {
          type: 'STRING',
          description: 'Optional origin city for intercity transport estimation',
        },
        daysCount: { type: 'INTEGER', description: 'Number of days (1-30)' },
        travelersCount: { type: 'INTEGER', description: 'Number of travelers (1-20)' },
        budgetTier: {
          type: 'STRING',
          enum: Object.values(BudgetTier),
          description: 'BUDGET, MID, or COMFORT',
        },
        heritageItemIds: {
          type: 'ARRAY',
          description: 'List of selected HeritageItem IDs for entry ticket calculation',
          items: { type: 'STRING' },
        },
        totalRouteKm: {
          type: 'NUMBER',
          description: 'Total inter-stop route distance in km',
        },
        budgetCapInr: {
          type: 'INTEGER',
          description: 'User maximum budget in INR if provided',
        },
      },
      required: ['destinationRegion', 'daysCount'],
    },
  },
  {
    name: 'get_weather_advisory',
    description:
      'Fetch weather forecast advisory for coordinates via Open-Meteo (for near-term dates up to 16 days).',
    parameters: {
      type: 'OBJECT',
      properties: {
        latitude: { type: 'NUMBER' },
        longitude: { type: 'NUMBER' },
      },
      required: ['latitude', 'longitude'],
    },
  },
];

export async function executeAiTool(
  name: string,
  args: Record<string, unknown>
): Promise<unknown> {
  switch (name) {
    case 'search_heritage_sites': {
      const limit = Math.min(15, Math.max(1, Number(args.limit) || 8));
      const rawCategory =
        typeof args.category === 'string'
          ? args.category.toUpperCase()
          : undefined;
      const validCategory =
        rawCategory &&
        Object.values(HeritageCategory).includes(rawCategory as HeritageCategory)
          ? (rawCategory as HeritageCategory)
          : undefined;

      const result = await heritageRepository.findMany({
        page: 1,
        limit,
        sortBy: 'viewCount',
        sortOrder: 'desc',
        status: ContentStatus.PUBLISHED,
        ...(typeof args.query === 'string' && args.query.trim() && {
          search: args.query.trim(),
        }),
        ...(typeof args.state === 'string' && args.state.trim() && {
          state: args.state.trim(),
        }),
        ...(validCategory && { category: validCategory }),
        ...(typeof args.isUnesco === 'boolean' && { isUnesco: args.isUnesco }),
      });

      return {
        total: result.total,
        sites: result.data.map((s) => ({
          id: s.id,
          slug: s.slug,
          title: s.title,
          category: s.category,
          city: s.city,
          region: s.region,
          state: s.state,
          isUnesco: s.isUnesco,
          latitude: s.latitude,
          longitude: s.longitude,
          avgVisitMins: s.avgVisitMins,
          entryFeeStatus: s.entryFeeStatus,
          entryFeeIndian: s.entryFeeIndian,
          entryFeeForeign: s.entryFeeForeign,
          bestSeason: s.bestSeason,
        })),
      };
    }

    case 'get_heritage_details': {
      const slugOrId = String(args.slugOrId ?? '').trim();
      const item = await prisma.heritageItem.findFirst({
        where: {
          status: ContentStatus.PUBLISHED,
          OR: [{ slug: slugOrId }, { id: slugOrId }],
        },
      });
      if (!item) {
        return { found: false, message: `No published site found for '${slugOrId}'.` };
      }
      return { found: true, site: item };
    }

    case 'find_nearby_heritage': {
      const lat = Number(args.latitude);
      const lng = Number(args.longitude);
      const radiusKm = Number(args.radiusKm) || 150;
      const limit = Math.min(12, Math.max(1, Number(args.limit) || 6));

      const candidates = await heritageRepository.findPublishedWithCoordinates();
      const nearby = candidates
        .map((c) => ({
          id: c.id,
          slug: c.slug,
          title: c.title,
          category: c.category,
          region: c.region,
          state: c.state,
          latitude: c.latitude,
          longitude: c.longitude,
          avgVisitMins: c.avgVisitMins,
          entryFeeStatus: c.entryFeeStatus,
          entryFeeIndian: c.entryFeeIndian,
          distanceKm: haversineKm(lat, lng, c.latitude!, c.longitude!),
        }))
        .filter((c) => c.distanceKm <= radiusKm)
        .sort((a, b) => a.distanceKm - b.distanceKm)
        .slice(0, limit);

      return { sites: nearby };
    }

    case 'calculate_route': {
      const waypointsRaw = Array.isArray(args.waypoints) ? args.waypoints : [];
      if (waypointsRaw.length < 2) {
        return { error: 'At least 2 waypoints are required.' };
      }
      const waypoints = waypointsRaw.slice(0, 15).map((w) => {
        const rec = w as Record<string, unknown>;
        return {
          lat: Number(rec.lat),
          lng: Number(rec.lng),
          ...(typeof rec.label === 'string' && { label: rec.label }),
        };
      });
      const profile =
        args.profile === 'foot-walking' ? 'foot-walking' : 'driving-car';
      return geoService.calculateRoute({ waypoints, profile });
    }

    case 'estimate_budget': {
      const tierRaw =
        typeof args.budgetTier === 'string'
          ? args.budgetTier.toUpperCase()
          : 'MID';
      const budgetTier = Object.values(BudgetTier).includes(tierRaw as BudgetTier)
        ? (tierRaw as BudgetTier)
        : BudgetTier.MID;

      const heritageItemIds = Array.isArray(args.heritageItemIds)
        ? args.heritageItemIds.filter((id): id is string => typeof id === 'string')
        : [];

      return budgetService.estimate({
        destinationRegion: String(args.destinationRegion ?? 'India'),
        originCity:
          typeof args.originCity === 'string' ? args.originCity : undefined,
        daysCount: Math.min(30, Math.max(1, Number(args.daysCount) || 1)),
        travelersCount: Math.min(
          20,
          Math.max(1, Number(args.travelersCount) || 1)
        ),
        budgetTier,
        travelerNationality: 'INDIAN',
        heritageItemIds,
        totalRouteKm: Math.max(0, Number(args.totalRouteKm) || 0),
        budgetCapInr:
          args.budgetCapInr !== undefined && args.budgetCapInr !== null
            ? Number(args.budgetCapInr)
            : undefined,
      });
    }

    case 'get_weather_advisory': {
      const lat = Number(args.latitude);
      const lng = Number(args.longitude);
      if (Number.isNaN(lat) || Number.isNaN(lng)) {
        return { available: false, message: 'Invalid coordinates.' };
      }

      try {
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia/Kolkata&forecast_days=5`;
        const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
        if (!response.ok) {
          throw new Error(`Open-Meteo status ${response.status}`);
        }
        const data = (await response.json()) as {
          daily?: {
            time?: string[];
            temperature_2m_max?: number[];
            temperature_2m_min?: number[];
            precipitation_probability_max?: number[];
          };
        };
        return {
          available: true,
          source: 'open-meteo',
          daily: data.daily ?? null,
        };
      } catch {
        return {
          available: false,
          message:
            'Live forecast unavailable; rely on destination bestSeason metadata.',
        };
      }
    }

    default:
      return { error: `Unknown tool '${name}'.` };
  }
}
