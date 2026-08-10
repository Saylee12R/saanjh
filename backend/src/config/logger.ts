import pino from 'pino';
import { config } from '@/config';

// ─── Logger Instance ────────────────────────────────────────────────────────
export const logger = pino({
  level: config.log.level,
  ...(config.app.isDev && {
    transport: {
      target: 'pino-pretty',
      options: {
        colorize: true,
        translateTime: 'SYS:yyyy-mm-dd HH:MM:ss',
        ignore: 'pid,hostname',
        messageFormat: '[Saanjh] {msg}',
      },
    },
  }),
  ...(config.app.isProd && {
    // In production, output structured JSON for log aggregation (e.g., CloudWatch, Datadog)
    serializers: {
      req: pino.stdSerializers.req,
      res: pino.stdSerializers.res,
      err: pino.stdSerializers.err,
    },
  }),
});
