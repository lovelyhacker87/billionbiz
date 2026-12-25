import crypto from 'node:crypto';
import { calculateCartTotals, verifyPreviewToken } from '@billionbiz/core';
import {
  collections,
  customers,
  discounts,
  orderItems,
  orders,
  productVariants,
  products,
  storeDomains,
  storeProjects,
  storeReleases,
  storeSubscribers,
  tenants,
} from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { and, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { blueprintDb, platformDb } from '../../db.js';
import { env } from '../../env.js';
import { valkeyCache } from '../../valkey.js';
import {
  dispatchStoreWebhooks,
  enqueueOrderEmail,
  getMerchantProviderCredentials,
  listActivePaymentMethods,
} from '../commerce/commerce-effects.js';

function extractSlugFromHost(rawHost: string): string | null {
  const host = rawHost.toLowerCase().split(':')[0]?.trim() ?? '';
  if (!host || host === 'localhost' || host === '127.0.0.1') return null;
  if (host.endsWith('.lvh.me')) {
    return host.slice(0, -'.lvh.me'.length) || null;
  }
  const sfRoot = env.STOREFRONT_ROOT_DOMAIN.toLowerCase();
  if (host.endsWith(`.${sfRoot}`)) {
    return host.slice(0, -(sfRoot.length + 1)) || null;
  }
  const cleanRoot = env.ROOT_DOMAIN.toLowerCase();
  if (sfRoot === cleanRoot && host.endsWith(`.${cleanRoot}`)) {
    return host.slice(0, -(cleanRoot.length + 1)) || null;
  }
  return null;
}

export async function registerV1StorefrontResolveRoutes(app: FastifyInstance) {
  /**
   * 1. Internal Storefront Runtime Resolver called by `apps/storefront`.
   * Resolves tenant from hostname (`*.yourdomain.tech`, `*.lvh.me:3001`, or custom domain),
   * enforces PostgreSQL RLS via `withTenantContext`, and caches live responses in `valkey-cache`.
   */
  app.get('/v1/internal/storefront/resolve', async (req, reply) => {
    const query = z
      .object({
        host: z.string().min(1),
        previewToken: z.string().optional(),
      })
      .parse(req.query);

    const normalizedHost = query.host.toLowerCase().split(':')[0]?.trim() ?? '';
    const cacheKey = `sf:resolve:${normalizedHost}`;

    let mode: 'published' | 'draft_preview' = 'published';
    if (query.previewToken) {
      const payload = verifyPreviewToken(query.previewToken, env.PREVIEW_TOKEN_SECRET);
      if (!payload) {
        return reply.status(401).send({ error: 'INVALID_PREVIEW_TOKEN' });
      }
      mode = 'draft_preview';
    } else if (env.INTERNAL_API_SECRET) {
      const provided = String(req.headers['x-internal-secret'] ?? '');
      if (
        provided.length !== env.INTERNAL_API_SECRET.length ||
        !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(env.INTERNAL_API_SECRET))
      ) {
        return reply.status(401).send({ error: 'UNAUTHORIZED_INTERNAL_CALL' });
      }
    }

    if (mode === 'published') {
      try {
        const cached = await valkeyCache.get(cacheKey);
        if (cached) {
          return reply.header('x-bb-cache', 'HIT').send(JSON.parse(cached));
        }
      } catch {
        // Degrade to Postgres
      }
    }

    const slug = extractSlugFromHost(normalizedHost);
    let tenantRow: typeof tenants.$inferSelect | undefined;

    if (slug) {
      const [bySlug] = await platformDb
        .select()
        .from(tenants)
        .where(eq(tenants.slug, slug))
        .limit(1);
      tenantRow = bySlug;
    }

    if (!tenantRow) {
      const [domainRow] = await platformDb
        .select({ tenantId: storeDomains.tenantId })
        .from(storeDomains)
        .where(eq(storeDomains.hostname, normalizedHost))
        .limit(1);
      if (domainRow) {
        const [byId] = await platformDb
          .select()
          .from(tenants)
          .where(eq(tenants.id, domainRow.tenantId))
          .limit(1);
        tenantRow = byId;
      }
    }

    if (!tenantRow || (mode === 'published' && tenantRow.status !== 'ACTIVE')) {
      return reply.status(404).send({ error: 'STORE_NOT_FOUND' });
    }

    const payload = await withTenantContext(blueprintDb, tenantRow.id, async (tx) => {
      const [project] = await tx
        .select()
        .from(storeProjects)
        .where(eq(storeProjects.tenantId, tenantRow!.id))
        .limit(1);

      if (!project) return null;

      let manifest = project.draftManifest;
      let releaseVersion = project.draftRevision;

      if (mode === 'published' && project.publishedReleaseId) {
        const [release] = await tx
          .select()
          .from(storeReleases)
          .where(eq(storeReleases.id, project.publishedReleaseId))
          .limit(1);
        if (release) {
          manifest = release.manifest;
          releaseVersion = release.version;
        }
      }

      const [primaryDomain] = await tx
        .select({ hostname: storeDomains.hostname })
        .from(storeDomains)
        .where(and(eq(storeDomains.tenantId, tenantRow!.id), eq(storeDomains.isPrimary, true)))
        .limit(1);

      const storeCollections = await tx.select().from(collections);
      const collectionHandleById = new Map(storeCollections.map((c) => [c.id, c.handle]));

      const storeProducts = await tx.select().from(products).where(eq(products.status, 'ACTIVE'));
      const storeVariants = await tx.select().from(productVariants);

      const variantsByProduct = new Map<string, typeof storeVariants>();
      for (const v of storeVariants) {
        const list = variantsByProduct.get(v.productId) ?? [];
        list.push(v);
        variantsByProduct.set(v.productId, list);
      }

      return {
        tenantId: tenantRow!.id,
        slug: tenantRow!.slug,
        name: tenantRow!.name,
        primaryHost: primaryDomain?.hostname ?? `${tenantRow!.slug}.${env.STOREFRONT_ROOT_DOMAIN}`,
        currency: tenantRow!.currency,
        country: tenantRow!.country,
        status: tenantRow!.status,
        mode,
        releaseVersion,
        manifest,
        collections: storeCollections.map((c) => ({
          id: c.id,
          title: c.title,
          handle: c.handle,
          description: c.description ?? '',
          imageUrl: c.imageUrl,
        })),
        products: storeProducts.map((p) => ({
          id: p.id,
          collectionId: p.collectionId,
          collectionHandle: p.collectionId
            ? (collectionHandleById.get(p.collectionId) ?? null)
            : null,
          title: p.title,
          handle: p.handle,
          descriptionHtml: p.descriptionHtml ?? '',
          featuredImageUrl: p.featuredImageUrl,
          priceMinor: p.priceMinor,
          compareAtMinor: p.compareAtMinor,
          variants: (variantsByProduct.get(p.id) ?? []).map((v) => ({
            id: v.id,
            title: v.title,
            sku: v.sku,
            priceMinor: v.priceMinor,
            inventoryQty: v.inventoryQty,
            trackInventory: v.trackInventory,
          })),
        })),
      };
    });

    if (!payload) {
      return reply.status(404).send({ error: 'STORE_PROJECT_MISSING' });
    }

    if (mode === 'published') {
      try {
        await valkeyCache.set(cacheKey, JSON.stringify(payload), 'EX', 300);
      } catch {
        // Non-fatal
      }
    }

    return reply.header('x-bb-cache', 'MISS').send(payload);
  });

  /**
   * 2. Tenant-Scoped Storefront Search (Meilisearch + PostgreSQL RLS fallback)
   */
  app.get('/v1/storefront/:tenantId/search', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const { q = '', collection = '' } = z
      .object({ q: z.string().optional(), collection: z.string().optional() })
      .parse(req.query);

    const trimmedQuery = q.trim();

    // Try Meilisearch strictly filtered by tenant_id first
    if (env.MEILISEARCH_URL) {
      try {
        const filters = [`tenant_id = "${tenantId}"`, 'status = "ACTIVE"'];
        if (collection && collection !== 'all') {
          filters.push(`collection_handle = "${collection.replace(/"/g, '')}"`);
        }
        const res = await fetch(`${env.MEILISEARCH_URL}/indexes/products/search`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(env.MEILISEARCH_MASTER_KEY
              ? { Authorization: `Bearer ${env.MEILISEARCH_MASTER_KEY}` }
              : {}),
          },
          body: JSON.stringify({
            q: trimmedQuery,
            filter: filters.join(' AND '),
            limit: 40,
          }),
        });

        if (res.ok) {
          const data = (await res.json()) as { hits?: Array<{ id: string }> };
          const ids = (data.hits ?? []).map((h) => h.id);
          if (ids.length === 0) {
            return reply.send({ source: 'meilisearch', query: trimmedQuery, products: [] });
          }
          const hydrated = await withTenantContext(blueprintDb, tenantId, async (tx) => {
            return tx
              .select({
                id: products.id,
                title: products.title,
                handle: products.handle,
                featuredImageUrl: products.featuredImageUrl,
                priceMinor: products.priceMinor,
                compareAtMinor: products.compareAtMinor,
              })
              .from(products)
              .where(and(eq(products.status, 'ACTIVE'), inArray(products.id, ids)));
          });
          return reply.send({ source: 'meilisearch', query: trimmedQuery, products: hydrated });
        }
      } catch {
        // Gracefully fall back to PostgreSQL RLS search
      }
    }

    // Built-in PostgreSQL 17 Full-Text Search (primary on Neon Free Tier V1) + prefix ILIKE fallback
    const ftsResults = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      if (!trimmedQuery) {
        return tx
          .select({
            id: products.id,
            title: products.title,
            handle: products.handle,
            featuredImageUrl: products.featuredImageUrl,
            priceMinor: products.priceMinor,
            compareAtMinor: products.compareAtMinor,
          })
          .from(products)
          .where(eq(products.status, 'ACTIVE'))
          .limit(40);
      }

      const pattern = `%${trimmedQuery}%`;
      const ftsVector = sql`to_tsvector('english', coalesce(${products.title}, '') || ' ' || coalesce(${products.handle}, '') || ' ' || coalesce(${products.descriptionHtml}, ''))`;
      const ftsQuery = sql`websearch_to_tsquery('english', ${trimmedQuery})`;

      return tx
        .select({
          id: products.id,
          title: products.title,
          handle: products.handle,
          featuredImageUrl: products.featuredImageUrl,
          priceMinor: products.priceMinor,
          compareAtMinor: products.compareAtMinor,
        })
        .from(products)
        .where(
          and(
            eq(products.status, 'ACTIVE'),
            or(
              sql`${ftsVector} @@ ${ftsQuery}`,
              ilike(products.title, pattern),
              ilike(products.handle, pattern),
            ),
          ),
        )
        .orderBy(sql`ts_rank(${ftsVector}, ${ftsQuery}) DESC`)
        .limit(40);
    });

    return reply.send({ source: 'postgres_fts', query: trimmedQuery, products: ftsResults });
  });

  /**
   * 3. Promo Code / Cart Discount Preview (RLS-isolated)
   */
  app.post('/v1/storefront/:tenantId/discounts/validate', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const body = z
      .object({
        code: z.string().min(1).max(60),
        subtotalMinor: z.number().int().nonnegative(),
        shippingMinor: z.number().int().nonnegative().default(0),
      })
      .parse(req.body);

    const upperCode = body.code.trim().toUpperCase();
    const result = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      const [discountRow] = await tx
        .select()
        .from(discounts)
        .where(eq(discounts.code, upperCode))
        .limit(1);

      if (!discountRow) {
        return {
          valid: false,
          error: 'Discount code not found',
          discountMinor: 0,
          shippingMinor: body.shippingMinor,
        };
      }

      const totals = calculateCartTotals({
        lines: [{ unitPriceMinor: body.subtotalMinor, quantity: 1 }],
        shippingMinor: body.shippingMinor,
        discount: {
          code: discountRow.code,
          type: discountRow.type as 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING',
          value: discountRow.value,
          minSubtotalMinor: discountRow.minSubtotalMinor,
          usageLimit: discountRow.usageLimit,
          usedCount: discountRow.usedCount,
          isActive: discountRow.isActive,
          expiresAt: discountRow.expiresAt,
        },
      });

      if (totals.discountError) {
        return {
          valid: false,
          error: totals.discountError,
          discountMinor: 0,
          shippingMinor: body.shippingMinor,
        };
      }
      return {
        valid: true,
        code: discountRow.code,
        type: discountRow.type,
        value: discountRow.value,
        discountMinor: totals.discountMinor,
        shippingMinor: totals.shippingMinor,
        totalMinor: totals.totalMinor,
      };
    });

    return reply.send(result);
  });

  /**
   * 4. Atomic Transactional Checkout (`SELECT ... FOR UPDATE` row locking — zero overselling!)
   */
  /**
   * 3b. Active checkout payment methods for this merchant (no secrets exposed)
   */
  app.get('/v1/storefront/:tenantId/payment-methods', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const methods = await listActivePaymentMethods(tenantId);
    return reply.send(methods);
  });

  /**
   * 4. Checkout (atomic stock decrement + real merchant Razorpay/Stripe + emails + webhooks)
   */
  app.post('/v1/storefront/:tenantId/checkout', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const parsed = z
      .object({
        customerEmail: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
        customerName: z.string().trim().min(1).max(120),
        customerPhone: z.string().trim().max(30).optional(),
        shippingAddress: z.object({
          line1: z.string().min(2).max(200),
          line2: z.string().max(200).optional(),
          city: z.string().min(1).max(100),
          state: z.string().min(1).max(100),
          postalCode: z.string().min(2).max(20),
          country: z.string().length(2).default('IN'),
        }),
        discountCode: z.string().max(60).optional(),
        paymentMethod: z.enum(['cod', 'razorpay', 'stripe']).default('cod'),
        items: z
          .array(
            z.object({
              variantId: z.string().uuid(),
              quantity: z.number().int().min(1).max(50),
            }),
          )
          .min(1)
          .max(50),
      })
      .safeParse(req.body);

    if (!parsed.success) {
      return reply
        .status(400)
        .send({ error: 'INVALID_CHECKOUT', message: 'Please check your order details.' });
    }

    const input = parsed.data;
    const [tenantRow] = await platformDb
      .select()
      .from(tenants)
      .where(and(eq(tenants.id, tenantId), eq(tenants.status, 'ACTIVE')))
      .limit(1);

    if (!tenantRow) {
      return reply.status(404).send({ error: 'STORE_NOT_FOUND' });
    }

    try {
      const created = await withTenantContext(blueprintDb, tenantId, async (tx) => {
        // Lock variant rows in deterministic order to prevent deadlocks & guarantee zero overselling
        const sortedItems = [...input.items].sort((a, b) => a.variantId.localeCompare(b.variantId));
        const variantIds = sortedItems.map((i) => i.variantId);

        const lockedRows = await tx
          .select()
          .from(productVariants)
          .where(inArray(productVariants.id, variantIds))
          .for('update');

        const variantMap = new Map(lockedRows.map((v) => [v.id, v]));
        const productIds = Array.from(new Set(lockedRows.map((v) => v.productId)));
        const prodRows =
          productIds.length > 0
            ? await tx.select().from(products).where(inArray(products.id, productIds))
            : [];
        const productMap = new Map(prodRows.map((p) => [p.id, p]));

        const verifiedLines: Array<{
          variantId: string;
          productId: string;
          title: string;
          variantTitle: string;
          sku: string | null;
          imageUrl: string | null;
          quantity: number;
          unitPriceMinor: number;
          lineTotalMinor: number;
          trackInventory: boolean;
        }> = [];

        for (const item of sortedItems) {
          const variant = variantMap.get(item.variantId);
          if (!variant) {
            throw Object.assign(new Error('Product variant no longer exists'), { statusCode: 404 });
          }
          const prod = productMap.get(variant.productId);
          if (!prod || prod.status !== 'ACTIVE') {
            throw Object.assign(new Error('Product is no longer available'), { statusCode: 409 });
          }
          if (
            variant.trackInventory &&
            !variant.allowBackorder &&
            variant.inventoryQty < item.quantity
          ) {
            throw Object.assign(
              new Error(`Insufficient stock for "${prod.title} (${variant.title})"`),
              { statusCode: 409, code: 'OUT_OF_STOCK' },
            );
          }

          verifiedLines.push({
            variantId: variant.id,
            productId: prod.id,
            title: prod.title,
            variantTitle: variant.title,
            sku: variant.sku,
            imageUrl: prod.featuredImageUrl,
            quantity: item.quantity,
            unitPriceMinor: variant.priceMinor,
            lineTotalMinor: variant.priceMinor * item.quantity,
            trackInventory: variant.trackInventory,
          });
        }

        // Optional discount validation inside the same transaction
        let discountRule: Parameters<typeof calculateCartTotals>[0]['discount'] = null;
        let discountId: string | null = null;
        if (input.discountCode?.trim()) {
          const [dRow] = await tx
            .select()
            .from(discounts)
            .where(eq(discounts.code, input.discountCode.trim().toUpperCase()))
            .limit(1);
          if (dRow) {
            discountId = dRow.id;
            discountRule = {
              code: dRow.code,
              type: dRow.type as 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING',
              value: dRow.value,
              minSubtotalMinor: dRow.minSubtotalMinor,
              usageLimit: dRow.usageLimit,
              usedCount: dRow.usedCount,
              isActive: dRow.isActive,
              expiresAt: dRow.expiresAt,
            };
          }
        }

        const baseShippingMinor = 0; // Free shipping default unless store configures flat rate
        const totals = calculateCartTotals({
          lines: verifiedLines.map((l) => ({
            unitPriceMinor: l.unitPriceMinor,
            quantity: l.quantity,
          })),
          shippingMinor: baseShippingMinor,
          discount: discountRule,
        });

        // Decrement stock atomically
        for (const line of verifiedLines) {
          if (line.trackInventory) {
            await tx
              .update(productVariants)
              .set({
                inventoryQty: sql`${productVariants.inventoryQty} - ${line.quantity}`,
                updatedAt: new Date(),
              })
              .where(eq(productVariants.id, line.variantId));
          }
        }

        if (discountId && totals.appliedDiscountCode) {
          await tx
            .update(discounts)
            .set({ usedCount: sql`${discounts.usedCount} + 1`, updatedAt: new Date() })
            .where(eq(discounts.id, discountId));
        }

        // Upsert per-tenant customer record
        let [cust] = await tx
          .select()
          .from(customers)
          .where(eq(customers.email, input.customerEmail))
          .limit(1);

        if (!cust) {
          const [insertedCust] = await tx
            .insert(customers)
            .values({
              tenantId,
              email: input.customerEmail,
              fullName: input.customerName,
              phone: input.customerPhone ?? null,
              defaultAddressJson: input.shippingAddress,
            })
            .returning();
          cust = insertedCust!;
        }

        const orderNumber = `BB-${Date.now().toString(36).toUpperCase()}-${crypto
          .randomBytes(2)
          .toString('hex')
          .toUpperCase()}`;

        const [order] = await tx
          .insert(orders)
          .values({
            tenantId,
            customerId: cust.id,
            orderNumber,
            customerEmail: input.customerEmail,
            status: input.paymentMethod === 'cod' ? 'CONFIRMED' : 'PENDING',
            paymentStatus: input.paymentMethod === 'cod' ? 'UNPAID' : 'PENDING_PAYMENT',
            paymentProvider: input.paymentMethod,
            currency: tenantRow.currency,
            subtotalMinor: totals.subtotalMinor,
            discountMinor: totals.discountMinor,
            shippingMinor: totals.shippingMinor,
            taxMinor: totals.taxMinor,
            totalMinor: totals.totalMinor,
            discountCode: totals.appliedDiscountCode,
            shippingAddressJson: {
              ...input.shippingAddress,
              name: input.customerName,
              phone: input.customerPhone ?? '',
            },
            fulfillmentStatus: 'UNFULFILLED',
          })
          .returning();

        for (const line of verifiedLines) {
          await tx.insert(orderItems).values({
            tenantId,
            orderId: order!.id,
            productId: line.productId,
            variantId: line.variantId,
            title: line.title,
            variantTitle: line.variantTitle,
            sku: line.sku,
            quantity: line.quantity,
            unitPriceMinor: line.unitPriceMinor,
            lineTotalMinor: line.lineTotalMinor,
            imageUrl: line.imageUrl,
          });
        }

        return {
          orderId: order!.id,
          orderNumber: order!.orderNumber,
          currency: order!.currency,
          subtotalMinor: order!.subtotalMinor,
          discountMinor: order!.discountMinor,
          shippingMinor: order!.shippingMinor,
          taxMinor: order!.taxMinor,
          totalMinor: order!.totalMinor,
          status: order!.status,
          paymentStatus: order!.paymentStatus,
          paymentMethod: order!.paymentProvider,
          storeName: tenantRow.name,
        };
      });

      // Handle real merchant online payment gateways using decrypted vault credentials
      if (input.paymentMethod === 'razorpay') {
        const rzpProv = await getMerchantProviderCredentials(tenantId, 'razorpay');
        const keyId = rzpProv?.credentials.keyId;
        const keySecret = rzpProv?.credentials.keySecret;
        if (!keyId || !keySecret) {
          return reply.status(400).send({
            error: 'PAYMENT_PROVIDER_NOT_CONFIGURED',
            message: 'This store has not connected Razorpay yet. Please choose Cash on Delivery.',
          });
        }

        const basic = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
        const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: { Authorization: `Basic ${basic}`, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: created.totalMinor,
            currency: created.currency,
            receipt: created.orderNumber,
          }),
        });
        if (!rzpRes.ok) {
          req.log.error({ status: rzpRes.status }, 'Merchant Razorpay order creation failed');
          return reply.status(502).send({
            error: 'PAYMENT_GATEWAY_ERROR',
            message: 'Unable to initiate Razorpay payment. Please try again or use COD.',
          });
        }
        const rzpOrder = (await rzpRes.json()) as { id: string };
        await withTenantContext(blueprintDb, tenantId, async (tx) => {
          await tx
            .update(orders)
            .set({ paymentOrderId: rzpOrder.id, updatedAt: new Date() })
            .where(eq(orders.id, created.orderId));
        });

        return reply.status(201).send({
          ...created,
          razorpay: {
            keyId,
            orderId: rzpOrder.id,
            amountMinor: created.totalMinor,
            currency: created.currency,
          },
        });
      }

      if (input.paymentMethod === 'stripe') {
        const stripeProv = await getMerchantProviderCredentials(tenantId, 'stripe');
        const secretKey = stripeProv?.credentials.secretKey;
        if (!secretKey) {
          return reply.status(400).send({
            error: 'PAYMENT_PROVIDER_NOT_CONFIGURED',
            message: 'This store has not connected Stripe yet. Please choose Cash on Delivery.',
          });
        }

        const originHeader =
          typeof req.headers.origin === 'string' && req.headers.origin.startsWith('http')
            ? req.headers.origin
            : `https://${env.STOREFRONT_ROOT_DOMAIN}`;
        const form = new URLSearchParams({
          mode: 'payment',
          customer_email: input.customerEmail,
          success_url: `${originHeader}/orders/${encodeURIComponent(created.orderNumber)}?paid=1`,
          cancel_url: `${originHeader}/checkout?cancelled=1`,
          'line_items[0][price_data][currency]': created.currency.toLowerCase(),
          'line_items[0][price_data][unit_amount]': String(created.totalMinor),
          'line_items[0][price_data][product_data][name]': `${created.storeName} Order ${created.orderNumber}`,
          'line_items[0][quantity]': '1',
        });
        const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${secretKey}`,
            'Content-Type': 'application/x-www-form-urlencoded',
          },
          body: form.toString(),
        });
        const stripeSession = (await stripeRes.json()) as { id?: string; url?: string };
        if (!stripeRes.ok || !stripeSession.id || !stripeSession.url) {
          req.log.error({ status: stripeRes.status }, 'Merchant Stripe session creation failed');
          return reply.status(502).send({
            error: 'PAYMENT_GATEWAY_ERROR',
            message: 'Unable to start Stripe Checkout. Please try again or use COD.',
          });
        }

        await withTenantContext(blueprintDb, tenantId, async (tx) => {
          await tx
            .update(orders)
            .set({ paymentOrderId: stripeSession.id, updatedAt: new Date() })
            .where(eq(orders.id, created.orderId));
        });

        return reply.status(201).send({
          ...created,
          stripeCheckoutUrl: stripeSession.url,
        });
      }

      // COD order confirmed immediately -> send confirmation email + dispatch webhook
      void enqueueOrderEmail({
        to: input.customerEmail,
        subject: `Order confirmed: ${created.orderNumber} (${created.storeName})`,
        html: `<div style="font-family:Inter,system-ui,sans-serif;padding:24px;color:#0f172a">
          <h2 style="color:#074653;margin:0 0 8px">Thank you for your order!</h2>
          <p style="margin:0 0 12px">Your COD order <strong>${created.orderNumber}</strong> from <strong>${created.storeName}</strong> has been confirmed.</p>
          <p style="font-size:15px;font-weight:600">Total due on delivery: ${created.currency} ${(created.totalMinor / 100).toFixed(2)}</p>
        </div>`,
        text: `Order ${created.orderNumber} from ${created.storeName} confirmed. Total due: ${created.currency} ${(created.totalMinor / 100).toFixed(2)}.`,
        idempotencyKey: `order-confirm-${created.orderId}`,
      });
      void dispatchStoreWebhooks(tenantId, 'order.created', {
        orderId: created.orderId,
        orderNumber: created.orderNumber,
        totalMinor: created.totalMinor,
        currency: created.currency,
        paymentMethod: created.paymentMethod,
      });

      return reply.status(201).send(created);
    } catch (err) {
      const e = err as { statusCode?: number; code?: string; message?: string };
      return reply.status(e.statusCode ?? 500).send({
        error: e.code ?? 'CHECKOUT_FAILED',
        message: e.message ?? 'Unable to complete checkout.',
      });
    }
  });

  /**
   * 4b. Verify Merchant Razorpay Payment Signature (timing-safe HMAC-SHA256)
   */
  app.post('/v1/storefront/:tenantId/checkout/verify-razorpay', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const body = z
      .object({
        orderNumber: z.string().min(3),
        razorpayOrderId: z.string().min(3),
        razorpayPaymentId: z.string().min(3),
        razorpaySignature: z.string().min(10),
      })
      .parse(req.body);

    const rzpProv = await getMerchantProviderCredentials(tenantId, 'razorpay');
    const keySecret = rzpProv?.credentials.keySecret;
    if (!keySecret) {
      return reply.status(400).send({ error: 'PAYMENT_PROVIDER_NOT_CONFIGURED' });
    }

    const expected = crypto
      .createHmac('sha256', keySecret)
      .update(`${body.razorpayOrderId}|${body.razorpayPaymentId}`)
      .digest('hex');

    const valid =
      expected.length === body.razorpaySignature.length &&
      crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(body.razorpaySignature));

    if (!valid) {
      return reply.status(400).send({ error: 'INVALID_PAYMENT_SIGNATURE' });
    }

    const [updated] = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      return tx
        .update(orders)
        .set({
          status: 'CONFIRMED',
          paymentStatus: 'PAID',
          paymentRefId: body.razorpayPaymentId,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(orders.orderNumber, body.orderNumber),
            eq(orders.paymentOrderId, body.razorpayOrderId),
          ),
        )
        .returning();
    });

    if (!updated) {
      return reply.status(404).send({ error: 'ORDER_NOT_FOUND' });
    }

    void enqueueOrderEmail({
      to: updated.customerEmail,
      subject: `Payment received for order ${updated.orderNumber}`,
      html: `<div style="font-family:Inter,system-ui,sans-serif;padding:24px;color:#0f172a">
        <h2 style="color:#074653;margin:0 0 8px">Payment confirmed!</h2>
        <p style="margin:0 0 12px">We received your payment for order <strong>${updated.orderNumber}</strong> (Ref: ${body.razorpayPaymentId}).</p>
        <p style="font-size:15px;font-weight:600">Amount paid: ${updated.currency} ${(updated.totalMinor / 100).toFixed(2)}</p>
      </div>`,
      text: `Payment received for order ${updated.orderNumber}. Amount: ${updated.currency} ${(updated.totalMinor / 100).toFixed(2)}.`,
      idempotencyKey: `order-paid-${updated.id}`,
    });
    void dispatchStoreWebhooks(tenantId, 'order.paid', {
      orderId: updated.id,
      orderNumber: updated.orderNumber,
      paymentRefId: body.razorpayPaymentId,
      totalMinor: updated.totalMinor,
      currency: updated.currency,
    });

    return reply.send({ verified: true, orderNumber: updated.orderNumber, paymentStatus: 'PAID' });
  });

  /**
   * 5. Order Confirmation & Tracking Lookup (strictly scoped by tenantId)
   */
  app.get('/v1/storefront/:tenantId/orders/:orderNumber', async (req, reply) => {
    const { tenantId, orderNumber } = z
      .object({ tenantId: z.string().uuid(), orderNumber: z.string().min(3) })
      .parse(req.params);

    const data = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      const [order] = await tx
        .select()
        .from(orders)
        .where(eq(orders.orderNumber, orderNumber))
        .limit(1);
      if (!order) return null;

      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
      return { order, items };
    });

    if (!data) {
      return reply.status(404).send({ error: 'ORDER_NOT_FOUND' });
    }
    return reply.send(data);
  });

  /**
   * 6. Per-Tenant Buyer Order History (for /account)
   */
  app.get('/v1/storefront/:tenantId/account/orders', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const { email } = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
      })
      .parse(req.query);

    const list = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      return tx
        .select({
          orderNumber: orders.orderNumber,
          status: orders.status,
          paymentStatus: orders.paymentStatus,
          fulfillmentStatus: orders.fulfillmentStatus,
          totalMinor: orders.totalMinor,
          currency: orders.currency,
          createdAt: orders.createdAt,
        })
        .from(orders)
        .where(eq(orders.customerEmail, email))
        .orderBy(desc(orders.createdAt))
        .limit(25);
    });

    return reply.send({ orders: list });
  });

  /**
   * 7. Newsletter & Contact Form Capture (`store_subscribers` scoped by tenantId)
   */
  app.post('/v1/storefront/:tenantId/subscribers', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const body = z
      .object({
        email: z
          .string()
          .trim()
          .email()
          .transform((s) => s.toLowerCase()),
        name: z.string().max(120).optional(),
        source: z.enum(['newsletter', 'contact_form']).default('newsletter'),
        message: z.string().max(2000).optional(),
      })
      .parse(req.body);

    const [created] = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      return tx
        .insert(storeSubscribers)
        .values({
          tenantId,
          email: body.email,
          name: body.name ?? null,
          source: body.source,
          message: body.message ?? null,
        })
        .returning({ id: storeSubscribers.id });
    });

    return reply.status(201).send({ subscribed: true, id: created?.id });
  });
}
