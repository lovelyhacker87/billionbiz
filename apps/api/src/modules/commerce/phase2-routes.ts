import crypto from 'node:crypto';
import {
  checkoutSessions,
  inventoryReservations,
  orderItems,
  orders,
  organizationMembers,
  productVariants,
  products,
  returnRequests,
  shippingRates,
  shippingZones,
  storeProjects,
  tenants,
  webhookInbox,
} from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { and, desc, eq, lt, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { blueprintDb, platformDb } from '../../db.js';
import { calculateShippingQuotes } from '../../lib/gst-shipping.js';
import { dispatchNotificationChannels } from '../../lib/notification-dispatch.js';
import { generateGstInvoicePdf } from '../../lib/pdf-invoice.js';
import { requireMerchantAuth } from '../onboarding/v1-auth.routes.js';
import {
  dispatchStoreWebhooks,
  enqueueOrderEmail,
  getMerchantProviderCredentials,
} from './commerce-effects.js';

async function requireStoreAdmin(req: FastifyRequest, reply: FastifyReply, storeId: string) {
  const merchant = await requireMerchantAuth(req, reply);
  if (!merchant || reply.sent) return null;
  const [tenantRow] = await platformDb
    .select()
    .from(tenants)
    .where(eq(tenants.id, storeId))
    .limit(1);
  if (!tenantRow) {
    reply.status(404).send({ error: 'STORE_NOT_FOUND' });
    return null;
  }
  if (tenantRow.ownerUserId === merchant.id) return { merchant, tenant: tenantRow };
  const [m] = await withTenantContext(blueprintDb, storeId, async (tx) => {
    return tx
      .select()
      .from(organizationMembers)
      .where(
        and(eq(organizationMembers.userId, merchant.id), eq(organizationMembers.status, 'ACTIVE')),
      )
      .limit(1);
  });
  if (!m || !['OWNER', 'ADMIN', 'FULFILLMENT'].includes(m.role)) {
    reply.status(403).send({ error: 'FORBIDDEN' });
    return null;
  }
  return { merchant, tenant: tenantRow };
}

/** Releases expired 10-minute HELD inventory reservations safely inside RLS context. */
export async function releaseExpiredReservationsForTenant(tenantId: string): Promise<number> {
  return withTenantContext(blueprintDb, tenantId, async (tx) => {
    const expired = await tx
      .update(inventoryReservations)
      .set({ status: 'RELEASED' })
      .where(
        and(
          eq(inventoryReservations.status, 'HELD'),
          lt(inventoryReservations.expiresAt, new Date()),
        ),
      )
      .returning({ id: inventoryReservations.id });
    return expired.length;
  });
}

export async function registerPhase2Routes(app: FastifyInstance) {
  // ── 1. Async Per-Merchant Razorpay Webhook (idempotent) ───────────────────
  app.post('/v1/webhooks/merchant/:tenantId/razorpay', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const rawBody = JSON.stringify(req.body ?? {});
    const signature = String(req.headers['x-razorpay-signature'] ?? '');

    const prov = await getMerchantProviderCredentials(tenantId, 'razorpay');
    const webhookSecret = prov?.credentials.webhookSecret || prov?.credentials.keySecret;
    if (!webhookSecret) {
      return reply.status(400).send({ error: 'RAZORPAY_NOT_CONFIGURED' });
    }

    const expected = crypto.createHmac('sha256', webhookSecret).update(rawBody).digest('hex');
    if (
      !signature ||
      expected.length !== signature.length ||
      !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature))
    ) {
      return reply.status(401).send({ error: 'INVALID_WEBHOOK_SIGNATURE' });
    }

    const payload = (req.body ?? {}) as {
      event?: string;
      payload?: {
        payment?: { entity?: { id?: string; order_id?: string; amount?: number } };
        refund?: { entity?: { id?: string; payment_id?: string; amount?: number } };
      };
    };
    const eventType = payload.event ?? 'unknown';
    const paymentEntity = payload.payload?.payment?.entity;
    const refundEntity = payload.payload?.refund?.entity;
    const eventId =
      String(req.headers['x-razorpay-event-id'] ?? '') ||
      `${eventType}:${paymentEntity?.id ?? refundEntity?.id ?? crypto.randomUUID()}`;

    const [inserted] = await platformDb
      .insert(webhookInbox)
      .values({
        provider: 'merchant_razorpay',
        eventId,
        eventType,
        tenantId,
        rawPayload: rawBody,
        processingStatus: 'RECEIVED',
      })
      .onConflictDoNothing()
      .returning({ id: webhookInbox.id });

    if (!inserted) return reply.send({ received: true, duplicate: true });

    if (eventType === 'payment.captured' && paymentEntity?.order_id) {
      const updated = await withTenantContext(blueprintDb, tenantId, async (tx) => {
        const [ord] = await tx
          .select()
          .from(orders)
          .where(eq(orders.paymentOrderId, paymentEntity.order_id!))
          .limit(1);
        if (!ord || ord.paymentStatus === 'PAID') return null;

        const [paid] = await tx
          .update(orders)
          .set({
            status: 'CONFIRMED',
            paymentStatus: 'PAID',
            paymentRefId: paymentEntity.id ?? ord.paymentRefId,
            updatedAt: new Date(),
          })
          .where(eq(orders.id, ord.id))
          .returning();

        // Commit held soft reservations & deduct actual stock idempotently
        const heldRows = await tx
          .update(inventoryReservations)
          .set({ status: 'COMMITTED' })
          .where(
            and(
              eq(inventoryReservations.checkoutSessionId, ord.id),
              eq(inventoryReservations.status, 'HELD'),
            ),
          )
          .returning();
        for (const h of heldRows) {
          await tx
            .update(productVariants)
            .set({
              inventoryQty: sql`greatest(0, ${productVariants.inventoryQty} - ${h.quantity})`,
              updatedAt: new Date(),
            })
            .where(eq(productVariants.id, h.variantId));
        }
        return paid!;
      });

      if (updated) {
        void enqueueOrderEmail({
          to: updated.customerEmail,
          subject: `Payment confirmed for order ${updated.orderNumber}`,
          html: `<p>Your payment for order <strong>${updated.orderNumber}</strong> is confirmed.</p>`,
          text: `Payment confirmed for order ${updated.orderNumber}.`,
          idempotencyKey: `order-paid-${updated.id}`,
        });
        void dispatchNotificationChannels(tenantId, 'order.confirmed', {
          toEmail: updated.customerEmail,
          message: `Order ${updated.orderNumber} confirmed! Total: ${updated.currency} ${(updated.totalMinor / 100).toFixed(2)}`,
        });
        void dispatchStoreWebhooks(tenantId, 'order.paid', {
          orderId: updated.id,
          orderNumber: updated.orderNumber,
          paymentRefId: paymentEntity.id,
        });
      }
    } else if (eventType === 'payment.failed' && paymentEntity?.order_id) {
      await withTenantContext(blueprintDb, tenantId, async (tx) => {
        await tx
          .update(orders)
          .set({ paymentStatus: 'FAILED', updatedAt: new Date() })
          .where(
            and(
              eq(orders.paymentOrderId, paymentEntity.order_id!),
              eq(orders.paymentStatus, 'PENDING_PAYMENT'),
            ),
          );
      });
    } else if (eventType === 'refund.processed' && refundEntity?.payment_id) {
      await withTenantContext(blueprintDb, tenantId, async (tx) => {
        const [ord] = await tx
          .select()
          .from(orders)
          .where(eq(orders.paymentRefId, refundEntity.payment_id!))
          .limit(1);
        if (!ord) return;
        const refunded = (ord.refundedMinor ?? 0) + (refundEntity.amount ?? 0);
        await tx
          .update(orders)
          .set({
            refundedMinor: refunded,
            paymentStatus: refunded >= ord.totalMinor ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
            updatedAt: new Date(),
          })
          .where(eq(orders.id, ord.id));
      });
    }

    return reply.send({ received: true });
  });

  // ── 2. Async Per-Merchant Stripe Webhook (idempotent) ─────────────────────
  app.post('/v1/webhooks/merchant/:tenantId/stripe', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const rawBody = JSON.stringify(req.body ?? {});
    const sigHeader = String(req.headers['stripe-signature'] ?? '');

    const prov = await getMerchantProviderCredentials(tenantId, 'stripe');
    const webhookSecret = prov?.credentials.webhookSecret;
    if (!webhookSecret) {
      return reply.status(400).send({ error: 'STRIPE_WEBHOOK_NOT_CONFIGURED' });
    }

    const parts = Object.fromEntries(sigHeader.split(',').map((kv) => kv.split('=')));
    const timestamp = parts.t ?? '';
    const v1 = parts.v1 ?? '';
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(`${timestamp}.${rawBody}`)
      .digest('hex');

    if (
      !v1 ||
      expected.length !== v1.length ||
      !crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(v1))
    ) {
      return reply.status(401).send({ error: 'INVALID_STRIPE_SIGNATURE' });
    }

    const payload = (req.body ?? {}) as {
      id?: string;
      type?: string;
      data?: { object?: { id?: string; payment_intent?: string; amount_refunded?: number } };
    };
    const eventId = payload.id ?? crypto.randomUUID();
    const [inserted] = await platformDb
      .insert(webhookInbox)
      .values({
        provider: 'merchant_stripe',
        eventId,
        eventType: payload.type ?? 'unknown',
        tenantId,
        rawPayload: rawBody,
        processingStatus: 'RECEIVED',
      })
      .onConflictDoNothing()
      .returning({ id: webhookInbox.id });

    if (!inserted) return reply.send({ received: true, duplicate: true });

    const obj = payload.data?.object;
    if (payload.type === 'checkout.session.completed' && obj?.id) {
      const updated = await withTenantContext(blueprintDb, tenantId, async (tx) => {
        const [ord] = await tx
          .select()
          .from(orders)
          .where(eq(orders.paymentOrderId, obj.id!))
          .limit(1);
        if (!ord || ord.paymentStatus === 'PAID') return null;
        const [paid] = await tx
          .update(orders)
          .set({
            status: 'CONFIRMED',
            paymentStatus: 'PAID',
            paymentRefId: obj.payment_intent ?? obj.id,
            updatedAt: new Date(),
          })
          .where(eq(orders.id, ord.id))
          .returning();
        const heldRows = await tx
          .update(inventoryReservations)
          .set({ status: 'COMMITTED' })
          .where(
            and(
              eq(inventoryReservations.checkoutSessionId, ord.id),
              eq(inventoryReservations.status, 'HELD'),
            ),
          )
          .returning();
        for (const h of heldRows) {
          await tx
            .update(productVariants)
            .set({
              inventoryQty: sql`greatest(0, ${productVariants.inventoryQty} - ${h.quantity})`,
              updatedAt: new Date(),
            })
            .where(eq(productVariants.id, h.variantId));
        }
        return paid!;
      });
      if (updated) {
        void enqueueOrderEmail({
          to: updated.customerEmail,
          subject: `Payment confirmed for order ${updated.orderNumber}`,
          html: `<p>Your payment for order <strong>${updated.orderNumber}</strong> is confirmed.</p>`,
          text: `Payment confirmed for order ${updated.orderNumber}.`,
          idempotencyKey: `order-paid-${updated.id}`,
        });
      }
    } else if (payload.type === 'charge.refunded' && obj?.payment_intent) {
      await withTenantContext(blueprintDb, tenantId, async (tx) => {
        const [ord] = await tx
          .select()
          .from(orders)
          .where(eq(orders.paymentRefId, obj.payment_intent!))
          .limit(1);
        if (!ord) return;
        const refunded = obj.amount_refunded ?? ord.totalMinor;
        await tx
          .update(orders)
          .set({
            refundedMinor: refunded,
            paymentStatus: refunded >= ord.totalMinor ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
            updatedAt: new Date(),
          })
          .where(eq(orders.id, ord.id));
      });
    }

    return reply.send({ received: true });
  });

  // ── 3. Shipping Zones & Rates + Live Quotes ───────────────────────────────
  app.post('/v1/storefront/:tenantId/shipping/quote', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const body = z
      .object({
        country: z.string().default('IN'),
        state: z.string().default(''),
        postalCode: z.string().optional(),
        subtotalMinor: z.number().int().nonnegative().default(0),
        weightGrams: z.number().int().nonnegative().default(500),
      })
      .parse(req.body);
    const quotes = await calculateShippingQuotes({ tenantId, ...body });
    return reply.send({ quotes });
  });

  app.get('/v1/stores/:storeId/shipping/zones', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAdmin(req, reply, storeId);
    if (!access) return;
    const data = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const zones = await tx.select().from(shippingZones);
      const rates = await tx.select().from(shippingRates);
      return zones.map((zRow) => ({
        ...zRow,
        rates: rates.filter((r) => r.zoneId === zRow.id),
      }));
    });
    return reply.send({ zones: data });
  });

  app.post('/v1/stores/:storeId/shipping/zones', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAdmin(req, reply, storeId);
    if (!access) return;
    const body = z
      .object({
        name: z.string().min(1).max(120),
        countries: z.array(z.string().length(2)).default(['IN']),
        states: z.array(z.string()).default([]),
      })
      .parse(req.body);
    const [zone] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .insert(shippingZones)
        .values({
          tenantId: storeId,
          name: body.name,
          countriesJson: body.countries,
          statesJson: body.states,
        })
        .returning();
    });
    return reply.status(201).send({ zone });
  });

  app.post('/v1/stores/:storeId/shipping/rates', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAdmin(req, reply, storeId);
    if (!access) return;
    const body = z
      .object({
        zoneId: z.string().uuid(),
        name: z.string().min(1).max(120),
        type: z.enum(['FLAT', 'FREE_ABOVE', 'WEIGHT']).default('FLAT'),
        amountMinor: z.number().int().nonnegative().default(0),
        freeAboveMinor: z.number().int().nonnegative().nullable().optional(),
        minWeightGrams: z.number().int().nonnegative().nullable().optional(),
        maxWeightGrams: z.number().int().nonnegative().nullable().optional(),
        estimatedDays: z.string().default('3-5 business days'),
      })
      .parse(req.body);
    const [rate] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .insert(shippingRates)
        .values({ tenantId: storeId, ...body })
        .returning();
    });
    return reply.status(201).send({ rate });
  });

  app.delete('/v1/stores/:storeId/shipping/zones/:zoneId', async (req, reply) => {
    const { storeId, zoneId } = z
      .object({ storeId: z.string().uuid(), zoneId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreAdmin(req, reply, storeId);
    if (!access) return;
    await withTenantContext(blueprintDb, storeId, async (tx) => {
      await tx.delete(shippingZones).where(eq(shippingZones.id, zoneId));
    });
    return reply.send({ deleted: true });
  });

  // ── 4. Abandoned Checkout Sessions & 1-Click Recovery ─────────────────────
  app.post('/v1/storefront/:tenantId/checkout/session', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const body = z
      .object({
        email: z.string().email().optional(),
        phone: z.string().optional(),
        cartSnapshot: z.array(
          z.object({
            variantId: z.string().uuid(),
            quantity: z.number().int().min(1),
            title: z.string().optional(),
            priceMinor: z.number().int().optional(),
          }),
        ),
        shippingAddress: z.record(z.string(), z.unknown()).optional(),
      })
      .parse(req.body);

    const token = crypto.randomBytes(20).toString('hex');
    const [session] = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      return tx
        .insert(checkoutSessions)
        .values({
          tenantId,
          email: body.email ?? null,
          phone: body.phone ?? null,
          cartSnapshotJson: body.cartSnapshot,
          shippingAddressJson: body.shippingAddress ?? null,
          recoveryToken: token,
          status: 'OPEN',
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        })
        .returning();
    });
    return reply.status(201).send({ sessionId: session!.id, recoveryToken: token });
  });

  app.get('/v1/storefront/:tenantId/checkout/recover/:token', async (req, reply) => {
    const { tenantId, token } = z
      .object({ tenantId: z.string().uuid(), token: z.string().min(8) })
      .parse(req.params);
    const [found] = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      return tx
        .select()
        .from(checkoutSessions)
        .where(eq(checkoutSessions.recoveryToken, token))
        .limit(1);
    });
    if (!found || found.status === 'COMPLETED') {
      return reply.status(404).send({ error: 'CHECKOUT_SESSION_NOT_FOUND' });
    }
    return reply.send({
      email: found.email,
      phone: found.phone,
      cartSnapshot: found.cartSnapshotJson,
      shippingAddress: found.shippingAddressJson,
    });
  });

  // ── 5. Refunds (Razorpay/Stripe API + optional restock + email) ───────────
  app.post('/v1/stores/:storeId/orders/:orderId/refund', async (req, reply) => {
    const { storeId, orderId } = z
      .object({ storeId: z.string().uuid(), orderId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreAdmin(req, reply, storeId);
    if (!access) return;

    const body = z
      .object({
        amountMinor: z.number().int().positive().optional(),
        reason: z.string().max(300).default('Customer requested refund'),
        restock: z.boolean().default(false),
      })
      .parse(req.body ?? {});

    const found = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [ord] = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (!ord) return null;
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      return { ord, items };
    });
    if (!found) return reply.status(404).send({ error: 'ORDER_NOT_FOUND' });

    const remaining = Math.max(0, found.ord.totalMinor - (found.ord.refundedMinor ?? 0));
    const refundAmount = Math.min(body.amountMinor ?? remaining, remaining);
    if (refundAmount <= 0) {
      return reply.status(400).send({ error: 'ALREADY_REFUNDED' });
    }

    let gatewayRefundId: string | null = null;
    if (found.ord.paymentProvider === 'razorpay' && found.ord.paymentRefId) {
      const prov = await getMerchantProviderCredentials(storeId, 'razorpay');
      if (prov?.credentials.keyId && prov.credentials.keySecret) {
        const auth = Buffer.from(
          `${prov.credentials.keyId}:${prov.credentials.keySecret}`,
        ).toString('base64');
        const res = await fetch(
          `https://api.razorpay.com/v1/payments/${encodeURIComponent(found.ord.paymentRefId)}/refund`,
          {
            method: 'POST',
            headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
            body: JSON.stringify({ amount: refundAmount, notes: { reason: body.reason } }),
          },
        );
        if (!res.ok) {
          return reply.status(502).send({ error: 'RAZORPAY_REFUND_FAILED' });
        }
        const j = (await res.json()) as { id?: string };
        gatewayRefundId = j.id ?? null;
      }
    } else if (found.ord.paymentProvider === 'stripe' && found.ord.paymentRefId) {
      const prov = await getMerchantProviderCredentials(storeId, 'stripe');
      if (prov?.credentials.secretKey) {
        const form = new URLSearchParams({
          payment_intent: found.ord.paymentRefId,
          amount: String(refundAmount),
        });
        const res = await fetch('https://api.stripe.com/v1/refunds', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${prov.credentials.secretKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        });
        if (!res.ok) {
          return reply.status(502).send({ error: 'STRIPE_REFUND_FAILED' });
        }
        const j = (await res.json()) as { id?: string };
        gatewayRefundId = j.id ?? null;
      }
    }

    const newTotalRefunded = (found.ord.refundedMinor ?? 0) + refundAmount;
    const isFull = newTotalRefunded >= found.ord.totalMinor;

    const [updated] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      if (body.restock) {
        for (const item of found.items) {
          if (item.variantId) {
            await tx
              .update(productVariants)
              .set({ inventoryQty: sql`${productVariants.inventoryQty} + ${item.quantity}` })
              .where(eq(productVariants.id, item.variantId));
          }
        }
      }
      return tx
        .update(orders)
        .set({
          refundedMinor: newTotalRefunded,
          paymentStatus: isFull ? 'REFUNDED' : 'PARTIALLY_REFUNDED',
          status: isFull ? 'REFUNDED' : found.ord.status,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId))
        .returning();
    });

    void enqueueOrderEmail({
      to: found.ord.customerEmail,
      subject: `Refund issued for order ${found.ord.orderNumber}`,
      html: `<p>A refund of <strong>${found.ord.currency} ${(refundAmount / 100).toFixed(2)}</strong> has been initiated for order <strong>${found.ord.orderNumber}</strong>. It typically arrives in 5–7 business days.</p>`,
      text: `Refund of ${found.ord.currency} ${(refundAmount / 100).toFixed(2)} initiated for order ${found.ord.orderNumber}.`,
    });

    return reply.send({ refunded: true, refundAmount, gatewayRefundId, order: updated });
  });

  // ── 6. GST Tax Invoice PDF (Admin + Buyer) ────────────────────────────────
  const serveInvoicePdf = async (
    tenantId: string,
    orderWhere: 'id' | 'number',
    value: string,
    reply: FastifyReply,
  ) => {
    const [tenant] = await platformDb
      .select()
      .from(tenants)
      .where(eq(tenants.id, tenantId))
      .limit(1);
    if (!tenant) return reply.status(404).send({ error: 'STORE_NOT_FOUND' });

    const found = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      const [ord] = await tx
        .select()
        .from(orders)
        .where(orderWhere === 'id' ? eq(orders.id, value) : eq(orders.orderNumber, value))
        .limit(1);
      if (!ord) return null;
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, ord.id));
      const [proj] = await tx
        .select({ taxConfigJson: storeProjects.taxConfigJson })
        .from(storeProjects)
        .limit(1);
      const prodIds = items.map((i) => i.productId).filter(Boolean) as string[];
      const hsnMap = new Map<string, string | null>();
      for (const pid of prodIds) {
        const [p] = await tx
          .select({ id: products.id, hsnCode: products.hsnCode })
          .from(products)
          .where(eq(products.id, pid))
          .limit(1);
        if (p) hsnMap.set(p.id, p.hsnCode);
      }
      return { ord, items, taxConfig: proj?.taxConfigJson, hsnMap };
    });
    if (!found) return reply.status(404).send({ error: 'ORDER_NOT_FOUND' });

    const addr = (found.ord.shippingAddressJson ?? {}) as Record<string, unknown>;
    const pdf = generateGstInvoicePdf({
      storeName: tenant.name,
      gstin: found.taxConfig?.gstin,
      originState: found.taxConfig?.originState,
      orderNumber: found.ord.orderNumber,
      orderDate: found.ord.createdAt,
      currency: found.ord.currency,
      customerName: String(addr.name ?? 'Customer'),
      customerEmail: found.ord.customerEmail,
      shippingAddress: addr,
      items: found.items.map((i) => ({
        title: i.title,
        variantTitle: i.variantTitle,
        hsnCode: i.productId ? (found.hsnMap.get(i.productId) ?? null) : null,
        quantity: i.quantity,
        unitPriceMinor: i.unitPriceMinor,
        lineTotalMinor: i.lineTotalMinor,
      })),
      subtotalMinor: found.ord.subtotalMinor,
      discountMinor: found.ord.discountMinor,
      shippingMinor: found.ord.shippingMinor,
      cgstMinor: found.ord.cgstMinor,
      sgstMinor: found.ord.sgstMinor,
      igstMinor: found.ord.igstMinor,
      taxMinor: found.ord.taxMinor,
      taxInclusive: found.ord.taxInclusive,
      totalMinor: found.ord.totalMinor,
    });

    return reply
      .header('Content-Type', 'application/pdf')
      .header('Content-Disposition', `inline; filename="invoice-${found.ord.orderNumber}.pdf"`)
      .send(pdf);
  };

  app.get('/v1/stores/:storeId/orders/:orderId/invoice.pdf', async (req, reply) => {
    const { storeId, orderId } = z
      .object({ storeId: z.string().uuid(), orderId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreAdmin(req, reply, storeId);
    if (!access) return;
    return serveInvoicePdf(storeId, 'id', orderId, reply);
  });

  app.get('/v1/storefront/:tenantId/orders/:orderNumber/invoice.pdf', async (req, reply) => {
    const { tenantId, orderNumber } = z
      .object({ tenantId: z.string().uuid(), orderNumber: z.string().min(3) })
      .parse(req.params);
    return serveInvoicePdf(tenantId, 'number', decodeURIComponent(orderNumber), reply);
  });

  // ── 7. Returns / RMA Workflow ─────────────────────────────────────────────
  app.post('/v1/storefront/:tenantId/orders/:orderNumber/returns', async (req, reply) => {
    const { tenantId, orderNumber } = z
      .object({ tenantId: z.string().uuid(), orderNumber: z.string().min(3) })
      .parse(req.params);
    const body = z
      .object({
        customerEmail: z.string().email(),
        reason: z.string().min(5).max(500),
      })
      .parse(req.body);

    const created = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      const [ord] = await tx
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.orderNumber, decodeURIComponent(orderNumber)),
            eq(orders.customerEmail, body.customerEmail.toLowerCase()),
          ),
        )
        .limit(1);
      if (!ord) return null;
      const [rr] = await tx
        .insert(returnRequests)
        .values({
          tenantId,
          orderId: ord.id,
          orderNumber: ord.orderNumber,
          customerEmail: body.customerEmail.toLowerCase(),
          reason: body.reason,
          status: 'REQUESTED',
        })
        .returning();
      return rr!;
    });

    if (!created) return reply.status(404).send({ error: 'ORDER_NOT_FOUND' });
    return reply.status(201).send({ returnRequest: created });
  });

  app.get('/v1/stores/:storeId/returns', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAdmin(req, reply, storeId);
    if (!access) return;
    const rows = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx.select().from(returnRequests).orderBy(desc(returnRequests.createdAt));
    });
    return reply.send({ returns: rows });
  });

  app.patch('/v1/stores/:storeId/returns/:returnId', async (req, reply) => {
    const { storeId, returnId } = z
      .object({ storeId: z.string().uuid(), returnId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreAdmin(req, reply, storeId);
    if (!access) return;
    const body = z
      .object({
        status: z.enum(['APPROVED', 'REJECTED', 'REFUNDED']),
        resolutionNote: z.string().max(400).optional(),
        refundAmountMinor: z.number().int().nonnegative().optional(),
      })
      .parse(req.body);
    const [updated] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .update(returnRequests)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(returnRequests.id, returnId))
        .returning();
    });
    if (!updated) return reply.status(404).send({ error: 'RETURN_NOT_FOUND' });
    return reply.send({ returnRequest: updated });
  });
}
