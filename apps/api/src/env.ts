const NODE_ENV = process.env.NODE_ENV ?? 'development';

// Single managed Aiven Valkey URL fallback (works with both rediss:// Aiven and local dual Valkey)
const SHARED_VALKEY_URL = process.env.VALKEY_URL ?? '';

export const env = {
  NODE_ENV,
  // Northflank injects PORT automatically; fallback to API_PORT or 8080
  API_PORT: Number(process.env.PORT ?? process.env.API_PORT ?? 8080),
  API_HOST: process.env.API_HOST ?? '0.0.0.0',

  // Neon PostgreSQL 17 URLs (non-superuser app role for mandatory RLS!)
  DATABASE_APP_URL:
    process.env.DATABASE_APP_URL ??
    process.env.DATABASE_URL ??
    'postgresql://billionbiz_app:billionbiz_app_pass@localhost:5432/billionbiz',
  DATABASE_MIGRATION_URL:
    process.env.DATABASE_MIGRATION_URL ??
    process.env.DATABASE_URL ??
    'postgresql://billionbiz:billionbiz_dev_pass@localhost:5432/billionbiz',
  // Legacy alias used by pre-refactor routes
  DATABASE_URL:
    process.env.DATABASE_URL ??
    'postgresql://billionbiz:billionbiz_dev_pass@localhost:5432/billionbiz',

  // Valkey topology: supports single Aiven Free Tier (`VALKEY_URL=rediss://...`)
  // OR separate local Docker Compose `valkey-queue` (6379) & `valkey-cache` (6380).
  VALKEY_QUEUE_URL: process.env.VALKEY_QUEUE_URL ?? (SHARED_VALKEY_URL || 'redis://localhost:6379'),
  VALKEY_CACHE_URL: process.env.VALKEY_CACHE_URL ?? (SHARED_VALKEY_URL || 'redis://localhost:6380'),

  // Optional Meilisearch (empty in V1 production — Neon PostgreSQL Full-Text Search is used instead!)
  MEILISEARCH_URL: (
    process.env.MEILISEARCH_URL ?? (NODE_ENV === 'production' ? '' : 'http://localhost:7700')
  ).trim(),
  MEILISEARCH_MASTER_KEY: process.env.MEILISEARCH_MASTER_KEY ?? 'billionbiz_meili_dev_key',

  BETTER_AUTH_SECRET:
    process.env.BETTER_AUTH_SECRET ?? 'billionbiz-dev-auth-secret-change-in-production-32bytes',
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? 'http://localhost:8080',
  ADMIN_URL: process.env.ADMIN_URL ?? 'http://localhost:5173',
  MARKETING_URL: process.env.MARKETING_URL ?? 'http://localhost:3000',
  STOREFRONT_URL: process.env.STOREFRONT_URL ?? 'http://localhost:3001',
  ROOT_DOMAIN: process.env.ROOT_DOMAIN ?? process.env.PLATFORM_ROOT_DOMAIN ?? 'billionbiz.tech',
  PLATFORM_ROOT_DOMAIN:
    process.env.ROOT_DOMAIN ?? process.env.PLATFORM_ROOT_DOMAIN ?? 'billionbiz.tech',

  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? '',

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
  EMAIL_FROM: process.env.EMAIL_FROM ?? 'BillionBiz <noreply@billionbiz.tech>',
  SMTP_HOST: process.env.SMTP_HOST ?? '',
  SMTP_PORT: Number(process.env.SMTP_PORT ?? 1025),
};

export const isPlatformRazorpayConfigured = Boolean(
  env.RAZORPAY_PLATFORM_KEY_ID && env.RAZORPAY_PLATFORM_KEY_SECRET,
);

export const isGoogleOAuthConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
