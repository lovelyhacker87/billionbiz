import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sendEmailViaResend } from '@billionbiz/core';
import { createPostgresDb, withTenantContext } from '@billionbiz/db';
import {
  checkoutSessions,
  inventoryReservations,
  storeDomains,
  tenants,
} from '@billionbiz/db/schema/store-projects';
import { Queue, Worker } from 'bullmq';
import { and, eq, isNotNull, isNull, lt } from 'drizzle-orm';
import { Redis } from 'ioredis';
import {
  type WelcomeEmailJobPayload,
  createStoreProvisioningWorker,
} from './queues/provision-store.worker.js';

function loadRootEnv() {
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../.env'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      if (process.env[key] !== undefined) continue;
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
    break;
  }
}

export interface WorkerHandle {
  shutdown: () => Promise<void>;
}

/**
 * Starts the BullMQ transactional-email and store-provisioning workers.
 * Can run standalone (`apps/worker/dist/index.js`) or embedded inside `apps/api`
 * when `ENABLE_EMBEDDED_WORKER=true` (for Render Free single-service deployments).
 */
export function startWorkers(): WorkerHandle {
  loadRootEnv();
  const NODE_ENV = process.env.NODE_ENV ?? 'development';
  const VALKEY_QUEUE_URL =
    process.env.VALKEY_QUEUE_URL ?? process.env.VALKEY_URL ?? 'redis://localhost:6379';
  const DATABASE_APP_URL =
    process.env.DATABASE_APP_URL ??
    process.env.DATABASE_URL ??
    'postgresql://billionbiz_app:billionbiz_app_pass@localhost:5432/billionbiz';
  const DATABASE_MIGRATION_URL =
    process.env.DATABASE_MIGRATION_URL ??
    process.env.DIRECT_DATABASE_URL ??
    process.env.DATABASE_URL ??
    'postgresql://billionbiz:billionbiz_dev_pass@localhost:5432/billionbiz';
  const ROOT_DOMAIN = (
    process.env.ROOT_DOMAIN ??
    process.env.PLATFORM_ROOT_DOMAIN ??
    'sterova.tech'
  )
    .trim()
    .toLowerCase();
  const STOREFRONT_ROOT_DOMAIN = (
    process.env.STOREFRONT_ROOT_DOMAIN?.trim() ||
    (NODE_ENV === 'production' ? `shop.${ROOT_DOMAIN}` : ROOT_DOMAIN)
  ).toLowerCase();
  const MEILISEARCH_URL = (
    process.env.MEILISEARCH_URL ?? (NODE_ENV === 'production' ? '' : 'http://localhost:7700')
  ).trim();
  const MEILISEARCH_MASTER_KEY = process.env.MEILISEARCH_MASTER_KEY ?? 'billionbiz_meili_dev_key';

  const valkeyQueue = new Redis(VALKEY_QUEUE_URL, {
    ...(VALKEY_QUEUE_URL.startsWith('rediss://') ? { tls: {} } : {}),
    maxRetriesPerRequest: null,
    enableReadyCheck: false,
  });

  // Modest pool sizes keep embedded API+worker comfortably inside Render Free 512 MB RAM
  const appBundle = createPostgresDb(DATABASE_APP_URL, { max: 5, prepare: false });
  const platformBundle = createPostgresDb(DATABASE_MIGRATION_URL, { max: 3, prepare: false });

  const emailQueue = new Queue<WelcomeEmailJobPayload>('transactional-email', {
    connection: valkeyQueue,
  });

  // 1. Transactional Email Worker (Mailpit SMTP when SMTP_HOST set, else Resend API)
  const emailWorker = new Worker<{
    to: string;
    subject: string;
    html: string;
    text: string;
    idempotencyKey?: string;
  }>(
    'transactional-email',
    async (job) => {
      const result = await sendEmailViaResend(
        {
          to: job.data.to,
          subject: job.data.subject,
          html: job.data.html,
          text: job.data.text,
          idempotencyKey: job.data.idempotencyKey ?? job.id,
        },
        {
          apiKey: process.env.RESEND_API_KEY,
          from: process.env.EMAIL_FROM ?? `BillionBiz <noreply@${ROOT_DOMAIN}>`,
          smtpHost: process.env.SMTP_HOST || undefined,
          smtpPort: Number(process.env.SMTP_PORT ?? 1025),
        },
      );

      if (!result.success) {
        throw new Error(result.error ?? 'Failed to send transactional email');
      }
      return result;
    },
    { connection: valkeyQueue, concurrency: 5 },
  );

  // 2. Store Provisioning Worker (builds isolated Store Project + immutable v1 release + starter catalog)
  const provisioningWorker = createStoreProvisioningWorker({
    appDb: appBundle.db,
    platformDb: platformBundle.db,
    valkeyQueueConnection: valkeyQueue,
    emailQueue,
    meilisearchUrl: MEILISEARCH_URL,
    meilisearchKey: MEILISEARCH_MASTER_KEY,
    rootDomain: STOREFRONT_ROOT_DOMAIN,
  });

  // 3. Maintenance Scheduler Queue (expired inventory reservations & abandoned checkout recovery)
  const maintenanceQueue = new Queue<{ task: 'release_reservations' | 'abandoned_checkouts' }>(
    'commerce-maintenance',
    { connection: valkeyQueue },
  );

  const maintenanceWorker = new Worker<{ task: 'release_reservations' | 'abandoned_checkouts' }>(
    'commerce-maintenance',
    async (job) => {
      const activeTenants = await platformBundle.db
        .select({ id: tenants.id, name: tenants.name, slug: tenants.slug })
        .from(tenants)
        .where(eq(tenants.status, 'ACTIVE'));

      if (job.data.task === 'release_reservations') {
        let releasedTotal = 0;
        const now = new Date();
        for (const t of activeTenants) {
          const released = await withTenantContext(appBundle.db, t.id, async (tx) => {
            const rows = await tx
              .update(inventoryReservations)
              .set({ status: 'RELEASED' })
              .where(
                and(
                  eq(inventoryReservations.status, 'HELD'),
                  lt(inventoryReservations.expiresAt, now),
                ),
              )
              .returning({ id: inventoryReservations.id });
            return rows.length;
          });
          releasedTotal += released;
        }
        return { task: 'release_reservations', releasedTotal };
      }

      if (job.data.task === 'abandoned_checkouts') {
        const cutoff = new Date(Date.now() - 60 * 60 * 1000);
        let emailsQueued = 0;
        for (const t of activeTenants) {
          const abandoned = await withTenantContext(appBundle.db, t.id, async (tx) => {
            const [primaryDomain] = await tx
              .select({ hostname: storeDomains.hostname })
              .from(storeDomains)
              .where(and(eq(storeDomains.tenantId, t.id), eq(storeDomains.isPrimary, true)))
              .limit(1);
            const sessions = await tx
              .select()
              .from(checkoutSessions)
              .where(
                and(
                  eq(checkoutSessions.status, 'OPEN'),
                  isNull(checkoutSessions.abandonedEmailSentAt),
                  isNotNull(checkoutSessions.email),
                  lt(checkoutSessions.createdAt, cutoff),
                ),
              )
              .limit(25);
            if (sessions.length === 0) return [];

            const host = primaryDomain?.hostname ?? `${t.slug}.${STOREFRONT_ROOT_DOMAIN}`;
            const now = new Date();
            for (const s of sessions) {
              await tx
                .update(checkoutSessions)
                .set({
                  abandonedEmailSentAt: now,
                  status: 'ABANDONED',
                  updatedAt: now,
                })
                .where(eq(checkoutSessions.id, s.id));
            }
            return sessions.map((s) => ({
              id: s.id,
              email: s.email!,
              recoveryToken: s.recoveryToken,
              host,
            }));
          });

          for (const item of abandoned) {
            const recoverUrl = `https://${item.host}/checkout?recover=${encodeURIComponent(item.recoveryToken)}`;
            await emailQueue.add('abandoned-checkout-recovery', {
              to: item.email,
              subject: `You left items in your cart at ${t.name}`,
              html: `<div style="font-family:Inter,system-ui,sans-serif;padding:24px;color:#0f172a">
                <h2 style="color:#074653;margin:0 0 8px">Complete your order at ${t.name}</h2>
                <p style="color:#475569;margin:0 0 16px">Your saved cart is still waiting for you. Pick up right where you left off with one click.</p>
                <p><a href="${recoverUrl}" style="display:inline-block;padding:10px 18px;background:#fcbb14;color:#202019;font-weight:600;border-radius:8px;text-decoration:none">Restore My Cart</a></p>
              </div>`,
              text: `You left items in your cart at ${t.name}. Restore your cart here: ${recoverUrl}`,
              purpose: 'WELCOME',
            });
            emailsQueued += 1;
          }
        }
        return { task: 'abandoned_checkouts', emailsQueued };
      }

      return { skipped: true };
    },
    { connection: valkeyQueue, concurrency: 1 },
  );

  // Register idempotent repeatable maintenance schedules
  void maintenanceQueue
    .add(
      'release-expired-reservations',
      { task: 'release_reservations' },
      {
        repeat: { every: 5 * 60 * 1000 },
        jobId: 'repeat-release-expired-reservations',
        removeOnComplete: 5,
        removeOnFail: 10,
      },
    )
    .catch((err) => console.warn('[worker:maintenance] Failed to schedule reservations:', err));

  void maintenanceQueue
    .add(
      'abandoned-checkout-recovery',
      { task: 'abandoned_checkouts' },
      {
        repeat: { every: 15 * 60 * 1000 },
        jobId: 'repeat-abandoned-checkout-recovery',
        removeOnComplete: 5,
        removeOnFail: 10,
      },
    )
    .catch((err) => console.warn('[worker:maintenance] Failed to schedule recovery:', err));

  emailWorker.on('completed', (job) => {
    console.log(`[worker:transactional-email] completed ${job.id}`);
  });
  emailWorker.on('failed', (job, err) => {
    console.error(`[worker:transactional-email] failed ${job?.id}:`, err.message);
  });

  provisioningWorker.on('completed', (job) => {
    console.log(`[worker:store-provisioning] completed ${job.id}`);
  });
  provisioningWorker.on('failed', (job, err) => {
    console.error(`[worker:store-provisioning] failed ${job?.id}:`, err.message);
  });

  maintenanceWorker.on('failed', (job, err) => {
    console.error(`[worker:commerce-maintenance] failed ${job?.id}:`, err.message);
  });

  console.log(
    `[worker] Listening on queues: transactional-email, store-provisioning, commerce-maintenance (domain=*.${STOREFRONT_ROOT_DOMAIN}, TLS=${VALKEY_QUEUE_URL.startsWith('rediss://')}, Meilisearch=${Boolean(MEILISEARCH_URL)})`,
  );

  return {
    async shutdown() {
      await Promise.allSettled([
        emailWorker.close(),
        provisioningWorker.close(),
        maintenanceWorker.close(),
        maintenanceQueue.close(),
        emailQueue.close(),
        valkeyQueue.quit(),
        appBundle.client.end({ timeout: 5 }),
        platformBundle.client.end({ timeout: 5 }),
      ]);
    },
  };
}
