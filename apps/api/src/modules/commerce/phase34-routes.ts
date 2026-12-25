import crypto from 'node:crypto';
import { encryptCredentials, maskCredential, slugifyStoreName } from '@billionbiz/core';
import {
  catalogImportJobs,
  notificationChannels,
  orders,
  organizationMembers,
  productReviews,
  productVariants,
  products,
  storeAnalyticsDaily,
  storeProjects,
  tenants,
  verificationOtps,
} from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { and, desc, eq, gte, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { blueprintDb, platformDb } from '../../db.js';
import { getShiprocketPincodeQuote } from '../../lib/gst-shipping.js';
import { requireMerchantAuth } from '../onboarding/v1-auth.routes.js';
import { enqueueOrderEmail } from './commerce-effects.js';

async function requireStoreEditor(req: FastifyRequest, reply: FastifyReply, storeId: string) {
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
  if (!m || !['OWNER', 'ADMIN', 'EDITOR'].includes(m.role)) {
    reply.status(403).send({ error: 'FORBIDDEN' });
    return null;
  }
  return { merchant, tenant: tenantRow };
}

function todayKey(): string {
  return new Date().toISOString().slice(0, 10);
}

export async function registerPhase34Routes(app: FastifyInstance) {
  // ══════════════════════════════════════════════════════════════════════════
  // PHASE 3: Analytics, Pixels/Tax Config, Bulk CSV Import/Export, Buyer OTP
  // ══════════════════════════════════════════════════════════════════════════

  app.post('/v1/storefront/:tenantId/events', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const body = z
      .object({
        event: z.enum(['page_view', 'view_product', 'add_to_cart', 'begin_checkout', 'purchase']),
        revenueMinor: z.number().int().nonnegative().optional(),
      })
      .parse(req.body);

    const dateKey = todayKey();
    await withTenantContext(blueprintDb, tenantId, async (tx) => {
      await tx
        .insert(storeAnalyticsDaily)
        .values({
          tenantId,
          dateKey,
          pageViews: body.event === 'page_view' ? 1 : 0,
          sessions: body.event === 'page_view' ? 1 : 0,
          viewProduct: body.event === 'view_product' ? 1 : 0,
          addToCart: body.event === 'add_to_cart' ? 1 : 0,
          beginCheckout: body.event === 'begin_checkout' ? 1 : 0,
          ordersPaid: body.event === 'purchase' ? 1 : 0,
          revenueMinor: body.event === 'purchase' ? (body.revenueMinor ?? 0) : 0,
        })
        .onConflictDoUpdate({
          target: [storeAnalyticsDaily.tenantId, storeAnalyticsDaily.dateKey],
          set: {
            pageViews:
              body.event === 'page_view'
                ? sql`${storeAnalyticsDaily.pageViews} + 1`
                : storeAnalyticsDaily.pageViews,
            viewProduct:
              body.event === 'view_product'
                ? sql`${storeAnalyticsDaily.viewProduct} + 1`
                : storeAnalyticsDaily.viewProduct,
            addToCart:
              body.event === 'add_to_cart'
                ? sql`${storeAnalyticsDaily.addToCart} + 1`
                : storeAnalyticsDaily.addToCart,
            beginCheckout:
              body.event === 'begin_checkout'
                ? sql`${storeAnalyticsDaily.beginCheckout} + 1`
                : storeAnalyticsDaily.beginCheckout,
            ordersPaid:
              body.event === 'purchase'
                ? sql`${storeAnalyticsDaily.ordersPaid} + 1`
                : storeAnalyticsDaily.ordersPaid,
            revenueMinor:
              body.event === 'purchase'
                ? sql`${storeAnalyticsDaily.revenueMinor} + ${body.revenueMinor ?? 0}`
                : storeAnalyticsDaily.revenueMinor,
            updatedAt: new Date(),
          },
        });
    });

    return reply.status(202).send({ ok: true });
  });

  app.get('/v1/stores/:storeId/analytics', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreEditor(req, reply, storeId);
    if (!access) return;

    const q = z
      .object({ days: z.coerce.number().int().min(1).max(365).default(30) })
      .parse(req.query);
    const since = new Date(Date.now() - q.days * 86400000);
    const sinceKey = since.toISOString().slice(0, 10);

    const data = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const daily = await tx
        .select()
        .from(storeAnalyticsDaily)
        .where(gte(storeAnalyticsDaily.dateKey, sinceKey))
        .orderBy(storeAnalyticsDaily.dateKey);

      const recentOrders = await tx.select().from(orders).where(gte(orders.createdAt, since));

      const revenueMinor = recentOrders
        .filter((o) => o.status !== 'CANCELLED')
        .reduce((s, o) => s + o.totalMinor, 0);
      const refundedMinor = recentOrders.reduce((s, o) => s + (o.refundedMinor ?? 0), 0);
      const totalOrders = recentOrders.filter((o) => o.status !== 'CANCELLED').length;

      const funnel = daily.reduce(
        (acc, d) => ({
          pageViews: acc.pageViews + d.pageViews,
          viewProduct: acc.viewProduct + d.viewProduct,
          addToCart: acc.addToCart + d.addToCart,
          beginCheckout: acc.beginCheckout + d.beginCheckout,
          ordersPaid: acc.ordersPaid + d.ordersPaid,
        }),
        { pageViews: 0, viewProduct: 0, addToCart: 0, beginCheckout: 0, ordersPaid: 0 },
      );

      return {
        days: q.days,
        kpis: {
          revenueMinor,
          totalOrders,
          aovMinor: totalOrders > 0 ? Math.round(revenueMinor / totalOrders) : 0,
          refundedMinor,
          refundRatePct:
            revenueMinor > 0 ? Number(((refundedMinor / revenueMinor) * 100).toFixed(2)) : 0,
          conversionRatePct:
            funnel.pageViews > 0 ? Number(((totalOrders / funnel.pageViews) * 100).toFixed(2)) : 0,
        },
        funnel,
        daily,
      };
    });

    return reply.send(data);
  });

  // Tax/GST, Tracking Pixels & COD RTO Shield Settings
  app.get('/v1/stores/:storeId/store-config', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreEditor(req, reply, storeId);
    if (!access) return;
    const [proj] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .select({
          taxConfigJson: storeProjects.taxConfigJson,
          trackingPixelsJson: storeProjects.trackingPixelsJson,
          checkoutSettingsJson: storeProjects.checkoutSettingsJson,
        })
        .from(storeProjects)
        .limit(1);
    });
    return reply.send(
      proj ?? {
        taxConfigJson: { taxInclusive: true, gstin: '', originState: '', defaultTaxRate: 18 },
        trackingPixelsJson: { metaPixelId: '', ga4MeasurementId: '', gtmContainerId: '' },
        checkoutSettingsJson: {
          codOtpEnabled: false,
          codOtpThresholdMinor: 200000,
          highRiskAutoFlag: true,
        },
      },
    );
  });

  app.patch('/v1/stores/:storeId/store-config', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreEditor(req, reply, storeId);
    if (!access) return;
    const body = z
      .object({
        taxConfigJson: z
          .object({
            taxInclusive: z.boolean(),
            gstin: z.string().max(20),
            originState: z.string().max(60),
            defaultTaxRate: z.number().int().min(0).max(28),
          })
          .optional(),
        trackingPixelsJson: z
          .object({
            metaPixelId: z.string().max(64),
            ga4MeasurementId: z.string().max(64),
            gtmContainerId: z.string().max(64),
          })
          .optional(),
        checkoutSettingsJson: z
          .object({
            codOtpEnabled: z.boolean(),
            codOtpThresholdMinor: z.number().int().nonnegative(),
            highRiskAutoFlag: z.boolean(),
          })
          .optional(),
      })
      .parse(req.body);

    const [updated] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .update(storeProjects)
        .set({ ...body, updatedAt: new Date() })
        .where(eq(storeProjects.tenantId, storeId))
        .returning({
          taxConfigJson: storeProjects.taxConfigJson,
          trackingPixelsJson: storeProjects.trackingPixelsJson,
          checkoutSettingsJson: storeProjects.checkoutSettingsJson,
        });
    });
    return reply.send({ saved: true, ...updated });
  });

  // Bulk CSV Product Export
  app.get('/v1/stores/:storeId/products/export.csv', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreEditor(req, reply, storeId);
    if (!access) return;

    const rows = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const prods = await tx.select().from(products);
      const vars = await tx.select().from(productVariants);
      return prods.flatMap((p) => {
        const pv = vars.filter((v) => v.productId === p.id);
        return pv.map((v) => [
          p.title,
          p.handle,
          p.status,
          p.hsnCode ?? '',
          String(p.taxRate ?? 18),
          v.title,
          v.sku ?? '',
          String(v.priceMinor / 100),
          String(v.inventoryQty),
        ]);
      });
    });

    const esc = (s: string) => `"${s.replace(/"/g, '""')}"`;
    const csv = [
      'Title,Handle,Status,HSN,TaxRate,Variant,SKU,Price,Stock',
      ...rows.map((r) => r.map(esc).join(',')),
    ].join('\n');

    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', 'attachment; filename="products-export.csv"')
      .send(csv);
  });

  // Bulk CSV Product Import (with row-level error report)
  app.post('/v1/stores/:storeId/products/import-csv', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreEditor(req, reply, storeId);
    if (!access) return;

    const { csvText } = z.object({ csvText: z.string().min(5).max(2_000_000) }).parse(req.body);
    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    const dataLines = lines.slice(1);
    const errors: Array<{ row: number; error: string }> = [];
    let processed = 0;

    await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [job] = await tx
        .insert(catalogImportJobs)
        .values({
          tenantId: storeId,
          direction: 'IMPORT',
          status: 'RUNNING',
          totalRows: dataLines.length,
        })
        .returning();

      for (let i = 0; i < dataLines.length; i += 1) {
        const raw = dataLines[i]!;
        const cols = raw.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
        const [title, handle, status, hsn, taxRate, variantTitle, sku, priceStr, stockStr] = cols;
        if (!title || !priceStr || Number.isNaN(Number(priceStr))) {
          errors.push({ row: i + 2, error: 'Missing valid Title or Price' });
          continue;
        }
        const priceMinor = Math.round(Number(priceStr) * 100);
        const stock = Math.max(0, Number.parseInt(stockStr || '0', 10) || 0);
        const cleanHandle = slugifyStoreName(handle || title) || `prod-${Date.now()}-${i}`;

        const [prod] = await tx
          .insert(products)
          .values({
            tenantId: storeId,
            title,
            handle: cleanHandle,
            status: status === 'DRAFT' ? 'DRAFT' : 'ACTIVE',
            hsnCode: hsn || null,
            taxRate: Number.parseInt(taxRate || '18', 10) || 18,
            priceMinor,
          })
          .onConflictDoNothing()
          .returning();

        if (prod) {
          await tx.insert(productVariants).values({
            tenantId: storeId,
            productId: prod.id,
            title: variantTitle || 'Default',
            sku: sku || null,
            priceMinor,
            inventoryQty: stock,
          });
          processed += 1;
        } else {
          errors.push({ row: i + 2, error: `Duplicate handle: ${cleanHandle}` });
        }
      }

      await tx
        .update(catalogImportJobs)
        .set({
          status: 'COMPLETED',
          processedRows: processed,
          errorsJson: errors,
          completedAt: new Date(),
        })
        .where(eq(catalogImportJobs.id, job!.id));
    });

    return reply.send({ imported: processed, total: dataLines.length, errors });
  });

  // Buyer OTP Login on /account
  app.post('/v1/storefront/:tenantId/account/otp/send', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const { email } = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
      })
      .parse(req.body);
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');

    await platformDb.insert(verificationOtps).values({
      identifier: email,
      purpose: 'BUYER_AUTH',
      tenantId,
      codeHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    void enqueueOrderEmail({
      to: email,
      subject: `Your login code: ${code}`,
      html: `<p>Your 6-digit account login code is <strong>${code}</strong>. Expires in 10 minutes.</p>`,
      text: `Your login code is ${code}. Expires in 10 minutes.`,
    });

    return reply.send({ sent: true });
  });

  app.post('/v1/storefront/:tenantId/account/otp/verify', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const body = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
        code: z.string().regex(/^\d{6}$/),
      })
      .parse(req.body);
    const codeHash = crypto.createHash('sha256').update(body.code).digest('hex');

    const [otpRow] = await platformDb
      .select()
      .from(verificationOtps)
      .where(
        and(
          eq(verificationOtps.identifier, body.email),
          eq(verificationOtps.purpose, 'BUYER_AUTH'),
          eq(verificationOtps.tenantId, tenantId),
          eq(verificationOtps.isUsed, false),
        ),
      )
      .orderBy(desc(verificationOtps.createdAt))
      .limit(1);

    if (!otpRow || otpRow.expiresAt.getTime() < Date.now() || otpRow.codeHash !== codeHash) {
      return reply.status(400).send({ error: 'INVALID_OTP' });
    }

    await platformDb
      .update(verificationOtps)
      .set({ isUsed: true })
      .where(eq(verificationOtps.id, otpRow.id));

    const buyerOrders = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      return tx
        .select()
        .from(orders)
        .where(eq(orders.customerEmail, body.email))
        .orderBy(desc(orders.createdAt));
    });

    return reply.send({ verified: true, email: body.email, orders: buyerOrders });
  });

  // ══════════════════════════════════════════════════════════════════════════
  // PHASE 4: COD RTO Shield, Live Pincode Estimator, Notifications, Reviews
  // ══════════════════════════════════════════════════════════════════════════

  app.get('/v1/storefront/:tenantId/pincode/:pincode', async (req, reply) => {
    const { tenantId, pincode } = z
      .object({ tenantId: z.string().uuid(), pincode: z.string().regex(/^\d{6}$/) })
      .parse(req.params);
    const quote = await getShiprocketPincodeQuote({
      tenantId,
      pickupPincode: '560001',
      deliveryPincode: pincode,
      weightKg: 0.5,
      cod: true,
    });
    return reply.send(quote);
  });

  app.post('/v1/storefront/:tenantId/checkout/cod-otp/send', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const { email } = z.object({ email: z.string().email() }).parse(req.body);
    const code = String(crypto.randomInt(100000, 999999));
    const codeHash = crypto.createHash('sha256').update(code).digest('hex');

    await platformDb.insert(verificationOtps).values({
      identifier: email.toLowerCase(),
      purpose: 'COD_VERIFY',
      tenantId,
      codeHash,
      expiresAt: new Date(Date.now() + 10 * 60 * 1000),
    });

    void enqueueOrderEmail({
      to: email,
      subject: `Confirm your Cash on Delivery order (${code})`,
      html: `<p>Enter <strong>${code}</strong> to confirm your COD order. Expires in 10 minutes.</p>`,
      text: `Your COD confirmation code is ${code}.`,
    });

    return reply.send({ sent: true });
  });

  // Merchant Notification Channels (WhatsApp Cloud API / Webhook)
  app.get('/v1/stores/:storeId/notifications/channels', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreEditor(req, reply, storeId);
    if (!access) return;
    const rows = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .select({
          id: notificationChannels.id,
          channel: notificationChannels.channel,
          enabled: notificationChannels.enabled,
          eventsJson: notificationChannels.eventsJson,
          accountLabel: notificationChannels.accountLabel,
          updatedAt: notificationChannels.updatedAt,
        })
        .from(notificationChannels);
    });
    return reply.send({ channels: rows });
  });

  app.post('/v1/stores/:storeId/notifications/channels', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreEditor(req, reply, storeId);
    if (!access) return;
    const body = z
      .object({
        channel: z.enum(['whatsapp_cloud', 'custom_webhook']),
        enabled: z.boolean().default(true),
        events: z
          .array(z.enum(['order.confirmed', 'order.shipped', 'checkout.abandoned']))
          .default(['order.confirmed', 'order.shipped']),
        config: z.record(z.string(), z.string()),
      })
      .parse(req.body);

    const envEnc = encryptCredentials(body.config, {
      organizationId: storeId,
      storeId,
      providerKey: `notif_${body.channel}`,
      environment: 'LIVE',
    });
    const label = maskCredential(
      body.config.phoneNumberId ?? body.config.webhookUrl ?? body.channel,
    );

    const [saved] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .insert(notificationChannels)
        .values({
          tenantId: storeId,
          channel: body.channel,
          enabled: body.enabled,
          eventsJson: body.events,
          accountLabel: label,
          configCiphertext: envEnc.ciphertext,
          configIv: envEnc.iv,
          configTag: envEnc.tag,
        })
        .onConflictDoUpdate({
          target: [notificationChannels.tenantId, notificationChannels.channel],
          set: {
            enabled: body.enabled,
            eventsJson: body.events,
            accountLabel: label,
            configCiphertext: envEnc.ciphertext,
            configIv: envEnc.iv,
            configTag: envEnc.tag,
            updatedAt: new Date(),
          },
        })
        .returning({
          id: notificationChannels.id,
          channel: notificationChannels.channel,
          enabled: notificationChannels.enabled,
          accountLabel: notificationChannels.accountLabel,
        });
    });

    return reply.status(201).send({ channel: saved });
  });

  app.delete('/v1/stores/:storeId/notifications/channels/:channel', async (req, reply) => {
    const { storeId, channel } = z
      .object({
        storeId: z.string().uuid(),
        channel: z.enum(['whatsapp_cloud', 'custom_webhook']),
      })
      .parse(req.params);
    const access = await requireStoreEditor(req, reply, storeId);
    if (!access) return;
    await withTenantContext(blueprintDb, storeId, async (tx) => {
      await tx.delete(notificationChannels).where(eq(notificationChannels.channel, channel));
    });
    return reply.send({ uninstalled: true, channel });
  });

  // Verified-Buyer Product Reviews
  app.get('/v1/storefront/:tenantId/products/:handle/reviews', async (req, reply) => {
    const { tenantId, handle } = z
      .object({ tenantId: z.string().uuid(), handle: z.string().min(1) })
      .parse(req.params);

    const data = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      const [prod] = await tx
        .select({ id: products.id })
        .from(products)
        .where(eq(products.handle, handle))
        .limit(1);
      if (!prod) return null;

      const list = await tx
        .select()
        .from(productReviews)
        .where(and(eq(productReviews.productId, prod.id), eq(productReviews.status, 'APPROVED')))
        .orderBy(desc(productReviews.createdAt));

      const avg =
        list.length > 0
          ? Number((list.reduce((s, r) => s + r.rating, 0) / list.length).toFixed(1))
          : 0;
      return { averageRating: avg, totalReviews: list.length, reviews: list };
    });

    if (!data) return reply.status(404).send({ error: 'PRODUCT_NOT_FOUND' });
    return reply.send(data);
  });

  app.post('/v1/storefront/:tenantId/products/:handle/reviews', async (req, reply) => {
    const { tenantId, handle } = z
      .object({ tenantId: z.string().uuid(), handle: z.string().min(1) })
      .parse(req.params);
    const body = z
      .object({
        buyerEmail: z.string().email(),
        buyerName: z.string().min(1).max(80).default('Buyer'),
        rating: z.number().int().min(1).max(5),
        title: z.string().max(120).default(''),
        body: z.string().min(3).max(2000),
        mediaUrls: z.array(z.string().url()).max(4).default([]),
      })
      .parse(req.body);

    const created = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      const [prod] = await tx
        .select({ id: products.id })
        .from(products)
        .where(eq(products.handle, handle))
        .limit(1);
      if (!prod) return null;

      // Verify purchase history for verified badge
      const [matchOrder] = await tx
        .select({ id: orders.id })
        .from(orders)
        .where(
          and(
            eq(orders.customerEmail, body.buyerEmail.toLowerCase()),
            eq(orders.status, 'FULFILLED'),
          ),
        )
        .limit(1);

      const [review] = await tx
        .insert(productReviews)
        .values({
          tenantId,
          productId: prod.id,
          orderId: matchOrder?.id ?? null,
          buyerEmail: body.buyerEmail.toLowerCase(),
          buyerName: body.buyerName,
          rating: body.rating,
          title: body.title,
          body: body.body,
          mediaUrlsJson: body.mediaUrls,
          verifiedPurchase: Boolean(matchOrder),
          status: 'PENDING',
        })
        .returning();
      return review!;
    });

    if (!created) return reply.status(404).send({ error: 'PRODUCT_NOT_FOUND' });
    return reply.status(201).send({ review: created });
  });

  app.get('/v1/stores/:storeId/reviews', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreEditor(req, reply, storeId);
    if (!access) return;
    const rows = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx.select().from(productReviews).orderBy(desc(productReviews.createdAt));
    });
    return reply.send({ reviews: rows });
  });

  app.patch('/v1/stores/:storeId/reviews/:reviewId', async (req, reply) => {
    const { storeId, reviewId } = z
      .object({ storeId: z.string().uuid(), reviewId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreEditor(req, reply, storeId);
    if (!access) return;
    const { status } = z.object({ status: z.enum(['APPROVED', 'REJECTED']) }).parse(req.body);
    const [updated] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .update(productReviews)
        .set({ status })
        .where(eq(productReviews.id, reviewId))
        .returning();
    });
    if (!updated) return reply.status(404).send({ error: 'REVIEW_NOT_FOUND' });
    return reply.send({ review: updated });
  });
}
