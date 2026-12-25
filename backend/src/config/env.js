import { randomBytes } from 'node:crypto';
import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const DEFAULT_DEV_JWT_SECRET = randomBytes(48).toString('base64url');

const optionalRate = z.preprocess(value => typeof value === 'string' && !value.trim() ? undefined : value,
  z.coerce.number().nonnegative().max(1000000).optional());

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(5000),
    MONGODB_URI: z
      .string()
      .trim()
      .min(1, 'MONGODB_URI is required')
      .refine(
        (uri) => uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://'),
        'MONGODB_URI must start with mongodb:// or mongodb+srv://'
      ),
    CORS_ORIGINS: z
      .string()
      .trim()
      .min(1, 'CORS_ORIGINS is required')
      .default('http://localhost:5173'),
    JWT_ACCESS_SECRET: z.string().trim().optional(),
    JWT_ISSUER: z.string().trim().min(1).default('fridgechef-api'),
    JWT_AUDIENCE: z.string().trim().min(1).default('fridgechef-web'),
    ACCESS_TOKEN_TTL: z.string().trim().min(2).default('15m'),
    REFRESH_TOKEN_TTL_DAYS: z.coerce.number().int().min(1).max(90).default(7),
    REFRESH_COOKIE_NAME: z.string().trim().min(1).default('fc_refresh_token'),
    COOKIE_SECURE: z
      .enum(['true', 'false'])
      .optional(),
    COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
    BCRYPT_WORK_FACTOR: z.coerce.number().int().min(4).max(14).default(12),
    GEMINI_API_KEY: z.string().trim().optional().default(''),
    CHEF_INPUT_USD_PER_MILLION: optionalRate,
    CHEF_OUTPUT_USD_PER_MILLION: optionalRate,
    GEMINI_MODEL: z.string().trim().optional().default(''),
    AI_SCAN_TIMEOUT_MS: z.coerce.number().int().min(3000).max(120000).default(25000),
    MAX_IMAGE_SIZE_MB: z.coerce.number().min(1).max(20).default(5),
    MAX_SCAN_INGREDIENTS: z.coerce.number().int().min(1).max(100).default(50),
    SCAN_RATE_LIMIT_PER_HOUR: z.coerce.number().int().min(1).max(500).default(15),
  })
  .superRefine((data, ctx) => {
    if (data.NODE_ENV === 'production') {
      if (data.COOKIE_SECURE === 'false') {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['COOKIE_SECURE'], message: 'HTTPS cookies are required in production.' });
      }
      if (data.BCRYPT_WORK_FACTOR < 10) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['BCRYPT_WORK_FACTOR'], message: 'Use at least 10 rounds in production.' });
      }
      if (!data.JWT_ACCESS_SECRET || data.JWT_ACCESS_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_ACCESS_SECRET'],
          message: 'JWT_ACCESS_SECRET must be at least 32 characters in production.',
        });
      }
    } else if (data.JWT_ACCESS_SECRET && data.JWT_ACCESS_SECRET.length < 32) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['JWT_ACCESS_SECRET'],
        message: 'JWT_ACCESS_SECRET must be at least 32 characters when provided.',
      });
    }
  });

/**
 * Validates environment variables against the Zod schema.
 * Throws a descriptive error without leaking secret values.
 * @param {NodeJS.ProcessEnv} rawEnv
 */
export function validateEnv(rawEnv = process.env) {
  const parsed = envSchema.safeParse(rawEnv);

  if (!parsed.success) {
    const issues = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || 'ENV'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Invalid environment configuration: ${issues}`);
  }

  const corsOrigins = parsed.data.CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  const isProduction = parsed.data.NODE_ENV === 'production';
  const cookieSecure =
    parsed.data.COOKIE_SECURE !== undefined
      ? parsed.data.COOKIE_SECURE === 'true'
      : isProduction;

  return Object.freeze({
    ...parsed.data,
    JWT_ACCESS_SECRET: parsed.data.JWT_ACCESS_SECRET || DEFAULT_DEV_JWT_SECRET,
    corsOrigins,
    cookieSecure,
    isProduction,
    isTest: parsed.data.NODE_ENV === 'test',
  });
}

let cachedEnv;

export function getEnv() {
  if (!cachedEnv) {
    cachedEnv = validateEnv(process.env);
  }
  return cachedEnv;
}
