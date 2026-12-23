/**
 * Startup environment validation using Zod 4.
 * Fails fast on missing/unsafe production secrets or non-free OpenRouter model configs.
 */
import dotenv from 'dotenv';
import { z } from 'zod';

const isTest = process.env.NODE_ENV === 'test';

if (!isTest) {
  dotenv.config({ path: '../../.env' });
  dotenv.config();
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),

    CLIENT_URL: z.string().url().default('http://localhost:3000'),
    CLIENT_ALLOWED_ORIGINS: z.string().default(''),
    API_URL: z.string().url().default('http://localhost:4000'),

    MONGODB_URI: z
      .string()
      .default(isTest ? 'mongodb://127.0.0.1:27017/stayfinder_test' : ''),

    JWT_ACCESS_SECRET: z
      .string()
      .min(32, 'JWT_ACCESS_SECRET must be at least 32 characters')
      .default(
        isTest
          ? 'test_access_secret_minimum_thirty_two_chars_0001'
          : 'dev_access_secret_minimum_thirty_two_chars_only_local'
      ),
    JWT_REFRESH_SECRET: z
      .string()
      .min(32, 'JWT_REFRESH_SECRET must be at least 32 characters')
      .default(
        isTest
          ? 'test_refresh_secret_minimum_thirty_two_chars_0002'
          : 'dev_refresh_secret_minimum_thirty_two_chars_only_local'
      ),
    RATE_LIMIT_IP_SALT: z.string().min(8).default('stayfinder-local-ip-salt'),

    ADMIN_EMAIL: z.string().email().default('admin@stayfinder.local'),
    ADMIN_PASSWORD: z.string().min(8).default('ChangeMeAdmin123!'),

    LLM_PROVIDER: z.enum(['gemini', 'groq', 'openrouter', 'mock']).default('mock'),
    LLM_MODEL: z.string().min(1).default('gemini-3.5-flash-lite'),
    LLM_FALLBACK_PROVIDERS: z.string().default(''),
    GEMINI_API_KEY: z.string().default(''),
    GROQ_API_KEY: z.string().default(''),
    GROQ_MODEL: z.string().default('llama-3.3-70b-versatile'),
    OPENROUTER_API_KEY: z.string().default(''),
    OPENROUTER_MODEL: z.string().default('meta-llama/llama-3.3-70b-instruct:free'),

    EMBEDDING_PROVIDER: z.enum(['gemini', 'mock']).default('mock'),
    EMBEDDING_MODEL: z.string().default('gemini-embedding-001'),
    EMBEDDING_DIMENSIONS: z.coerce.number().int().min(64).max(3072).default(768),
    ATLAS_VECTOR_SEARCH_ENABLED: z
      .enum(['true', 'false'])
      .default('false')
      .transform((v) => v === 'true'),

    AI_USER_DAILY_LIMIT: z.coerce.number().int().min(1).default(25),
    AI_ADMIN_DAILY_LIMIT: z.coerce.number().int().min(1).default(60),
    AI_GLOBAL_GEMINI_DAILY_LIMIT: z.coerce.number().int().min(1).default(400),
    AI_GLOBAL_GROQ_DAILY_LIMIT: z.coerce.number().int().min(1).default(80),
    AI_GLOBAL_OPENROUTER_DAILY_LIMIT: z.coerce.number().int().min(1).default(40),

    NOMINATIM_BASE_URL: z.string().url().default('https://nominatim.openstreetmap.org'),
    NOMINATIM_USER_AGENT: z
      .string()
      .min(8)
      .default('StayFinderPortfolio/1.0 (+https://stayfinder.example)'),

    STORAGE_PROVIDER: z.enum(['local', 'cloudinary']).default('local'),
    CLOUDINARY_CLOUD_NAME: z.string().default(''),
    CLOUDINARY_API_KEY: z.string().default(''),
    CLOUDINARY_API_SECRET: z.string().default(''),
  })
  .superRefine((data, ctx) => {
    if (data.JWT_ACCESS_SECRET === data.JWT_REFRESH_SECRET) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_REFRESH_SECRET'],
        message: 'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be distinct',
      });
    }
    if (data.NODE_ENV === 'production' && !data.MONGODB_URI) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['MONGODB_URI'],
        message: 'MONGODB_URI is required in production',
      });
    }
    const fallbacks = data.LLM_FALLBACK_PROVIDERS.split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const usesOpenRouter =
      data.LLM_PROVIDER === 'openrouter' || fallbacks.includes('openrouter');
    if (usesOpenRouter && !data.OPENROUTER_MODEL.endsWith(':free')) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['OPENROUTER_MODEL'],
        message:
          'Zero-cost policy violation: OPENROUTER_MODEL must end with :free',
      });
    }
  });

export type AppEnv = z.infer<typeof envSchema>;

let cachedEnv: AppEnv | null = null;

export function getEnv(): AppEnv {
  if (!cachedEnv) {
    cachedEnv = envSchema.parse(process.env);
  }
  return cachedEnv;
}

export function resetEnvCacheForTests(): void {
  cachedEnv = null;
}
