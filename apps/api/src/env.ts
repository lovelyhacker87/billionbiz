import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function loadRootEnv() {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.env'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      if (process.env[key] !== undefined) continue;
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
    break;
  }
}

loadRootEnv();

const NODE_ENV = process.env.NODE_ENV ?? 'development';

// Single managed Aiven Valkey URL fallback (works with both rediss:// Aiven and local dual Valkey)
const SHARED_VALKEY_URL = process.env.VALKEY_URL ?? '';
const ROOT_DOMAIN = (process.env.ROOT_DOMAIN ?? process.env.PLATFORM_ROOT_DOMAIN ?? 'sterova.tech')
  .trim()
  .toLowerCase();

const R2_ACCOUNT_ID = (process.env.R2_ACCOUNT_ID ?? '').trim();
const DERIVED_R2_ENDPOINT = R2_ACCOUNT_ID
  ? `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`
  : '';

export const env = {
  NODE_ENV,
  // Render / Northflank inject PORT automatically; fallback to API_PORT or 8080
  API_PORT: Number(process.env.PORT ?? process.env.API_PORT ?? 8080),
  API_HOST: process.env.API_HOST ?? '0.0.0.0',

  // Run BullMQ workers inside apps/api (for Render Free single-service deployments)
  ENABLE_EMBEDDED_WORKER: process.env.ENABLE_EMBEDDED_WORKER === 'true',

  // Neon PostgreSQL URLs (use non-superuser app role for mandatory RLS when configured)
  DATABASE_APP_URL:
    process.env.DATABASE_APP_URL ??
    process.env.DATABASE_URL ??
    'postgresql://billionbiz_app:billionbiz_app_pass@localhost:5432/billionbiz',
  DATABASE_MIGRATION_URL:
    process.env.DATABASE_MIGRATION_URL ??
    process.env.DIRECT_DATABASE_URL ??
    process.env.DATABASE_URL ??
    'postgresql://billionbiz:billionbiz_dev_pass@localhost:5432/billionbiz',
  DATABASE_URL:
    process.env.DATABASE_URL ??
    'postgresql://billionbiz:billionbiz_dev_pass@localhost:5432/billionbiz',

  // Valkey topology: supports single Aiven Free Tier (`VALKEY_URL=rediss://...`)
  // OR separate `VALKEY_QUEUE_URL` / `VALKEY_CACHE_URL`.
  VALKEY_QUEUE_URL: process.env.VALKEY_QUEUE_URL ?? (SHARED_VALKEY_URL || 'redis://localhost:6379'),
  VALKEY_CACHE_URL: process.env.VALKEY_CACHE_URL ?? (SHARED_VALKEY_URL || 'redis://localhost:6380'),

  // Optional Meilisearch (empty in V1 production — Neon PostgreSQL Full-Text Search is used instead!)
  MEILISEARCH_URL: (
    process.env.MEILISEARCH_URL ?? (NODE_ENV === 'production' ? '' : 'http://localhost:7700')
  ).trim(),
  MEILISEARCH_MASTER_KEY: process.env.MEILISEARCH_MASTER_KEY ?? 'billionbiz_meili_dev_key',

  BETTER_AUTH_SECRET:
    process.env.BETTER_AUTH_SECRET ?? 'billionbiz-dev-auth-secret-change-in-production-32bytes',
  PREVIEW_TOKEN_SECRET:
    process.env.PREVIEW_TOKEN_SECRET?.trim() ||
    process.env.BETTER_AUTH_SECRET ||
    'billionbiz-dev-auth-secret-change-in-production-32bytes',
  INTERNAL_API_SECRET: (process.env.INTERNAL_API_SECRET ?? '').trim(),
  REVALIDATE_SECRET: (process.env.REVALIDATE_SECRET ?? '').trim(),

  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? 'http://localhost:8080',
  ADMIN_URL: process.env.ADMIN_URL ?? 'http://localhost:5173',
  MARKETING_URL: process.env.MARKETING_URL ?? 'http://localhost:3000',
  STOREFRONT_URL: process.env.STOREFRONT_URL ?? 'http://localhost:3001',
  STOREFRONT_REVALIDATE_URL: (process.env.STOREFRONT_REVALIDATE_URL ?? '').trim(),

  // Platform root domain (sterova.tech) vs storefront wildcard domain (shop.sterova.tech)
  ROOT_DOMAIN,
  PLATFORM_ROOT_DOMAIN: ROOT_DOMAIN,
  STOREFRONT_ROOT_DOMAIN: (
    process.env.STOREFRONT_ROOT_DOMAIN?.trim() ||
    (NODE_ENV === 'production' ? `shop.${ROOT_DOMAIN}` : ROOT_DOMAIN)
  ).toLowerCase(),
  COOKIE_DOMAIN: (
    process.env.COOKIE_DOMAIN?.trim() || (NODE_ENV === 'production' ? `.${ROOT_DOMAIN}` : '')
  ).toLowerCase(),

  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? '',

  // Cloudflare R2 (accepts either R2_* or S3_* env var names)
  R2_ENDPOINT: (process.env.S3_ENDPOINT?.trim() || DERIVED_R2_ENDPOINT).replace(/\/$/, ''),
  R2_ACCESS_KEY_ID: (process.env.R2_ACCESS_KEY_ID ?? process.env.S3_ACCESS_KEY_ID ?? '').trim(),
  R2_SECRET_ACCESS_KEY: (
    process.env.R2_SECRET_ACCESS_KEY ??
    process.env.S3_SECRET_ACCESS_KEY ??
    ''
  ).trim(),
  R2_BUCKET: (process.env.R2_BUCKET ?? process.env.S3_BUCKET ?? 'billionbiz-media').trim(),
  R2_REGION: (process.env.R2_REGION ?? process.env.S3_REGION ?? 'auto').trim(),
  R2_PUBLIC_URL: (process.env.R2_PUBLIC_URL ?? process.env.S3_PUBLIC_URL ?? '').trim(),

  // Strictly BillionBiz platform SaaS subscription billing (NOT merchant stores!)
  RAZORPAY_PLATFORM_KEY_ID: (
    process.env.RAZORPAY_PLATFORM_KEY_ID ??
    process.env.PLATFORM_RAZORPAY_KEY_ID ??
    ''
  ).trim(),
  RAZORPAY_PLATFORM_KEY_SECRET: (
    process.env.RAZORPAY_PLATFORM_KEY_SECRET ??
    process.env.PLATFORM_RAZORPAY_KEY_SECRET ??
    ''
  ).trim(),
  PLATFORM_RAZORPAY_KEY_ID: (
    process.env.RAZORPAY_PLATFORM_KEY_ID ??
    process.env.PLATFORM_RAZORPAY_KEY_ID ??
    ''
  ).trim(),
  PLATFORM_RAZORPAY_KEY_SECRET: (
    process.env.RAZORPAY_PLATFORM_KEY_SECRET ??
    process.env.PLATFORM_RAZORPAY_KEY_SECRET ??
    ''
  ).trim(),
  RAZORPAY_PLATFORM_WEBHOOK_SECRET: (process.env.RAZORPAY_PLATFORM_WEBHOOK_SECRET ?? '').trim(),

  RESEND_API_KEY: process.env.RESEND_API_KEY ?? '',
  EMAIL_FROM: process.env.EMAIL_FROM ?? 'BillionBiz <noreply@sterova.tech>',
  SMTP_HOST: process.env.SMTP_HOST ?? '',
  SMTP_PORT: Number(process.env.SMTP_PORT ?? 1025),
};

export const isPlatformRazorpayConfigured = Boolean(
  env.RAZORPAY_PLATFORM_KEY_ID && env.RAZORPAY_PLATFORM_KEY_SECRET,
);

export const isGoogleOAuthConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
