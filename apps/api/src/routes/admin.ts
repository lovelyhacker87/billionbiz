import crypto from 'node:crypto';
import {
  decryptCredentials,
  encryptCredentials,
  maskCredential,
  slugifyStoreName,
} from '@billionbiz/core';
import {
  collections,
  customers,
  discounts,
  integrationConnections,
  orders,
  organizations,
  productVariants,
  products,
  storeDomains,
  storePages,
  stores,
} from '@billionbiz/db/schema';
import { and, desc, eq, inArray } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { auth } from '../auth.js';
import { db } from '../db.js';

function toWebHeaders(req: FastifyRequest): Headers {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v) headers.append(k, Array.isArray(v) ? v.join(', ') : v);
  }
  return headers;
}

async function requireStoreContext(req: FastifyRequest, reply: FastifyReply) {
  const session = await auth.api.getSession({ headers: toWebHeaders(req) });
  if (!session?.user) {
    reply.code(401).send({ error: 'UNAUTHORIZED', message: 'Please sign in.' });
    return null;
  }

  const orgRows = await db
    .select()
    .from(organizations)
    .where(eq(organizations.ownerUserId, session.user.id))
    .limit(1);
  const org = orgRows[0];
  if (!org) {
    reply.code(404).send({ error: 'NO_STORE', message: 'Complete onboarding first.' });
    return null;
  }

  const storeRows = await db
    .select()
    .from(stores)
    .where(eq(stores.organizationId, org.id))
    .limit(1);
  const store = storeRows[0];
  if (!store) {
    reply.code(404).send({ error: 'NO_STORE', message: 'Store not found.' });
    return null;
  }

  return { user: session.user, organization: org, store };
}

const ProductVariantInputSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1).default('Default'),
  sku: z.string().trim().optional().nullable(),
  barcode: z.string().trim().optional().nullable(),
  priceMinor: z.number().int().min(0),
  compareAtMinor: z.number().int().min(0).optional().nullable(),
  costMinor: z.number().int().min(0).optional().nullable(),
  inventoryQuantity: z.number().int().min(0).default(0),
  trackInventory: z.boolean().default(true),
  allowBackorder: z.boolean().default(false),
});

const UpsertProductSchema = z.object({
  title: z.string().trim().min(2).max(160),
  handle: z.string().trim().optional(),
  description: z.string().optional().default(''),
  status: z.enum(['draft', 'active', 'archived']).default('draft'),
  vendor: z.string().trim().optional().nullable(),
  productType: z.string().trim().optional().nullable(),
  tags: z.array(z.string()).default([]),
  media: z.array(z.object({ url: z.string().url(), alt: z.string().optional() })).default([]),
  variants: z.array(ProductVariantInputSchema).min(1),
});

const UpsertCollectionSchema = z.object({
  title: z.string().trim().min(2).max(120),
  handle: z.string().trim().optional(),
  description: z.string().optional().default(''),
  imageUrl: z.string().optional().nullable(),
  productIds: z.array(z.string()).default([]),
  isActive: z.boolean().default(true),
});

const UpsertDiscountSchema = z.object({
  code: z.string().trim().toUpperCase().min(2).max(32),
  type: z.enum(['PERCENTAGE', 'FIXED', 'FREE_SHIPPING']).default('PERCENTAGE'),
  value: z.number().int().min(0),
  minSubtotalMinor: z.number().int().min(0).default(0),
  usageLimit: z.number().int().min(1).optional().nullable(),
  isActive: z.boolean().default(true),
});

const SavePluginSchema = z.object({
  environment: z.enum(['TEST', 'LIVE']).default('TEST'),
  credentials: z.record(z.string(), z.string().min(1)),
  settings: z.record(z.string(), z.unknown()).default({}),
});

