import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { ContentStatus, HeritageCategory } from '@prisma/client';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    heritageItem: {
      findMany: vi.fn(),
      count: vi.fn(),
      groupBy: vi.fn(),
      findUnique: vi.fn(),
    },
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
  },
}));

vi.mock('@/config/database', () => ({
  prisma: mockPrisma,
  disconnectPrisma: vi.fn(),
}));

import app from '@/app';
import { clearGeoCaches, haversineKm } from '@/services/geo.service';

describe('Geo & Heritage Discovery APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearGeoCaches();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('computes accurate Haversine distance between Taj Mahal and Agra Fort (~2.1 km)', () => {
    const km = haversineKm(27.1751, 78.0421, 27.1795, 78.0211);
    expect(km).toBeGreaterThan(1.8);
    expect(km).toBeLessThan(2.6);
  });

  it('validates route payload and rejects fewer than 2 waypoints with 422', async () => {
    const res = await request(app)
      .post('/api/v1/geo/route')
      .send({
        waypoints: [{ lat: 27.1751, lng: 78.0421 }],
      });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });

  it('calculates Haversine fallback route when ORS_API_KEY is missing and caches repeat calls', async () => {
    const payload = {
      waypoints: [
        { lat: 26.9855, lng: 75.8513, label: 'Amber Fort' },
        { lat: 26.9239, lng: 75.8267, label: 'Hawa Mahal' },
      ],
      profile: 'driving-car',
    };

    const firstRes = await request(app).post('/api/v1/geo/route').send(payload);
    expect(firstRes.status).toBe(200);
    expect(firstRes.body.data.isApproximate).toBe(true);
    expect(firstRes.body.data.provider).toBe('haversine_fallback');
    expect(firstRes.body.data.cached).toBe(false);
    expect(firstRes.body.data.legs).toHaveLength(1);
    expect(firstRes.body.data.geometry.type).toBe('LineString');

    const secondRes = await request(app).post('/api/v1/geo/route').send(payload);
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.data.cached).toBe(true);
  });

  it('geocodes Indian locations via Nominatim and respects caching', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [
        {
          display_name: 'Jaipur, Rajasthan, India',
          lat: '26.9124',
          lon: '75.7873',
          type: 'city',
        },
      ],
    });
    vi.stubGlobal('fetch', fetchMock);

    const first = await request(app).get('/api/v1/geo/geocode?q=Jaipur');
    expect(first.status).toBe(200);
    expect(first.body.data[0].displayName).toContain('Jaipur');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await request(app).get('/api/v1/geo/geocode?q=Jaipur');
    expect(second.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('returns filter metadata from GET /api/v1/heritage/filters', async () => {
    mockPrisma.heritageItem.findMany.mockResolvedValue([
      { state: 'Maharashtra' },
      { state: 'Rajasthan' },
    ]);
    mockPrisma.heritageItem.groupBy.mockResolvedValue([
      { category: HeritageCategory.FORT, _count: { category: 3 } },
      { category: HeritageCategory.MONUMENT, _count: { category: 5 } },
    ]);
    mockPrisma.heritageItem.count
      .mockResolvedValueOnce(6)
      .mockResolvedValueOnce(8);

    const res = await request(app).get('/api/v1/heritage/filters');
    expect(res.status).toBe(200);
    expect(res.body.data.states).toEqual(['Maharashtra', 'Rajasthan']);
    expect(res.body.data.unescoCount).toBe(6);
    expect(res.body.data.totalPublished).toBe(8);
  });

  it('returns nearby published sites sorted by distance from GET /api/v1/heritage/:slug/nearby', async () => {
    mockPrisma.heritageItem.findUnique.mockResolvedValue({
      id: 'site-taj',
      slug: 'taj-mahal',
      status: ContentStatus.PUBLISHED,
      latitude: 27.1751,
      longitude: 78.0421,
    });

    mockPrisma.heritageItem.findMany.mockResolvedValue([
      {
        id: 'site-fatehpur',
        slug: 'fatehpur-sikri',
        title: 'Fatehpur Sikri',
        latitude: 27.0945,
        longitude: 77.6679,
      },
      {
        id: 'site-agra-fort',
        slug: 'agra-fort',
        title: 'Agra Fort',
        latitude: 27.1795,
        longitude: 78.0211,
      },
      {
        id: 'site-hampi',
        slug: 'hampi-monuments',
        title: 'Hampi',
        latitude: 15.335,
        longitude: 76.46,
      },
    ]);

    const res = await request(app).get(
      '/api/v1/heritage/taj-mahal/nearby?radiusKm=100&limit=5'
    );

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data[0].slug).toBe('agra-fort');
    expect(res.body.data[1].slug).toBe('fatehpur-sikri');
  });
});
