import * as schema from '@billionbiz/db/schema';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { emailOTP } from 'better-auth/plugins';
import { db } from './db.js';
import { env, isGoogleOAuthConfigured } from './env.js';
import { enqueueOtpEmail } from './queues.js';

export const auth = betterAuth({
  database: drizzleAdapter(db, {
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
    'http://localhost:5173',
    'http://localhost:3000',
  ],
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: false, // Verified via OTP or Google OAuth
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
