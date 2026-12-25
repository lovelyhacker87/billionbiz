import crypto from 'node:crypto';
import {
  provisioningJobs,
  saasPlans,
  saasSubscriptions,
  tenants,
} from '@billionbiz/db/schema/store-projects';
import { eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

const RESERVED_SLUGS = new Set([
  'www',
  'admin',
  'api',
  'app',
  'auth',
  'billing',
  'cdn',
  'docs',
  'help',
  'mail',
  'static',
  'status',
  'support',
]);

function slugifyStoreName(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

/** Platform Razorpay credentials — strictly for BillionBiz SaaS plan billing */
function getPlatformRazorpayConfig() {
  const keyId = process.env.RAZORPAY_PLATFORM_KEY_ID?.trim();
  const keySecret = process.env.RAZORPAY_PLATFORM_KEY_SECRET?.trim();
  if (!keyId || !keySecret) return null;
  return { keyId, keySecret };
}

export async function onboardingRoutes(app: FastifyInstance) {
  // 1. Live Subdomain Slug Availability Check
  app.get('/v1/onboarding/slug-check', async (req, reply) => {
    const { slug } = z.object({ slug: z.string().min(2).max(60) }).parse(req.query);
    const normalized = slugifyStoreName(slug);

    if (normalized.length < 3 || RESERVED_SLUGS.has(normalized)) {
      return reply.send({
        available: false,
        normalizedSlug: normalized,
        reason: 'reserved_or_too_short',
        suggestions: [`${normalized || 'my'}-store`, `${normalized || 'my'}-shop`],
      });
    }

    const existing = await app.db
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
      suggestions: [`${normalized}-shop`, `${normalized}-${suffix}`],
    });
  });

  // 2. List Active BillionBiz SaaS Plans
  app.get('/v1/billing/plans', async (_req, reply) => {
    const plans = await app.db.select().from(saasPlans).where(eq(saasPlans.isActive, true));
    return reply.send({
      plans,
      razorpayConfigured: Boolean(getPlatformRazorpayConfig()),
    });
  });

  // 3. SaaS Plan Checkout (Platform Razorpay OR Auto-Success Bypass when Unconfigured)
  app.post(
    '/v1/billing/checkout',
    { preHandler: [app.requireMerchantAuth] },
    async (req, reply) => {
      const body = z
        .object({
          planId: z.string().uuid(),
          billingCycle: z.enum(['MONTHLY', 'YEARLY']).default('MONTHLY'),
        })
        .parse(req.body);

      const [plan] = await app.db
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

      // AUTOMATIC BYPASS: If BillionBiz platform Razorpay is not configured, mark payment directly successful!
      if (!rzpConfig || amountMinor === 0) {
        const periodEnd = new Date();
        periodEnd.setDate(periodEnd.getDate() + (body.billingCycle === 'YEARLY' ? 365 : 30));

        const [subscription] = await app.db
          .insert(saasSubscriptions)
          .values({
            userId: req.merchantUser.id,
            planId: plan.id,
            billingCycle: body.billingCycle,
            provider: 'bypass_unconfigured',
            amountMinor,
            currency: plan.currency,
            status: 'ACTIVE',
            currentPeriodEnd: periodEnd,
          })
          .returning();

        return reply.send({
          mode: 'bypass_unconfigured',
          status: 'PAID_DIRECT',
          subscriptionId: subscription.id,
        });
      }

      // LIVE PLATFORM RAZORPAY ORDER CREATION
      const authHeader = Buffer.from(`${rzpConfig.keyId}:${rzpConfig.keySecret}`).toString(
        'base64',
      );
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
            userId: req.merchantUser.id,
            planSlug: plan.slug,
          },
        }),
      });

      if (!rzpRes.ok) {
        req.log.error({ status: rzpRes.status }, 'Platform Razorpay order creation failed');
        return reply.status(502).send({ error: 'Payment gateway unavailable' });
      }

      const rzpOrder = (await rzpRes.json()) as { id: string };

      const [subscription] = await app.db
        .insert(saasSubscriptions)
        .values({
          userId: req.merchantUser.id,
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
        subscriptionId: subscription.id,
        razorpay: {
          keyId: rzpConfig.keyId,
          orderId: rzpOrder.id,
          amountMinor,
          currency: plan.currency,
          name: 'BillionBiz',
          description: `${plan.name} (${body.billingCycle})`,
        },
      });
    },
  );

  // 4. Verify Platform Razorpay Payment Signature
  app.post('/v1/billing/verify', { preHandler: [app.requireMerchantAuth] }, async (req, reply) => {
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

    await app.db
      .update(saasSubscriptions)
      .set({
        status: 'ACTIVE',
        razorpayPaymentId: body.razorpayPaymentId,
        currentPeriodEnd: periodEnd,
      })
      .where(eq(saasSubscriptions.id, body.subscriptionId));

    return reply.send({ verified: true, status: 'ACTIVE' });
  });

  // 5. Idempotent Store Project Provisioning Trigger
  app.post(
    '/v1/onboarding/provision',
    { preHandler: [app.requireMerchantAuth] },
    async (req, reply) => {
      const idempotencyKey = req.headers['idempotency-key'];
      if (typeof idempotencyKey !== 'string' || idempotencyKey.length < 8) {
        return reply.status(400).send({ error: 'Missing Idempotency-Key header' });
      }

      // Return existing job on duplicate mobile tap / retry
      const [existingJob] = await app.db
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
      if (RESERVED_SLUGS.has(cleanSlug)) {
        return reply.status(409).send({ error: 'Subdomain is reserved' });
      }

      // Verify user holds an ACTIVE SaaS subscription
      const [sub] = await app.db
        .select()
        .from(saasSubscriptions)
        .where(eq(saasSubscriptions.id, body.subscriptionId))
        .limit(1);

      if (!sub || sub.userId !== req.merchantUser.id || sub.status !== 'ACTIVE') {
        return reply.status(402).send({ error: 'Active BillionBiz subscription required' });
      }

      const [tenant] = await app.db
        .insert(tenants)
        .values({
          ownerUserId: req.merchantUser.id,
          name: body.storeName,
          slug: cleanSlug,
          country: body.country,
          currency: body.currency,
          status: 'PROVISIONING',
        })
        .returning();

      await app.db
        .update(saasSubscriptions)
        .set({ tenantId: tenant.id })
        .where(eq(saasSubscriptions.id, sub.id));

      const rootDomain = process.env.ROOT_DOMAIN ?? 'billionbiz.tech';
      const [job] = await app.db
        .insert(provisioningJobs)
        .values({
          tenantId: tenant.id,
          userId: req.merchantUser.id,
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
              label: `Reserving ${cleanSlug}.${rootDomain}`,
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

      // Enqueue BullMQ worker job in valkey-queue
      await app.queues.storeProvisioning.add(
        'provision-store-project',
        {
          jobId: job.id,
          tenantId: tenant.id,
          ownerUserId: req.merchantUser.id,
          ownerEmail: req.merchantUser.email,
          storeName: body.storeName,
          slug: cleanSlug,
          currency: body.currency,
          templateId: body.templateId,
        },
        { jobId: job.id, attempts: 3, backoff: { type: 'exponential', delay: 2000 } },
      );

      return reply.status(202).send({ jobId: job.id, tenantId: tenant.id, status: 'QUEUED' });
    },
  );

  // 6. Live Provisioning Status Polling Endpoint
  app.get(
    '/v1/onboarding/provision/:jobId',
    { preHandler: [app.requireMerchantAuth] },
    async (req, reply) => {
      const { jobId } = z.object({ jobId: z.string().uuid() }).parse(req.params);
      const [job] = await app.db
        .select()
        .from(provisioningJobs)
        .where(eq(provisioningJobs.id, jobId))
        .limit(1);

      if (!job || job.userId !== req.merchantUser.id) {
        return reply.status(404).send({ error: 'Provisioning job not found' });
      }

      const [tenant] = await app.db
        .select()
        .from(tenants)
        .where(eq(tenants.id, job.tenantId))
        .limit(1);

      const rootDomain = process.env.ROOT_DOMAIN ?? 'billionbiz.tech';
      return reply.send({
        jobId: job.id,
        tenantId: job.tenantId,
        status: job.status,
        steps: job.stepsJson,
        storeUrl: tenant ? `https://${tenant.slug}.${rootDomain}` : null,
        adminUrl: `/stores/${job.tenantId}/dashboard`,
        editorUrl: `/stores/${job.tenantId}/editor`,
      });
    },
  );
}
