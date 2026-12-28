import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { generateSixDigitOtp, hashOtpCode, verifyOtpHash } from '@billionbiz/core';
import {
  account,
  onboardingStates,
  session,
  tenants,
  user,
  verificationOtps,
} from '@billionbiz/db/schema/store-projects';
import { and, desc, eq, gt } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { auth } from '../../auth.js';
import { platformDb } from '../../db.js';
import { env, isGoogleOAuthConfigured } from '../../env.js';
import { enqueueOtpEmail } from '../../queues.js';
import { valkeyCache } from '../../valkey.js';

const scryptAsync = promisify(crypto.scrypt) as (
  password: string,
  salt: string,
  keylen: number,
) => Promise<Buffer>;

const SESSION_COOKIE_NAME = 'bbiz_session';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days
// Dummy hash used to equalize timing when a login email does not exist
const DUMMY_SALT = '00000000000000000000000000000000';
const DUMMY_HASH_HEX = '00'.repeat(64);

function hashSessionToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

function setNoStoreHeaders(reply: FastifyReply) {
  reply.header('Cache-Control', 'no-store, no-cache, must-revalidate, private');
  reply.header('Pragma', 'no-cache');
}

async function hashPassword(password: string): Promise<string> {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scryptAsync(password, salt, 64);
  return `${salt}:${derived.toString('hex')}`;
}

