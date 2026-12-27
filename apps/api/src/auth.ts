import * as schema from '@billionbiz/db/schema/store-projects';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { emailOTP } from 'better-auth/plugins';
import { platformDb } from './db.js';
import { env, isGoogleOAuthConfigured } from './env.js';
import { enqueueOtpEmail } from './queues.js';

export const auth = betterAuth({
  database: drizzleAdapter(platformDb, {
    provider: 'pg',
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  baseURL: env.BETTER_AUTH_URL,
  basePath: '/api/auth',
  secret: env.BETTER_AUTH_SECRET,
  trustedOrigins: [
    env.ADMIN_URL,
    env.MARKETING_URL,
    env.STOREFRONT_URL,
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'http://localhost:3001',
    'http://127.0.0.1:3001',
    'http://localhost:8080',
    'http://127.0.0.1:8080',
    `https://${env.ROOT_DOMAIN}`,
    `https://www.${env.ROOT_DOMAIN}`,
    `https://admin.${env.ROOT_DOMAIN}`,
    `https://app.${env.ROOT_DOMAIN}`,
  ],
  advanced: {
    crossSubDomainCookies:
      env.NODE_ENV === 'production' && env.COOKIE_DOMAIN
        ? {
            enabled: true,
            domain: env.COOKIE_DOMAIN,
          }
        : undefined,
    defaultCookieAttributes: {
      httpOnly: true,
      sameSite: 'lax',
      secure: env.NODE_ENV === 'production',
    },
  },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false, // Verified via 6-digit OTP or Google OAuth
  },
  account: {
    accountLinking: {
      enabled: true,
      trustedProviders: ['google'],
    },
  },
  socialProviders: isGoogleOAuthConfigured
    ? {
        google: {
          clientId: env.GOOGLE_CLIENT_ID,
          clientSecret: env.GOOGLE_CLIENT_SECRET,
        },
      }
    : undefined,
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 600, // 10 minutes
      sendVerificationOnSignUp: false,
      async sendVerificationOTP({ email, otp, type }) {
        const purpose =
          type === 'forget-password'
            ? 'PASSWORD_RESET'
            : type === 'email-verification'
              ? 'EMAIL_VERIFICATION'
              : 'LOGIN_OTP';
        await enqueueOtpEmail({
          to: email,
          code: otp,
          purpose,
        });
      },
    }),
  ],
});

export type AuthSession = typeof auth.$Infer.Session;
