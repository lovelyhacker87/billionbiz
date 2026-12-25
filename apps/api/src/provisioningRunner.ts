import crypto from 'node:crypto';
import {
  buildStarterPages,
  buildStarterThemePalette,
  createProvisioningChecklist,
} from '@billionbiz/core';
import {
  onboardingStates,
  organizations,
  storeDomains,
  storePages,
  storeProvisioningJobs,
  storeReleases,
  storeThemes,
  stores,
} from '@billionbiz/db/schema';
import { eq } from 'drizzle-orm';
import { db } from './db.js';
import { env } from './env.js';

export interface ProvisionParams {
  jobId: string;
  storeId: string;
  organizationId: string;
  storeName: string;
  storeSlug: string;
  ownerUserId: string;
  templateId: string;
  currency: string;
  country: string;
}

/**
 * Shared idempotent provisioning runner used as the local dev fallback when
 * Valkey/BullMQ worker isn't running. Mirrors apps/worker exactly.
 */
export async function runStoreProvisioningInProcess(params: ProvisionParams): Promise<void> {
  const checklist = createProvisioningChecklist();
  const markStep = async (
    key: 'workspace' | 'storefront' | 'domain',
    status: 'running' | 'done' | 'failed',
    jobStatus: 'RUNNING' | 'COMPLETED' | 'FAILED' = 'RUNNING',
    errorMessage?: string,
  ) => {
    for (const item of checklist) {
      if (item.key === key) item.status = status;
    }
    await db
      .update(storeProvisioningJobs)
      .set({
        status: jobStatus,
        checklist,
        errorMessage: errorMessage ?? null,
        updatedAt: new Date(),
      })
      .where(eq(storeProvisioningJobs.id, params.jobId));
  };

  try {
    // Step 1: Isolated org & store workspace
    await markStep('workspace', 'running');
    await db
      .insert(organizations)
      .values({
        id: params.organizationId,
        name: params.storeName,
        slug: `${params.storeSlug}-org`,
        ownerUserId: params.ownerUserId,
        planCode: 'STARTER',
      })
      .onConflictDoNothing();

    await db
      .insert(stores)
      .values({
        id: params.storeId,
        organizationId: params.organizationId,
        name: params.storeName,
        slug: params.storeSlug,
        status: 'PROVISIONING',
        currency: params.currency,
        country: params.country,
      })
      .onConflictDoNothing();
    await markStep('workspace', 'done');

    // Step 2: Starter theme, pages & atomic release snapshot
    await markStep('storefront', 'running');
    const palette = buildStarterThemePalette(params.templateId);
    await db
      .insert(storeThemes)
      .values({
        id: `thm-${params.storeId}`,
        storeId: params.storeId,
        presetName: params.templateId,
        palette,
        typography: { headingFont: 'Inter', bodyFont: 'Inter', baseSize: '16px' },
        buttons: { borderRadius: '8px', primaryBg: palette.primary, primaryText: '#ffffff' },
      })
      .onConflictDoNothing();

    const pages = buildStarterPages(params.storeName, params.templateId);
    for (const page of pages) {
      await db
        .insert(storePages)
        .values({
          id: `pg-${params.storeId}-${page.path === '/' ? 'home' : page.path.slice(1)}`,
          storeId: params.storeId,
          ...page,
        })
        .onConflictDoNothing();
    }

    const releaseId = `rel-${params.storeId}-1`;
    const snapshot = { templateId: params.templateId, theme: palette, pages };
    const contentHash = crypto.createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');

    await db
      .insert(storeReleases)
      .values({
        id: releaseId,
        storeId: params.storeId,
        releaseNumber: 1,
        contentHash,
        snapshot,
        publishedBy: params.ownerUserId,
        notes: 'Initial starter storefront release',
      })
      .onConflictDoNothing();
    await markStep('storefront', 'done');

    // Step 3: Subdomain mapping & activation
    await markStep('domain', 'running');
    const domain = `${params.storeSlug}.${env.PLATFORM_ROOT_DOMAIN}`;
    await db
      .insert(storeDomains)
      .values({
        id: `dom-${params.storeId}`,
        storeId: params.storeId,
        domain,
        isPrimary: true,
        isVerified: true,
        sslStatus: 'ACTIVE',
      })
      .onConflictDoNothing();

    await db
      .update(stores)
      .set({ status: 'ACTIVE', activeReleaseId: releaseId, updatedAt: new Date() })
      .where(eq(stores.id, params.storeId));

    await db
      .update(onboardingStates)
      .set({ currentStep: 'COMPLETED', updatedAt: new Date() })
      .where(eq(onboardingStates.userId, params.ownerUserId));

    await markStep('domain', 'done', 'COMPLETED');
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Provisioning failed';
    await markStep('domain', 'failed', 'FAILED', message);
    throw err;
  }
}
