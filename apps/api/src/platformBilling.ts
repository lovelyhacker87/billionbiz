import crypto from 'node:crypto';
import { env, isPlatformRazorpayConfigured } from './env.js';

/**
 * BillionBiz Platform SaaS Billing (Razorpay).
 *
 * STRICT SEPARATION: This module uses ONLY BillionBiz's own platform Razorpay
 * credentials to bill merchants for BillionBiz subscriptions (Starter/Growth/Scale).
 * Individual merchant store payments use each store's encrypted vault inside
 * the `integration_connections` PostgreSQL table.
 */

export interface PlatformOrderResult {
  bypassed: boolean;
  providerOrderId: string | null;
  keyId: string | null;
  amountMinor: number;
  currency: string;
}

export async function createPlatformSaasOrder(params: {
  subscriptionId: string;
  amountMinor: number;
  currency: 'INR' | 'USD';
}): Promise<PlatformOrderResult> {
  // Automatically bypass checkout whenever plan is free OR platform Razorpay isn't configured
  if (params.amountMinor <= 0 || !isPlatformRazorpayConfigured) {
    return {
      bypassed: true,
      providerOrderId: null,
      keyId: null,
      amountMinor: params.amountMinor,
      currency: params.currency,
    };
  }

  const credentials = Buffer.from(
    `${env.PLATFORM_RAZORPAY_KEY_ID}:${env.PLATFORM_RAZORPAY_KEY_SECRET}`,
  ).toString('base64');

  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${credentials}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      amount: params.amountMinor,
      currency: params.currency,
      receipt: params.subscriptionId.slice(0, 40),
      notes: {
        purpose: 'BILLIONBIZ_SAAS_SUBSCRIPTION',
        subscriptionId: params.subscriptionId,
      },
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`Platform Razorpay order creation failed (${response.status}): ${text}`);
  }

  const order = (await response.json()) as { id: string };
  return {
    bypassed: false,
    providerOrderId: order.id,
    keyId: env.PLATFORM_RAZORPAY_KEY_ID,
    amountMinor: params.amountMinor,
    currency: params.currency,
  };
}

export function verifyPlatformRazorpaySignature(params: {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): boolean {
  if (!isPlatformRazorpayConfigured) return false;
  const expected = crypto
    .createHmac('sha256', env.PLATFORM_RAZORPAY_KEY_SECRET)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest('hex');
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(params.razorpaySignature, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
