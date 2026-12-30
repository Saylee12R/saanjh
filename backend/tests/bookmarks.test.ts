import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { ContentStatus, HeritageCategory, UserRole } from '@prisma/client';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: {
      findUnique: vi.fn(),
    },
    heritageItem: {
      findUnique: vi.fn(),
    },
    bookmark: {
      findMany: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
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

const testUser = {
  id: 'clx0000000000000000000010',
  email: 'traveler@saanjh.in',
  name: 'Aarav Mehta',
  role: UserRole.USER,
  isActive: true,
};

const heritageId = 'clx0000000000000000000099';

describe('Bookmarks API (/api/v1/bookmarks)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.user.findUnique.mockResolvedValue(testUser);
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/v1/bookmarks');
    expect(res.status).toBe(401);
  });

  it('validates heritageId CUID param and returns 422 on malformed ID', async () => {
    const token = signAccessToken(testUser);
    const res = await request(app)
      .post('/api/v1/bookmarks/not-a-cuid')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
  });

  it('adds a bookmark for a published heritage site and handles idempotent re-add', async () => {
    const token = signAccessToken(testUser);
    const publishedSite = {
      id: heritageId,
      title: 'Taj Mahal',
      slug: 'taj-mahal',
      category: HeritageCategory.MONUMENT,
      status: ContentStatus.PUBLISHED,
    };

    mockPrisma.heritageItem.findUnique.mockResolvedValue(publishedSite);
    mockPrisma.bookmark.findUnique.mockResolvedValueOnce(null);
    mockPrisma.bookmark.create.mockResolvedValue({
      id: 'clx0000000000000000000201',
      userId: testUser.id,
      heritageItemId: heritageId,
      createdAt: new Date(),
      heritageItem: publishedSite,
    });

    const createRes = await request(app)
      .post(`/api/v1/bookmarks/${heritageId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(createRes.status).toBe(201);
    expect(createRes.body.data.heritageItemId).toBe(heritageId);

    mockPrisma.bookmark.findUnique.mockResolvedValueOnce({
      id: 'clx0000000000000000000201',
      userId: testUser.id,
      heritageItemId: heritageId,
      createdAt: new Date(),
      heritageItem: publishedSite,
    });

    const repeatRes = await request(app)
      .post(`/api/v1/bookmarks/${heritageId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(repeatRes.status).toBe(200);
    expect(mockPrisma.bookmark.create).toHaveBeenCalledTimes(1);
  });

  it('returns 404 when bookmarking a DRAFT or non-existent site', async () => {
    const token = signAccessToken(testUser);
    mockPrisma.heritageItem.findUnique.mockResolvedValue({
      id: heritageId,
      status: ContentStatus.DRAFT,
    });

    const res = await request(app)
      .post(`/api/v1/bookmarks/${heritageId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(404);
  });

  it('lists and removes user bookmarks', async () => {
    const token = signAccessToken(testUser);
    mockPrisma.bookmark.findMany.mockResolvedValue([
      {
        id: 'clx0000000000000000000201',
        userId: testUser.id,
        heritageItemId: heritageId,
        createdAt: new Date(),
        heritageItem: { id: heritageId, title: 'Taj Mahal', slug: 'taj-mahal' },
      },
    ]);

    const listRes = await request(app)
      .get('/api/v1/bookmarks')
      .set('Authorization', `Bearer ${token}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data).toHaveLength(1);

    mockPrisma.bookmark.findUnique.mockResolvedValue({
      id: 'clx0000000000000000000201',
      userId: testUser.id,
      heritageItemId: heritageId,
    });
    mockPrisma.bookmark.delete.mockResolvedValue({});

    const deleteRes = await request(app)
      .delete(`/api/v1/bookmarks/${heritageId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);
  });
});
