import crypto from 'node:crypto';
import {
  BILLIONBIZ_PLANS,
  type OnboardingStateDTO,
  type OnboardingStep,
  SelectPlanSchema,
  SetBackupPasswordSchema,
  StartAuthSchema,
  StoreSetupSchema,
  StoreSlugSchema,
  VerifySaasPaymentSchema,
} from '@billionbiz/contracts';
import { createProvisioningChecklist, isReservedSubdomain } from '@billionbiz/core';
import {
  account,
  onboardingStates,
  saasSubscriptions,
  storeDomains,
  storeProvisioningJobs,
  stores,
} from '@billionbiz/db/schema';
import { and, desc, eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { auth } from '../auth.js';
import { db } from '../db.js';
import { env, isGoogleOAuthConfigured, isPlatformRazorpayConfigured } from '../env.js';
import { createPlatformSaasOrder, verifyPlatformRazorpaySignature } from '../platformBilling.js';
import { runStoreProvisioningInProcess } from '../provisioningRunner.js';
import { enqueueStoreProvisioning } from '../queues.js';

function toWebHeaders(req: FastifyRequest): Headers {
  const headers = new Headers();
  for (const [key, value] of Object.entries(req.headers)) {
    if (value) headers.append(key, Array.isArray(value) ? value.join(', ') : value);
  }
  return headers;
}

async function requireSession(req: FastifyRequest, reply: FastifyReply) {
  const session = await auth.api.getSession({ headers: toWebHeaders(req) });
  if (!session?.user) {
    reply.code(401).send({ error: 'UNAUTHORIZED', message: 'Please sign in to continue.' });
    return null;
  }
  return session;
}

async function ensureOnboardingRow(userId: string) {
  const existing = await db
    .select()
    .from(onboardingStates)
    .where(eq(onboardingStates.userId, userId))
    .limit(1);
  if (existing[0]) return existing[0];

  const userAccounts = await db
    .select({ providerId: account.providerId })
    .from(account)
    .where(eq(account.userId, userId));
  const authProvider = userAccounts.some((a) => a.providerId === 'google') ? 'google' : 'email';

  const [created] = await db
    .insert(onboardingStates)
    .values({
      userId,
      currentStep: 'BACKUP_PASSWORD',
      authProvider,
      passwordSkipped: false,
    })
    .returning();
  return created!;
}

async function buildOnboardingStateDTO(
  userId: string,
  userRecord: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
  },
): Promise<OnboardingStateDTO> {
  const row = await ensureOnboardingRow(userId);
  const accounts = await db
    .select({ providerId: account.providerId, password: account.password })
    .from(account)
    .where(eq(account.userId, userId));

  const hasPassword = accounts.some((a) => Boolean(a.password));
  const storeRows = row.pendingStoreId
    ? await db.select().from(stores).where(eq(stores.id, row.pendingStoreId)).limit(1)
    : [];
  const storeRow = storeRows[0] ?? null;

  const subRows = row.selectedSubscriptionId
    ? await db
        .select()
        .from(saasSubscriptions)
        .where(eq(saasSubscriptions.id, row.selectedSubscriptionId))
        .limit(1)
    : await db
        .select()
        .from(saasSubscriptions)
        .where(eq(saasSubscriptions.userId, userId))
        .orderBy(desc(saasSubscriptions.createdAt))
        .limit(1);
  const subRow = subRows[0] ?? null;

  const jobRows = row.pendingStoreId
    ? await db
        .select()
        .from(storeProvisioningJobs)
        .where(eq(storeProvisioningJobs.storeId, row.pendingStoreId))
        .orderBy(desc(storeProvisioningJobs.createdAt))
        .limit(1)
    : [];
  const jobRow = jobRows[0] ?? null;

  const slug = storeRow?.slug ?? row.pendingStoreSlug ?? null;
  const domain = slug ? `${slug}.${env.PLATFORM_ROOT_DOMAIN}` : '';

  return {
    user: {
      id: userRecord.id,
      email: userRecord.email,
      name: userRecord.name,
      emailVerified: userRecord.emailVerified,
      hasPassword,
      authProvider: row.authProvider === 'google' ? 'google' : 'email',
    },
    currentStep: row.currentStep as OnboardingStep,
    passwordSkipped: row.passwordSkipped,
    store:
      storeRow || row.pendingStoreName
        ? {
            id: storeRow?.id ?? row.pendingStoreId ?? '',
            name: storeRow?.name ?? row.pendingStoreName ?? '',
            slug: slug ?? '',
            country: storeRow?.country ?? row.pendingCountry,
            currency: storeRow?.currency ?? row.pendingCurrency,
            templateId: row.pendingTemplateId,
            status: (storeRow?.status ?? 'PROVISIONING') as 'PROVISIONING' | 'ACTIVE' | 'SUSPENDED',
            domain,
          }
        : null,
    subscription: subRow
      ? {
          id: subRow.id,
          planCode: subRow.planCode as OnboardingStateDTO['subscription'] extends infer T
            ? T extends { planCode: infer P }
              ? P
              : never
            : never,
          billingCycle: subRow.billingCycle as 'monthly' | 'yearly',
          currency: subRow.currency as 'INR' | 'USD',
          status: subRow.status as 'PENDING' | 'ACTIVE' | 'BYPASSED',
          amountMinor: subRow.amountMinor,
        }
      : null,
    provisioning: jobRow
      ? {
          jobId: jobRow.id,
          status: jobRow.status as 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED',
          checklist: jobRow.checklist,
          error: jobRow.errorMessage,
        }
      : null,
  };
}

