import { PaginationQuery, PaginationMeta, PaginatedResult } from '@/types';

// ─── Parse & Validate Pagination Query Params ─────────────────────────────────
export function parsePagination(query: Record<string, unknown>): Required<PaginationQuery> {
  const page = Math.max(1, parseInt(String(query.page || '1'), 10));
  const limit = Math.min(100, Math.max(1, parseInt(String(query.limit || '10'), 10)));
  const sortBy = String(query.sortBy || 'createdAt');
  const sortOrder: 'asc' | 'desc' =
    String(query.sortOrder).toLowerCase() === 'asc' ? 'asc' : 'desc';

  return { page, limit, sortBy, sortOrder };
}

// ─── Build Pagination Meta ────────────────────────────────────────────────────
export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  const totalPages = Math.ceil(total / limit);

  return {
    page,
    limit,
    total,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

// ─── Build Prisma Pagination Args ────────────────────────────────────────────
export function prismaPaginationArgs(page: number, limit: number): { skip: number; take: number } {
  return {
    skip: (page - 1) * limit,
    take: limit,
  };
}

// ─── Wrap data + meta into PaginatedResult ────────────────────────────────────
export function toPaginatedResult<T>(
  data: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResult<T> {
  return {
    data,
    meta: buildPaginationMeta(total, page, limit),
  };
}
