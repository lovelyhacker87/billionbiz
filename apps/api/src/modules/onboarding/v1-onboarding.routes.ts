import crypto from 'node:crypto';
import {
  CATALOG_PLANS,
  computeCheckoutTotals,
  findCatalogAddon,
  findCatalogPlan,
} from '@billionbiz/contracts';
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
import { getTenantEntitlements } from '../../lib/plan-guard.js';
import { storeProvisioningQueue } from '../../queues.js';
import { requireMerchantAuth } from './v1-auth.routes.js';

function getPlatformRazorpayConfig() {
  if (!isPlatformRazorpayConfigured) return null;
  return {
    keyId: env.RAZORPAY_PLATFORM_KEY_ID,
    keySecret: env.RAZORPAY_PLATFORM_KEY_SECRET,
  };
}

const SLUG_LETTERS = 'abcdefghjkmnpqrstuvwxyz';
const SLUG_ALPHANUM = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Generates a Shopify-style random subdomain label like `k7m2qp-r9`. */
function generateRandomSubdomain(): string {
  const bytes = crypto.randomBytes(8);
  const first = SLUG_LETTERS[bytes[0]! % SLUG_LETTERS.length]!;
  let mid = '';
  for (let i = 1; i <= 5; i++) {
    mid += SLUG_ALPHANUM[bytes[i]! % SLUG_ALPHANUM.length]!;
  }
  const tail =
    SLUG_ALPHANUM[bytes[6]! % SLUG_ALPHANUM.length]! +
    SLUG_ALPHANUM[bytes[7]! % SLUG_ALPHANUM.length]!;
  return `${first}${mid}-${tail}`;
}