async function verifyPassword(password: string, storedHash?: string | null): Promise<boolean> {
  if (!storedHash || !storedHash.includes(':')) {
    await scryptAsync(password, DUMMY_SALT, 64);
    return false;
  }
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) {
    await scryptAsync(password, DUMMY_SALT, 64);
    return false;
  }
  const derived = await scryptAsync(password, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) {
    crypto.timingSafeEqual(Buffer.from(DUMMY_HASH_HEX, 'hex'), Buffer.from(DUMMY_HASH_HEX, 'hex'));
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

function isLocalDevIp(ip?: string): boolean {
  if (env.NODE_ENV === 'production' || !ip) return false;
  return ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1';
}

async function checkRateLimit(
  key: string,
  max: number,
  ttlSeconds: number,
  reqIp?: string,
): Promise<boolean> {
  if (isLocalDevIp(reqIp)) return true;
  try {
    const count = await valkeyCache.incr(key);
    if (count === 1) await valkeyCache.expire(key, ttlSeconds);
    return count <= max;
  } catch {
    return true;
  }
}

function buildCookieClearHeaders(name: string): string[] {
  const base = [
    `${name}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
    'Expires=Thu, 01 Jan 1970 00:00:00 GMT',
  ];
  const hostOnly = env.NODE_ENV === 'production' ? [...base, 'Secure'] : base;
  const headers = [hostOnly.join('; ')];
  if (env.NODE_ENV === 'production' && env.COOKIE_DOMAIN) {
    headers.push([...base, 'Secure', `Domain=${env.COOKIE_DOMAIN}`].join('; '));
  }
  return headers;
}

function toWebHeaders(req: FastifyRequest): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value) headers.append(key, Array.isArray(value) ? value.join(', ') : value);
  }
  return headers;
}

function parseCookieHeader(cookieHeader?: string): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = decodeURIComponent(part.slice(idx + 1).trim());
    out[k] = v;
  }
  return out;
}

function setSessionCookie(reply: FastifyReply, token: string) {
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (env.NODE_ENV === 'production') {
    parts.push('Secure');
    if (env.COOKIE_DOMAIN) parts.push(`Domain=${env.COOKIE_DOMAIN}`);
  }
  reply.header('Set-Cookie', parts.join('; '));
}

async function checkOtpRateLimit(email: string, ip: string): Promise<boolean> {
  try {
    const emailKey = `rl:otp:email:${email}`;
    const ipKey = `rl:otp:ip:${ip}`;
    const [emailCount, ipCount] = await Promise.all([
      valkeyCache.incr(emailKey),
      valkeyCache.incr(ipKey),
    ]);
    if (emailCount === 1) await valkeyCache.expire(emailKey, 600);
    if (ipCount === 1) await valkeyCache.expire(ipKey, 600);
    return emailCount <= 5 && ipCount <= 15;
  } catch {
    return true;
  }
}

async function issueOtpForEmail(
  email: string,
  purpose: 'MERCHANT_AUTH' | 'EMAIL_VERIFY' | 'PASSWORD_RESET',
) {
  const code = generateSixDigitOtp();
  const codeHash = hashOtpCode(code, env.BETTER_AUTH_SECRET);
  const expiresAt = new Date(Date.now() + 10 * 60 * 1000);

  await platformDb.insert(verificationOtps).values({
    identifier: email,
    purpose,
    codeHash,
    expiresAt,
  });

  await enqueueOtpEmail({
    to: email,
    code,
    purpose:
      purpose === 'EMAIL_VERIFY'
        ? 'EMAIL_VERIFICATION'
        : purpose === 'PASSWORD_RESET'
          ? 'PASSWORD_RESET'
          : 'LOGIN_OTP',
  });

  return { expiresAt };
}

export async function resolveMerchantUser(req: FastifyRequest): Promise<{
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
} | null> {
  // 1. Check direct bbiz_session HttpOnly cookie (Valkey-cached fast path using hashed key)
  const cookies = parseCookieHeader(req.headers.cookie);
  const rawToken = cookies[SESSION_COOKIE_NAME];
  if (rawToken) {
    const cacheKey = `sess:${hashSessionToken(rawToken)}`;
    try {
      const cached = await valkeyCache.get(cacheKey);
      if (cached) {
        return JSON.parse(cached) as {
          id: string;
          email: string;
          name: string;
          emailVerified: boolean;
        };
      }
    } catch {
      // Fall through to Postgres
    }

    const [sessRow] = await platformDb
      .select({
        userId: session.userId,
        expiresAt: session.expiresAt,
      })
      .from(session)
      .where(and(eq(session.token, rawToken), gt(session.expiresAt, new Date())))
      .limit(1);

    if (sessRow) {
      const [u] = await platformDb
        .select({
          id: user.id,
          email: user.email,
          name: user.name,
          emailVerified: user.emailVerified,
        })
        .from(user)
        .where(eq(user.id, sessRow.userId))
        .limit(1);
      if (u) {
        try {
          await valkeyCache.set(cacheKey, JSON.stringify(u), 'EX', 300);
        } catch {
          // Ignore cache write errors
        }
        return u;
      }
    }
  }

  // 2. Check Better Auth session (Google OAuth / password login)
  try {
    const baSession = await auth.api.getSession({ headers: toWebHeaders(req) });
    if (baSession?.user) {
      return {
        id: baSession.user.id,
        email: baSession.user.email,
        name: baSession.user.name,
        emailVerified: Boolean(baSession.user.emailVerified),
      };
    }
  } catch {
    return null;
  }
  return null;
}

export async function requireMerchantAuth(req: FastifyRequest, reply: FastifyReply) {
  const merchant = await resolveMerchantUser(req);
  if (!merchant) {
    return reply
      .status(401)
      .send({ error: 'UNAUTHORIZED', message: 'Please sign in to continue.' });
  }
  return merchant;
}

async function createSessionForUser(
  userId: string,
  userRecord: { id: string; email: string; name: string; emailVerified: boolean },
  req: FastifyRequest,
  reply: FastifyReply,
) {
  const token = crypto.randomBytes(32).toString('hex');
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS);

  await platformDb.insert(session).values({
    id: sessionId,
    token,
    userId,
    expiresAt,
    ipAddress: req.ip ?? null,
    userAgent: req.headers['user-agent'] ?? null,
  });

  try {
    await valkeyCache.set(`sess:${hashSessionToken(token)}`, JSON.stringify(userRecord), 'EX', 300);
  } catch {
    // Non-fatal
  }

  setSessionCookie(reply, token);
  return token;
}

async function revokeAllSessionsForUser(userId: string) {
  const existing = await platformDb
    .select({ token: session.token })
    .from(session)
    .where(eq(session.userId, userId));
  if (existing.length > 0) {
    await platformDb.delete(session).where(eq(session.userId, userId));
    try {
      await Promise.all(
        existing.flatMap((row) => [
          valkeyCache.del(`sess:${hashSessionToken(row.token)}`),
          valkeyCache.del(`sess:${row.token}`),
        ]),
      );
    } catch {
      // Non-fatal
    }
  }
}

export async function registerV1AuthRoutes(app: FastifyInstance) {
  // Never allow browsers or edge proxies to cache auth state responses
  app.addHook('onSend', async (req, reply, payload) => {
    if (req.url.startsWith('/v1/auth/')) {
      setNoStoreHeaders(reply);
    }
    return payload;
  });

  // 1. Email-first identify: auto-routes returning users to login instead of erroring
  app.post('/v1/auth/identify', async (req, reply) => {
    const idAllowed = await checkRateLimit(`rl:id:ip:${req.ip}`, 40, 600, req.ip);
    if (!idAllowed) {
      return reply.status(429).send({
        error: 'RATE_LIMITED',
        message: 'Too many requests. Please wait a few minutes and try again.',
      });
    }
    const parsed = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
        autoSendOtp: z.boolean().default(true),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return reply
        .status(400)
        .send({ error: 'INVALID_EMAIL', message: 'Please enter a valid email address.' });
    }

    const { email, autoSendOtp } = parsed.data;
    const [existingUser] = await platformDb
      .select({ id: user.id, emailVerified: user.emailVerified })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    let hasPassword = false;
    let hasGoogle = false;
    if (existingUser) {
      const accts = await platformDb
        .select({ providerId: account.providerId, password: account.password })
        .from(account)
        .where(eq(account.userId, existingUser.id));
      hasPassword = accts.some((a) => Boolean(a.password));
      hasGoogle = accts.some((a) => a.providerId === 'google');
    }

    const flow = existingUser ? (hasPassword ? 'login_password' : 'login_otp') : 'signup_otp';

    if (autoSendOtp && (flow === 'signup_otp' || flow === 'login_otp')) {
      const allowed = await checkOtpRateLimit(email, req.ip);
      if (!allowed) {
        return reply.status(429).send({
          error: 'RATE_LIMITED',
          message: 'Too many code requests. Please wait a few minutes and try again.',
        });
      }
      await issueOtpForEmail(email, existingUser ? 'MERCHANT_AUTH' : 'EMAIL_VERIFY');
    }

    return reply.send({
      email,
      exists: Boolean(existingUser),
      flow,
      hasPassword,
      hasGoogle,
      googleEnabled: isGoogleOAuthConfigured,
      otpDispatched: autoSendOtp && (flow === 'signup_otp' || flow === 'login_otp'),
    });
  });

  // 2. Resend / explicit 6-digit OTP send (rate-limited via valkey-cache)
  app.post('/v1/auth/otp/send', async (req, reply) => {
    const parsed = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return reply
        .status(400)
        .send({ error: 'INVALID_EMAIL', message: 'Valid email is required.' });
    }

    const { email } = parsed.data;
    const allowed = await checkOtpRateLimit(email, req.ip);
    if (!allowed) {
      return reply.status(429).send({
        error: 'RATE_LIMITED',
        message: 'Too many verification code requests. Try again shortly.',
      });
    }

    const [existing] = await platformDb
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    const { expiresAt } = await issueOtpForEmail(
      email,
      existing ? 'MERCHANT_AUTH' : 'EMAIL_VERIFY',
    );
    return reply.send({
      sent: true,
      email,
      expiresAt: expiresAt.toISOString(),
      resendAfterSeconds: 30,
    });
  });

  // 3. Verify 6-digit OTP → create/load user + HttpOnly session cookie + nextStep
  app.post('/v1/auth/otp/verify', async (req, reply) => {
    const parsed = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
        code: z
          .string()
          .trim()
          .regex(/^\d{6}$/, 'Enter the 6-digit code'),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return reply
        .status(400)
        .send({ error: 'INVALID_CODE', message: 'Please enter the 6-digit verification code.' });
    }

    const { email, code } = parsed.data;
    const [otpRow] = await platformDb
      .select()
      .from(verificationOtps)
      .where(
        and(
          eq(verificationOtps.identifier, email),
          eq(verificationOtps.isUsed, false),
          gt(verificationOtps.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(verificationOtps.createdAt))
      .limit(1);

    if (!otpRow) {
      return reply.status(400).send({
        error: 'OTP_EXPIRED',
        message: 'Verification code expired or not found. Request a new code.',
      });
    }

    if (otpRow.attempts >= 5) {
      return reply.status(429).send({
        error: 'OTP_LOCKED',
        message: 'Too many wrong attempts. Please request a new code.',
      });
    }

    const valid = verifyOtpHash(code, otpRow.codeHash, env.BETTER_AUTH_SECRET);
    if (!valid) {
      await platformDb
        .update(verificationOtps)
        .set({ attempts: otpRow.attempts + 1 })
        .where(eq(verificationOtps.id, otpRow.id));
      return reply.status(400).send({
        error: 'OTP_INVALID',
        message: 'Incorrect verification code. Please check and try again.',
      });
    }

    await platformDb
      .update(verificationOtps)
      .set({ isUsed: true })
      .where(eq(verificationOtps.id, otpRow.id));

    let [userRow] = await platformDb
      .select({
        id: user.id,
        email: user.email,
        name: user.name,
        emailVerified: user.emailVerified,
      })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    let isNewUser = false;
    if (!userRow) {
      isNewUser = true;
      const defaultName = email.split('@')[0]?.replace(/[._-]+/g, ' ') || 'Merchant';
      const [created] = await platformDb
        .insert(user)
        .values({
          id: crypto.randomUUID(),
          email,
          name: defaultName,
          emailVerified: true,
        })
        .returning({
          id: user.id,
          email: user.email,
          name: user.name,
          emailVerified: user.emailVerified,
        });
      userRow = created!;
    } else if (!userRow.emailVerified) {
      await platformDb
        .update(user)
        .set({ emailVerified: true, updatedAt: new Date() })
        .where(eq(user.id, userRow.id));
      userRow = { ...userRow, emailVerified: true };
    }

    const [existingOnboarding] = await platformDb
      .select()
      .from(onboardingStates)
      .where(eq(onboardingStates.userId, userRow.id))
      .limit(1);

    if (!existingOnboarding) {
      await platformDb.insert(onboardingStates).values({
        userId: userRow.id,
        currentStep: 'BACKUP_PASSWORD',
        authProvider: 'email',
      });
    }

    const ownedStores = await platformDb
      .select({ id: tenants.id, slug: tenants.slug, name: tenants.name, status: tenants.status })
      .from(tenants)
      .where(eq(tenants.ownerUserId, userRow.id));

    await createSessionForUser(userRow.id, userRow, req, reply);

    const nextStep = ownedStores.some((s) => s.status === 'ACTIVE')
      ? 'DASHBOARD'
      : (existingOnboarding?.currentStep ?? 'BACKUP_PASSWORD');

    return reply.send({
      verified: true,
      isNewUser,
      user: userRow,
      nextStep,
      stores: ownedStores,
    });
  });

  // 4. Optional Backup Password (clearly skippable)
  app.post('/v1/auth/password/optional', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;

    const parsed = z
      .object({
        skip: z.boolean().default(false),
        password: z.string().min(8).max(128).optional(),
        firstName: z.string().trim().min(1).max(60).optional(),
        lastName: z.string().trim().max(60).optional(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return reply.status(400).send({
        error: 'INVALID_INPUT',
        message: 'Enter a valid name and a password of at least 8 characters.',
      });
    }

    if (parsed.data.firstName) {
      const fullName = [parsed.data.firstName, parsed.data.lastName]
        .filter(Boolean)
        .join(' ')
        .trim();
      if (fullName) {
        await platformDb
          .update(user)
          .set({ name: fullName, updatedAt: new Date() })
          .where(eq(user.id, merchant.id));
      }
    }

    const [existingOnb] = await platformDb
      .select()
      .from(onboardingStates)
      .where(eq(onboardingStates.userId, merchant.id))
      .limit(1);

    if (!existingOnb) {
      await platformDb.insert(onboardingStates).values({
        userId: merchant.id,
        currentStep: 'STORE_SETUP',
        passwordSkipped: parsed.data.skip,
      });
    } else {
      await platformDb
        .update(onboardingStates)
        .set({
          currentStep: 'STORE_SETUP',
          passwordSkipped: parsed.data.skip,
          updatedAt: new Date(),
        })
        .where(eq(onboardingStates.userId, merchant.id));
    }

    if (!parsed.data.skip && parsed.data.password) {
      // Async memory-hard scrypt (non-blocking)
      const passwordHash = await hashPassword(parsed.data.password);

      const [existingCred] = await platformDb
        .select({ id: account.id })
        .from(account)
        .where(and(eq(account.userId, merchant.id), eq(account.providerId, 'credential')))
        .limit(1);

      if (existingCred) {
        await platformDb
          .update(account)
          .set({ password: passwordHash, updatedAt: new Date() })
          .where(eq(account.id, existingCred.id));
      } else {
        await platformDb.insert(account).values({
          id: crypto.randomUUID(),
          accountId: merchant.id,
          providerId: 'credential',
          userId: merchant.id,
          password: passwordHash,
        });
      }
    }

    return reply.send({ ok: true, skipped: parsed.data.skip, nextStep: 'STORE_SETUP' });
  });

  // 4b. Direct Email + Password Registration (NO OTP required for now)
  app.post('/v1/auth/register/password', async (req, reply) => {
    const regAllowed = await checkRateLimit(`rl:reg:ip:${req.ip}`, 10, 3600, req.ip);
    if (!regAllowed) {
      return reply.status(429).send({
        error: 'RATE_LIMITED',
        message: 'Too many accounts created from this network. Please try again later.',
      });
    }

    const parsed = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
        password: z.string().min(8).max(128),
        firstName: z.string().trim().min(1).max(60).optional(),
        lastName: z.string().trim().max(60).optional(),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return reply.status(400).send({
        error: 'INVALID_INPUT',
        message: 'Enter a valid email and a password of at least 8 characters.',
      });
    }

    const { email, password, firstName, lastName } = parsed.data;
    const [existing] = await platformDb
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    if (existing) {
      return reply.status(409).send({
        error: 'EMAIL_EXISTS',
        message: 'An account with this email already exists. Please sign in instead.',
      });
    }

    const userId = crypto.randomUUID();
    const defaultName = email.split('@')[0]?.replace(/[._-]+/g, ' ') || 'Merchant';
    const fullName = [firstName, lastName].filter(Boolean).join(' ').trim() || defaultName;
    const [created] = await platformDb
      .insert(user)
      .values({
        id: userId,
        email,
        name: fullName,
        emailVerified: false,
      })
      .returning({
        id: user.id,
        email: user.email,
        name: user.name,
        emailVerified: user.emailVerified,
      });

    const passwordHash = await hashPassword(password);
    await platformDb.insert(account).values({
      id: crypto.randomUUID(),
      accountId: userId,
      providerId: 'credential',
      userId,
      password: passwordHash,
    });

    await platformDb
      .insert(onboardingStates)
      .values({
        userId,
        currentStep: 'STORE_SETUP',
        authProvider: 'email',
        passwordSkipped: false,
      })
      .onConflictDoNothing();

    await createSessionForUser(userId, created!, req, reply);

    return reply.status(201).send({
      user: created,
      nextStep: 'STORE_SETUP',
    });
  });

  // 4c. Forgot Password — send 6-digit OTP to email (rate-limited)
  app.post('/v1/auth/password/forgot', async (req, reply) => {
    const parsed = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return reply
        .status(400)
        .send({ error: 'INVALID_EMAIL', message: 'Please enter a valid email address.' });
    }

    const { email } = parsed.data;
    const allowed = await checkOtpRateLimit(email, req.ip);
    if (!allowed) {
      return reply.status(429).send({
        error: 'RATE_LIMITED',
        message: 'Too many reset code requests. Please wait a few minutes and try again.',
      });
    }

    const [existing] = await platformDb
      .select({ id: user.id })
      .from(user)
      .where(eq(user.email, email))
      .limit(1);

    let expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    if (existing) {
      const issued = await issueOtpForEmail(email, 'PASSWORD_RESET');
      expiresAt = issued.expiresAt;
    }

    return reply.send({
      sent: true,
      email,
      expiresAt: expiresAt.toISOString(),
      resendAfterSeconds: 30,
    });
  });

  // 4d. Reset / Set New Password after OTP verification (requires authenticated session)
  app.post('/v1/auth/password/reset', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;

    const parsed = z
      .object({
        password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
        confirmPassword: z.string().min(1),
      })
      .refine((v) => v.password === v.confirmPassword, {
        message: 'Passwords do not match.',
        path: ['confirmPassword'],
      })
      .safeParse(req.body);

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      return reply.status(400).send({
        error: 'INVALID_PASSWORD',
        message: firstIssue?.message || 'Enter a valid matching password.',
      });
    }

    const passwordHash = await hashPassword(parsed.data.password);

    const [existingCred] = await platformDb
      .select({ id: account.id })
      .from(account)
      .where(and(eq(account.userId, merchant.id), eq(account.providerId, 'credential')))
      .limit(1);

    if (existingCred) {
      await platformDb
        .update(account)
        .set({ password: passwordHash, updatedAt: new Date() })
        .where(eq(account.id, existingCred.id));
    } else {
      await platformDb.insert(account).values({
        id: crypto.randomUUID(),
        accountId: merchant.id,
        providerId: 'credential',
        userId: merchant.id,
        password: passwordHash,
      });
    }

    // OWASP best practice: revoke all previous sessions on password reset and rotate a fresh session
    await revokeAllSessionsForUser(merchant.id);
    await createSessionForUser(merchant.id, merchant, req, reply);

    const ownedStores = await platformDb
      .select({
        id: tenants.id,
        slug: tenants.slug,
        name: tenants.name,
        status: tenants.status,
      })
      .from(tenants)
      .where(eq(tenants.ownerUserId, merchant.id));

    return reply.send({ ok: true, stores: ownedStores });
  });

  // 5. Password sign-in for returning merchants who set a backup password
  app.post('/v1/auth/login/password', async (req, reply) => {
    const parsed = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
        password: z.string().min(1),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return reply
        .status(400)
        .send({ error: 'INVALID_CREDENTIALS', message: 'Email and password are required.' });
    }

    const emailKey = `rl:login:email:${parsed.data.email}`;
    const [emailAllowed, ipAllowed] = await Promise.all([
      checkRateLimit(emailKey, 8, 900, req.ip),
      checkRateLimit(`rl:login:ip:${req.ip}`, 25, 900, req.ip),
    ]);
    if (!emailAllowed || !ipAllowed) {
      return reply.status(429).send({
        error: 'TOO_MANY_ATTEMPTS',
        message: 'Too many sign-in attempts. Please wait 15 minutes or reset your password.',
      });
    }

    const [u] = await platformDb
      .select({
        id: user.id,
        email: user.email,
        name: user.name,
        emailVerified: user.emailVerified,
      })
      .from(user)
      .where(eq(user.email, parsed.data.email))
      .limit(1);

    if (!u) {
      // Equalize timing for non-existent emails to prevent account enumeration
      await verifyPassword(parsed.data.password, null);
      return reply
        .status(401)
        .send({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    }

    const [cred] = await platformDb
      .select({ password: account.password })
      .from(account)
      .where(and(eq(account.userId, u.id), eq(account.providerId, 'credential')))
      .limit(1);

    if (!cred?.password?.includes(':')) {
      return reply.status(400).send({
        error: 'NO_PASSWORD_SET',
        message: 'No password is set for this account. Sign in with Google or reset your password.',
      });
    }

    const match = await verifyPassword(parsed.data.password, cred.password);
    if (!match) {
      return reply
        .status(401)
        .send({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
    }

    // Clear failed login counter on success
    try {
      await valkeyCache.del(emailKey);
    } catch {
      // Ignore
    }

    await createSessionForUser(u.id, u, req, reply);
    const ownedStores = await platformDb
      .select({ id: tenants.id, slug: tenants.slug, name: tenants.name, status: tenants.status })
      .from(tenants)
      .where(eq(tenants.ownerUserId, u.id));

    return reply.send({ user: u, stores: ownedStores });
  });

  // 6. Current authenticated merchant context
  app.get('/v1/auth/me', async (req, reply) => {
    const query = req.query as { optional?: string } | undefined;
    const merchant = await resolveMerchantUser(req);
    if (!merchant) {
      if (query?.optional === '1') {
        return reply.send({
          authenticated: false,
          user: null,
          onboarding: null,
          stores: [],
          rootDomain: env.STOREFRONT_ROOT_DOMAIN,
        });
      }
      return reply.status(401).send({ error: 'UNAUTHORIZED' });
    }

    const [[onb], ownedStores, [credRow]] = await Promise.all([
      platformDb
        .select()
        .from(onboardingStates)
        .where(eq(onboardingStates.userId, merchant.id))
        .limit(1),
      platformDb
        .select({
          id: tenants.id,
          slug: tenants.slug,
          name: tenants.name,
          status: tenants.status,
          currency: tenants.currency,
          country: tenants.country,
        })
        .from(tenants)
        .where(eq(tenants.ownerUserId, merchant.id)),
      platformDb
        .select({ id: account.id, password: account.password })
        .from(account)
        .where(and(eq(account.userId, merchant.id), eq(account.providerId, 'credential')))
        .limit(1),
    ]);

    return reply.send({
      user: merchant,
      hasPassword: Boolean(credRow?.password),
      onboarding: onb ?? null,
      stores: ownedStores.map((s) => ({
        ...s,
        subdomainUrl:
          env.NODE_ENV === 'production'
            ? `https://${s.slug}.${env.STOREFRONT_ROOT_DOMAIN}`
            : `http://${s.slug}.lvh.me:3001`,
      })),
      rootDomain: env.STOREFRONT_ROOT_DOMAIN,
    });
  });

  // 7. Logout & clear BOTH bbiz_session and Better Auth (Google OAuth) sessions (host-only + domain-scoped)
  app.post('/v1/auth/logout', async (req, reply) => {
    const cookies = parseCookieHeader(req.headers.cookie);
    const rawToken = cookies[SESSION_COOKIE_NAME];
    if (rawToken) {
      await platformDb.delete(session).where(eq(session.token, rawToken));
      try {
        await Promise.all([
          valkeyCache.del(`sess:${hashSessionToken(rawToken)}`),
          valkeyCache.del(`sess:${rawToken}`),
        ]);
      } catch {
        // Ignore
      }
    }

    const setCookies: string[] = [
      ...buildCookieClearHeaders(SESSION_COOKIE_NAME),
      ...buildCookieClearHeaders('better-auth.session_token'),
      ...buildCookieClearHeaders('__Secure-better-auth.session_token'),
    ];

    // Also revoke Better Auth session cookies (Google OAuth / credential sessions)
    try {
      const baResp = await auth.api.signOut({
        headers: toWebHeaders(req),
        asResponse: true,
      });
      const baCookies =
        typeof baResp.headers.getSetCookie === 'function'
          ? baResp.headers.getSetCookie()
          : baResp.headers.get('set-cookie')
            ? [baResp.headers.get('set-cookie') as string]
            : [];
      for (const c of baCookies) {
        if (c) setCookies.push(c);
      }
    } catch {
      // Non-fatal if no Better Auth session cookie was present
    }

    setNoStoreHeaders(reply);
    reply.header('Set-Cookie', setCookies);
    return reply.send({ ok: true });
  });
}
