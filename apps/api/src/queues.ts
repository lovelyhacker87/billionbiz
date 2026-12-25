import { type ProvisionStoreJob, QueueNames, type SendOtpEmailJob } from '@billionbiz/contracts';
import { sendEmailViaResend } from '@billionbiz/core';
import { Queue } from 'bullmq';
import { Redis } from 'ioredis';
import { env } from './env.js';

let redisConn: Redis | null = null;
let emailQueue: Queue<SendOtpEmailJob> | null = null;
let provisioningQueue: Queue<ProvisionStoreJob> | null = null;

function getRedis(): Redis | null {
  if (!process.env.VALKEY_URL && env.NODE_ENV !== 'production') {
    return null;
  }
  if (!redisConn) {
    redisConn = new Redis(env.VALKEY_URL, {
      maxRetriesPerRequest: 1,
      connectTimeout: 1500,
      enableReadyCheck: false,
      lazyConnect: true,
    });
    redisConn.on('error', () => {
      // Handled gracefully by callers falling back when Valkey is offline locally
    });
  }
  return redisConn;
}

export async function enqueueOtpEmail(job: SendOtpEmailJob): Promise<{ queued: boolean }> {
  const conn = getRedis();
  if (conn) {
    try {
      if (!emailQueue) {
        emailQueue = new Queue<SendOtpEmailJob>(QueueNames.EMAIL, { connection: conn });
      }
      await emailQueue.add(`otp-${job.purpose}`, job, {
        attempts: 3,
        backoff: { type: 'exponential', delay: 1000 },
        removeOnComplete: 500,
      });
      return { queued: true };
    } catch {
      // Fallback to direct Resend dispatch if Valkey isn't reachable yet
    }
  }

  const brand = job.storeName ?? 'BillionBiz';
  const subjectMap: Record<SendOtpEmailJob['purpose'], string> = {
    EMAIL_VERIFICATION: `Verify your ${brand} email (${job.code})`,
    LOGIN_OTP: `Your ${brand} sign-in code (${job.code})`,
    PASSWORD_RESET: `Reset your ${brand} password (${job.code})`,
  };
  await sendEmailViaResend({
    to: job.to,
    subject: subjectMap[job.purpose],
    html: `<div style="font-family:Inter,system-ui,sans-serif;padding:24px;color:#0f172a">
      <h2 style="margin:0 0 8px">${brand}</h2>
      <p style="margin:0 0 16px;color:#475569">Use this 6-digit code to continue. It expires in 10 minutes.</p>
      <div style="font-size:32px;font-weight:700;letter-spacing:8px;padding:16px 20px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;display:inline-block">${job.code}</div>
    </div>`,
    text: `${brand} verification code: ${job.code}. Expires in 10 minutes.`,
  });

  if (env.NODE_ENV !== 'production' && !env.RESEND_API_KEY) {
    console.info(`[DEV OTP] ${job.to} (${job.purpose}): ${job.code}`);
  }
  return { queued: false };
}

export async function enqueueStoreProvisioning(
  job: ProvisionStoreJob,
): Promise<{ queued: boolean }> {
  const conn = getRedis();
  if (conn) {
    try {
      if (!provisioningQueue) {
        provisioningQueue = new Queue<ProvisionStoreJob>(QueueNames.STORE_PROVISIONING, {
          connection: conn,
        });
      }
      await provisioningQueue.add('provision-store', job, {
        jobId: `prov-${job.storeId}`, // Idempotent BullMQ job ID
        attempts: 3,
        backoff: { type: 'exponential', delay: 2000 },
        removeOnComplete: 500,
      });
      return { queued: true };
    } catch {
      // Caller runs in-process provisioning fallback if Valkey is unavailable
    }
  }
  return { queued: false };
}
