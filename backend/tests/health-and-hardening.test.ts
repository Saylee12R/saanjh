import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    $queryRaw: vi.fn(),
    $disconnect: vi.fn(),
  },
}));

vi.mock('@/config/database', () => ({
  prisma: mockPrisma,
  disconnectPrisma: vi.fn(),
}));

import app from '@/app';

describe('Platform Health, Docs & Hardening', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns API metadata and X-Request-Id header on GET /', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.headers['x-request-id']).toBeDefined();
  });

  it('returns pong on GET /api/v1/health/ping', async () => {
    const res = await request(app).get('/api/v1/health/ping');
    expect(res.status).toBe(200);
    expect(res.body.message).toBe('pong');
  });

  it('reports 200 healthy when DB succeeds and 503 degraded when DB fails', async () => {
    mockPrisma.$queryRaw.mockResolvedValueOnce([{ '?column?': 1 }]);
    const okRes = await request(app).get('/api/v1/health');
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.status).toBe('healthy');
    expect(okRes.body.data.services.database.status).toBe('connected');

    mockPrisma.$queryRaw.mockRejectedValueOnce(new Error('Connection refused'));
    const failRes = await request(app).get('/api/v1/health');
    expect(failRes.status).toBe(503);
    expect(failRes.body.data.status).toBe('degraded');
    expect(failRes.body.data.services.database.status).toBe('disconnected');
  });

  it('lists all core endpoint groups on GET /api/v1/docs and returns 404 for unknown routes', async () => {
    const docsRes = await request(app).get('/api/v1/docs');
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.endpoints.heritageList).toBeDefined();
    expect(docsRes.body.endpoints.trips).toBeDefined();
    expect(docsRes.body.endpoints.aiChat).toBeDefined();

    const notFoundRes = await request(app).get('/api/v1/nonexistent-endpoint');
    expect(notFoundRes.status).toBe(404);
    expect(notFoundRes.body.success).toBe(false);
  });

  it('rejects disallowed CORS origins with 403 rather than 500', async () => {
    const res = await request(app)
      .get('/api/v1/health/ping')
      .set('Origin', 'https://evil.example.com');

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
  });

  it('defaults cookie.secure to true in production when COOKIE_SECURE is omitted', async () => {
    const originalEnv = { ...process.env };
    try {
      vi.resetModules();
      process.env.NODE_ENV = 'production';
      process.env.DATABASE_URL = 'postgresql://user:pass@localhost:5432/saanjh_db';
      process.env.JWT_SECRET = 'a-very-strong-production-secret-at-least-32-chars';
      delete process.env.COOKIE_SECURE;

      const { config: prodConfig } = await import('@/config');
      expect(prodConfig.cookie.secure).toBe(true);
      expect(prodConfig.cookie.sameSite).toBe('lax');
    } finally {
      process.env = originalEnv;
      vi.resetModules();
    }
  });
});
