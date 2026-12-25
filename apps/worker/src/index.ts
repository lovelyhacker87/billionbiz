import crypto from 'node:crypto';
import { type ProvisionStoreJob, QueueNames, type SendOtpEmailJob } from '@billionbiz/contracts';
import {
  buildStarterPages,
  buildStarterThemePalette,
  createProvisioningChecklist,
  sendEmailViaResend,
} from '@billionbiz/core';
import { createDb, createDbPool } from '@billionbiz/db';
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
import { Worker } from 'bullmq';
import { eq } from 'drizzle-orm';
import { Redis } from 'ioredis';

const VALKEY_URL = process.env.VALKEY_URL ?? 'redis://localhost:6379';
const DATABASE_URL =
  process.env.DATABASE_URL ?? 'postgresql://billionbiz:billionbiz_dev@localhost:5432/billionbiz';
const PLATFORM_ROOT_DOMAIN = process.env.PLATFORM_ROOT_DOMAIN ?? 'billionbiz.com';

const connection = new Redis(VALKEY_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
});

const pool = createDbPool(DATABASE_URL, 10);
const db = createDb(pool);

// 1. Transactional Email & OTP Worker (Resend)
const emailWorker = new Worker<SendOtpEmailJob>(
  QueueNames.EMAIL,
  async (job) => {
    const { to, code, purpose, storeName } = job.data;
    const brand = storeName ?? 'BillionBiz';
    const subjectMap: Record<SendOtpEmailJob['purpose'], string> = {
      EMAIL_VERIFICATION: `Verify your ${brand} email (${code})`,
      LOGIN_OTP: `Your ${brand} login code (${code})`,
      PASSWORD_RESET: `Reset your ${brand} password (${code})`,
    };
    const subject = subjectMap[purpose];
    const html = `<div style="font-family:Inter,system-ui,sans-serif;padding:24px;color:#0f172a">
      <h2 style="margin:0 0 8px">${brand}</h2>
      <p style="margin:0 0 16px;color:#475569">Use this 6-digit verification code. It expires in 10 minutes.</p>
      <div style="font-size:32px;font-weight:700;letter-spacing:8px;padding:16px 20px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;display:inline-block">${code}</div>
    </div>`;
    const text = `${brand} verification code: ${code}. Expires in 10 minutes.`;

    const result = await sendEmailViaResend({
      to,
      subject,
      html,
      text,
      idempotencyKey: job.id,
    });

    if (!result.success) {
      throw new Error(result.error ?? 'Failed to dispatch email via Resend');
    }
    return result;
  },
  { connection, concurrency: 10 },
);

// 2. Idempotent Store Provisioning Worker (3-line live checklist)
const provisioningWorker = new Worker<ProvisionStoreJob>(
  QueueNames.STORE_PROVISIONING,
  async (job) => {
    const params = job.data;
    const checklist = createProvisioningChecklist();

    const updateProgress = async (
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
      await updateProgress('workspace', 'running');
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
      await updateProgress('workspace', 'done');

      await updateProgress('storefront', 'running');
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
      const contentHash = crypto
        .createHash('sha256')
        .update(JSON.stringify(snapshot))
        .digest('hex');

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
      await updateProgress('storefront', 'done');

      await updateProgress('domain', 'running');
      await db
        .insert(storeDomains)
        .values({
          id: `dom-${params.storeId}`,
          storeId: params.storeId,
          domain: `${params.storeSlug}.${PLATFORM_ROOT_DOMAIN}`,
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

      await updateProgress('domain', 'done', 'COMPLETED');
      return { storeId: params.storeId, releaseId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Provisioning failed';
      await updateProgress('domain', 'failed', 'FAILED', msg);
      throw err;
    }
  },
  { connection, concurrency: 4 },
);

emailWorker.on('completed', (job) => {
  console.log(`[worker:${QueueNames.EMAIL}] completed ${job.id}`);
});
emailWorker.on('failed', (job, err) => {
  console.error(`[worker:${QueueNames.EMAIL}] failed ${job?.id}:`, err.message);
});

provisioningWorker.on('completed', (job) => {
  console.log(`[worker:${QueueNames.STORE_PROVISIONING}] completed ${job.id}`);
});
provisioningWorker.on('failed', (job, err) => {
  console.error(`[worker:${QueueNames.STORE_PROVISIONING}] failed ${job?.id}:`, err.message);
});

console.log('[worker] Listening on queues:', [QueueNames.EMAIL, QueueNames.STORE_PROVISIONING]);

async function shutdown() {
  await Promise.all([emailWorker.close(), provisioningWorker.close()]);
  await connection.quit();
  await pool.end();
  process.exit(0);
}

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
