import express, { Application, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import compression from 'compression';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import pinoHttp from 'pino-http';

import { config } from '@/config';
import { logger } from '@/config/logger';
import { requestIdMiddleware } from '@/middleware/request-id.middleware';
import { globalErrorHandler, notFoundHandler } from '@/middleware/error.middleware';
import { AppError } from '@/utils/app.error';
import apiRoutes from '@/routes';

// ─── Create Express Application ───────────────────────────────────────────────
const app: Application = express();

// ─── Trust Proxy (for reverse proxies like Nginx, Heroku) ────────────────────
app.set('trust proxy', 1);

// ─── Security Headers (Helmet) ────────────────────────────────────────────────
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: config.app.isProd
      ? undefined
      : false, // Relax CSP in dev
  })
);

// ─── CORS ─────────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (mobile apps, curl, Postman)
      if (!origin) return callback(null, true);
      if (config.cors.allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      callback(AppError.forbidden(`CORS: Origin '${origin}' is not allowed.`));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-Id'],
    exposedHeaders: ['X-Request-Id'],
    credentials: true,
    maxAge: 86400, // 24h preflight cache
  })
);

// ─── Request Compression ──────────────────────────────────────────────────────
app.use(compression());

// ─── Rate Limiting ────────────────────────────────────────────────────────────
const limiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.max,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many requests. Please try again later.',
    timestamp: new Date().toISOString(),
  },
  skip: (req: Request) =>
    // Skip rate limiting for health checks
    req.path.includes('/health') || req.path.includes('/ping'),
});

app.use(limiter);

// ─── Request ID ───────────────────────────────────────────────────────────────
app.use(requestIdMiddleware);

// ─── HTTP Logging ─────────────────────────────────────────────────────────────
if (config.app.isDev) {
  // Human-readable request logging in development
  app.use(morgan('dev'));
} else {
  // Structured JSON logging in production via pino-http
  app.use(
    pinoHttp({
      logger,
      customLogLevel: (_req, res, err) => {
        if (res.statusCode >= 500 || err) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
      customSuccessMessage: (req, res) =>
        `${req.method} ${req.url} ${res.statusCode}`,
    })
  );
}

// ─── Body & Cookie Parsers ───────────────────────────────────────────────────
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

// ─── API Root Info ────────────────────────────────────────────────────────────
app.get('/', (_req: Request, res: Response) => {
  res.json({
    success: true,
    message: 'Welcome to Saanjh API — Preserving India\'s Cultural Heritage 🪔',
    version: config.app.apiVersion,
    documentation: `/api/${config.app.apiVersion}/docs`,
    health: `/api/${config.app.apiVersion}/health`,
    timestamp: new Date().toISOString(),
  });
});

// ─── API Routes (versioned) ───────────────────────────────────────────────────
app.use(`/api/${config.app.apiVersion}`, apiRoutes);

// ─── 404 Handler (must be after routes) ──────────────────────────────────────
app.use(notFoundHandler);

// ─── Global Error Handler (must be last) ─────────────────────────────────────
app.use(globalErrorHandler);

export default app;
