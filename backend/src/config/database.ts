import { PrismaClient } from '@prisma/client';
import { logger } from '@/config/logger';
import { config } from '@/config';

// ─── Singleton Prisma Client ─────────────────────────────────────────────────
// Prevents multiple instances during hot-reload in development
declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

const createPrismaClient = (): PrismaClient => {
  return new PrismaClient({
    log: config.app.isDev
      ? [
          { level: 'query', emit: 'event' },
          { level: 'error', emit: 'stdout' },
          { level: 'warn', emit: 'stdout' },
        ]
      : [{ level: 'error', emit: 'stdout' }],
    errorFormat: config.app.isDev ? 'pretty' : 'minimal',
  });
};

export const prisma: PrismaClient =
  global.__prisma ?? createPrismaClient();

if (config.app.isDev) {
  global.__prisma = prisma;

  // Log all queries in development
  (prisma as any).$on('query', (event: any) => {
    logger.debug(
      { query: event.query, params: event.params, duration: `${event.duration}ms` },
      'Prisma Query'
    );
  });
}

// ─── Graceful Disconnect ──────────────────────────────────────────────────────
export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect();
  logger.info('Prisma disconnected');
}
