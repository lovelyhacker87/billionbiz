import { sendEmailViaResend } from '@billionbiz/core';
import type { StarterTemplateId } from '@billionbiz/theme-sdk';
import { Queue } from 'bullmq';
import { env } from './env.js';
import { valkeyQueue } from './valkey.js';

export interface ProvisionStoreProjectJob {
  jobId: string;
  tenantId: string;
  ownerUserId: string;
  ownerEmail: string;
  storeName: string;
  slug: string;
  currency: string;
  templateId: StarterTemplateId;
}

export interface TransactionalEmailJob {
  to: string;
  subject: string;
  html: string;
  text: string;
  purpose: 'EMAIL_VERIFICATION' | 'LOGIN_OTP' | 'PASSWORD_RESET' | 'WELCOME' | 'ORDER_CONFIRMATION';
  idempotencyKey?: string;
}

export const storeProvisioningQueue = new Queue<ProvisionStoreProjectJob>('store-provisioning', {
  connection: valkeyQueue,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 500,
    removeOnFail: 200,
  },
});

export const transactionalEmailQueue = new Queue<TransactionalEmailJob>('transactional-email', {
  connection: valkeyQueue,
  defaultJobOptions: {
    attempts: 5,
    backoff: { type: 'exponential', delay: 1500 },
    removeOnComplete: 500,
    removeOnFail: 200,
  },
});

export async function enqueueOtpEmail(input: {
  to: string;
  code: string;
  purpose: 'EMAIL_VERIFICATION' | 'LOGIN_OTP' | 'PASSWORD_RESET';
  storeName?: string;
}): Promise<{ queued: boolean }> {
  const brand = input.storeName ?? 'BillionBiz';
  const subjectMap = {
    EMAIL_VERIFICATION: `Verify your ${brand} email (${input.code})`,
    LOGIN_OTP: `Your ${brand} login code (${input.code})`,
    PASSWORD_RESET: `Reset your ${brand} password (${input.code})`,
  };
  const subject = subjectMap[input.purpose];
  const html = `<div style="font-family:Inter,system-ui,sans-serif;padding:24px;color:#0f172a;background:#f8fafc">
    <div style="max-width:440px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;padding:28px">
      <h2 style="margin:0 0 8px;font-size:20px;color:#074653">${brand}</h2>
      <p style="margin:0 0 18px;font-size:14px;color:#475569">Use this 6-digit verification code to continue. It expires in 10 minutes.</p>
      <div style="font-size:32px;font-weight:700;letter-spacing:10px;padding:16px 20px;background:#f5f5ee;border:1px solid #d9ddda;border-radius:10px;text-align:center;color:#202019">${input.code}</div>
      <p style="margin:18px 0 0;font-size:12px;color:#64748b">If you did not request this code, you can safely ignore this email.</p>
    </div>
  </div>`;
  const text = `${brand} verification code: ${input.code}. Expires in 10 minutes.`;

  try {
    await transactionalEmailQueue.add(
      `otp-${input.purpose.toLowerCase()}`,
      { to: input.to, subject, html, text, purpose: input.purpose },
      { priority: 1 },
    );
    return { queued: true };
  } catch {
    await sendEmailViaResend(
      { to: input.to, subject, html, text },
      {
        apiKey: env.RESEND_API_KEY,
        from: env.EMAIL_FROM,
        smtpHost: env.SMTP_HOST || undefined,
        smtpPort: env.SMTP_PORT,
      },
    );
    return { queued: false };
  }
}

// Keep alias export for any legacy callers during transition
export async function enqueueStoreProvisioning(_job?: unknown): Promise<{ queued: boolean }> {
  return { queued: false };
}
