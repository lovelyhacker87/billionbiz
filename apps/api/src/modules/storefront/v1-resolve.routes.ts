import crypto from 'node:crypto';
import { calculateCartTotals, verifyPreviewToken } from '@billionbiz/core';
import {
  checkoutSessions,
  collections,
  customers,
  discounts,
  inventoryReservations,
  orderItems,
  orders,
  productVariants,
  products,
  storeDomains,
  storeProjects,
  storeReleases,
  storeSubscribers,
  tenants,
  verificationOtps,
} from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { and, desc, eq, gt, ilike, inArray, or, sql } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { blueprintDb, platformDb } from '../../db.js';
import { env } from '../../env.js';
import { calculateGst, calculateShippingQuotes } from '../../lib/gst-shipping.js';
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
        includeCatalog: z.string().optional(),
      })
      .parse(req.query);

    const includeCatalog = query.includeCatalog === '1' || query.includeCatalog === 'true';
    const normalizedHost = query.host.toLowerCase().split(':')[0]?.trim() ?? '';
    const cacheKey = includeCatalog
      ? `sf:resolve:full:${normalizedHost}`
      : `sf:resolve:${normalizedHost}`;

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

      const now = Date.now();
      const planStatus = (tenantRow!.planStatus ?? 'TRIALING').toUpperCase();
      const trialExpired =
        planStatus === 'TRIALING' && tenantRow!.trialEndsAt
          ? tenantRow!.trialEndsAt.getTime() < now
          : false;
      const graceExpired =
        planStatus === 'PAST_DUE' && tenantRow!.pastDueUntil
          ? tenantRow!.pastDueUntil.getTime() < now
          : false;
      const isSoftLocked = planStatus === 'CANCELED' || trialExpired || graceExpired;

      const basePayload = {
        tenantId: tenantRow!.id,
        slug: tenantRow!.slug,
        name: tenantRow!.name,
        primaryHost: primaryDomain?.hostname ?? `${tenantRow!.slug}.${env.STOREFRONT_ROOT_DOMAIN}`,
        currency: tenantRow!.currency,
        country: tenantRow!.country,
        status: tenantRow!.status,
        planStatus,
        trialEndsAt: tenantRow!.trialEndsAt,
        pastDueUntil: tenantRow!.pastDueUntil,
        isSoftLocked,
        mode,
        releaseVersion,
        manifest,
        taxConfig: project.taxConfigJson,
        trackingPixels: project.trackingPixelsJson,
      };

      if (!includeCatalog) {
        return basePayload;
      }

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
        ...basePayload,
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
   * 1b. Internal paginated collections list (fine-grained cache: store:<tenantId>:collections)
   */
  app.get('/v1/internal/storefront/:tenantId/collections', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    if (env.INTERNAL_API_SECRET) {
      const provided = String(req.headers['x-internal-secret'] ?? '');
      if (
        provided.length !== env.INTERNAL_API_SECRET.length ||
        !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(env.INTERNAL_API_SECRET))
      ) {
        return reply.status(401).send({ error: 'UNAUTHORIZED_INTERNAL_CALL' });
      }
    }

    const q = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(50),
      })
      .parse(req.query);
    const offset = (q.page - 1) * q.limit;

    const data = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      const rows = await tx.select().from(collections).limit(q.limit).offset(offset);
      const [totalRow] = await tx.select({ total: sql<number>`count(*)::int` }).from(collections);
      return {
        collections: rows.map((c) => ({
          id: c.id,
          title: c.title,
          handle: c.handle,
          description: c.description ?? '',
          imageUrl: c.imageUrl,
        })),
        page: q.page,
        limit: q.limit,
        total: totalRow?.total ?? 0,
      };
    });
    return reply.send(data);
  });

  /**
   * 1c. Internal paginated/filtered collection detail (sort, minPrice, maxPrice, tag)
   */
  app.get('/v1/internal/storefront/:tenantId/collections/:handle', async (req, reply) => {
    const { tenantId, handle } = z
      .object({ tenantId: z.string().uuid(), handle: z.string().min(1) })
      .parse(req.params);
    if (env.INTERNAL_API_SECRET) {
      const provided = String(req.headers['x-internal-secret'] ?? '');
      if (
        provided.length !== env.INTERNAL_API_SECRET.length ||
        !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(env.INTERNAL_API_SECRET))
      ) {
        return reply.status(401).send({ error: 'UNAUTHORIZED_INTERNAL_CALL' });
      }
    }

    const q = z
      .object({
        page: z.coerce.number().int().min(1).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(24),
        sort: z.enum(['newest', 'price_asc', 'price_desc']).default('newest'),
        minPrice: z.coerce.number().int().nonnegative().optional(),
        maxPrice: z.coerce.number().int().nonnegative().optional(),
        tag: z.string().trim().min(1).optional(),
      })
      .parse(req.query);

    const data = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      let collection: typeof collections.$inferSelect | null = null;
      if (handle !== 'all') {
        const [col] = await tx
          .select()
          .from(collections)
          .where(eq(collections.handle, handle))
          .limit(1);
        if (!col) return null;
        collection = col;
      }

      const conditions = [eq(products.status, 'ACTIVE')];
      if (collection) {
        conditions.push(eq(products.collectionId, collection.id));
      }
      if (q.minPrice !== undefined) {
        conditions.push(sql`${products.priceMinor} >= ${q.minPrice}`);
      }
      if (q.maxPrice !== undefined) {
        conditions.push(sql`${products.priceMinor} <= ${q.maxPrice}`);
      }
      if (q.tag) {
        conditions.push(sql`${products.tags} @> ${JSON.stringify([q.tag])}::jsonb`);
      }

      const orderClause =
        q.sort === 'price_asc'
          ? products.priceMinor
          : q.sort === 'price_desc'
            ? desc(products.priceMinor)
            : desc(products.createdAt);

      const offset = (q.page - 1) * q.limit;
      const prodRows = await tx
        .select()
        .from(products)
        .where(and(...conditions))
        .orderBy(orderClause)
        .limit(q.limit)
        .offset(offset);

      const [totalRow] = await tx
        .select({ total: sql<number>`count(*)::int` })
        .from(products)
        .where(and(...conditions));

      const prodIds = prodRows.map((p) => p.id);
      const varRows =
        prodIds.length > 0
          ? await tx
              .select()
              .from(productVariants)
              .where(inArray(productVariants.productId, prodIds))
          : [];
      const varsByProd = new Map<string, typeof varRows>();
      for (const v of varRows) {
        const arr = varsByProd.get(v.productId) ?? [];
        arr.push(v);
        varsByProd.set(v.productId, arr);
      }

      return {
        collection: collection
          ? {
              id: collection.id,
              title: collection.title,
              handle: collection.handle,
              description: collection.description ?? '',
              imageUrl: collection.imageUrl,
            }
          : null,
        products: prodRows.map((p) => ({
          id: p.id,
          collectionId: p.collectionId,
          collectionHandle: collection?.handle ?? null,
          title: p.title,
          handle: p.handle,
          descriptionHtml: p.descriptionHtml ?? '',
          featuredImageUrl: p.featuredImageUrl,
          priceMinor: p.priceMinor,
          compareAtMinor: p.compareAtMinor,
          variants: (varsByProd.get(p.id) ?? []).map((v) => ({
            id: v.id,
            title: v.title,
            sku: v.sku,
            priceMinor: v.priceMinor,
            inventoryQty: v.inventoryQty,
            trackInventory: v.trackInventory,
          })),
        })),
        page: q.page,
        limit: q.limit,
        total: totalRow?.total ?? 0,
      };
    });

    if (!data) return reply.status(404).send({ error: 'COLLECTION_NOT_FOUND' });
    return reply.send(data);
  });

  /**
   * 1d. Internal single product detail + variants + related products (store:<tenantId>:product:<handle>)
   */
  app.get('/v1/internal/storefront/:tenantId/products/:handle', async (req, reply) => {
    const { tenantId, handle } = z
      .object({ tenantId: z.string().uuid(), handle: z.string().min(1) })
      .parse(req.params);
    if (env.INTERNAL_API_SECRET) {
      const provided = String(req.headers['x-internal-secret'] ?? '');
      if (
        provided.length !== env.INTERNAL_API_SECRET.length ||
        !crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(env.INTERNAL_API_SECRET))
      ) {
        return reply.status(401).send({ error: 'UNAUTHORIZED_INTERNAL_CALL' });
      }
    }

    const data = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      const [prod] = await tx
        .select()
        .from(products)
        .where(and(eq(products.handle, handle), eq(products.status, 'ACTIVE')))
        .limit(1);
      if (!prod) return null;

      const vars = await tx
        .select()
        .from(productVariants)
        .where(eq(productVariants.productId, prod.id));

      let collectionHandle: string | null = null;
      if (prod.collectionId) {
        const [col] = await tx
          .select({ handle: collections.handle })
          .from(collections)
          .where(eq(collections.id, prod.collectionId))
          .limit(1);
        collectionHandle = col?.handle ?? null;
      }

      const relatedRows = await tx
        .select()
        .from(products)
        .where(and(eq(products.status, 'ACTIVE'), sql`${products.id} != ${prod.id}`))
        .limit(4);

      const relIds = relatedRows.map((p) => p.id);
      const relVars =
        relIds.length > 0
          ? await tx
              .select()
              .from(productVariants)
              .where(inArray(productVariants.productId, relIds))
          : [];
      const relVarsByProd = new Map<string, typeof relVars>();
      for (const v of relVars) {
        const arr = relVarsByProd.get(v.productId) ?? [];
        arr.push(v);
        relVarsByProd.set(v.productId, arr);
      }

      return {
        product: {
          id: prod.id,
          collectionId: prod.collectionId,
          collectionHandle,
          title: prod.title,
          handle: prod.handle,
          descriptionHtml: prod.descriptionHtml ?? '',
          featuredImageUrl: prod.featuredImageUrl,
          priceMinor: prod.priceMinor,
          compareAtMinor: prod.compareAtMinor,
          variants: vars.map((v) => ({
            id: v.id,
            title: v.title,
            sku: v.sku,
            priceMinor: v.priceMinor,
            inventoryQty: v.inventoryQty,
            trackInventory: v.trackInventory,
          })),
        },
        relatedProducts: relatedRows.map((p) => ({
          id: p.id,
          collectionId: p.collectionId,
          collectionHandle: null,
          title: p.title,
          handle: p.handle,
          descriptionHtml: p.descriptionHtml ?? '',
          featuredImageUrl: p.featuredImageUrl,
          priceMinor: p.priceMinor,
          compareAtMinor: p.compareAtMinor,
          variants: (relVarsByProd.get(p.id) ?? []).map((v) => ({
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

    if (!data) return reply.status(404).send({ error: 'PRODUCT_NOT_FOUND' });
    return reply.send(data);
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
   * 3c. Non-secret checkout settings (tax config + COD RTO Shield thresholds)
   */
  app.get('/v1/storefront/:tenantId/checkout-config', async (req, reply) => {
    const { tenantId } = z.object({ tenantId: z.string().uuid() }).parse(req.params);
    const [proj] = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      return tx
        .select({
          taxConfigJson: storeProjects.taxConfigJson,
          checkoutSettingsJson: storeProjects.checkoutSettingsJson,
        })
        .from(storeProjects)
        .limit(1);
    });
    return reply.send({
      taxInclusive: proj?.taxConfigJson?.taxInclusive ?? true,
      originState: proj?.taxConfigJson?.originState ?? '',
      defaultTaxRate: proj?.taxConfigJson?.defaultTaxRate ?? 18,
      codOtpEnabled: proj?.checkoutSettingsJson?.codOtpEnabled ?? false,
      codOtpThresholdMinor: proj?.checkoutSettingsJson?.codOtpThresholdMinor ?? 200000,
    });
  });

  /**
   * 4. Checkout (10-min inventory reservations, live shipping quotes, GST CGST/SGST/IGST,
   *    COD RTO Shield OTP + high-risk flag, checkout session completion, Razorpay/Stripe)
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
        shippingRateId: z.string().optional(),
        codOtpCode: z.string().optional(),
        recoveryToken: z.string().optional(),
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

    // Load store tax/COD config & calculate shipping quote OUTSIDE the row-lock DB transaction
    const [storeConfig] = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      return tx
        .select({
          taxConfigJson: storeProjects.taxConfigJson,
          checkoutSettingsJson: storeProjects.checkoutSettingsJson,
        })
        .from(storeProjects)
        .limit(1);
    });
    const taxCfg = storeConfig?.taxConfigJson ?? {
      taxInclusive: true,
      gstin: '',
      originState: '',
      defaultTaxRate: 18,
    };
    const codCfg = storeConfig?.checkoutSettingsJson ?? {
      codOtpEnabled: false,
      codOtpThresholdMinor: 200000,
      highRiskAutoFlag: true,
    };

    try {
      const prelimQuotes = await calculateShippingQuotes({
        tenantId,
        country: input.shippingAddress.country,
        state: input.shippingAddress.state,
        postalCode: input.shippingAddress.postalCode,
        subtotalMinor: 0,
        weightGrams: 500,
      });
      const fallbackShippingMinor = prelimQuotes[0]?.amountMinor ?? 0;

      const created = await withTenantContext(blueprintDb, tenantId, async (tx) => {
        // Lock variant rows in deterministic order to prevent deadlocks & guarantee zero overselling
        const sortedItems = [...input.items].sort((a, b) => a.variantId.localeCompare(b.variantId));
        const variantIds = sortedItems.map((i) => i.variantId);

        const lockedRows = await tx
          .select()
          .from(productVariants)
          .where(inArray(productVariants.id, variantIds))
          .for('update');

        // Count active HELD soft reservations for these variants
        const activeHolds =
          variantIds.length > 0
            ? await tx
                .select({
                  variantId: inventoryReservations.variantId,
                  heldQty: sql<number>`coalesce(sum(${inventoryReservations.quantity}), 0)::int`,
                })
                .from(inventoryReservations)
                .where(
                  and(
                    inArray(inventoryReservations.variantId, variantIds),
                    eq(inventoryReservations.status, 'HELD'),
                    gt(inventoryReservations.expiresAt, new Date()),
                  ),
                )
                .groupBy(inventoryReservations.variantId)
            : [];
        const heldMap = new Map(activeHolds.map((h) => [h.variantId, Number(h.heldQty ?? 0)]));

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
          weightGrams: number;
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
          const heldQty = heldMap.get(variant.id) ?? 0;
          const availableQty = variant.inventoryQty - heldQty;
          if (variant.trackInventory && !variant.allowBackorder && availableQty < item.quantity) {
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
            weightGrams: prod.weightGrams ?? 500,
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

        const rawSubtotal = verifiedLines.reduce((s, l) => s + l.lineTotalMinor, 0);
        const totalWeight = verifiedLines.reduce((s, l) => s + l.weightGrams * l.quantity, 0);
        const selectedRate =
          (input.shippingRateId
            ? prelimQuotes.find((q) => q.id === input.shippingRateId)
            : undefined) ??
          prelimQuotes.find((q) => rawSubtotal >= 99900 && q.id === 'default-free');
        const baseShippingMinor =
          selectedRate?.amountMinor ??
          (rawSubtotal >= 99900 && prelimQuotes[0]?.id === 'default-free'
            ? 0
            : fallbackShippingMinor);

        const totals = calculateCartTotals({
          lines: verifiedLines.map((l) => ({
            unitPriceMinor: l.unitPriceMinor,
            quantity: l.quantity,
          })),
          shippingMinor: baseShippingMinor,
          discount: discountRule,
        });

        const taxableMinor = Math.max(0, totals.subtotalMinor - totals.discountMinor);
        const gst = calculateGst({
          taxableAmountMinor: taxableMinor,
          taxRatePercent: taxCfg.defaultTaxRate,
          taxInclusive: taxCfg.taxInclusive,
          originState: taxCfg.originState,
          destinationState: input.shippingAddress.state,
        });
        const finalTotalMinor = taxCfg.taxInclusive
          ? totals.totalMinor
          : totals.totalMinor + gst.taxMinor;

        // COD RTO Shield: require OTP above threshold & flag repeat-canceled COD buyers
        let codRiskFlag: string | undefined;
        if (input.paymentMethod === 'cod') {
          if (codCfg.codOtpEnabled && finalTotalMinor >= codCfg.codOtpThresholdMinor) {
            if (!input.codOtpCode || !/^\d{6}$/.test(input.codOtpCode.trim())) {
              throw Object.assign(
                new Error(
                  `6-digit OTP verification is required for COD orders above ${tenantRow.currency} ${(codCfg.codOtpThresholdMinor / 100).toFixed(0)}.`,
                ),
                { statusCode: 400, code: 'COD_OTP_REQUIRED' },
              );
            }
            const codeHash = crypto
              .createHash('sha256')
              .update(input.codOtpCode.trim())
              .digest('hex');
            const [otpRow] = await platformDb
              .select()
              .from(verificationOtps)
              .where(
                and(
                  eq(verificationOtps.identifier, input.customerEmail),
                  eq(verificationOtps.purpose, 'COD_VERIFY'),
                  eq(verificationOtps.tenantId, tenantId),
                  eq(verificationOtps.isUsed, false),
                ),
              )
              .orderBy(desc(verificationOtps.createdAt))
              .limit(1);
            if (
              !otpRow ||
              otpRow.expiresAt.getTime() < Date.now() ||
              otpRow.codeHash !== codeHash
            ) {
              throw Object.assign(new Error('Invalid or expired COD verification code.'), {
                statusCode: 400,
                code: 'INVALID_COD_OTP',
              });
            }
            await platformDb
              .update(verificationOtps)
              .set({ isUsed: true })
              .where(eq(verificationOtps.id, otpRow.id));
          }

          if (codCfg.highRiskAutoFlag) {
            const canceledCodRows = await tx
              .select({ id: orders.id })
              .from(orders)
              .where(
                and(
                  eq(orders.customerEmail, input.customerEmail),
                  eq(orders.paymentProvider, 'cod'),
                  eq(orders.status, 'CANCELLED'),
                ),
              );
            if (canceledCodRows.length >= 2) {
              codRiskFlag = 'HIGH_RTO_RISK';
            }
          }
        }

        // For COD: decrement stock immediately. For online gateways: place 10-min HELD reservations.
        const isOnlinePayment = input.paymentMethod !== 'cod';
        if (!isOnlinePayment) {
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
            taxMinor: gst.taxMinor,
            cgstMinor: gst.cgstMinor,
            sgstMinor: gst.sgstMinor,
            igstMinor: gst.igstMinor,
            taxInclusive: gst.taxInclusive,
            totalMinor: finalTotalMinor,
            discountCode: totals.appliedDiscountCode,
            shippingAddressJson: {
              ...input.shippingAddress,
              name: input.customerName,
              phone: input.customerPhone ?? '',
              weightGrams: totalWeight,
              ...(codRiskFlag ? { codRiskFlag } : {}),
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
          if (isOnlinePayment && line.trackInventory) {
            await tx.insert(inventoryReservations).values({
              tenantId,
              variantId: line.variantId,
              checkoutSessionId: order!.id,
              quantity: line.quantity,
              status: 'HELD',
              expiresAt: new Date(Date.now() + 10 * 60 * 1000),
            });
          }
        }

        // Mark matching open/abandoned checkout session as COMPLETED
        if (input.recoveryToken) {
          await tx
            .update(checkoutSessions)
            .set({ status: 'COMPLETED', orderId: order!.id, updatedAt: new Date() })
            .where(eq(checkoutSessions.recoveryToken, input.recoveryToken));
        } else {
          await tx
            .update(checkoutSessions)
            .set({ status: 'COMPLETED', orderId: order!.id, updatedAt: new Date() })
            .where(
              and(
                eq(checkoutSessions.email, input.customerEmail),
                inArray(checkoutSessions.status, ['OPEN', 'ABANDONED']),
              ),
            );
        }

        return {
          orderId: order!.id,
          orderNumber: order!.orderNumber,
          currency: order!.currency,
          subtotalMinor: order!.subtotalMinor,
          discountMinor: order!.discountMinor,
          shippingMinor: order!.shippingMinor,
          taxMinor: order!.taxMinor,
          cgstMinor: order!.cgstMinor,
          sgstMinor: order!.sgstMinor,
          igstMinor: order!.igstMinor,
          taxInclusive: order!.taxInclusive,
          totalMinor: order!.totalMinor,
          status: order!.status,
          paymentStatus: order!.paymentStatus,
          paymentMethod: order!.paymentProvider,
          codRiskFlag: codRiskFlag ?? null,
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

    const updated = await withTenantContext(blueprintDb, tenantId, async (tx) => {
      const [ord] = await tx
        .select()
        .from(orders)
        .where(
          and(
            eq(orders.orderNumber, body.orderNumber),
            eq(orders.paymentOrderId, body.razorpayOrderId),
          ),
        )
        .limit(1);
      if (!ord) return null;
      if (ord.paymentStatus === 'PAID') return ord;

      const [paid] = await tx
        .update(orders)
        .set({
          status: 'CONFIRMED',
          paymentStatus: 'PAID',
          paymentRefId: body.razorpayPaymentId,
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