export async function registerAdminRoutes(app: FastifyInstance) {
  // ── Dashboard Overview & Analytics ─────────────────────────────────────────
  app.get('/api/v1/admin/overview', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;

    const [storeOrders, storeProducts, storeCustomers, storePlugins, domainRows] =
      await Promise.all([
        db
          .select()
          .from(orders)
          .where(eq(orders.storeId, ctx.store.id))
          .orderBy(desc(orders.createdAt)),
        db.select().from(products).where(eq(products.storeId, ctx.store.id)),
        db.select().from(customers).where(eq(customers.storeId, ctx.store.id)),
        db
          .select({
            providerKey: integrationConnections.providerKey,
            status: integrationConnections.status,
          })
          .from(integrationConnections)
          .where(eq(integrationConnections.storeId, ctx.store.id)),
        db.select().from(storeDomains).where(eq(storeDomains.storeId, ctx.store.id)),
      ]);

    const totalRevenueMinor = storeOrders
      .filter((o) => o.status !== 'CANCELLED')
      .reduce((sum, o) => sum + o.totalMinor, 0);
    const activeOrdersCount = storeOrders.filter(
      (o) => o.status === 'PENDING' || o.status === 'CONFIRMED',
    ).length;
    const avgOrderMinor =
      storeOrders.length > 0 ? Math.round(totalRevenueMinor / storeOrders.length) : 0;

    return {
      store: {
        ...ctx.store,
        domain: domainRows.find((d) => d.isPrimary)?.domain ?? `${ctx.store.slug}.billionbiz.com`,
      },
      metrics: {
        totalRevenueMinor,
        ordersCount: storeOrders.length,
        activeOrdersCount,
        productsCount: storeProducts.length,
        activeProductsCount: storeProducts.filter((p) => p.status === 'active').length,
        customersCount: storeCustomers.length,
        avgOrderMinor,
        connectedPluginsCount: storePlugins.filter((p) => p.status === 'ACTIVE').length,
      },
      recentOrders: storeOrders.slice(0, 6),
    };
  });

  // ── Products & Variants CRUD ───────────────────────────────────────────────
  app.get('/api/v1/admin/products', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;

    const prods = await db
      .select()
      .from(products)
      .where(eq(products.storeId, ctx.store.id))
      .orderBy(desc(products.updatedAt));
    if (prods.length === 0) return { products: [] };

    const vars = await db
      .select()
      .from(productVariants)
      .where(
        and(
          eq(productVariants.storeId, ctx.store.id),
          inArray(
            productVariants.productId,
            prods.map((p) => p.id),
          ),
        ),
      );
    const byProd = new Map<string, typeof vars>();
    for (const v of vars) {
      const list = byProd.get(v.productId) ?? [];
      list.push(v);
      byProd.set(v.productId, list);
    }

    return {
      products: prods.map((p) => ({
        ...p,
        variants: byProd.get(p.id) ?? [],
      })),
    };
  });

  app.post('/api/v1/admin/products', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;

    const parsed = UpsertProductSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_PRODUCT', message: parsed.error.issues[0]?.message });
    }

    const productId = `prod-${crypto.randomUUID()}`;
    const handle =
      slugifyStoreName(parsed.data.handle || parsed.data.title) || `product-${Date.now()}`;

    await db.transaction(async (tx) => {
      await tx.insert(products).values({
        id: productId,
        storeId: ctx.store.id,
        title: parsed.data.title,
        handle,
        description: parsed.data.description,
        status: parsed.data.status,
        vendor: parsed.data.vendor ?? null,
        productType: parsed.data.productType ?? null,
        tags: parsed.data.tags,
        media: parsed.data.media,
      });

      for (const v of parsed.data.variants) {
        await tx.insert(productVariants).values({
          id: `var-${crypto.randomUUID()}`,
          storeId: ctx.store.id,
          productId,
          title: v.title,
          sku: v.sku ?? null,
          barcode: v.barcode ?? null,
          priceMinor: v.priceMinor,
          compareAtMinor: v.compareAtMinor ?? null,
          costMinor: v.costMinor ?? null,
          inventoryQuantity: v.inventoryQuantity,
          trackInventory: v.trackInventory,
          allowBackorder: v.allowBackorder,
        });
      }
    });

    return reply.code(201).send({ id: productId, handle });
  });

  app.delete('/api/v1/admin/products/:id', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const { id } = req.params as { id: string };
    await db.delete(products).where(and(eq(products.id, id), eq(products.storeId, ctx.store.id)));
    return { deleted: true };
  });

  // ── Inventory Adjust ───────────────────────────────────────────────────────
  app.patch('/api/v1/admin/inventory/:variantId', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const { variantId } = req.params as { variantId: string };
    const parsed = z
      .object({
        inventoryQuantity: z.number().int().min(0),
        trackInventory: z.boolean().optional(),
        allowBackorder: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_INVENTORY', message: 'Invalid quantity.' });
    }
    await db
      .update(productVariants)
      .set({
        inventoryQuantity: parsed.data.inventoryQuantity,
        ...(parsed.data.trackInventory !== undefined
          ? { trackInventory: parsed.data.trackInventory }
          : {}),
        ...(parsed.data.allowBackorder !== undefined
          ? { allowBackorder: parsed.data.allowBackorder }
          : {}),
        updatedAt: new Date(),
      })
      .where(and(eq(productVariants.id, variantId), eq(productVariants.storeId, ctx.store.id)));
    return { updated: true };
  });

  // ── Collections CRUD ───────────────────────────────────────────────────────
  app.get('/api/v1/admin/collections', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const rows = await db
      .select()
      .from(collections)
      .where(eq(collections.storeId, ctx.store.id))
      .orderBy(desc(collections.createdAt));
    return { collections: rows };
  });

  app.post('/api/v1/admin/collections', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const parsed = UpsertCollectionSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_COLLECTION', message: parsed.error.issues[0]?.message });
    }
    const id = `col-${crypto.randomUUID()}`;
    const handle = slugifyStoreName(parsed.data.handle || parsed.data.title);
    await db.insert(collections).values({
      id,
      storeId: ctx.store.id,
      title: parsed.data.title,
      handle,
      description: parsed.data.description,
      imageUrl: parsed.data.imageUrl ?? null,
      productIds: parsed.data.productIds,
      isActive: parsed.data.isActive,
    });
    return reply.code(201).send({ id, handle });
  });

  app.delete('/api/v1/admin/collections/:id', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const { id } = req.params as { id: string };
    await db
      .delete(collections)
      .where(and(eq(collections.id, id), eq(collections.storeId, ctx.store.id)));
    return { deleted: true };
  });

  // ── Orders Management ──────────────────────────────────────────────────────
  app.get('/api/v1/admin/orders', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.storeId, ctx.store.id))
      .orderBy(desc(orders.createdAt));
    return { orders: rows };
  });

  app.patch('/api/v1/admin/orders/:id/status', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const { id } = req.params as { id: string };
    const parsed = z
      .object({
        status: z.enum(['PENDING', 'CONFIRMED', 'FULFILLED', 'CANCELLED', 'REFUNDED']),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_STATUS', message: 'Invalid order status.' });
    }
    await db
      .update(orders)
      .set({ status: parsed.data.status, updatedAt: new Date() })
      .where(and(eq(orders.id, id), eq(orders.storeId, ctx.store.id)));
    return { updated: true, status: parsed.data.status };
  });

  // ── Customers Directory ────────────────────────────────────────────────────
  app.get('/api/v1/admin/customers', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const [custRows, orderRows] = await Promise.all([
      db.select().from(customers).where(eq(customers.storeId, ctx.store.id)),
      db.select().from(orders).where(eq(orders.storeId, ctx.store.id)),
    ]);

    const agg = new Map<
      string,
      { email: string; ordersCount: number; spentMinor: number; name: string }
    >();
    for (const c of custRows) {
      agg.set(c.email, { email: c.email, ordersCount: 0, spentMinor: 0, name: c.fullName });
    }
    for (const o of orderRows) {
      const addr = (o.shippingAddress ?? {}) as { fullName?: string };
      const cur = agg.get(o.customerEmail) ?? {
        email: o.customerEmail,
        ordersCount: 0,
        spentMinor: 0,
        name: addr.fullName ?? '',
      };
      cur.ordersCount += 1;
      if (o.status !== 'CANCELLED') cur.spentMinor += o.totalMinor;
      if (!cur.name && addr.fullName) cur.name = addr.fullName;
      agg.set(o.customerEmail, cur);
    }

    return { customers: Array.from(agg.values()) };
  });

  // ── Discounts CRUD ─────────────────────────────────────────────────────────
  app.get('/api/v1/admin/discounts', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const rows = await db
      .select()
      .from(discounts)
      .where(eq(discounts.storeId, ctx.store.id))
      .orderBy(desc(discounts.createdAt));
    return { discounts: rows };
  });

  app.post('/api/v1/admin/discounts', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const parsed = UpsertDiscountSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_DISCOUNT', message: parsed.error.issues[0]?.message });
    }
    const id = `disc-${crypto.randomUUID()}`;
    await db.insert(discounts).values({
      id,
      storeId: ctx.store.id,
      ...parsed.data,
    });
    return reply.code(201).send({ id, code: parsed.data.code });
  });

  app.delete('/api/v1/admin/discounts/:id', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const { id } = req.params as { id: string };
    await db
      .delete(discounts)
      .where(and(eq(discounts.id, id), eq(discounts.storeId, ctx.store.id)));
    return { deleted: true };
  });

  // ── Online Store Pages ─────────────────────────────────────────────────────
  app.get('/api/v1/admin/pages', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const rows = await db.select().from(storePages).where(eq(storePages.storeId, ctx.store.id));
    return { pages: rows };
  });

  // ── Per-Store Encrypted Plugin Vault (Razorpay, Shiprocket, Stripe, etc.) ──
  // Plaintext secrets are NEVER returned and NEVER stored in .env files.
  app.get('/api/v1/admin/plugins', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const rows = await db
      .select({
        id: integrationConnections.id,
        providerKey: integrationConnections.providerKey,
        environment: integrationConnections.environment,
        status: integrationConnections.status,
        accountIdentifier: integrationConnections.accountIdentifier,
        settings: integrationConnections.settings,
        lastVerifiedAt: integrationConnections.lastVerifiedAt,
        lastErrorCode: integrationConnections.lastErrorCode,
        updatedAt: integrationConnections.updatedAt,
      })
      .from(integrationConnections)
      .where(eq(integrationConnections.storeId, ctx.store.id));

    return { connections: rows };
  });

  app.post('/api/v1/admin/plugins/:provider', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const { provider } = req.params as { provider: string };
    const providerKey = provider.trim().toLowerCase();
    const parsed = SavePluginSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_CREDENTIALS', message: parsed.error.issues[0]?.message });
    }

    const { environment, credentials, settings } = parsed.data;
    const encCtx = {
      organizationId: ctx.organization.id,
      storeId: ctx.store.id,
      providerKey,
      environment,
    };

    const envelope = encryptCredentials(credentials, encCtx);
    let accountIdentifier = `${providerKey}_configured`;
    if (providerKey === 'razorpay' && credentials.keyId) {
      accountIdentifier = maskCredential(credentials.keyId);
    } else if (providerKey === 'shiprocket' && credentials.email) {
      accountIdentifier = credentials.email;
    } else if (providerKey === 'stripe' && credentials.publishableKey) {
      accountIdentifier = maskCredential(credentials.publishableKey);
    } else if (credentials.pixelId || credentials.measurementId) {
      accountIdentifier = maskCredential(credentials.pixelId ?? credentials.measurementId);
    }

    const webhookEnvelope = credentials.webhookSecret
      ? encryptCredentials(
          { webhookSecret: credentials.webhookSecret },
          { ...encCtx, providerKey: `${providerKey}_webhook` },
        )
      : null;

    await db
      .insert(integrationConnections)
      .values({
        id: `conn-${crypto.randomUUID()}`,
        organizationId: ctx.organization.id,
        storeId: ctx.store.id,
        providerKey,
        environment,
        status: 'PENDING',
        accountIdentifier,
        ciphertext: envelope.ciphertext,
        iv: envelope.iv,
        tag: envelope.tag,
        keyVersion: envelope.keyVersion,
        webhookSecretCiphertext: webhookEnvelope?.ciphertext ?? null,
        webhookSecretIv: webhookEnvelope?.iv ?? null,
        webhookSecretTag: webhookEnvelope?.tag ?? null,
        settings,
      })
      .onConflictDoUpdate({
        target: [
          integrationConnections.storeId,
          integrationConnections.providerKey,
          integrationConnections.environment,
        ],
        set: {
          accountIdentifier,
          ciphertext: envelope.ciphertext,
          iv: envelope.iv,
          tag: envelope.tag,
          keyVersion: envelope.keyVersion,
          webhookSecretCiphertext: webhookEnvelope?.ciphertext ?? null,
          webhookSecretIv: webhookEnvelope?.iv ?? null,
          webhookSecretTag: webhookEnvelope?.tag ?? null,
          settings,
          status: 'PENDING',
          lastVerifiedAt: null,
          updatedAt: new Date(),
        },
      });

    return { providerKey, environment, accountIdentifier, status: 'PENDING' };
  });

  app.post('/api/v1/admin/plugins/:provider/test', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const { provider } = req.params as { provider: string };
    const providerKey = provider.trim().toLowerCase();
    const environment =
      (req.body as { environment?: string })?.environment === 'LIVE' ? 'LIVE' : 'TEST';

    const [conn] = await db
      .select()
      .from(integrationConnections)
      .where(
        and(
          eq(integrationConnections.storeId, ctx.store.id),
          eq(integrationConnections.providerKey, providerKey),
          eq(integrationConnections.environment, environment),
        ),
      )
      .limit(1);

    if (!conn) {
      return reply.code(404).send({
        error: 'NOT_CONFIGURED',
        message: `Save ${providerKey} (${environment}) keys first.`,
      });
    }

    try {
      const creds = decryptCredentials(
        {
          ciphertext: conn.ciphertext,
          iv: conn.iv,
          tag: conn.tag,
          keyVersion: conn.keyVersion,
        },
        {
          organizationId: ctx.organization.id,
          storeId: ctx.store.id,
          providerKey,
          environment,
        },
      ) as Record<string, string>;

      if (providerKey === 'razorpay') {
        const res = await fetch('https://api.razorpay.com/v1/orders?count=1', {
          headers: {
            Authorization: `Basic ${Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64')}`,
          },
        });
        if (!res.ok) throw new Error('Razorpay rejected these credentials.');
      } else if (providerKey === 'shiprocket') {
        const res = await fetch('https://apiv2.shiprocket.in/v1/external/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: creds.email, password: creds.password }),
        });
        if (!res.ok) throw new Error('Shiprocket rejected these credentials.');
      }

      await db
        .update(integrationConnections)
        .set({ status: 'ACTIVE', lastVerifiedAt: new Date(), lastErrorCode: null })
        .where(eq(integrationConnections.id, conn.id));

      return { verified: true, status: 'ACTIVE', verifiedAt: new Date().toISOString() };
    } catch (err) {
      await db
        .update(integrationConnections)
        .set({ status: 'DEGRADED', lastErrorCode: 'VERIFY_FAILED' })
        .where(eq(integrationConnections.id, conn.id));
      return reply.code(400).send({
        verified: false,
        error: 'VERIFY_FAILED',
        message: err instanceof Error ? err.message : 'Verification failed.',
      });
    }
  });

  app.post('/api/v1/admin/plugins/:provider/disconnect', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const { provider } = req.params as { provider: string };
    const providerKey = provider.trim().toLowerCase();
    const environment =
      (req.body as { environment?: string })?.environment === 'LIVE' ? 'LIVE' : 'TEST';

    await db
      .update(integrationConnections)
      .set({
        status: 'DISCONNECTED',
        ciphertext: '',
        iv: '',
        tag: '',
        webhookSecretCiphertext: null,
        webhookSecretIv: null,
        webhookSecretTag: null,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(integrationConnections.storeId, ctx.store.id),
          eq(integrationConnections.providerKey, providerKey),
          eq(integrationConnections.environment, environment),
        ),
      );
    return { disconnected: true };
  });

  // ── Store Settings ─────────────────────────────────────────────────────────
  app.patch('/api/v1/admin/settings', async (req, reply) => {
    const ctx = await requireStoreContext(req, reply);
    if (!ctx) return;
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(80).optional(),
        currency: z.string().length(3).toUpperCase().optional(),
        country: z.string().length(2).toUpperCase().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_SETTINGS', message: 'Invalid settings.' });
    }
    const [updated] = await db
      .update(stores)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(stores.id, ctx.store.id))
      .returning();
    return { store: updated };
  });
}
