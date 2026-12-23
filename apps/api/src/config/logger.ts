/**
 * Structured Pino logger with mandatory redaction of secrets, cookies, passwords, and API keys.
 */
import pino from 'pino';

export const logger = pino({
  level: process.env.NODE_ENV === 'test' ? 'silent' : process.env.LOG_LEVEL || 'info',
  redact: {
    paths: [
      'req.headers.authorization',
      'req.headers.cookie',
      'res.headers["set-cookie"]',
      '*.password',
      '*.passwordHash',
      '*.token',
      '*.refreshToken',
      '*.apiKey',
      '*.GEMINI_API_KEY',
      '*.GROQ_API_KEY',
      '*.OPENROUTER_API_KEY',
      '*.JWT_ACCESS_SECRET',
      '*.JWT_REFRESH_SECRET',
    ],
    censor: '[REDACTED]',
  },
});