async function allocateUniqueRandomSlug(): Promise<string> {
  for (let attempt = 0; attempt < 8; attempt++) {
    const candidate = generateRandomSubdomain();
    if (isReservedSubdomain(candidate)) continue;
    const [existing] = await platformDb
      .select({ id: tenants.id })
      .from(tenants)
      .where(eq(tenants.slug, candidate))
      .limit(1);
    if (!existing) return candidate;
  }
  return `s${crypto.randomBytes(5).toString('hex')}`;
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

  // 3. List Active BillionBiz SaaS Plans (from seeded `saas_plans`, safe catalog fallback if DB offline)
  app.get('/v1/billing/plans', async (req, reply) => {
    const razorpayConfigured = Boolean(getPlatformRazorpayConfig());
    try {
      const plans = await platformDb.select().from(saasPlans).where(eq(saasPlans.isActive, true));
      if (plans.length > 0) {
        return reply.send({
          plans: plans.sort((a, b) => a.priceMonthlyMinor - b.priceMonthlyMinor),
          razorpayConfigured,
        });
      }
    } catch (err) {
      req.log.warn(
        { err },
        'Could not read saas_plans from DB; serving canonical catalog fallback',
      );
    }
    return reply.send({
      plans: CATALOG_PLANS.map((p) => ({
        id: p.slug,
        slug: p.slug,
        name: p.name,
        description: p.description,
        priceMonthlyMinor: p.priceMonthlyMinor,
        priceYearlyMinor: p.priceYearlyMinor,
        currency: p.currency,
        limitsJson: p.limitsJson,
        isActive: true,
      })).sort((a, b) => a.priceMonthlyMinor - b.priceMonthlyMinor),
      razorpayConfigured,
      fallback: true,
    });
  });

  // 4. SaaS Plan Checkout (supports main Online Store / Hosting plan + optional POS / Appointments add-ons)
  app.post('/v1/billing/checkout', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;

    const body = z
      .object({
        planId: z.string().uuid().optional(),
        planSlug: z.string().min(1).max(60).optional(),
        addonSlugs: z.array(z.string().min(1).max(60)).max(6).default([]),
        billingCycle: z.enum(['MONTHLY', 'YEARLY']).default('YEARLY'),
      })
      .refine((v) => Boolean(v.planId || v.planSlug), {
        message: 'planId or planSlug is required',
      })
      .parse(req.body);

    // Resolve plan from canonical catalog (by slug) OR legacy DB UUID
    let plan: typeof saasPlans.$inferSelect | undefined;
    const catalogPlan = body.planSlug ? findCatalogPlan(body.planSlug) : undefined;

    if (catalogPlan) {
      await platformDb
        .insert(saasPlans)
        .values({
          slug: catalogPlan.slug,
          name: catalogPlan.name,
          description: catalogPlan.description,
          priceMonthlyMinor: catalogPlan.priceMonthlyMinor,
          priceYearlyMinor: catalogPlan.priceYearlyMinor,
          currency: catalogPlan.currency,
          limitsJson: catalogPlan.limitsJson,
          isActive: true,
        })
        .onConflictDoNothing();
      const [row] = await platformDb
        .select()
        .from(saasPlans)
        .where(eq(saasPlans.slug, catalogPlan.slug))
        .limit(1);
      plan = row;
    } else if (body.planId) {
      const [row] = await platformDb
        .select()
        .from(saasPlans)
        .where(eq(saasPlans.id, body.planId))
        .limit(1);
      plan = row;
    }

    if (!plan) {
      return reply.status(404).send({ error: 'Plan not found' });
    }

    const resolvedAddons = body.addonSlugs
      .map((slug) => findCatalogAddon(slug))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));
    // Dedupe add-on apps (at most one tier per group)
    const uniqueAddonsMap = new Map<string, (typeof resolvedAddons)[number]>();
    for (const a of resolvedAddons) uniqueAddonsMap.set(a.group, a);
    const uniqueAddons = [...uniqueAddonsMap.values()];

    const pricingSource = catalogPlan ?? plan;
    const totals = computeCheckoutTotals(pricingSource, uniqueAddons, body.billingCycle);
    const amountMinor = totals.totalMinor;
    const descriptionParts = [
      `${plan.name} (${body.billingCycle})`,
      ...uniqueAddons.map((a) => `+ ${a.name}`),
    ];
    const checkoutDescription = descriptionParts.join(' ');
    const rzpConfig = getPlatformRazorpayConfig();

    // AUTOMATIC BYPASS: When platform Razorpay credentials are not configured OR total is ₹0, mark directly PAID
    if (!rzpConfig || amountMinor === 0) {
      const periodEnd = new Date();
      periodEnd.setDate(periodEnd.getDate() + (body.billingCycle === 'YEARLY' ? 365 : 30));

      const [subscription] = await platformDb
        .insert(saasSubscriptions)
        .values({
          userId: merchant.id,
          planId: plan.id,
          billingCycle: body.billingCycle,
          provider: amountMinor === 0 ? 'free_plan' : 'bypass_unconfigured',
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
        totals,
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
          addonSlugs: uniqueAddons.map((a) => a.slug).join(','),
          subtotalMinor: String(totals.subtotalMinor),
          gstMinor: String(totals.gstMinor),
          totalMinor: String(totals.totalMinor),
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
      totals,
      razorpay: {
        keyId: rzpConfig.keyId,
        orderId: rzpOrder.id,
        amountMinor,
        currency: plan.currency,
        name: 'BillionBiz',
        description: checkoutDescription,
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

  // 6. Platform Razorpay Webhook (idempotent Orders + Subscriptions lifecycle)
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
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string } };
        subscription?: { entity?: { id?: string; current_end?: number } };
      };
    };
    const eventType = payload.event ?? 'unknown';
    const rzpSubId = payload.payload?.subscription?.entity?.id;
    const rzpSubEnd = payload.payload?.subscription?.entity?.current_end
      ? new Date(payload.payload.subscription.entity.current_end * 1000)
      : null;

    const eventId =
      String(req.headers['x-razorpay-event-id'] ?? '') ||
      `${eventType}:${rzpSubId ?? payload.payload?.payment?.entity?.id ?? crypto.randomUUID()}`;

    await platformDb
      .insert(webhookInbox)
      .values({
        provider: 'platform_razorpay',
        eventId,
        eventType,
        rawPayload: rawBody,
        processingStatus: 'RECEIVED',
      })
      .onConflictDoNothing();

    if (eventType === 'payment.captured' && payload.payload?.payment?.entity?.order_id) {
      const orderId = payload.payload.payment.entity.order_id;
      const paymentId = payload.payload.payment.entity.id ?? null;
      const [sub] = await platformDb
        .update(saasSubscriptions)
        .set({ status: 'ACTIVE', razorpayPaymentId: paymentId, updatedAt: new Date() })
        .where(eq(saasSubscriptions.razorpayOrderId, orderId))
        .returning();
      if (sub?.tenantId) {
        await platformDb
          .update(tenants)
          .set({
            planId: sub.planId,
            planStatus: 'ACTIVE',
            pastDueUntil: null,
            updatedAt: new Date(),
          })
          .where(eq(tenants.id, sub.tenantId));
      }
    }

    if (rzpSubId) {
      if (eventType === 'subscription.activated' || eventType === 'subscription.charged') {
        const [sub] = await platformDb
          .update(saasSubscriptions)
          .set({
            status: 'ACTIVE',
            gracePeriodEndsAt: null,
            ...(rzpSubEnd ? { currentPeriodEnd: rzpSubEnd } : {}),
            updatedAt: new Date(),
          })
          .where(eq(saasSubscriptions.razorpaySubscriptionId, rzpSubId))
          .returning();
        if (sub?.tenantId) {
          await platformDb
            .update(tenants)
            .set({
              planId: sub.planId,
              planStatus: 'ACTIVE',
              pastDueUntil: null,
              updatedAt: new Date(),
            })
            .where(eq(tenants.id, sub.tenantId));
        }
      } else if (eventType === 'subscription.halted') {
        // 5-day grace period before storefront soft-lock
        const graceUntil = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000);
        const [sub] = await platformDb
          .update(saasSubscriptions)
          .set({ status: 'PAST_DUE', gracePeriodEndsAt: graceUntil, updatedAt: new Date() })
          .where(eq(saasSubscriptions.razorpaySubscriptionId, rzpSubId))
          .returning();
        if (sub?.tenantId) {
          await platformDb
            .update(tenants)
            .set({ planStatus: 'PAST_DUE', pastDueUntil: graceUntil, updatedAt: new Date() })
            .where(eq(tenants.id, sub.tenantId));
        }
      } else if (eventType === 'subscription.cancelled') {
        const [sub] = await platformDb
          .update(saasSubscriptions)
          .set({ status: 'CANCELED', cancelAtPeriodEnd: true, updatedAt: new Date() })
          .where(eq(saasSubscriptions.razorpaySubscriptionId, rzpSubId))
          .returning();
        if (sub?.tenantId) {
          await platformDb
            .update(tenants)
            .set({ planStatus: 'CANCELED', updatedAt: new Date() })
            .where(eq(tenants.id, sub.tenantId));
        }
      }
    }

    return reply.send({ received: true });
  });

  // 6b. Merchant Admin Billing Overview (/settings/billing)
  app.get('/v1/stores/:storeId/billing', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);

    const [tenant] = await platformDb
      .select()
      .from(tenants)
      .where(eq(tenants.id, storeId))
      .limit(1);
    if (!tenant || tenant.ownerUserId !== merchant.id) {
      return reply.status(403).send({ error: 'FORBIDDEN' });
    }

    const entitlements = await getTenantEntitlements(storeId);
    const plans = await platformDb.select().from(saasPlans).where(eq(saasPlans.isActive, true));
    const [latestSub] = await platformDb
      .select()
      .from(saasSubscriptions)
      .where(eq(saasSubscriptions.tenantId, storeId))
      .orderBy(desc(saasSubscriptions.createdAt))
      .limit(1);

    return reply.send({
      entitlements,
      subscription: latestSub ?? null,
      plans: plans.sort((a, b) => a.priceMonthlyMinor - b.priceMonthlyMinor),
      razorpayConfigured: Boolean(getPlatformRazorpayConfig()),
    });
  });

  // 6c. Subscribe / Upgrade via Razorpay Subscriptions API (strictly platform keys)
  app.post('/v1/stores/:storeId/billing/subscribe', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);

    const [tenant] = await platformDb
      .select()
      .from(tenants)
      .where(eq(tenants.id, storeId))
      .limit(1);
    if (!tenant || tenant.ownerUserId !== merchant.id) {
      return reply.status(403).send({ error: 'FORBIDDEN' });
    }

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
    if (!plan) return reply.status(404).send({ error: 'Plan not found' });

    const amountMinor =
      body.billingCycle === 'YEARLY' ? plan.priceYearlyMinor : plan.priceMonthlyMinor;
    const rzpConfig = getPlatformRazorpayConfig();

    if (!rzpConfig || amountMinor === 0) {
      const periodEnd = new Date();
      periodEnd.setDate(periodEnd.getDate() + (body.billingCycle === 'YEARLY' ? 365 : 30));
      const [sub] = await platformDb
        .insert(saasSubscriptions)
        .values({
          tenantId: storeId,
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
        .update(tenants)
        .set({ planId: plan.id, planStatus: 'ACTIVE', pastDueUntil: null, updatedAt: new Date() })
        .where(eq(tenants.id, storeId));
      return reply.send({ mode: 'bypass_unconfigured', status: 'ACTIVE', subscriptionId: sub!.id });
    }

    const authHeader = Buffer.from(`${rzpConfig.keyId}:${rzpConfig.keySecret}`).toString('base64');
    let rzpPlanId =
      body.billingCycle === 'YEARLY' ? plan.razorpayPlanYearlyId : plan.razorpayPlanMonthlyId;

    // Lazily create Razorpay Plan if not cached yet
    if (!rzpPlanId) {
      const planRes = await fetch('https://api.razorpay.com/v1/plans', {
        method: 'POST',
        headers: { Authorization: `Basic ${authHeader}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          period: body.billingCycle === 'YEARLY' ? 'yearly' : 'monthly',
          interval: 1,
          item: {
            name: `BillionBiz ${plan.name} (${body.billingCycle})`,
            amount: amountMinor,
            currency: plan.currency,
            description: plan.description,
          },
        }),
      });
      if (planRes.ok) {
        const createdPlan = (await planRes.json()) as { id: string };
        rzpPlanId = createdPlan.id;
        await platformDb
          .update(saasPlans)
          .set(
            body.billingCycle === 'YEARLY'
              ? { razorpayPlanYearlyId: rzpPlanId }
              : { razorpayPlanMonthlyId: rzpPlanId },
          )
          .where(eq(saasPlans.id, plan.id));
      }
    }

    if (!rzpPlanId) {
      return reply.status(502).send({ error: 'Unable to initialize Razorpay subscription plan' });
    }

    const subRes = await fetch('https://api.razorpay.com/v1/subscriptions', {
      method: 'POST',
      headers: { Authorization: `Basic ${authHeader}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plan_id: rzpPlanId,
        total_count: body.billingCycle === 'YEARLY' ? 5 : 60,
        customer_notify: 1,
        notes: { tenantId: storeId, userId: merchant.id, planSlug: plan.slug },
      }),
    });
    if (!subRes.ok) {
      req.log.error({ status: subRes.status }, 'Razorpay subscription creation failed');
      return reply.status(502).send({ error: 'Payment gateway unavailable' });
    }

    const rzpSub = (await subRes.json()) as { id: string };
    const [sub] = await platformDb
      .insert(saasSubscriptions)
      .values({
        tenantId: storeId,
        userId: merchant.id,
        planId: plan.id,
        billingCycle: body.billingCycle,
        provider: 'razorpay_platform',
        razorpaySubscriptionId: rzpSub.id,
        amountMinor,
        currency: plan.currency,
        status: 'PENDING',
      })
      .returning();

    return reply.send({
      mode: 'razorpay_subscription',
      subscriptionId: sub!.id,
      razorpay: {
        keyId: rzpConfig.keyId,
        subscriptionId: rzpSub.id,
        name: 'BillionBiz',
        description: `${plan.name} (${body.billingCycle})`,
      },
    });
  });

  // 6d. Verify Razorpay Subscription Authorization Signature
  app.post('/v1/stores/:storeId/billing/verify-subscription', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const [tenant] = await platformDb
      .select({ ownerUserId: tenants.ownerUserId })
      .from(tenants)
      .where(eq(tenants.id, storeId))
      .limit(1);
    if (!tenant || tenant.ownerUserId !== merchant.id) {
      return reply.status(403).send({ error: 'FORBIDDEN' });
    }

    const body = z
      .object({
        subscriptionId: z.string().uuid(),
        razorpaySubscriptionId: z.string().min(1).optional(),
        razorpayPaymentId: z.string().min(3),
        razorpaySignature: z.string().optional(),
      })
      .parse(req.body);

    const rzpConfig = getPlatformRazorpayConfig();
    if (!rzpConfig) return reply.status(400).send({ error: 'Razorpay not configured' });

    const [existingSub] = await platformDb
      .select()
      .from(saasSubscriptions)
      .where(eq(saasSubscriptions.id, body.subscriptionId))
      .limit(1);

    if (!existingSub || existingSub.tenantId !== storeId) {
      return reply.status(404).send({ error: 'Subscription not found' });
    }

    const rzpSubId = body.razorpaySubscriptionId || existingSub.razorpaySubscriptionId || '';
    if (!rzpSubId) {
      return reply.status(400).send({ error: 'Missing Razorpay subscription ID' });
    }

    let valid = false;
    if (body.razorpaySignature) {
      const expected = crypto
        .createHmac('sha256', rzpConfig.keySecret)
        .update(`${body.razorpayPaymentId}|${rzpSubId}`)
        .digest('hex');

      valid =
        expected.length === body.razorpaySignature.length &&
        crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(body.razorpaySignature));
    }

    // Secondary server-to-server check against Razorpay API (handles webhook-first race or test-mode formats)
    if (!valid) {
      const authHeader = Buffer.from(`${rzpConfig.keyId}:${rzpConfig.keySecret}`).toString(
        'base64',
      );
      const rzpSubRes = await fetch(
        `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(rzpSubId)}`,
        { headers: { Authorization: `Basic ${authHeader}` } },
      ).catch(() => null);
      if (rzpSubRes?.ok) {
        const rzpSub = (await rzpSubRes.json()) as { status?: string };
        if (
          rzpSub.status === 'active' ||
          rzpSub.status === 'authenticated' ||
          rzpSub.status === 'charged'
        ) {
          valid = true;
        }
      }
      if (!valid) {
        req.log.warn(
          {
            subscriptionId: body.subscriptionId,
            rzpSubId,
            hasSignature: Boolean(body.razorpaySignature),
            dbSubIdMatch: existingSub.razorpaySubscriptionId === rzpSubId,
            dbStatus: existingSub.status,
          },
          'Subscription verification failed',
        );
      }
    }

    if (!valid && existingSub.status !== 'ACTIVE') {
      return reply.status(400).send({ error: 'Invalid subscription signature' });
    }

    const [sub] = await platformDb
      .update(saasSubscriptions)
      .set({
        status: 'ACTIVE',
        razorpayPaymentId: body.razorpayPaymentId,
        gracePeriodEndsAt: null,
        updatedAt: new Date(),
      })
      .where(eq(saasSubscriptions.id, body.subscriptionId))
      .returning();

    if (sub) {
      await platformDb
        .update(tenants)
        .set({
          planId: sub.planId,
          planStatus: 'ACTIVE',
          pastDueUntil: null,
          updatedAt: new Date(),
        })
        .where(eq(tenants.id, storeId));
    }

    return reply.send({ verified: true, status: 'ACTIVE' });
  });

  // 6e. Cancel Subscription at Period End
  app.post('/v1/stores/:storeId/billing/cancel', async (req, reply) => {
    const merchant = await requireMerchantAuth(req, reply);
    if (!merchant || reply.sent) return;
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);

    const [tenant] = await platformDb
      .select()
      .from(tenants)
      .where(eq(tenants.id, storeId))
      .limit(1);
    if (!tenant || tenant.ownerUserId !== merchant.id) {
      return reply.status(403).send({ error: 'FORBIDDEN' });
    }

    const [sub] = await platformDb
      .select()
      .from(saasSubscriptions)
      .where(eq(saasSubscriptions.tenantId, storeId))
      .orderBy(desc(saasSubscriptions.createdAt))
      .limit(1);

    const rzpConfig = getPlatformRazorpayConfig();
    if (sub?.razorpaySubscriptionId && rzpConfig) {
      const authHeader = Buffer.from(`${rzpConfig.keyId}:${rzpConfig.keySecret}`).toString(
        'base64',
      );
      await fetch(
        `https://api.razorpay.com/v1/subscriptions/${encodeURIComponent(sub.razorpaySubscriptionId)}/cancel`,
        {
          method: 'POST',
          headers: { Authorization: `Basic ${authHeader}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({ cancel_at_cycle_end: 1 }),
        },
      ).catch(() => {});
    }

    if (sub) {
      await platformDb
        .update(saasSubscriptions)
        .set({ cancelAtPeriodEnd: true, updatedAt: new Date() })
        .where(eq(saasSubscriptions.id, sub.id));
    }

    return reply.send({ canceled: true, cancelAtPeriodEnd: true });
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
        storeName: z.string().max(80).optional(),
        slug: z.string().max(48).optional(),
        country: z.string().length(2).default('IN'),
        currency: z.string().length(3).default('INR'),
        templateId: z.enum(['minimal', 'boutique', 'catalog']).default('minimal'),
        subscriptionId: z.string().uuid().optional(),
      })
      .parse(req.body);

    const resolvedStoreName =
      body.storeName && body.storeName.trim().length >= 2 ? body.storeName.trim() : 'My Store';

    // Always generate a unique random Shopify-style subdomain when omitted, invalid, or taken
    // so account creation / launch is never blocked on subdomain conflicts.
    let cleanSlug = body.slug ? slugifyStoreName(body.slug) : '';
    if (cleanSlug.length < 3 || isReservedSubdomain(cleanSlug)) {
      cleanSlug = await allocateUniqueRandomSlug();
    } else {
      const [slugTaken] = await platformDb
        .select({ id: tenants.id })
        .from(tenants)
        .where(eq(tenants.slug, cleanSlug))
        .limit(1);
      if (slugTaken) {
        cleanSlug = await allocateUniqueRandomSlug();
      }
    }

    // Zero-friction 14-day free trial onboarding: subscriptionId is optional!
    let activePlanId: string | null = null;
    let planStatus: 'TRIALING' | 'ACTIVE' = 'TRIALING';
    let trialEndsAt: Date | null = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
    let existingSub: typeof saasSubscriptions.$inferSelect | undefined;

    if (body.subscriptionId) {
      const [sub] = await platformDb
        .select()
        .from(saasSubscriptions)
        .where(eq(saasSubscriptions.id, body.subscriptionId))
        .limit(1);
      if (!sub || sub.userId !== merchant.id || sub.status !== 'ACTIVE') {
        return reply.status(402).send({ error: 'Active BillionBiz subscription required' });
      }
      existingSub = sub;
      activePlanId = sub.planId;
      planStatus = 'ACTIVE';
      trialEndsAt = null;
    } else {
      const [starterPlan] = await platformDb
        .select({ id: saasPlans.id })
        .from(saasPlans)
        .where(eq(saasPlans.slug, 'starter'))
        .limit(1);
      activePlanId = starterPlan?.id ?? null;
    }

    const [tenant] = await platformDb
      .insert(tenants)
      .values({
        ownerUserId: merchant.id,
        name: resolvedStoreName,
        slug: cleanSlug,
        country: body.country,
        currency: body.currency,
        status: 'PROVISIONING',
        planId: activePlanId,
        planStatus,
        trialEndsAt,
      })
      .returning();

    if (existingSub) {
      await platformDb
        .update(saasSubscriptions)
        .set({ tenantId: tenant!.id, updatedAt: new Date() })
        .where(eq(saasSubscriptions.id, existingSub.id));
    } else if (activePlanId && trialEndsAt) {
      await platformDb.insert(saasSubscriptions).values({
        tenantId: tenant!.id,
        userId: merchant.id,
        planId: activePlanId,
        billingCycle: 'MONTHLY',
        provider: 'trial',
        amountMinor: 0,
        currency: body.currency,
        status: 'TRIALING',
        trialEndsAt,
        currentPeriodEnd: trialEndsAt,
      });
    }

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
        pendingStoreName: resolvedStoreName,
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
        storeName: resolvedStoreName,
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
