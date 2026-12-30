import { beforeEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { BudgetTier, UserRole } from '@prisma/client';

const { mockPrisma } = vi.hoisted(() => ({
  mockPrisma: {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    heritageItem: {
      findMany: vi.fn(),
      count: vi.fn(),
      findUnique: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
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

describe('Auth API (/api/v1/auth)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('registers a new user, sets an HttpOnly cookie, and strips passwordHash', async () => {
    mockPrisma.user.findUnique.mockResolvedValue(null);
    mockPrisma.user.create.mockImplementation(async ({ data }) => ({
      id: 'clx0000000000000000000001',
      email: data.email,
      name: data.name,
      passwordHash: data.passwordHash,
      avatarUrl: null,
      role: UserRole.USER,
      preferredBudgetTier: data.preferredBudgetTier,
      isVerified: false,
      isActive: true,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    }));

    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Meera Nair',
      email: 'Meera@Example.com',
      password: 'Password123!',
      preferredBudgetTier: 'BUDGET',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe('meera@example.com');
    expect(res.body.data.user.role).toBe('USER');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.headers['set-cookie']?.[0]).toContain('saanjh_token=');
    expect(res.headers['set-cookie']?.[0]).toContain('HttpOnly');
  });

  it('returns 422 when registration payload fails Zod validation', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'M',
      email: 'not-an-email',
      password: 'short',
    });

    expect(res.status).toBe(422);
    expect(res.body.success).toBe(false);
    expect(Array.isArray(res.body.errors)).toBe(true);
  });

  it('returns 409 when registering with an already existing email', async () => {
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'clx0000000000000000000001',
      email: 'meera@example.com',
    });

    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Meera Nair',
      email: 'meera@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(409);
    expect(res.body.success).toBe(false);
  });

  it('logs in with valid credentials and authenticates /auth/me via cookie', async () => {
    const passwordHash = await bcrypt.hash('SecretPass123', 4);
    const dbUser = {
      id: 'clx0000000000000000000002',
      email: 'traveler@saanjh.in',
      name: 'Aarav Mehta',
      passwordHash,
      avatarUrl: null,
      role: UserRole.USER,
      preferredBudgetTier: BudgetTier.MID,
      isVerified: true,
      isActive: true,
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
      updatedAt: new Date('2026-01-01T00:00:00.000Z'),
    };

    mockPrisma.user.findUnique.mockResolvedValue(dbUser);

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'traveler@saanjh.in',
      password: 'SecretPass123',
    });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.data.user.email).toBe('traveler@saanjh.in');
    const cookie = loginRes.headers['set-cookie'];
    expect(cookie).toBeDefined();

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookie!);

    expect(meRes.status).toBe(200);
    expect(meRes.body.data.user.id).toBe(dbUser.id);
    expect(meRes.body.data.user.passwordHash).toBeUndefined();
  });

  it('rejects invalid password with 401 and unauthenticated /auth/me with 401', async () => {
    const passwordHash = await bcrypt.hash('CorrectPass123', 4);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'clx0000000000000000000002',
      email: 'traveler@saanjh.in',
      passwordHash,
      isActive: true,
    });

    const badLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'traveler@saanjh.in',
      password: 'WrongPassword',
    });
    expect(badLogin.status).toBe(401);

    const unauthMe = await request(app).get('/api/v1/auth/me');
    expect(unauthMe.status).toBe(401);
  });

  it('updates user profile and clears cookie on logout', async () => {
    const user = {
      id: 'clx0000000000000000000002',
      email: 'traveler@saanjh.in',
      name: 'Aarav Mehta',
      passwordHash: 'hashed',
      avatarUrl: null,
      role: UserRole.USER,
      preferredBudgetTier: BudgetTier.MID,
      isVerified: true,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    mockPrisma.user.findUnique.mockResolvedValue(user);
    mockPrisma.user.update.mockResolvedValue({
      ...user,
      name: 'Aarav K. Mehta',
      preferredBudgetTier: BudgetTier.COMFORT,
    });

    const registerMockRes = await request(app).post('/api/v1/auth/logout');
    expect(registerMockRes.status).toBe(200);
    expect(registerMockRes.headers['set-cookie']?.[0]).toContain('saanjh_token=;');

    const { signAccessToken } = await import('@/services/auth.service');
    const token = signAccessToken(user);

    const patchRes = await request(app)
      .patch('/api/v1/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Aarav K. Mehta', preferredBudgetTier: 'COMFORT' });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.user.name).toBe('Aarav K. Mehta');
    expect(patchRes.body.data.user.preferredBudgetTier).toBe('COMFORT');
  });
});
