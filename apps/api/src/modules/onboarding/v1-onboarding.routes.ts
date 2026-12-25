import crypto from 'node:crypto';
import { isReservedSubdomain, slugifyStoreName } from '@billionbiz/core';
import {
  onboardingStates,
  provisioningJobs,
  saasPlans,
  saasSubscriptions,
  tenants,
  webhookInbox,
} from '@billionbiz/db/schema/store-projects';
import { desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { platformDb } from '../../db.js';
import { env, isGoogleOAuthConfigured, isPlatformRazorpayConfigured } from '../../env.js';
import { storeProvisioningQueue } from '../../queues.js';
import { requireMerchantAuth } from './v1-auth.routes.js';

function getPlatformRazorpayConfig() {
  if (!isPlatformRazorpayConfigured) return null;
  return {
    keyId: env.RAZORPAY_PLATFORM_KEY_ID,
    keySecret: env.RAZORPAY_PLATFORM_KEY_SECRET,
  };
}

export async function registerV1OnboardingRoutes(app: FastifyInstance) {
  // Public config flags for the onboarding UI
  app.get('/v1/onboarding/config', async (_req, reply) => {
    return reply.send({
      rootDomain: env.STOREFRONT_ROOT_DOMAIN,
      googleEnabled: isGoogleOAuthConfigured,
      razorpayConfigured: Boolean(getPlatformRazorpayConfig()),
      storefrontDevPort: 3001,
    });
  });

  // 1. Live Subdomain Slug Availability Check
  app.get('/v1/onboarding/slug-check', async (req, reply) => {
    const parsed = z.object({ slug: z.string().min(1).max(60) }).safeParse(req.query);
    if (!parsed.success) {
      return reply.send({
        available: false,
        normalizedSlug: '',
        reason: 'too_short',
        suggestions: [],
      });
    }

    const normalized = slugifyStoreName(parsed.data.slug);
    if (normalized.length < 3 || isReservedSubdomain(normalized)) {
      return reply.send({
        available: false,
        normalizedSlug: normalized,
        reason: normalized.length < 3 ? 'too_short' : 'reserved',
        suggestions: [`${normalized || 'my'}-store`, `${normalized || 'my'}-shop`],
      });
    }

    const existing = await platformDb
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.slug, normalized))
      .limit(1);

    if (existing.length === 0) {
      return reply.send({ available: true, normalizedSlug: normalized, suggestions: [] });
    }

    const suffix = Math.floor(100 + Math.random() * 899);
    return reply.send({
      available: false,
      normalizedSlug: normalized,
      reason: 'taken',
      suggestions: [`${normalized}-shop`, `${normalized}-${suffix}`],
    });
  });

  // 2. Get / Save resumable onboarding state
  app.get('/v1/onboarding/state', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;

    const [onb] = await platformDb
      .select()
      .from(onboardingStates)
      .where(eq(onboardingStates.userId, merchant.id))
      .limit(1);

    const [latestSub] = await platformDb
      .select()
      .from(saasSubscriptions)
      .where(eq(saasSubscriptions.userId, merchant.id))
      .orderBy(desc(saasSubscriptions.createdAt))
      .limit(1);

    const [latestJob] = await platformDb
      .select()
      .from(provisioningJobs)
      .where(eq(provisioningJobs.userId, merchant.id))
      .orderBy(desc(provisioningJobs.createdAt))
      .limit(1);

    return reply.send({
      user: merchant,
      state: onb ?? null,
      subscription: latestSub ?? null,
      job: latestJob ?? null,
    });
  });

  app.patch('/v1/onboarding/state', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;

    const body = z
      .object({
        storeName: z.string().min(2).max(80).optional(),
        storeSlug: z.string().min(3).max(48).optional(),
        country: z.string().length(2).optional(),
        currency: z.string().length(3).optional(),
        templateId: z.enum(['minimal', 'boutique', 'catalog']).optional(),
        currentStep: z
          .enum(['BACKUP_PASSWORD', 'STORE_SETUP', 'PLAN_BILLING', 'PROVISIONING', 'COMPLETED'])
          .optional(),
      })
      .parse(req.body);

    const cleanSlug = body.storeSlug ? slugifyStoreName(body.storeSlug) : undefined;
    const [existing] = await platformDb
      .select()
      .from(onboardingStates)
      .where(eq(onboardingStates.userId, merchant.id))
      .limit(1);

    if (!existing) {
      const [created] = await platformDb
        .insert(onboardingStates)
        .values({
          userId: merchant.id,
          currentStep: body.currentStep ?? 'PLAN_BILLING',
          pendingStoreName: body.storeName ?? null,
          pendingStoreSlug: cleanSlug ?? null,
          pendingCountry: body.country ?? 'IN',
          pendingCurrency: body.currency ?? 'INR',
          pendingTemplateId: body.templateId ?? 'minimal',
        })
        .returning();
      return reply.send({ state: created });
    }

    const [updated] = await platformDb
      .update(onboardingStates)
      .set({
        ...(body.storeName !== undefined ? { pendingStoreName: body.storeName } : {}),
        ...(cleanSlug !== undefined ? { pendingStoreSlug: cleanSlug } : {}),
        ...(body.country !== undefined ? { pendingCountry: body.country } : {}),
        ...(body.currency !== undefined ? { pendingCurrency: body.currency } : {}),
        ...(body.templateId !== undefined ? { pendingTemplateId: body.templateId } : {}),
        ...(body.currentStep !== undefined ? { currentStep: body.currentStep } : {}),
        updatedAt: new Date(),
      })
      .where(eq(onboardingStates.userId, merchant.id))
      .returning();

    return reply.send({ state: updated });
  });

  // 3. List Active BillionBiz SaaS Plans (from seeded `saas_plans`)
  app.get('/v1/billing/plans', async (_req, reply) => {
    const plans = await platformDb.select().from(saasPlans).where(eq(saasPlans.isActive, true));
    return reply.send({
      plans: plans.sort((a, b) => a.priceMonthlyMinor - b.priceMonthlyMinor),
      razorpayConfigured: Boolean(getPlatformRazorpayConfig()),
    });
  });

  // 4. SaaS Plan Checkout (Platform Razorpay OR Auto-Success Bypass when Unconfigured)
  app.post('/v1/billing/checkout', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;

    const body = z
      .object({
        planId: z.string().uuid(),
        billingCycle: z.enum(['MONTHLY', 'YEARLY']).default('MONTHLY'),
      })
      .parse(req.body);

    const [plan] = await platformDb
      .select()
      .from(saasPlans)
      .where(eq(saasPlans.id, body.planId))
      .limit(1);

    if (!plan) {
      return reply.status(404).send({ error: 'Plan not found' });
    }

    const amountMinor =
      body.billingCycle === 'YEARLY' ? plan.priceYearlyMinor : plan.priceMonthlyMinor;
    const rzpConfig = getPlatformRazorpayConfig();

    // AUTOMATIC BYPASS: When platform Razorpay credentials are not configured, mark directly PAID
    if (!rzpConfig || amountMinor === 0) {
      const periodEnd = new Date();
      periodEnd.setDate(periodEnd.getDate() + (body.billingCycle === 'YEARLY' ? 365 : 30));

      const [subscription] = await platformDb
        .insert(saasSubscriptions)
        .values({
          userId: merchant.id,
          planId: plan.id,
          billingCycle: body.billingCycle,
          provider: 'bypass_unconfigured',
          amountMinor,
          currency: plan.currency,
          status: 'ACTIVE',
          currentPeriodEnd: periodEnd,
        })
        .returning();

      await platformDb
        .update(onboardingStates)
        .set({ selectedSubscriptionId: subscription!.id, updatedAt: new Date() })
        .where(eq(onboardingStates.userId, merchant.id));

      return reply.send({
        mode: 'bypass_unconfigured',
        status: 'PAID_DIRECT',
        subscriptionId: subscription!.id,
      });
    }

    // LIVE PLATFORM RAZORPAY ORDER (Strictly BillionBiz SaaS billing — NEVER merchant store keys!)
    const authHeader = Buffer.from(`${rzpConfig.keyId}:${rzpConfig.keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authHeader}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountMinor,
        currency: plan.currency,
        receipt: `bb_plan_${Date.now()}`,
        notes: {
          purpose: 'billionbiz_saas_plan',
          userId: merchant.id,
          planSlug: plan.slug,
        },
      }),
    });

    if (!rzpRes.ok) {
      req.log.error({ status: rzpRes.status }, 'Platform Razorpay order creation failed');
      return reply.status(502).send({ error: 'Payment gateway unavailable' });
    }

    const rzpOrder = (await rzpRes.json()) as { id: string };
    const [subscription] = await platformDb
      .insert(saasSubscriptions)
      .values({
        userId: merchant.id,
        planId: plan.id,
        billingCycle: body.billingCycle,
        provider: 'razorpay_platform',
        razorpayOrderId: rzpOrder.id,
        amountMinor,
        currency: plan.currency,
        status: 'PENDING',
      })
      .returning();

    return reply.send({
      mode: 'razorpay',
      status: 'REQUIRES_PAYMENT',
      subscriptionId: subscription!.id,
      razorpay: {
        keyId: rzpConfig.keyId,
        orderId: rzpOrder.id,
        amountMinor,
        currency: plan.currency,
        name: 'BillionBiz',
        description: `${plan.name} (${body.billingCycle})`,
      },
    });
  });

  // 5. Verify Platform Razorpay Payment Signature (timing-safe HMAC-SHA256)
  app.post('/v1/billing/verify', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;

    const body = z
      .object({
        subscriptionId: z.string().uuid(),
        razorpayOrderId: z.string(),
        razorpayPaymentId: z.string(),
        razorpaySignature: z.string(),
      })
      .parse(req.body);

    const rzpConfig = getPlatformRazorpayConfig();
    if (!rzpConfig) {
      return reply.status(400).send({ error: 'Razorpay not configured' });
    }

    const expected = crypto
      .createHmac('sha256', rzpConfig.keySecret)
      .update(`${body.razorpayOrderId}|${body.razorpayPaymentId}`)
      .digest('hex');

    const valid =
      expected.length === body.razorpaySignature.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(body.razorpaySignature));

    if (!valid) {
      return reply.status(400).send({ error: 'Invalid payment signature' });
    }

    const periodEnd = new Date();
    periodEnd.setDate(periodEnd.getDate() + 30);

    await platformDb
      .update(saasSubscriptions)
      .set({
        status: 'ACTIVE',
        razorpayPaymentId: body.razorpayPaymentId,
        currentPeriodEnd: periodEnd,
        updatedAt: new Date(),
      })
      .where(eq(saasSubscriptions.id, body.subscriptionId));

    return reply.send({ verified: true, status: 'ACTIVE' });
  });

  // 6. Platform Razorpay Webhook (idempotent backup verification)
  app.post('/v1/webhooks/platform-razorpay', async (req, reply) => {
    const rawBody = JSON.stringify(req.body ?? {});
    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    if (env.RAZORPAY_PLATFORM_WEBHOOK_SECRET) {
      const expected = crypto
        .createHmac('sha256', env.RAZORPAY_PLATFORM_WEBHOOK_SECRET)
        .update(rawBody)
        .digest('hex');
      if (
        expected.length !== signature.length ||
        !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
      ) {
        return reply.status(401).send({ error: 'Invalid webhook signature' });
      }
    }

    const payload = (req.body ?? {}) as {
      event?: string;
      payload?: { payment?: { entity?: { id?: string; order_id?: string } } };
    };
    const eventId =
      String(req.headers['x-razorpay-event-id'] ?? '') ||
      `${payload.event ?? 'unknown'}:${payload.payload?.payment?.entity?.id ?? crypto.randomUUID()}`;

    await platformDb
      .insert(webhookInbox)
      .values({
        provider: 'platform_razorpay',
        eventId,
        eventType: payload.event ?? 'unknown',
        rawPayload: rawBody,
        processingStatus: 'RECEIVED',
      })
      .onConflictDoNothing();

    if (payload.event === 'payment.captured' && payload.payload?.payment?.entity?.order_id) {
      const orderId = payload.payload.payment.entity.order_id;
      const paymentId = payload.payload.payment.entity.id ?? null;
      await platformDb
        .update(saasSubscriptions)
        .set({ status: 'ACTIVE', razorpayPaymentId: paymentId, updatedAt: new Date() })
        .where(eq(saasSubscriptions.razorpayOrderId, orderId));
    }

    return reply.send({ received: true });
  });

  // 7. Idempotent Store Project Provisioning Trigger (BullMQ `store-provisioning`)
  app.post('/v1/onboarding/provision', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;

    const idempotencyKey = req.headers['idempotency-key'];
    if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 8) {
      return reply.status(400).send({ error: 'Missing Idempotency-Key header' });
    }

    const [existingJob] = await platformDb
      .select()
      .from(provisioningJobs)
      .where(eq(provisioningJobs.idempotencyKey, idempotencyKey))
      .limit(1);

    if (existingJob) {
      return reply.send({
        jobId: existingJob.id,
        tenantId: existingJob.tenantId,
        status: existingJob.status,
      });
    }

    const body = z
      .object({
        storeName: z.string().min(2).max(80),
        slug: z.string().min(3).max(48),
        country: z.string().length(2).default('IN'),
        currency: z.string().length(3).default('INR'),
        templateId: z.enum(['minimal', 'boutique', 'catalog']).default('minimal'),
        subscriptionId: z.string().uuid(),
      })
      .parse(req.body);

    const cleanSlug = slugifyStoreName(body.slug);
    if (cleanSlug.length < 3 || isReservedSubdomain(cleanSlug)) {
      return reply.status(409).send({ error: 'Subdomain is reserved or invalid' });
    }

    const [slugTaken] = await platformDb
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.slug, cleanSlug))
      .limit(1);
    if (slugTaken) {
      return reply.status(409).send({ error: 'Subdomain is already taken' });
    }

    const [sub] = await platformDb
      .select()
      .from(saasSubscriptions)
      .where(eq(saasSubscriptions.id, body.subscriptionId))
      .limit(1);

    if (!sub || sub.userId !== merchant.id || sub.status !== 'ACTIVE') {
      return reply.status(402).send({ error: 'Active BillionBiz subscription required' });
    }

    const [tenant] = await platformDb
      .insert(tenants)
      .values({
        ownerUserId: merchant.id,
        name: body.storeName,
        slug: cleanSlug,
        country: body.country,
        currency: body.currency,
        status: 'PROVISIONING',
      })
      .returning();

    await platformDb
      .update(saasSubscriptions)
      .set({ tenantId: tenant!.id, updatedAt: new Date() })
      .where(eq(saasSubscriptions.id, sub.id));

    const [job] = await platformDb
      .insert(provisioningJobs)
      .values({
        tenantId: tenant!.id,
        userId: merchant.id,
        idempotencyKey,
        templateId: body.templateId,
        status: 'QUEUED',
        stepsJson: [
          {
            key: 'workspace',
            label: 'Creating your account & isolated workspace',
            status: 'pending',
          },
          {
            key: 'store_project',
            label: `Reserving ${cleanSlug}.${env.STOREFRONT_ROOT_DOMAIN}`,
            status: 'pending',
          },
          {
            key: 'starter_catalog',
            label: 'Preparing your starter storefront project',
            status: 'pending',
          },
        ],
      })
      .returning();

    await platformDb
      .update(onboardingStates)
      .set({
        currentStep: 'PROVISIONING',
        pendingStoreName: body.storeName,
        pendingStoreSlug: cleanSlug,
        pendingCountry: body.country,
        pendingCurrency: body.currency,
        pendingTemplateId: body.templateId,
        updatedAt: new Date(),
      })
      .where(eq(onboardingStates.userId, merchant.id));

    await storeProvisioningQueue.add(
      'provision-store-project',
      {
        jobId: job!.id,
        tenantId: tenant!.id,
        ownerUserId: merchant.id,
        ownerEmail: merchant.email,
        storeName: body.storeName,
        slug: cleanSlug,
        currency: body.currency,
        templateId: body.templateId,
      },
      { jobId: job!.id },
    );

    return reply.status(202).send({ jobId: job!.id, tenantId: tenant!.id, status: 'QUEUED' });
  });

  // 8. Live 3-Step Provisioning Status Polling
  app.get('/v1/onboarding/provision/:jobId', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;

    const { jobId } = z.object({ jobId: z.string().uuid() }).parse(req.params);
    const [job] = await platformDb
      .select()
      .from(provisioningJobs)
      .where(eq(provisioningJobs.id, jobId))
      .limit(1);

    if (!job || job.userId !== merchant.id) {
      return reply.status(404).send({ error: 'Provisioning job not found' });
    }

    const [tenant] = await platformDb
      .select()
      .from(tenants)
      .where(eq(tenants.id, job.tenantId))
      .limit(1);

    const storeUrl = tenant
      ? env.NODE_ENV === 'production'
        ? `https://${tenant.slug}.${env.STOREFRONT_ROOT_DOMAIN}`
        : `http://${tenant.slug}.lvh.me:3001`
      : null;

    return reply.send({
      jobId: job.id,
      tenantId: job.tenantId,
      status: job.status,
      steps: job.stepsJson,
      errorMessage: job.errorMessage,
      storeSlug: tenant?.slug ?? null,
      storeName: tenant?.name ?? null,
      storeUrl,
      adminUrl: `/stores/${job.tenantId}/dashboard`,
      editorUrl: `/stores/${job.tenantId}/editor`,
    });
  });
}
