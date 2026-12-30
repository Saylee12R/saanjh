import dotenv from 'dotenv';
import path from 'path';
import { z } from 'zod';

// Load environment variables from .env file
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

// ─── Environment Schema ─────────────────────────────────────────────────────
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 5000)),
  API_VERSION: z.string().default('v1'),
  DATABASE_URL: z.string().url({ message: 'DATABASE_URL must be a valid connection string URL' }),
  SHADOW_DATABASE_URL: z.string().url().optional(),
  ALLOWED_ORIGINS: z
    .string()
    .default('http://localhost:3000')
    .transform((val) => val.split(',').map((o) => o.trim())),
  RATE_LIMIT_WINDOW_MS: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 900000)),
  RATE_LIMIT_MAX_REQUESTS: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 100)),
  LOG_LEVEL: z.string().default('info'),
  JWT_SECRET: z.string().default('fallback_secret_change_in_production'),
  JWT_EXPIRES_IN: z.string().default('7d'),
  COOKIE_SECURE: z
    .enum(['true', 'false'])
    .optional()
    .transform((val) => (val === undefined ? undefined : val === 'true')),
  COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).optional(),
  BCRYPT_SALT_ROUNDS: z.string().optional().transform((val) => (val ? parseInt(val, 10) : 12)),
  GEMINI_API_KEY: z.string().optional().default(''),
  GEMINI_MODEL: z.string().default('gemini-2.5-flash'),
  ORS_API_KEY: z.string().optional().default(''),
  NOMINATIM_USER_AGENT: z.string().default('SaanjhHeritagePlatform/1.0'),
}).superRefine((data, ctx) => {
  const effectiveCookieSecure = data.COOKIE_SECURE ?? data.NODE_ENV === 'production';
  if (data.COOKIE_SAME_SITE === 'none' && !effectiveCookieSecure) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['COOKIE_SAME_SITE'],
      message: 'COOKIE_SAME_SITE=none requires COOKIE_SECURE=true.',
    });
  }
  if (data.NODE_ENV === 'production') {
    const insecureSecrets = new Set([
      'fallback_secret_change_in_production',
      'your_super_secret_jwt_key_change_in_production',
    ]);
    if (insecureSecrets.has(data.JWT_SECRET) || data.JWT_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_SECRET'],
        message:
          'In production, JWT_SECRET must be a unique secret of at least 32 characters.',
      });
    }
  }
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const formattedErrors = parsedEnv.error.format();
  console.error('❌ Environment validation failed:', JSON.stringify(formattedErrors, null, 2));
  throw new Error('Environment validation failed. Please check your .env file.');
}

const env = parsedEnv.data;

// ─── Application Config ────────────────────────────────────────────────────
export const config = {
  app: {
    env: env.NODE_ENV,
    port: env.PORT,
    apiVersion: env.API_VERSION,
    isDev: env.NODE_ENV === 'development',
    isProd: env.NODE_ENV === 'production',
    isTest: env.NODE_ENV === 'test',
  },

  db: {
    url: env.DATABASE_URL,
    shadowUrl: env.SHADOW_DATABASE_URL,
  },

  cors: {
    allowedOrigins: env.ALLOWED_ORIGINS,
  },

  rateLimit: {
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    max: env.RATE_LIMIT_MAX_REQUESTS,
  },

  log: {
    level: env.LOG_LEVEL,
  },

  jwt: {
    secret: env.JWT_SECRET,
    expiresIn: env.JWT_EXPIRES_IN,
  },

  bcrypt: {
    saltRounds: env.BCRYPT_SALT_ROUNDS,
  },

  cookie: {
    secure: env.COOKIE_SECURE ?? env.NODE_ENV === 'production',
    sameSite: env.COOKIE_SAME_SITE ?? 'lax',
  },

  external: {
    geminiApiKey: env.GEMINI_API_KEY,
    geminiModel: env.GEMINI_MODEL,
    orsApiKey: env.ORS_API_KEY,
    nominatimUserAgent: env.NOMINATIM_USER_AGENT,
  },
} as const;

export type AppConfig = typeof config;

