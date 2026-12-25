import crypto from 'node:crypto';
import { decryptCredentials } from '@billionbiz/core';
import {
  storePaymentProviders,
  webhookDeliveries,
  webhooks,
} from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { Queue } from 'bullmq';
import { and, eq } from 'drizzle-orm';
import { blueprintDb } from '../../db.js';
import { valkeyQueue } from '../../valkey.js';

export type MerchantProviderKey = 'razorpay' | 'stripe' | 'shiprocket' | 'cod';

const emailQueue = new Queue('transactional-email', { connection: valkeyQueue });

export interface DecryptedProvider {
  providerKey: MerchantProviderKey;
  environment: 'TEST' | 'LIVE';
  credentials: Record<string, string>;
}

/**
 * Loads and AES-256-GCM decrypts an individual merchant's active credentials
 * from `store_payment_providers` (prefers LIVE over TEST). Never logs plaintext.
 */
export async function getMerchantProviderCredentials(
  tenantId: string,
  providerKey: MerchantProviderKey,
): Promise<DecryptedProvider | null> {
  const row = await withTenantContext(blueprintDb, tenantId, async (tx) => {
    const rows = await tx
      .select()
      .from(storePaymentProviders)
      .where(
        and(
          eq(storePaymentProviders.providerKey, providerKey),
          eq(storePaymentProviders.status, 'ACTIVE'),
        ),
      );
    return rows.find((r) => r.environment === 'LIVE') ?? rows[0] ?? null;
  });

  if (!row) return null;
  const envName: 'TEST' | 'LIVE' = row.environment === 'LIVE' ? 'LIVE' : 'TEST';

  try {
    const raw = decryptCredentials(
      {
        ciphertext: row.ciphertext,
        iv: row.iv,
        tag: row.tag,
        keyVersion: row.keyVersion,
      },
      {
        organizationId: tenantId,
        storeId: tenantId,
        providerKey,
        environment: envName,
      },
    );
    const credentials: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (typeof v === 'string') credentials[k] = v.trim();
    }
    return { providerKey, environment: envName, credentials };
  } catch {
    return null;
  }
}

/** Lists which checkout methods are actively connected by this merchant (no secrets exposed). */
export async function listActivePaymentMethods(tenantId: string): Promise<{
  cod: boolean;
  razorpay: boolean;
  stripe: boolean;
}> {
  const rows = await withTenantContext(blueprintDb, tenantId, async (tx) => {
    return tx
      .select({
        providerKey: storePaymentProviders.providerKey,
        status: storePaymentProviders.status,
      })
      .from(storePaymentProviders)
      .where(eq(storePaymentProviders.status, 'ACTIVE'));
  });
  const active = new Set(rows.map((r) => r.providerKey));
  return {
    cod: true, // Always available unless explicitly disabled
    razorpay: active.has('razorpay'),
    stripe: active.has('stripe'),
  };
}

/** Enqueues a buyer transactional email via BullMQ -> Resend (non-fatal on queue hiccup). */
export async function enqueueOrderEmail(payload: {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey?: string;
}): Promise<void> {
  try {
    await emailQueue.add('order-email', payload, {
      jobId: payload.idempotencyKey,
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
      removeOnComplete: 100,
    });
  } catch {
    // Non-blocking: order persistence must never fail due to email queueing
  }
}

/**
 * Dispatches signed outbound merchant webhooks (`X-BillionBiz-Signature`) and records
 * every attempt in `webhook_deliveries`. Runs fire-and-forget with strict 5s timeout.
 */
