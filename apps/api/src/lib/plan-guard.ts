import {
  organizationMembers,
  products,
  saasPlans,
  storeDomains,
  tenants,
} from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { count, eq } from 'drizzle-orm';
import type { FastifyReply } from 'fastify';
import { blueprintDb, platformDb } from '../db.js';

export type PlanFeature = 'products' | 'staff' | 'customDomain';

export interface PlanLimits {
  maxProducts: number;
  maxStaff: number;
  customDomain: boolean;
  staticExport: boolean;
}

export interface TenantEntitlements {
  planId: string | null;
  planSlug: string;
  planName: string;
  planStatus: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED';
  trialEndsAt: Date | null;
  pastDueUntil: Date | null;
  isSoftLocked: boolean;
  limits: PlanLimits;
  usage: {
    products: number;
    staff: number;
    customDomains: number;
  };
}

const DEFAULT_TRIAL_LIMITS: PlanLimits = {
  maxProducts: 500,
  maxStaff: 5,
  customDomain: true,
  staticExport: false,
};

/**
 * Evaluates a merchant's effective SaaS plan limits, trial expiry, and 5-day PAST_DUE grace period.
 * Returns `isSoftLocked: true` only when trial expired unpaid, grace period elapsed, or plan CANCELED.
 */
export async function getTenantEntitlements(storeId: string): Promise<TenantEntitlements> {
  const [tenant] = await platformDb.select().from(tenants).where(eq(tenants.id, storeId)).limit(1);

  if (!tenant) {
    throw Object.assign(new Error('Store not found'), { statusCode: 404 });
  }

  let plan: typeof saasPlans.$inferSelect | undefined;
  if (tenant.planId) {
    const [found] = await platformDb
      .select()
      .from(saasPlans)
      .where(eq(saasPlans.id, tenant.planId))
      .limit(1);
    plan = found;
  }

  const now = Date.now();
  const statusRaw = tenant.planStatus.toUpperCase();
  const planStatus: TenantEntitlements['planStatus'] =
    statusRaw === 'ACTIVE' || statusRaw === 'PAST_DUE' || statusRaw === 'CANCELED'
      ? statusRaw
      : 'TRIALING';

  const trialExpired =
    planStatus === 'TRIALING' && tenant.trialEndsAt ? tenant.trialEndsAt.getTime() < now : false;
  const graceExpired =
    planStatus === 'PAST_DUE' && tenant.pastDueUntil ? tenant.pastDueUntil.getTime() < now : false;
  const isSoftLocked = planStatus === 'CANCELED' || trialExpired || graceExpired;

  const limits: PlanLimits = plan?.limitsJson ?? DEFAULT_TRIAL_LIMITS;

  const usage = await withTenantContext(blueprintDb, storeId, async (tx) => {
    const [prodCount] = await tx.select({ value: count() }).from(products);
    const [staffCount] = await tx.select({ value: count() }).from(organizationMembers);
    const [domainCount] = await tx
      .select({ value: count() })
      .from(storeDomains)
      .where(eq(storeDomains.type, 'CUSTOM'));
    return {
      products: Number(prodCount?.value ?? 0),
      staff: Number(staffCount?.value ?? 0),
      customDomains: Number(domainCount?.value ?? 0),
    };
  });

  return {
    planId: plan?.id ?? null,
    planSlug: plan?.slug ?? 'trial',
    planName: plan?.name ?? '14-Day Free Trial',
    planStatus,
    trialEndsAt: tenant.trialEndsAt ?? null,
    pastDueUntil: tenant.pastDueUntil ?? null,
    isSoftLocked,
    limits,
    usage,
  };
}

/**
 * Enforces SaaS plan feature gates and quantitative quotas (maxProducts, maxStaff, customDomain).
 * Sends HTTP 402 `PLAN_UPGRADE_REQUIRED` when blocked and returns `false`.
 */
export async function requirePlanFeature(
  storeId: string,
  feature: PlanFeature,
  reply: FastifyReply,
): Promise<boolean> {
  const ent = await getTenantEntitlements(storeId);

  if (ent.isSoftLocked) {
    reply.status(402).send({
      error: 'PLAN_UPGRADE_REQUIRED',
      reason: 'subscription_inactive',
      message:
        ent.planStatus === 'TRIALING'
          ? 'Your 14-day free trial has ended. Choose a plan in Settings → Billing to continue.'
          : 'Your subscription is inactive or past its 5-day grace period. Update billing in Settings → Billing.',
    });
    return false;
  }

  if (feature === 'customDomain' && !ent.limits.customDomain) {
    reply.status(402).send({
      error: 'PLAN_UPGRADE_REQUIRED',
      reason: 'feature_locked',
      message: 'Custom domains require an eligible BillionBiz plan. Upgrade in Settings → Billing.',
    });
    return false;
  }

  if (feature === 'products' && ent.usage.products >= ent.limits.maxProducts) {
    reply.status(402).send({
      error: 'PLAN_UPGRADE_REQUIRED',
      reason: 'max_products_reached',
      message: `Your ${ent.planName} plan allows up to ${ent.limits.maxProducts} products. Upgrade in Settings → Billing.`,
    });
    return false;
  }

  if (feature === 'staff' && ent.usage.staff >= ent.limits.maxStaff) {
    reply.status(402).send({
      error: 'PLAN_UPGRADE_REQUIRED',
      reason: 'max_staff_reached',
      message: `Your ${ent.planName} plan allows up to ${ent.limits.maxStaff} staff seats. Upgrade in Settings → Billing.`,
    });
    return false;
  }

  return true;
}
