import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import {
  ContentStatus,
  CostAvailability,
  HeritageCategory,
  UserRole,
} from '@prisma/client';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: {
      findUnique: vi.fn(),
    },
    heritageItem: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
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
import { signAccessToken } from '@/services/auth.service';

const adminUser = {
  id: 'clx0000000000000000000001',
  email: 'admin@saanjh.in',
  name: 'Aditya Sharma',
  role: UserRole.ADMIN,
  isActive: true,
};

const regularUser = {
  id: 'clx0000000000000000000002',
  email: 'traveler@saanjh.in',
  name: 'Aarav Mehta',
  role: UserRole.USER,
  isActive: true,
};

describe('Public & Admin Heritage APIs', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects invalid category filter on public GET /api/v1/heritage with 422', async () => {
    const res = await request(app).get('/api/v1/heritage?category=INVALID_CAT');
    expect(res.status).toBe(422);
  });

  it('hides DRAFT heritage items from public GET /api/v1/heritage/:slug', async () => {
    mockPrisma.heritageItem.findUnique.mockResolvedValue({
      id: 'clx0000000000000000000050',
      slug: 'hidden-draft',
      status: ContentStatus.DRAFT,
    });

    const res = await request(app).get('/api/v1/heritage/hidden-draft');
    expect(res.status).toBe(404);
  });

  it('blocks unauthenticated and non-ADMIN users from /api/v1/admin/heritage', async () => {
    const unauthRes = await request(app).get('/api/v1/admin/heritage');
    expect(unauthRes.status).toBe(401);

    mockPrisma.user.findUnique.mockResolvedValue(regularUser);
    const userToken = signAccessToken(regularUser);

    const forbiddenRes = await request(app)
      .get('/api/v1/admin/heritage')
      .set('Authorization', `Bearer ${userToken}`);
    expect(forbiddenRes.status).toBe(403);
  });

  it('rejects creating heritage with KNOWN entryFeeStatus but no fee amount (422)', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(adminUser);
    const adminToken = signAccessToken(adminUser);

    const res = await request(app)
      .post('/api/v1/admin/heritage')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Amber Fort',
        slug: 'amber-fort',
        description: 'Hilltop sandstone and marble fort overlooking Maota Lake in Amer.',
        category: HeritageCategory.FORT,
        region: 'Jaipur',
        state: 'Rajasthan',
        entryFeeStatus: CostAvailability.KNOWN,
      });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });

  it('allows ADMIN to create, update, and delete a heritage item', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(adminUser);
    const adminToken = signAccessToken(adminUser);
    const itemId = 'clx0000000000000000000077';

    mockPrisma.heritageItem.findUnique.mockResolvedValueOnce(null);
    mockPrisma.heritageItem.create.mockResolvedValue({
      id: itemId,
      title: 'Amber Fort',
      slug: 'amber-fort',
      category: HeritageCategory.FORT,
      region: 'Jaipur',
      state: 'Rajasthan',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 100,
      entryFeeForeign: 550,
      isUnesco: true,
      status: ContentStatus.PUBLISHED,
    });

    const createRes = await request(app)
      .post('/api/v1/admin/heritage')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'Amber Fort',
        slug: 'amber-fort',
        description: 'Hilltop sandstone and marble fort overlooking Maota Lake in Amer.',
        category: HeritageCategory.FORT,
        region: 'Jaipur',
        state: 'Rajasthan',
        entryFeeStatus: CostAvailability.KNOWN,
        entryFeeIndian: 100,
        entryFeeForeign: 550,
        isUnesco: true,
        status: ContentStatus.PUBLISHED,
      });

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.slug).toBe('amber-fort');

    mockPrisma.heritageItem.findUnique.mockResolvedValueOnce({
      id: itemId,
      slug: 'amber-fort',
      entryFeeStatus: CostAvailability.KNOWN,
      entryFeeIndian: 100,
      entryFeeForeign: 550,
    });
    mockPrisma.heritageItem.update.mockResolvedValue({
      id: itemId,
      slug: 'amber-fort',
      status: ContentStatus.ARCHIVED,
    });

    const patchRes = await request(app)
      .patch(`/api/v1/admin/heritage/${itemId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: ContentStatus.ARCHIVED });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.status).toBe('ARCHIVED');

    mockPrisma.heritageItem.findUnique.mockResolvedValueOnce({ id: itemId });
    mockPrisma.heritageItem.delete.mockResolvedValue({ id: itemId });

    const deleteRes = await request(app)
      .delete(`/api/v1/admin/heritage/${itemId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(deleteRes.status).toBe(200);
  });
});
