import rateLimit from 'express-rate-limit';
import { config } from '@/config';

function buildLimiter(max: number, windowMs: number, message: string) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => config.app.isTest,
    message: {
      success: false,
      message,
      timestamp: new Date().toISOString(),
    },
  });
}

export const authRateLimiter = buildLimiter(
  30,
  15 * 60 * 1000,
  'Too many authentication attempts. Please try again in 15 minutes.'
);

export const aiRateLimiter = buildLimiter(
  20,
  15 * 60 * 1000,
  'AI planner rate limit reached. Please wait a few minutes before sending more prompts.'
);

export const geoRateLimiter = buildLimiter(
  60,
  15 * 60 * 1000,
  'Map routing rate limit reached. Please try again shortly.'
);
