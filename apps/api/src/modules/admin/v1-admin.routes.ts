import crypto from 'node:crypto';
import { encryptCredentials, maskCredential, slugifyStoreName } from '@billionbiz/core';
import {
  auditLogs,
  collections,
  customers,
  discounts,
  orderItems,
  orders,
  organizationMembers,
  productVariants,
  products,
  storeDomains,
  storePaymentProviders,
  tenants,
  user,
  webhooks,
} from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { and, desc, eq, inArray, sql } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { blueprintDb, platformDb } from '../../db.js';
import { env } from '../../env.js';
import { invalidateStoreCache } from '../../lib/cache-invalidate.js';
import { requirePlanFeature } from '../../lib/plan-guard.js';
import {
  checkDomainVerificationAndSsl,
  registerVercelDomain,
  removeVercelDomain,
} from '../../lib/vercel-domains.js';
import { valkeyCache } from '../../valkey.js';
import {
  createShiprocketShipment,
  dispatchStoreWebhooks,
  enqueueOrderEmail,
  getMerchantProviderCredentials,
} from '../commerce/commerce-effects.js';
import { requireMerchantAuth } from '../onboarding/v1-auth.routes.js';

type AllowedRole = 'OWNER' | 'ADMIN' | 'EDITOR' | 'FULFILLMENT' | 'VIEWER';

async function requireStoreRole(
  req: FastifyRequest,
  reply: FastifyReply,
  storeId: string,
  allowed: AllowedRole[] = ['OWNER', 'ADMIN', 'EDITOR', 'FULFILLMENT', 'VIEWER'],
) {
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

  if (tenantRow.ownerUserId === merchant.id) {
    return { merchant, tenant: tenantRow, role: 'OWNER' as AllowedRole };
  }

  const membership = await withTenantContext(blueprintDb, storeId, async (tx) => {
    const [m] = await tx
      .select()
      .from(organizationMembers)
      .where(
        and(eq(organizationMembers.userId, merchant.id), eq(organizationMembers.status, 'ACTIVE')),
      )
      .limit(1);
    return m;
  });

  if (!membership || !allowed.includes(membership.role as AllowedRole)) {
    reply.status(403).send({ error: 'FORBIDDEN' });
    return null;
  }

  return { merchant, tenant: tenantRow, role: membership.role as AllowedRole };
}

async function syncProductToMeilisearch(
  doc: Record<string, unknown> | null,
  deleteProductId?: string,
) {
  if (!env.MEILISEARCH_URL) return;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(env.MEILISEARCH_MASTER_KEY
      ? { Authorization: `Bearer ${env.MEILISEARCH_MASTER_KEY}` }
      : {}),
  };
  try {
    if (deleteProductId) {
      await fetch(`${env.MEILISEARCH_URL}/indexes/products/documents/${deleteProductId}`, {
        method: 'DELETE',
        headers,
      });
    } else if (doc) {
      await fetch(`${env.MEILISEARCH_URL}/indexes/products/documents?primaryKey=id`, {
        method: 'POST',
        headers,
        body: JSON.stringify([doc]),
      });
    }
  } catch {
    // Non-fatal
  }
}

/**
 * Generates an AWS SigV4 presigned PUT URL for direct browser → Cloudflare R2 / MinIO uploads.
 * Zero extra SDK dependencies required.
 */
function createPresignedS3PutUrl(params: {
  endpoint: string;
  region: string;
  bucket: string;
  key: string;
  accessKeyId: string;
  secretAccessKey: string;
  expiresInSeconds?: number;
}): string {
  const expires = params.expiresInSeconds ?? 600;
  const url = new URL(`${params.endpoint.replace(/\/$/, '')}/${params.bucket}/${params.key}`);
  const now = new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
  const dateStamp = amzDate.slice(0, 8);
  const credentialScope = `${dateStamp}/${params.region}/s3/aws4_request`;

  const queryParams = new URLSearchParams({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
    'X-Amz-Credential': `${params.accessKeyId}/${credentialScope}`,
    'X-Amz-Date': amzDate,
    'X-Amz-Expires': String(expires),
    'X-Amz-SignedHeaders': 'host',
  });
  queryParams.sort();

  const canonicalRequest = [
    'PUT',
    url.pathname,
    queryParams.toString(),
    `host:${url.host}\n`,
    'host',
    'UNSIGNED-PAYLOAD',
  ].join('\n');

  const stringToSign = [
    'AWS4-HMAC-SHA256',
    amzDate,
    credentialScope,
    crypto.createHash('sha256').update(canonicalRequest).digest('hex'),
  ].join('\n');

  const hmac = (key: Buffer | string, data: string) =>
    crypto.createHmac('sha256', key).update(data).digest();
  const kDate = hmac(`AWS4${params.secretAccessKey}`, dateStamp);
  const kRegion = hmac(kDate, params.region);
  const kService = hmac(kRegion, 's3');
  const kSigning = hmac(kService, 'aws4_request');
  const signature = crypto.createHmac('sha256', kSigning).update(stringToSign).digest('hex');

  queryParams.set('X-Amz-Signature', signature);
  return `${url.origin}${url.pathname}?${queryParams.toString()}`;
}

