import http from 'http';
import app from './app';
import { config } from '@/config';
import { logger } from '@/config/logger';
import { prisma, disconnectPrisma } from '@/config/database';

const PORT = config.app.port;

// ─── Create HTTP Server ────────────────────────────────────────────────────────
const server = http.createServer(app);

// ─── Bootstrap ────────────────────────────────────────────────────────────────
async function bootstrap(): Promise<void> {
  try {
    // Verify database connection before accepting traffic
    logger.info('Connecting to database...');
    await prisma.$connect();
    logger.info('✅ Database connected successfully');

    // Start the server
    server.listen(PORT, () => {
      logger.info(
        {
          port: PORT,
          env: config.app.env,
          apiVersion: config.app.apiVersion,
          url: `http://localhost:${PORT}/api/${config.app.apiVersion}`,
        },
        `🪔 Saanjh API server running on port ${PORT}`
      );
    });
  } catch (error) {
    logger.error({ error }, 'Failed to start server');
    process.exit(1);
  }
}

// ─── Graceful Shutdown ────────────────────────────────────────────────────────
async function gracefulShutdown(signal: string): Promise<void> {
  logger.info(`Received ${signal}. Starting graceful shutdown...`);

  // Stop accepting new connections
  server.close(async (err) => {
    if (err) {
      logger.error({ err }, 'Error closing HTTP server');
      process.exit(1);
    }

    logger.info('HTTP server closed');

    // Disconnect Prisma
    await disconnectPrisma();

    logger.info('Graceful shutdown complete. Goodbye 🙏');
    process.exit(0);
  });

  // Force shutdown after 10 seconds if graceful shutdown hangs
  setTimeout(() => {
    logger.error('Forced shutdown after timeout');
    process.exit(1);
  }, 10_000);
}

// ─── Process Event Handlers ───────────────────────────────────────────────────

// Uncaught exceptions — log and exit (let process manager restart)
process.on('uncaughtException', (err: Error) => {
  logger.fatal({ err }, 'Uncaught Exception — shutting down');
  process.exit(1);
});

// Unhandled promise rejections
process.on('unhandledRejection', (reason: unknown) => {
  logger.fatal({ reason }, 'Unhandled Promise Rejection — shutting down');
  process.exit(1);
});

// Graceful shutdown on OS signals
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// ─── Start ────────────────────────────────────────────────────────────────────
bootstrap();