export async function dispatchStoreWebhooks(
  tenantId: string,
  eventType: string,
  payload: Record<string, unknown>,
): Promise<void> {
  try {
    const hooks = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      return tx.select().from(webhooks).where(eq(webhooks.isActive, true));
    });

    const targets = hooks.filter(
      (h) => Array.isArray(h.eventsJson) && h.eventsJson.includes(eventType),
    );
    if (targets.length === 0) return;

    const bodyStr = JSON.stringify({
      event: eventType,
      tenantId,
      timestamp: new Date().toISOString(),
      data: payload,
    });

    await Promise.allSettled(
      targets.map(async (hook) => {
        let signature = '';
        try {
          const dec = decryptCredentials(
            {
              ciphertext: hook.secretCiphertext,
              iv: hook.secretIv,
              tag: hook.secretTag,
              keyVersion: 'v1',
            },
            {
              organizationId: tenantId,
              storeId: tenantId,
              providerKey: 'webhook',
              environment: 'LIVE',
            },
          );
          const secret = String(dec.secret ?? '');
          if (secret) {
            signature = crypto.createHmac('sha256', secret).update(bodyStr).digest('hex');
          }
        } catch {
          // Send unsigned fallback only if decryption fails? Skip for safety.
        }

        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 5000);
        let statusCode: number | null = null;
        let status: 'DELIVERED' | 'FAILED' = 'FAILED';
        let lastError: string | null = null;

        try {
          const res = await fetch(hook.url, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-BillionBiz-Event': eventType,
              ...(signature ? { 'X-BillionBiz-Signature': `sha256=${signature}` } : {}),
            },
            body: bodyStr,
            signal: ctrl.signal,
          });
          statusCode = res.status;
          status = res.ok ? 'DELIVERED' : 'FAILED';
          if (!res.ok) lastError = `HTTP ${res.status}`;
        } catch (err) {
          lastError = err instanceof Error ? err.message : 'Network error';
        } finally {
          clearTimeout(timer);
        }

        await withTenantContext(blueprintDb, tenantId, async (tx) => {
          await tx.insert(webhookDeliveries).values({
            tenantId,
            webhookId: hook.id,
            eventType,
            payloadJson: payload,
            statusCode,
            status,
            attempts: 1,
            lastError,
            deliveredAt: status === 'DELIVERED' ? new Date() : null,
          });
        });
      }),
    );
  } catch {
    // Non-fatal
  }
}

export interface ShiprocketShipmentResult {
  shiprocketOrderId: string;
  shipmentId: string;
  awbCode: string;
  courierName: string;
  trackingUrl: string;
}

/** Authenticates with the merchant's own Shiprocket account and creates an adhoc order. */
export async function createShiprocketShipment(params: {
  email: string;
  password: string;
  orderNumber: string;
  orderDate: Date;
  customerEmail: string;
  shippingAddress: Record<string, unknown>;
  items: Array<{ title: string; sku: string | null; quantity: number; unitPriceMinor: number }>;
  subtotalMinor: number;
  paymentMethod: 'COD' | 'Prepaid';
}): Promise<ShiprocketShipmentResult> {
  const authRes = await fetch('https://apiv2.shiprocket.in/v1/external/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: params.email, password: params.password }),
  });
  if (!authRes.ok) {
    throw new Error(`Shiprocket authentication failed (HTTP ${authRes.status})`);
  }
  const authJson = (await authRes.json()) as { token?: string };
  if (!authJson.token) {
    throw new Error('Shiprocket authentication returned no token');
  }

  const addr = params.shippingAddress;
  const fullName = String(addr.name ?? 'Customer').trim();
  const [firstName, ...rest] = fullName.split(/\s+/);
  const lastName = rest.join(' ') || '-';

  const createRes = await fetch('https://apiv2.shiprocket.in/v1/external/orders/create/adhoc', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${authJson.token}`,
    },
    body: JSON.stringify({
      order_id: params.orderNumber,
      order_date: params.orderDate.toISOString().slice(0, 16).replace('T', ' '),
      pickup_location: 'Primary',
      billing_customer_name: firstName,
      billing_last_name: lastName,
      billing_address: String(addr.line1 ?? ''),
      billing_city: String(addr.city ?? ''),
      billing_pincode: String(addr.postalCode ?? ''),
      billing_state: String(addr.state ?? ''),
      billing_country: String(addr.country ?? 'India'),
      billing_email: params.customerEmail,
      billing_phone:
        String(addr.phone ?? '9999999999')
          .replace(/\D/g, '')
          .slice(-10) || '9999999999',
      shipping_is_billing: true,
      order_items: params.items.map((item, idx) => ({
        name: item.title,
        sku: item.sku || `SKU-${idx + 1}`,
        units: item.quantity,
        selling_price: Math.max(1, item.unitPriceMinor / 100),
      })),
      payment_method: params.paymentMethod,
      sub_total: Math.max(1, params.subtotalMinor / 100),
      length: 10,
      breadth: 10,
      height: 10,
      weight: 0.5,
    }),
  });

  const data = (await createRes.json()) as {
    order_id?: number | string;
    shipment_id?: number | string;
    awb_code?: string;
    courier_name?: string;
    message?: string;
  };
  if (!createRes.ok || !data.shipment_id) {
    throw new Error(data.message || `Shiprocket order creation failed (HTTP ${createRes.status})`);
  }

  const awb = data.awb_code || String(data.shipment_id);
  return {
    shiprocketOrderId: String(data.order_id ?? ''),
    shipmentId: String(data.shipment_id),
    awbCode: awb,
    courierName: data.courier_name || 'Shiprocket',
    trackingUrl: data.awb_code
      ? `https://shiprocket.co/tracking/${encodeURIComponent(data.awb_code)}`
      : `https://shiprocket.co/tracking/order/${encodeURIComponent(params.orderNumber)}`,
  };
}