export async function registerV1AdminRoutes(app: FastifyInstance) {
  // ── 1. Overview KPIs & Recent Orders ──────────────────────────────────────
  app.get('/v1/stores/:storeId/overview', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId);
    if (!access) return;

    const data = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [allOrders, allProducts, allCustomers, allVariants] = await Promise.all([
        tx.select().from(orders).orderBy(desc(orders.createdAt)).limit(50),
        tx.select({ id: products.id, status: products.status }).from(products),
        tx.select({ id: customers.id }).from(customers),
        tx
          .select({
            inventoryQty: productVariants.inventoryQty,
            trackInventory: productVariants.trackInventory,
          })
          .from(productVariants),
      ]);

      const grossSalesMinor = allOrders
        .filter((o) => o.status !== 'CANCELLED')
        .reduce((sum, o) => sum + o.totalMinor, 0);
      const lowStockCount = allVariants.filter(
        (v) => v.trackInventory && v.inventoryQty <= 5,
      ).length;

      return {
        store: {
          id: access.tenant.id,
          name: access.tenant.name,
          slug: access.tenant.slug,
          currency: access.tenant.currency,
          country: access.tenant.country,
          status: access.tenant.status,
          liveUrl:
            env.NODE_ENV === 'production'
              ? `https://${access.tenant.slug}.${env.STOREFRONT_ROOT_DOMAIN}`
              : `http://${access.tenant.slug}.lvh.me:3001`,
        },
        kpis: {
          grossSalesMinor,
          totalOrders: allOrders.length,
          activeProducts: allProducts.filter((p) => p.status === 'ACTIVE').length,
          totalCustomers: allCustomers.length,
          lowStockCount,
        },
        recentOrders: allOrders.slice(0, 8),
      };
    });

    return reply.send(data);
  });

  // ── 2. Presigned Cloudflare R2 / MinIO Upload URL ─────────────────────────
  app.post('/v1/stores/:storeId/media/upload-url', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN', 'EDITOR']);
    if (!access) return;

    const body = z
      .object({
        filename: z.string().min(1).max(160),
        contentType: z.string().regex(/^image\/(png|jpeg|webp|gif|svg\+xml)$/),
      })
      .parse(req.body);

    const endpoint = env.R2_ENDPOINT;
    const accessKeyId = env.R2_ACCESS_KEY_ID;
    const secretAccessKey = env.R2_SECRET_ACCESS_KEY;
    const bucket = env.R2_BUCKET;
    const region = env.R2_REGION;
    const publicBase = env.R2_PUBLIC_URL;

    if (!endpoint || !accessKeyId || !secretAccessKey) {
      return reply.status(501).send({
        error: 'STORAGE_NOT_CONFIGURED',
        message:
          'Set R2_ACCOUNT_ID (or S3_ENDPOINT), R2_ACCESS_KEY_ID, and R2_SECRET_ACCESS_KEY to enable direct R2 uploads.',
      });
    }

    const safeName = body.filename.replace(/[^a-zA-Z0-9._-]/g, '-').slice(-80);
    const objectKey = `stores/${storeId}/${Date.now()}-${safeName}`;
    const uploadUrl = createPresignedS3PutUrl({
      endpoint,
      region,
      bucket,
      key: objectKey,
      accessKeyId,
      secretAccessKey,
    });
    const publicUrl = publicBase
      ? `${publicBase.replace(/\/$/, '')}/${objectKey}`
      : `${endpoint.replace(/\/$/, '')}/${bucket}/${objectKey}`;

    return reply.send({ uploadUrl, publicUrl, objectKey, expiresInSeconds: 600 });
  });

  // ── 3. Products + Variants Matrix CRUD ────────────────────────────────────
  app.get('/v1/stores/:storeId/products', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId);
    if (!access) return;

    const list = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const prods = await tx.select().from(products).orderBy(desc(products.createdAt));
      const vars = await tx.select().from(productVariants);
      const varsByProd = new Map<string, typeof vars>();
      for (const v of vars) {
        const arr = varsByProd.get(v.productId) ?? [];
        arr.push(v);
        varsByProd.set(v.productId, arr);
      }
      return prods.map((p) => ({
        ...p,
        variants: varsByProd.get(p.id) ?? [],
      }));
    });

    return reply.send({ products: list });
  });

  app.post('/v1/stores/:storeId/products', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN', 'EDITOR']);
    if (!access) return;
    if (!(await requirePlanFeature(storeId, 'products', reply))) return;

    const body = z
      .object({
        title: z.string().min(1).max(160),
        handle: z.string().max(120).optional(),
        descriptionHtml: z.string().max(10000).default(''),
        status: z.enum(['ACTIVE', 'DRAFT', 'ARCHIVED']).default('ACTIVE'),
        collectionId: z.string().uuid().nullable().optional(),
        featuredImageUrl: z.string().url().optional().or(z.literal('')),
        priceMinor: z.number().int().nonnegative(),
        compareAtMinor: z.number().int().nonnegative().nullable().optional(),
        variants: z
          .array(
            z.object({
              title: z.string().min(1).max(80),
              sku: z.string().max(80).optional(),
              priceMinor: z.number().int().nonnegative(),
              inventoryQty: z.number().int().nonnegative().default(0),
              trackInventory: z.boolean().default(true),
            }),
          )
          .min(1)
          .default([{ title: 'Default', priceMinor: 0, inventoryQty: 10, trackInventory: true }]),
      })
      .parse(req.body);

    const handle = slugifyStoreName(body.handle || body.title) || `product-${Date.now()}`;

    const created = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [prod] = await tx
        .insert(products)
        .values({
          tenantId: storeId,
          collectionId: body.collectionId ?? null,
          title: body.title,
          handle,
          descriptionHtml: body.descriptionHtml,
          status: body.status,
          featuredImageUrl: body.featuredImageUrl || null,
          mediaJson: body.featuredImageUrl ? [{ url: body.featuredImageUrl, alt: body.title }] : [],
          priceMinor: body.priceMinor,
          compareAtMinor: body.compareAtMinor ?? null,
        })
        .returning();

      const createdVars = [];
      for (const v of body.variants) {
        const [cv] = await tx
          .insert(productVariants)
          .values({
            tenantId: storeId,
            productId: prod!.id,
            title: v.title,
            sku: v.sku ?? null,
            priceMinor: v.priceMinor > 0 ? v.priceMinor : body.priceMinor,
            inventoryQty: v.inventoryQty,
            trackInventory: v.trackInventory,
          })
          .returning();
        createdVars.push(cv!);
      }

      let colHandle = '';
      if (prod!.collectionId) {
        const [c] = await tx
          .select({ handle: collections.handle })
          .from(collections)
          .where(eq(collections.id, prod!.collectionId))
          .limit(1);
        colHandle = c?.handle ?? '';
      }

      await tx.insert(auditLogs).values({
        tenantId: storeId,
        actorUserId: access.merchant.id,
        action: 'product.created',
        resourceType: 'product',
        resourceId: prod!.id,
        metadataJson: { title: prod!.title },
      });

      return { product: { ...prod!, variants: createdVars }, colHandle };
    });

    await valkeyCache.del(`sf:resolve:${access.tenant.slug.toLowerCase()}.lvh.me`).catch(() => {});
    await syncProductToMeilisearch({
      id: created.product.id,
      tenant_id: storeId,
      title: created.product.title,
      handle: created.product.handle,
      price_minor: created.product.priceMinor,
      collection_handle: created.colHandle,
      status: created.product.status,
    });

    await invalidateStoreCache({
      tenantId: storeId,
      tags: [`store:${storeId}:collections`, `store:${storeId}:product:${created.product.handle}`],
    });
    return reply.status(201).send({ product: created.product });
  });

  app.delete('/v1/stores/:storeId/products/:productId', async (req, reply) => {
    const { storeId, productId } = z
      .object({ storeId: z.string().uuid(), productId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN', 'EDITOR']);
    if (!access) return;

    const [deletedProd] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .delete(products)
        .where(eq(products.id, productId))
        .returning({ handle: products.handle });
    });
    await invalidateStoreCache({
      tenantId: storeId,
      tags: [
        `store:${storeId}:collections`,
        ...(deletedProd ? [`store:${storeId}:product:${deletedProd.handle}`] : []),
      ],
    });
    await syncProductToMeilisearch(null, productId);
    return reply.send({ deleted: true });
  });

  // ── 4. Collections CRUD ───────────────────────────────────────────────────
  app.get('/v1/stores/:storeId/collections', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId);
    if (!access) return;

    const list = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx.select().from(collections).orderBy(desc(collections.createdAt));
    });
    return reply.send({ collections: list });
  });

  app.post('/v1/stores/:storeId/collections', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN', 'EDITOR']);
    if (!access) return;

    const body = z
      .object({
        title: z.string().min(1).max(120),
        handle: z.string().max(100).optional(),
        description: z.string().max(500).default(''),
        imageUrl: z.string().url().optional().or(z.literal('')),
      })
      .parse(req.body);

    const [created] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .insert(collections)
        .values({
          tenantId: storeId,
          title: body.title,
          handle: slugifyStoreName(body.handle || body.title) || `col-${Date.now()}`,
          description: body.description,
          imageUrl: body.imageUrl || null,
        })
        .returning();
    });

    await invalidateStoreCache({
      tenantId: storeId,
      tags: [`store:${storeId}:collections`],
    });
    return reply.status(201).send({ collection: created });
  });

  app.delete('/v1/stores/:storeId/collections/:collectionId', async (req, reply) => {
    const { storeId, collectionId } = z
      .object({ storeId: z.string().uuid(), collectionId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN', 'EDITOR']);
    if (!access) return;

    await withTenantContext(blueprintDb, storeId, async (tx) => {
      await tx.delete(collections).where(eq(collections.id, collectionId));
    });
    await invalidateStoreCache({
      tenantId: storeId,
      tags: [`store:${storeId}:collections`],
    });
    return reply.send({ deleted: true });
  });

  // ── 5. Inventory Management ───────────────────────────────────────────────
  app.get('/v1/stores/:storeId/inventory', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId);
    if (!access) return;

    const rows = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const vars = await tx.select().from(productVariants);
      const prodIds = Array.from(new Set(vars.map((v) => v.productId)));
      const prods =
        prodIds.length > 0
          ? await tx
              .select({ id: products.id, title: products.title, handle: products.handle })
              .from(products)
              .where(inArray(products.id, prodIds))
          : [];
      const prodMap = new Map(prods.map((p) => [p.id, p]));
      return vars.map((v) => ({
        ...v,
        productTitle: prodMap.get(v.productId)?.title ?? 'Unknown',
        productHandle: prodMap.get(v.productId)?.handle ?? '',
      }));
    });
    return reply.send({ items: rows });
  });

  app.patch('/v1/stores/:storeId/inventory/:variantId', async (req, reply) => {
    const { storeId, variantId } = z
      .object({ storeId: z.string().uuid(), variantId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN', 'FULFILLMENT']);
    if (!access) return;

    const body = z
      .object({
        inventoryQty: z.number().int().nonnegative(),
        reason: z.enum(['received', 'correction', 'damaged', 'returned']).default('correction'),
      })
      .parse(req.body);

    const [updated] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const res = await tx
        .update(productVariants)
        .set({ inventoryQty: body.inventoryQty, updatedAt: new Date() })
        .where(eq(productVariants.id, variantId))
        .returning();
      if (res[0]) {
        await tx.insert(auditLogs).values({
          tenantId: storeId,
          actorUserId: access.merchant.id,
          action: 'inventory.adjusted',
          resourceType: 'product_variant',
          resourceId: variantId,
          metadataJson: { inventoryQty: body.inventoryQty, reason: body.reason },
        });
      }
      return res;
    });

    if (!updated) return reply.status(404).send({ error: 'VARIANT_NOT_FOUND' });
    await valkeyCache.del(`sf:resolve:${access.tenant.slug.toLowerCase()}.lvh.me`).catch(() => {});
    return reply.send({ variant: updated });
  });

  // ── 6. Orders & Fulfillment ───────────────────────────────────────────────
  app.get('/v1/stores/:storeId/orders', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId);
    if (!access) return;

    const list = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const ords = await tx.select().from(orders).orderBy(desc(orders.createdAt)).limit(100);
      const ordIds = ords.map((o) => o.id);
      const items =
        ordIds.length > 0
          ? await tx.select().from(orderItems).where(inArray(orderItems.orderId, ordIds))
          : [];
      const itemsByOrder = new Map<string, typeof items>();
      for (const item of items) {
        const arr = itemsByOrder.get(item.orderId) ?? [];
        arr.push(item);
        itemsByOrder.set(item.orderId, arr);
      }
      return ords.map((o) => ({ ...o, items: itemsByOrder.get(o.id) ?? [] }));
    });
    return reply.send({ orders: list });
  });

  app.post('/v1/stores/:storeId/orders/:orderId/fulfill', async (req, reply) => {
    const { storeId, orderId } = z
      .object({ storeId: z.string().uuid(), orderId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN', 'FULFILLMENT']);
    if (!access) return;

    const body = z
      .object({
        trackingNumber: z.string().min(1).max(120),
        trackingCarrier: z.string().min(1).max(80).default('Shiprocket'),
      })
      .parse(req.body);

    const [updated] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .update(orders)
        .set({
          status: 'FULFILLED',
          fulfillmentStatus: 'FULFILLED',
          trackingNumber: body.trackingNumber,
          trackingCarrier: body.trackingCarrier,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, orderId))
        .returning();
    });

    if (!updated) return reply.status(404).send({ error: 'ORDER_NOT_FOUND' });

    void enqueueOrderEmail({
      to: updated.customerEmail,
      subject: `Your order ${updated.orderNumber} has shipped!`,
      html: `<div style="font-family:Inter,system-ui,sans-serif;padding:24px;color:#0f172a">
        <h2 style="color:#074653;margin:0 0 8px">Your order is on the way!</h2>
        <p style="margin:0 0 12px">Order <strong>${updated.orderNumber}</strong> has been fulfilled via <strong>${body.trackingCarrier}</strong>.</p>
        <p style="margin:0">Tracking number: <strong>${body.trackingNumber}</strong></p>
      </div>`,
      text: `Order ${updated.orderNumber} shipped via ${body.trackingCarrier}. Tracking: ${body.trackingNumber}`,
      idempotencyKey: `order-shipped-${updated.id}-${body.trackingNumber}`,
    });
    void dispatchStoreWebhooks(storeId, 'order.fulfilled', {
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      trackingNumber: body.trackingNumber,
      trackingCarrier: body.trackingCarrier,
    });

    return reply.send({ order: updated });
  });

  app.post('/v1/stores/:storeId/orders/:orderId/shiprocket-create', async (req, reply) => {
    const { storeId, orderId } = z
      .object({ storeId: z.string().uuid(), orderId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN', 'FULFILLMENT']);
    if (!access) return;

    const sr = await getMerchantProviderCredentials(storeId, 'shiprocket');
    const email = sr?.credentials.email;
    const password = sr?.credentials.password;
    if (!email || !password) {
      return reply.status(400).send({
        error: 'SHIPROCKET_NOT_CONFIGURED',
        message: 'Connect Shiprocket credentials in Plugins & Vault first.',
      });
    }

    const found = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [ord] = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (!ord) return null;
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      return { ord, items };
    });
    if (!found) return reply.status(404).send({ error: 'ORDER_NOT_FOUND' });

    try {
      const shipment = await createShiprocketShipment({
        email,
        password,
        orderNumber: found.ord.orderNumber,
        orderDate: found.ord.createdAt,
        customerEmail: found.ord.customerEmail,
        shippingAddress: (found.ord.shippingAddressJson ?? {}) as Record<string, unknown>,
        items: found.items.map((i) => ({
          title: i.title,
          sku: i.sku,
          quantity: i.quantity,
          unitPriceMinor: i.unitPriceMinor,
        })),
        subtotalMinor: found.ord.subtotalMinor,
        paymentMethod: found.ord.paymentProvider === 'cod' ? 'COD' : 'Prepaid',
      });

      const [updated] = await withTenantContext(blueprintDb, storeId, async (tx) => {
        return tx
          .update(orders)
          .set({
            status: 'FULFILLED',
            fulfillmentStatus: 'FULFILLED',
            trackingNumber: shipment.awbCode,
            trackingCarrier: shipment.courierName,
            updatedAt: new Date(),
          })
          .where(eq(orders.id, orderId))
          .returning();
      });

      void enqueueOrderEmail({
        to: found.ord.customerEmail,
        subject: `Your order ${found.ord.orderNumber} has shipped!`,
        html: `<div style="font-family:Inter,system-ui,sans-serif;padding:24px;color:#0f172a">
          <h2 style="color:#074653;margin:0 0 8px">Shipment created via ${shipment.courierName}</h2>
          <p>Order <strong>${found.ord.orderNumber}</strong> is being prepared for dispatch.</p>
          <p><a href="${shipment.trackingUrl}">Track shipment (${shipment.awbCode})</a></p>
        </div>`,
        text: `Order ${found.ord.orderNumber} shipped via ${shipment.courierName}. Track: ${shipment.trackingUrl}`,
        idempotencyKey: `order-sr-${orderId}-${shipment.shipmentId}`,
      });
      void dispatchStoreWebhooks(storeId, 'order.fulfilled', {
        orderId,
        orderNumber: found.ord.orderNumber,
        trackingNumber: shipment.awbCode,
        trackingCarrier: shipment.courierName,
        shiprocketShipmentId: shipment.shipmentId,
      });

      return reply.send({ order: updated, shipment });
    } catch (err) {
      return reply.status(502).send({
        error: 'SHIPROCKET_ERROR',
        message: err instanceof Error ? err.message : 'Unable to create Shiprocket shipment.',
      });
    }
  });

  app.post('/v1/stores/:storeId/orders/:orderId/cancel', async (req, reply) => {
    const { storeId, orderId } = z
      .object({ storeId: z.string().uuid(), orderId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const updated = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [ord] = await tx.select().from(orders).where(eq(orders.id, orderId)).limit(1);
      if (!ord) return null;
      if (ord.status === 'CANCELLED') return ord;

      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, orderId));
      for (const item of items) {
        if (item.variantId) {
          await tx
            .update(productVariants)
            .set({ inventoryQty: sql`${productVariants.inventoryQty} + ${item.quantity}` })
            .where(eq(productVariants.id, item.variantId));
        }
      }

      const [cancelled] = await tx
        .update(orders)
        .set({ status: 'CANCELLED', updatedAt: new Date() })
        .where(eq(orders.id, orderId))
        .returning();
      return cancelled!;
    });

    if (!updated) return reply.status(404).send({ error: 'ORDER_NOT_FOUND' });
    return reply.send({ order: updated });
  });

  // ── 7. Customers CRM ──────────────────────────────────────────────────────
  app.get('/v1/stores/:storeId/customers', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId);
    if (!access) return;

    const list = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const custs = await tx.select().from(customers).orderBy(desc(customers.createdAt));
      const ords = await tx.select().from(orders);
      const stats = new Map<string, { orderCount: number; totalSpentMinor: number }>();
      for (const o of ords) {
        if (o.status === 'CANCELLED') continue;
        const cur = stats.get(o.customerEmail) ?? { orderCount: 0, totalSpentMinor: 0 };
        cur.orderCount += 1;
        cur.totalSpentMinor += o.totalMinor;
        stats.set(o.customerEmail, cur);
      }
      return custs.map((c) => ({
        ...c,
        orderCount: stats.get(c.email)?.orderCount ?? 0,
        totalSpentMinor: stats.get(c.email)?.totalSpentMinor ?? 0,
      }));
    });
    return reply.send({ customers: list });
  });

  // ── 8. Discounts CRUD ─────────────────────────────────────────────────────
  app.get('/v1/stores/:storeId/discounts', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId);
    if (!access) return;

    const list = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx.select().from(discounts).orderBy(desc(discounts.createdAt));
    });
    return reply.send({ discounts: list });
  });

  app.post('/v1/stores/:storeId/discounts', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const body = z
      .object({
        code: z
          .string()
          .min(2)
          .max(40)
          .transform((s) => s.trim().toUpperCase()),
        type: z.enum(['PERCENTAGE', 'FIXED', 'FREE_SHIPPING']).default('PERCENTAGE'),
        value: z.number().int().nonnegative(),
        minSubtotalMinor: z.number().int().nonnegative().default(0),
        usageLimit: z.number().int().positive().nullable().optional(),
      })
      .parse(req.body);

    const [created] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .insert(discounts)
        .values({
          tenantId: storeId,
          code: body.code,
          type: body.type,
          value: body.value,
          minSubtotalMinor: body.minSubtotalMinor,
          usageLimit: body.usageLimit ?? null,
          isActive: true,
        })
        .returning();
    });
    return reply.status(201).send({ discount: created });
  });

  app.delete('/v1/stores/:storeId/discounts/:discountId', async (req, reply) => {
    const { storeId, discountId } = z
      .object({ storeId: z.string().uuid(), discountId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    await withTenantContext(blueprintDb, storeId, async (tx) => {
      await tx.delete(discounts).where(eq(discounts.id, discountId));
    });
    return reply.send({ deleted: true });
  });

  // ── 9. Custom Domains ─────────────────────────────────────────────────────
  app.get('/v1/stores/:storeId/domains', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId);
    if (!access) return;

    const list = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx.select().from(storeDomains).orderBy(desc(storeDomains.isPrimary));
    });
    return reply.send({
      domains: list,
      cnameTarget: `cname.${env.STOREFRONT_ROOT_DOMAIN}`,
    });
  });

  app.post('/v1/stores/:storeId/domains', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;
    if (!(await requirePlanFeature(storeId, 'customDomain', reply))) return;

    const body = z
      .object({
        hostname: z
          .string()
          .trim()
          .toLowerCase()
          .regex(/^[a-z0-9.-]+\.[a-z]{2,}$/, 'Enter a valid domain like shop.brand.com'),
      })
      .parse(req.body);

    const vercelRes = await registerVercelDomain(body.hostname, env.STOREFRONT_ROOT_DOMAIN);

    const [created] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .insert(storeDomains)
        .values({
          tenantId: storeId,
          hostname: body.hostname,
          type: 'CUSTOM',
          isPrimary: false,
          status: vercelRes.sslStatus,
          sslStatus: vercelRes.sslStatus,
          vercelDomainId: vercelRes.vercelDomainId,
          dnsRecordsJson: vercelRes.dnsRecords,
          verificationError: vercelRes.error,
          lastCheckedAt: new Date(),
        })
        .returning();
    });
    return reply.status(201).send({
      domain: created,
      sslStatus: vercelRes.sslStatus,
      vercelConfigured: vercelRes.vercelConfigured,
      dnsRecords: vercelRes.dnsRecords,
    });
  });

  app.post('/v1/stores/:storeId/domains/:domainId/verify', async (req, reply) => {
    const { storeId, domainId } = z
      .object({ storeId: z.string().uuid(), domainId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const [domain] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx.select().from(storeDomains).where(eq(storeDomains.id, domainId)).limit(1);
    });
    if (!domain) return reply.status(404).send({ error: 'DOMAIN_NOT_FOUND' });

    if (domain.type === 'SUBDOMAIN') {
      return reply.send({
        verified: true,
        status: 'ACTIVE',
        sslStatus: 'ACTIVE',
        hostname: domain.hostname,
      });
    }

    const check = await checkDomainVerificationAndSsl(
      domain.hostname,
      env.STOREFRONT_ROOT_DOMAIN,
      env.ROOT_DOMAIN,
    );

    await withTenantContext(blueprintDb, storeId, async (tx) => {
      await tx
        .update(storeDomains)
        .set({
          status: check.sslStatus,
          sslStatus: check.sslStatus,
          vercelDomainId: check.vercelDomainId ?? domain.vercelDomainId,
          dnsRecordsJson: check.dnsRecords,
          verificationError: check.error,
          lastCheckedAt: new Date(),
        })
        .where(eq(storeDomains.id, domainId));
    });

    if (check.sslStatus === 'ACTIVE') {
      await invalidateStoreCache({
        tenantId: storeId,
        extraHosts: [domain.hostname],
        tags: [`store:${storeId}:theme`],
      });
    }

    return reply.send({
      verified: check.verified,
      status: check.sslStatus,
      sslStatus: check.sslStatus,
      hostname: domain.hostname,
      dnsRecords: check.dnsRecords,
      foundCnames: check.foundCnames,
      foundAs: check.foundAs,
      vercelConfigured: check.vercelConfigured,
      error: check.error,
    });
  });

  app.delete('/v1/stores/:storeId/domains/:domainId', async (req, reply) => {
    const { storeId, domainId } = z
      .object({ storeId: z.string().uuid(), domainId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const [deleted] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .delete(storeDomains)
        .where(and(eq(storeDomains.id, domainId), eq(storeDomains.type, 'CUSTOM')))
        .returning({ hostname: storeDomains.hostname });
    });

    if (deleted?.hostname) {
      await removeVercelDomain(deleted.hostname);
      await valkeyCache.del(`sf:resolve:${deleted.hostname.toLowerCase()}`).catch(() => {});
    }
    return reply.send({ deleted: true });
  });

  // ── 10. Per-Store Encrypted Payment & Shipping Vault (NOT in .env!) ───────
  app.get('/v1/stores/:storeId/plugins', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const rows = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .select({
          id: storePaymentProviders.id,
          providerKey: storePaymentProviders.providerKey,
          environment: storePaymentProviders.environment,
          status: storePaymentProviders.status,
          accountIdentifier: storePaymentProviders.accountIdentifier,
          lastVerifiedAt: storePaymentProviders.lastVerifiedAt,
          updatedAt: storePaymentProviders.updatedAt,
        })
        .from(storePaymentProviders);
    });
    return reply.send({ providers: rows });
  });

  app.post('/v1/stores/:storeId/plugins', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const body = z
      .object({
        providerKey: z.enum(['razorpay', 'stripe', 'shiprocket', 'cod']),
        environment: z.enum(['TEST', 'LIVE']).default('TEST'),
        credentials: z.record(z.string(), z.string()),
      })
      .parse(req.body);

    const envelope = encryptCredentials(body.credentials, {
      organizationId: storeId,
      storeId,
      providerKey: body.providerKey,
      environment: body.environment,
    });
    const rawId =
      body.credentials.keyId ??
      body.credentials.publishableKey ??
      body.credentials.email ??
      body.providerKey;
    const maskedId = maskCredential(rawId);

    const [saved] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [existing] = await tx
        .select({ id: storePaymentProviders.id })
        .from(storePaymentProviders)
        .where(
          and(
            eq(storePaymentProviders.providerKey, body.providerKey),
            eq(storePaymentProviders.environment, body.environment),
          ),
        )
        .limit(1);

      if (existing) {
        return tx
          .update(storePaymentProviders)
          .set({
            status: 'ACTIVE',
            accountIdentifier: maskedId,
            ciphertext: envelope.ciphertext,
            iv: envelope.iv,
            tag: envelope.tag,
            keyVersion: envelope.keyVersion,
            lastVerifiedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(storePaymentProviders.id, existing.id))
          .returning({
            id: storePaymentProviders.id,
            providerKey: storePaymentProviders.providerKey,
            environment: storePaymentProviders.environment,
            status: storePaymentProviders.status,
            accountIdentifier: storePaymentProviders.accountIdentifier,
          });
      }

      return tx
        .insert(storePaymentProviders)
        .values({
          tenantId: storeId,
          providerKey: body.providerKey,
          environment: body.environment,
          status: 'ACTIVE',
          accountIdentifier: maskedId,
          ciphertext: envelope.ciphertext,
          iv: envelope.iv,
          tag: envelope.tag,
          keyVersion: envelope.keyVersion,
          lastVerifiedAt: new Date(),
        })
        .returning({
          id: storePaymentProviders.id,
          providerKey: storePaymentProviders.providerKey,
          environment: storePaymentProviders.environment,
          status: storePaymentProviders.status,
          accountIdentifier: storePaymentProviders.accountIdentifier,
        });
    });

    return reply.status(201).send({ provider: saved });
  });

  app.patch('/v1/stores/:storeId/plugins/:providerKey/toggle', async (req, reply) => {
    const { storeId, providerKey } = z
      .object({
        storeId: z.string().uuid(),
        providerKey: z.enum(['razorpay', 'stripe', 'shiprocket', 'cod']),
      })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const body = z
      .object({
        status: z.enum(['ACTIVE', 'DISABLED']),
        environment: z.enum(['TEST', 'LIVE']).optional(),
      })
      .parse(req.body);

    const updated = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const cond = body.environment
        ? and(
            eq(storePaymentProviders.providerKey, providerKey),
            eq(storePaymentProviders.environment, body.environment),
          )
        : eq(storePaymentProviders.providerKey, providerKey);
      return tx
        .update(storePaymentProviders)
        .set({ status: body.status, updatedAt: new Date() })
        .where(cond)
        .returning({
          id: storePaymentProviders.id,
          providerKey: storePaymentProviders.providerKey,
          environment: storePaymentProviders.environment,
          status: storePaymentProviders.status,
          accountIdentifier: storePaymentProviders.accountIdentifier,
        });
    });

    if (updated.length === 0) {
      return reply.status(404).send({ error: 'PLUGIN_NOT_INSTALLED' });
    }
    return reply.send({ updated });
  });

  app.delete('/v1/stores/:storeId/plugins/:providerKey', async (req, reply) => {
    const { storeId, providerKey } = z
      .object({
        storeId: z.string().uuid(),
        providerKey: z.enum(['razorpay', 'stripe', 'shiprocket', 'cod']),
      })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const q = z.object({ environment: z.enum(['TEST', 'LIVE']).optional() }).parse(req.query ?? {});

    await withTenantContext(blueprintDb, storeId, async (tx) => {
      const cond = q.environment
        ? and(
            eq(storePaymentProviders.providerKey, providerKey),
            eq(storePaymentProviders.environment, q.environment),
          )
        : eq(storePaymentProviders.providerKey, providerKey);
      await tx.delete(storePaymentProviders).where(cond);
    });

    return reply.send({ uninstalled: true, providerKey });
  });

  // ── 11. Staff RBAC ────────────────────────────────────────────────────────
  app.get('/v1/stores/:storeId/staff', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const members = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx.select().from(organizationMembers);
    });
    const userIds = members.map((m) => m.userId);
    const userRows =
      userIds.length > 0
        ? await platformDb
            .select({ id: user.id, email: user.email, name: user.name })
            .from(user)
            .where(inArray(user.id, userIds))
        : [];
    const userMap = new Map(userRows.map((u) => [u.id, u]));

    return reply.send({
      staff: members.map((m) => ({
        id: m.id,
        userId: m.userId,
        email: userMap.get(m.userId)?.email ?? 'pending@invite',
        name: userMap.get(m.userId)?.name ?? '',
        role: m.role,
        status: m.status,
        createdAt: m.createdAt,
      })),
    });
  });

  app.post('/v1/stores/:storeId/staff', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;
    if (!(await requirePlanFeature(storeId, 'staff', reply))) return;

    const body = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
        role: z.enum(['ADMIN', 'EDITOR', 'FULFILLMENT', 'VIEWER']).default('EDITOR'),
      })
      .parse(req.body);

    let [targetUser] = await platformDb
      .select({ id: user.id, email: user.email, name: user.name })
      .from(user)
      .where(eq(user.email, body.email))
      .limit(1);

    if (!targetUser) {
      const [createdUser] = await platformDb
        .insert(user)
        .values({
          id: crypto.randomUUID(),
          email: body.email,
          name: body.email.split('@')[0] ?? 'Staff',
          emailVerified: false,
        })
        .returning({ id: user.id, email: user.email, name: user.name });
      targetUser = createdUser!;
    }

    const [member] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .insert(organizationMembers)
        .values({
          tenantId: storeId,
          userId: targetUser!.id,
          role: body.role,
          invitedByUserId: access.merchant.id,
          status: 'ACTIVE',
        })
        .onConflictDoNothing()
        .returning();
    });

    return reply.status(201).send({
      member: member
        ? { ...member, email: targetUser.email, name: targetUser.name }
        : { userId: targetUser.id, email: targetUser.email, role: body.role, alreadyMember: true },
    });
  });

  app.delete('/v1/stores/:storeId/staff/:memberId', async (req, reply) => {
    const { storeId, memberId } = z
      .object({ storeId: z.string().uuid(), memberId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    await withTenantContext(blueprintDb, storeId, async (tx) => {
      await tx
        .delete(organizationMembers)
        .where(
          and(eq(organizationMembers.id, memberId), sql`${organizationMembers.role} <> 'OWNER'`),
        );
    });
    return reply.send({ removed: true });
  });

  // ── 12. Outgoing Merchant Webhooks ────────────────────────────────────────
  app.get('/v1/stores/:storeId/webhooks', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const list = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .select({
          id: webhooks.id,
          url: webhooks.url,
          eventsJson: webhooks.eventsJson,
          isActive: webhooks.isActive,
          createdAt: webhooks.createdAt,
        })
        .from(webhooks);
    });
    return reply.send({ webhooks: list });
  });

  app.post('/v1/stores/:storeId/webhooks', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreRole(req, reply, storeId, ['OWNER', 'ADMIN']);
    if (!access) return;

    const body = z
      .object({
        url: z.string().url(),
        events: z.array(z.string()).min(1),
      })
      .parse(req.body);

    const signingSecret = `whsec_${crypto.randomBytes(18).toString('hex')}`;
    const envEnc = encryptCredentials(
      { signingSecret },
      { organizationId: storeId, storeId, providerKey: 'webhook', environment: 'LIVE' },
    );

    const [created] = await withTenantContext(blueprintDb, storeId, async (tx) => {
      return tx
        .insert(webhooks)
        .values({
          tenantId: storeId,
          url: body.url,
          eventsJson: body.events,
          secretCiphertext: envEnc.ciphertext,
          secretIv: envEnc.iv,
          secretTag: envEnc.tag,
          isActive: true,
        })
        .returning({
          id: webhooks.id,
          url: webhooks.url,
          eventsJson: webhooks.eventsJson,
          isActive: webhooks.isActive,
        });
    });

    return reply.status(201).send({ webhook: created, signingSecret });
  });
}
