import { sendEmailViaResend } from '@billionbiz/core';
import { createPostgresDb } from '@billionbiz/db';
import { Queue, Worker } from 'bullmq';
import { Redis } from 'ioredis';
import {
  type WelcomeEmailJobPayload,
  createStoreProvisioningWorker,
} from './queues/provision-store.worker.js';

export interface WorkerHandle {
  shutdown: () => Promise<void>;
}

/**
 * Starts the BullMQ transactional-email and store-provisioning workers.
 * Can run standalone (`apps/worker/dist/index.js`) or embedded inside `apps/api`
 * when `ENABLE_EMBEDDED_WORKER=true` (for Render Free single-service deployments).
 */
export function startWorkers(): WorkerHandle {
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

  console.log(
    `[worker] Listening on queues: transactional-email, store-provisioning (domain=*.${STOREFRONT_ROOT_DOMAIN}, TLS=${VALKEY_QUEUE_URL.startsWith('rediss://')}, Meilisearch=${Boolean(MEILISEARCH_URL)})`,
  );

  return {
    async shutdown() {
      await Promise.allSettled([
        emailWorker.close(),
        provisioningWorker.close(),
        emailQueue.close(),
        valkeyQueue.quit(),
        appBundle.client.end({ timeout: 5 }),
        platformBundle.client.end({ timeout: 5 }),
      ]);
    },
  };
}
