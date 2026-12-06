import pino from 'pino';
import { env } from '../config/env.js';

const isDev = env.NODE_ENV !== 'production';

export const logger = pino({
  level: isDev ? 'debug' : 'info',
  transport: isDev
    ? {
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:HH:MM:ss.l',
          ignore: 'pid,hostname',
        },
      }
    : undefined, // In production, log raw JSON
  formatters: {
    level: (label) => {
      return { level: label.toUpperCase() };
    },
  },
  // Redact sensitive information to prevent accidental leaks
  redact: {
    paths: [
      'req.headers.authorization',
      'res.headers["set-cookie"]',
      'password',
      'token',
      'body.password',
      'err.config.headers.Authorization',
    ],
    censor: '***',
  },
});
