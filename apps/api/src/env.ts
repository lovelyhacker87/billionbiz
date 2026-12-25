export const env = {
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  API_PORT: Number(process.env.API_PORT ?? 8080),
  API_HOST: process.env.API_HOST ?? '0.0.0.0',
  DATABASE_URL:
    process.env.DATABASE_URL ?? 'postgresql://billionbiz:billionbiz_dev@localhost:5432/billionbiz',
  VALKEY_URL: process.env.VALKEY_URL ?? 'redis://localhost:6379',
  BETTER_AUTH_SECRET:
    process.env.BETTER_AUTH_SECRET ?? 'billionbiz-dev-auth-secret-change-in-production-32bytes',
  BETTER_AUTH_URL: process.env.BETTER_AUTH_URL ?? 'http://localhost:8080',
  ADMIN_URL: process.env.ADMIN_URL ?? 'http://localhost:5173',
  MARKETING_URL: process.env.MARKETING_URL ?? 'http://localhost:3000',
  PLATFORM_ROOT_DOMAIN: process.env.PLATFORM_ROOT_DOMAIN ?? 'billionbiz.com',
  GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID ?? '',
  GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET ?? '',
  // Strictly BillionBiz platform SaaS subscription billing (NOT merchant stores!)
  PLATFORM_RAZORPAY_KEY_ID: process.env.PLATFORM_RAZORPAY_KEY_ID ?? '',
  PLATFORM_RAZORPAY_KEY_SECRET: process.env.PLATFORM_RAZORPAY_KEY_SECRET ?? '',
  RESEND_API_KEY: process.env.RESEND_API_KEY ?? '',
  EMAIL_FROM: process.env.EMAIL_FROM ?? 'BillionBiz <noreply@billionbiz.com>',
};

export const isPlatformRazorpayConfigured = Boolean(
  env.PLATFORM_RAZORPAY_KEY_ID && env.PLATFORM_RAZORPAY_KEY_SECRET,
);

export const isGoogleOAuthConfigured = Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET);