export async function registerOnboardingRoutes(app: FastifyInstance) {
  // Public auth capability flags for the UI
  app.get('/api/v1/auth/config', async () => ({
    googleEnabled: isGoogleOAuthConfigured,
    platformRazorpayConfigured: isPlatformRazorpayConfigured,
    platformRootDomain: env.PLATFORM_ROOT_DOMAIN,
  }));

  // Smart email-first detection (switches returning emails cleanly to login)
  app.post('/api/v1/auth/check-email', async (req, reply) => {
    const parsed = StartAuthSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_EMAIL', message: parsed.error.issues[0]?.message });
    }
    const { email } = parsed.data;
    const rows = await db.query.user.findMany({
      where: (u, { eq: eqOp }) => eqOp(u.email, email),
      limit: 1,
    });
    const existing = rows[0];
    if (!existing) {
      return { exists: false, hasPassword: false, authProvider: 'email' as const };
    }
    const accounts = await db
      .select({ providerId: account.providerId, password: account.password })
      .from(account)
      .where(eq(account.userId, existing.id));

    return {
      exists: true,
      hasPassword: accounts.some((a) => Boolean(a.password)),
      authProvider: accounts.some((a) => a.providerId === 'google') ? 'google' : 'email',
    };
  });

  // Live subdomain availability & reserved slug check
  app.get('/api/v1/auth/check-slug', async (req) => {
    const raw = (req.query as { slug?: string })?.slug ?? '';
    const parsed = StoreSlugSchema.safeParse(raw);
    if (!parsed.success) {
      return {
        available: false,
        slug: raw.trim().toLowerCase(),
        reason: parsed.error.issues[0]?.message ?? 'Invalid store handle',
      };
    }
    const slug = parsed.data;
    if (isReservedSubdomain(slug)) {
      return { available: false, slug, reason: 'This store handle is reserved.' };
    }
    const existingStore = await db
      .select({ id: stores.id })
      .from(stores)
      .where(eq(stores.slug, slug))
      .limit(1);
    const existingDomain = await db
      .select({ id: storeDomains.id })
      .from(storeDomains)
      .where(eq(storeDomains.domain, `${slug}.${env.PLATFORM_ROOT_DOMAIN}`))
      .limit(1);

    const available = existingStore.length === 0 && existingDomain.length === 0;
    return {
      available,
      slug,
      domain: `${slug}.${env.PLATFORM_ROOT_DOMAIN}`,
      reason: available ? null : 'This store handle is already taken.',
    };
  });

  // Resumable onboarding snapshot
  app.get('/api/v1/onboarding/state', async (req, reply) => {
    const session = await requireSession(req, reply);
    if (!session) return;
    return buildOnboardingStateDTO(session.user.id, session.user);
  });

  // Set backup password (or cleanly skip)
  app.post('/api/v1/onboarding/backup-password', async (req, reply) => {
    const session = await requireSession(req, reply);
    if (!session) return;

    const body = req.body as { skip?: boolean; password?: string };
    await ensureOnboardingRow(session.user.id);

    if (body?.skip) {
      await db
        .update(onboardingStates)
        .set({ passwordSkipped: true, currentStep: 'STORE_SETUP', updatedAt: new Date() })
        .where(eq(onboardingStates.userId, session.user.id));
      return buildOnboardingStateDTO(session.user.id, session.user);
    }

    const parsed = SetBackupPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_PASSWORD', message: parsed.error.issues[0]?.message });
    }

    await auth.api.setPassword({
      headers: toWebHeaders(req),
      body: { newPassword: parsed.data.password },
    });

    await db
      .update(onboardingStates)
      .set({ passwordSkipped: false, currentStep: 'STORE_SETUP', updatedAt: new Date() })
      .where(eq(onboardingStates.userId, session.user.id));

    return buildOnboardingStateDTO(session.user.id, session.user);
  });

  // Store Setup (Store Name, auto-checked slug, country/currency, template)
  app.post('/api/v1/onboarding/store-setup', async (req, reply) => {
    const session = await requireSession(req, reply);
    if (!session) return;

    const parsed = StoreSetupSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_STORE_SETUP', message: parsed.error.issues[0]?.message });
    }
    const { storeName, slug, country, currency, templateId } = parsed.data;
    if (isReservedSubdomain(slug)) {
      return reply
        .code(400)
        .send({ error: 'RESERVED_SLUG', message: 'This store handle is reserved.' });
    }

    const existing = await ensureOnboardingRow(session.user.id);
    const conflict = await db
      .select({ id: stores.id })
      .from(stores)
      .where(eq(stores.slug, slug))
      .limit(1);
    if (conflict[0] && conflict[0].id !== existing.pendingStoreId) {
      return reply
        .code(409)
        .send({ error: 'SLUG_TAKEN', message: 'This store handle is already taken.' });
    }

    const pendingStoreId = existing.pendingStoreId ?? `st-${crypto.randomUUID()}`;
    await db
      .update(onboardingStates)
      .set({
        pendingStoreId,
        pendingStoreName: storeName,
        pendingStoreSlug: slug,
        pendingCountry: country,
        pendingCurrency: currency,
        pendingTemplateId: templateId,
        currentStep: 'PLAN_BILLING',
        updatedAt: new Date(),
      })
      .where(eq(onboardingStates.userId, session.user.id));

    return buildOnboardingStateDTO(session.user.id, session.user);
  });

  // Plan catalog for SaaS billing step
  app.get('/api/v1/billing/plans', async () => ({
    plans: BILLIONBIZ_PLANS,
    razorpayConfigured: isPlatformRazorpayConfigured,
  }));

  // Select SaaS plan — uses PLATFORM Razorpay or auto-bypasses when unconfigured/free
  app.post('/api/v1/billing/select-plan', async (req, reply) => {
    const session = await requireSession(req, reply);
    if (!session) return;

    const parsed = SelectPlanSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_PLAN', message: parsed.error.issues[0]?.message });
    }

    const plan = BILLIONBIZ_PLANS.find((p) => p.code === parsed.data.planCode)!;
    const amountMinor = plan.priceMinor[parsed.data.currency][parsed.data.billingCycle];
    const subscriptionId = `sub-${crypto.randomUUID()}`;

    const orderResult = await createPlatformSaasOrder({
      subscriptionId,
      amountMinor,
      currency: parsed.data.currency,
    });

    const subStatus = orderResult.bypassed ? 'BYPASSED' : 'PENDING';
    await db.insert(saasSubscriptions).values({
      id: subscriptionId,
      userId: session.user.id,
      planCode: plan.code,
      billingCycle: parsed.data.billingCycle,
      currency: parsed.data.currency,
      amountMinor,
      status: subStatus,
      provider: 'PLATFORM_RAZORPAY',
      providerOrderId: orderResult.providerOrderId,
      paidAt: orderResult.bypassed ? new Date() : null,
    });

    await db
      .update(onboardingStates)
      .set({
        selectedSubscriptionId: subscriptionId,
        currentStep: orderResult.bypassed ? 'PROVISIONING' : 'PLAN_BILLING',
        updatedAt: new Date(),
      })
      .where(eq(onboardingStates.userId, session.user.id));

    return {
      subscriptionId,
      bypassed: orderResult.bypassed,
      status: subStatus,
      razorpayOrderId: orderResult.providerOrderId,
      razorpayKeyId: orderResult.keyId,
      amountMinor: orderResult.amountMinor,
      currency: orderResult.currency,
      state: await buildOnboardingStateDTO(session.user.id, session.user),
    };
  });

  // Verify platform Razorpay signature for SaaS billing
  app.post('/api/v1/billing/verify-payment', async (req, reply) => {
    const session = await requireSession(req, reply);
    if (!session) return;

    const parsed = VerifySaasPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_PAYMENT', message: parsed.error.issues[0]?.message });
    }

    const valid = verifyPlatformRazorpaySignature(parsed.data);
    if (!valid) {
      return reply
        .code(400)
        .send({ error: 'INVALID_SIGNATURE', message: 'Payment verification failed.' });
    }

    await db
      .update(saasSubscriptions)
      .set({
        status: 'ACTIVE',
        providerPaymentId: parsed.data.razorpayPaymentId,
        paidAt: new Date(),
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(saasSubscriptions.id, parsed.data.subscriptionId),
          eq(saasSubscriptions.userId, session.user.id),
        ),
      );

    await db
      .update(onboardingStates)
      .set({ currentStep: 'PROVISIONING', updatedAt: new Date() })
      .where(eq(onboardingStates.userId, session.user.id));

    return buildOnboardingStateDTO(session.user.id, session.user);
  });

  // Idempotent background store provisioning trigger
  app.post('/api/v1/onboarding/provision', async (req, reply) => {
    const session = await requireSession(req, reply);
    if (!session) return;

    const state = await ensureOnboardingRow(session.user.id);
    if (!state.pendingStoreId || !state.pendingStoreName || !state.pendingStoreSlug) {
      return reply
        .code(400)
        .send({ error: 'STORE_NOT_CONFIGURED', message: 'Complete store setup first.' });
    }

    const idempotencyKey = `prov:${state.pendingStoreId}`;
    const existingJob = await db
      .select()
      .from(storeProvisioningJobs)
      .where(eq(storeProvisioningJobs.idempotencyKey, idempotencyKey))
      .limit(1);

    let jobRow = existingJob[0];
    if (!jobRow) {
      const [inserted] = await db
        .insert(storeProvisioningJobs)
        .values({
          id: `job-${crypto.randomUUID()}`,
          userId: session.user.id,
          storeId: state.pendingStoreId,
          idempotencyKey,
          status: 'QUEUED',
          checklist: createProvisioningChecklist(),
        })
        .returning();
      jobRow = inserted!;
    }

    if (jobRow.status === 'COMPLETED') {
      return buildOnboardingStateDTO(session.user.id, session.user);
    }

    const payload = {
      jobId: jobRow.id,
      storeId: state.pendingStoreId,
      organizationId: `org-${state.pendingStoreId}`,
      storeName: state.pendingStoreName,
      storeSlug: state.pendingStoreSlug,
      ownerUserId: session.user.id,
      templateId: state.pendingTemplateId,
      currency: state.pendingCurrency,
      country: state.pendingCountry,
    };

    const { queued } = await enqueueStoreProvisioning(payload);
    if (!queued) {
      // Safe non-blocking fallback when Valkey/worker isn't running locally yet
      void runStoreProvisioningInProcess(payload);
    }

    return buildOnboardingStateDTO(session.user.id, session.user);
  });

  // Live 3-line provisioning status check
  app.get('/api/v1/onboarding/provision/status', async (req, reply) => {
    const session = await requireSession(req, reply);
    if (!session) return;
    return buildOnboardingStateDTO(session.user.id, session.user);
  });
}
