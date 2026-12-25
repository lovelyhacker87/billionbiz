import crypto from 'node:crypto';
import { decryptCredentials } from '@billionbiz/core';
import {
  integrationConnections,
  orders,
  productVariants,
  products,
  storePages,
  storeReleases,
  storeThemes,
  stores,
} from '@billionbiz/db/schema';
import { and, desc, eq, ilike, inArray, or } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { db } from '../db.js';

const CheckoutSchema = z.object({
  customerEmail: z.string().trim().toLowerCase().email('Enter a valid email address'),
  paymentMethod: z.enum(['COD', 'RAZORPAY']).default('COD'),
  shippingAddress: z.object({
    fullName: z.string().trim().min(2),
    phone: z.string().trim().min(6),
    line1: z.string().trim().min(3),
    city: z.string().trim().min(2),
    state: z.string().trim().min(2),
    postalCode: z.string().trim().min(3),
    country: z.string().trim().default('India'),
  }),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().min(1),
        quantity: z.number().int().min(1).max(99),
      }),
    )
    .min(1, 'Cart is empty'),
});

const VerifyCheckoutSchema = z.object({
  orderId: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().regex(/^[a-fA-F0-9]{64}$/),
});

async function resolveActiveStoreBySlug(slug: string) {
  const clean = slug.trim().toLowerCase();
  const rows = await db.select().from(stores).where(eq(stores.slug, clean)).limit(1);
  return rows[0] ?? null;
}

async function getStorefrontCatalog(storeId: string) {
  const productRows = await db
    .select()
    .from(products)
    .where(and(eq(products.storeId, storeId), eq(products.status, 'active')))
    .orderBy(desc(products.createdAt));

  if (productRows.length === 0) return [];

  const variantRows = await db
    .select()
    .from(productVariants)
    .where(
      and(
        eq(productVariants.storeId, storeId),
        inArray(
          productVariants.productId,
          productRows.map((p) => p.id),
        ),
      ),
    );

  const byProduct = new Map<string, typeof variantRows>();
  for (const v of variantRows) {
    const list = byProduct.get(v.productId) ?? [];
    list.push(v);
    byProduct.set(v.productId, list);
  }

  return productRows.map((p) => ({
    id: p.id,
    title: p.title,
    handle: p.handle,
    description: p.description ?? '',
    vendor: p.vendor,
    productType: p.productType,
    tags: p.tags,
    media: p.media,
    variants: (byProduct.get(p.id) ?? []).map((v) => ({
      id: v.id,
      title: v.title,
      sku: v.sku,
      priceMinor: v.priceMinor,
      compareAtMinor: v.compareAtMinor,
      inventoryQuantity: v.inventoryQuantity,
      reservedQuantity: v.reservedQuantity,
      trackInventory: v.trackInventory,
      allowBackorder: v.allowBackorder,
      options: v.options,
    })),
  }));
}

async function getEnabledPaymentMethods(storeId: string) {
  const rzpRows = await db
    .select({
      id: integrationConnections.id,
      environment: integrationConnections.environment,
      status: integrationConnections.status,
      accountIdentifier: integrationConnections.accountIdentifier,
    })
    .from(integrationConnections)
    .where(
      and(
        eq(integrationConnections.storeId, storeId),
        eq(integrationConnections.providerKey, 'razorpay'),
        eq(integrationConnections.status, 'ACTIVE'),
      ),
    )
    .limit(1);

  return {
    cod: true,
    razorpay: rzpRows.length > 0,
    razorpayEnvironment: rzpRows[0]?.environment ?? null,
  };
}

export async function registerStorefrontRoutes(app: FastifyInstance) {
  // Resolve complete storefront payload (published release OR draft preview)
  app.get('/api/v1/storefront/:slug', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const { preview } = req.query as { preview?: string };
    const store = await resolveActiveStoreBySlug(slug);
    if (!store) {
      return reply.code(404).send({ error: 'STORE_NOT_FOUND', message: 'Store not found.' });
    }

    const [themeRow] = await db
      .select()
      .from(storeThemes)
      .where(eq(storeThemes.storeId, store.id))
      .limit(1);

    const isDraft = preview === 'draft';
    const pageRows = await db.select().from(storePages).where(eq(storePages.storeId, store.id));

    let releaseSnapshot: Record<string, unknown> | null = null;
    if (!isDraft && store.activeReleaseId) {
      const [rel] = await db
        .select()
        .from(storeReleases)
        .where(eq(storeReleases.id, store.activeReleaseId))
        .limit(1);
      releaseSnapshot = rel?.snapshot ?? null;
    }

    const [catalog, paymentMethods] = await Promise.all([
      getStorefrontCatalog(store.id),
      getEnabledPaymentMethods(store.id),
    ]);

    return {
      store: {
        id: store.id,
        name: store.name,
        slug: store.slug,
        currency: store.currency,
        country: store.country,
        status: store.status,
      },
      previewMode: isDraft,
      theme: themeRow ?? null,
      releaseSnapshot,
      pages: pageRows.map((p) => ({
        id: p.id,
        name: p.name,
        path: p.path,
        type: p.type,
        status: p.status,
        sections: p.draftSections,
        seoTitle: p.seoTitle,
        seoDescription: p.seoDescription,
      })),
      products: catalog,
      paymentMethods,
    };
  });

  // Search products inside a single tenant
  app.get('/api/v1/storefront/:slug/search', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const q = ((req.query as { q?: string })?.q ?? '').trim();
    const store = await resolveActiveStoreBySlug(slug);
    if (!store) {
      return reply.code(404).send({ error: 'STORE_NOT_FOUND', message: 'Store not found.' });
    }
    if (!q) {
      return { products: await getStorefrontCatalog(store.id) };
    }
    const matching = await db
      .select()
      .from(products)
      .where(
        and(
          eq(products.storeId, store.id),
          eq(products.status, 'active'),
          or(ilike(products.title, `%${q}%`), ilike(products.description, `%${q}%`)),
        ),
      )
      .limit(40);
    const catalog = await getStorefrontCatalog(store.id);
    const ids = new Set(matching.map((m) => m.id));
    return { products: catalog.filter((p) => ids.has(p.id)) };
  });

  // Strict ACID single-page checkout with server-calculated totals & row locks
  app.post('/api/v1/storefront/:slug/checkout', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const parsed = CheckoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_CHECKOUT', message: parsed.error.issues[0]?.message });
    }

    const store = await resolveActiveStoreBySlug(slug);
    if (!store || store.status !== 'ACTIVE') {
      return reply.code(404).send({ error: 'STORE_UNAVAILABLE', message: 'Store unavailable.' });
    }

    // Sort variant IDs canonically to eliminate lock-order deadlocks under concurrency
    const requestedItems = [...parsed.data.items].sort((a, b) =>
      a.variantId.localeCompare(b.variantId),
    );

    const txResult = await db.transaction(async (tx) => {
      let subtotalMinor = 0;
      const lineItems: Array<{
        productId: string;
        variantId: string;
        title: string;
        variantTitle: string;
        unitPriceMinor: number;
        quantity: number;
        lineTotalMinor: number;
      }> = [];

      for (const item of requestedItems) {
        const [variant] = await tx
          .select()
          .from(productVariants)
          .where(
            and(
              eq(productVariants.id, item.variantId),
              eq(productVariants.productId, item.productId),
              eq(productVariants.storeId, store.id),
            ),
          )
          .for('update');

        if (!variant) {
          throw new Error(`Product variant unavailable: ${item.variantId}`);
        }

        const [product] = await tx
          .select()
          .from(products)
          .where(and(eq(products.id, variant.productId), eq(products.storeId, store.id)))
          .limit(1);

        if (!product || product.status !== 'active') {
          throw new Error('One of the items in your cart is no longer available.');
        }

        const available = variant.inventoryQuantity - variant.reservedQuantity;
        if (variant.trackInventory && !variant.allowBackorder && available < item.quantity) {
          throw new Error(`Only ${Math.max(0, available)} left in stock for "${product.title}".`);
        }

        // Reserve stock atomically inside the locked transaction
        if (variant.trackInventory) {
          await tx
            .update(productVariants)
            .set({
              reservedQuantity: variant.reservedQuantity + item.quantity,
              updatedAt: new Date(),
            })
            .where(eq(productVariants.id, variant.id));
        }

        const lineTotalMinor = variant.priceMinor * item.quantity;
        subtotalMinor += lineTotalMinor;
        lineItems.push({
          productId: product.id,
          variantId: variant.id,
          title: product.title,
          variantTitle: variant.title,
          unitPriceMinor: variant.priceMinor,
          quantity: item.quantity,
          lineTotalMinor,
        });
      }

      const shippingMinor = subtotalMinor >= 149900 ? 0 : 9900; // Free over ₹1,499
      const taxMinor = Math.round(subtotalMinor * 0.18); // Default 18% GST estimate (server-derived)
      const totalMinor = subtotalMinor + shippingMinor + taxMinor;
      const orderId = `ord-${crypto.randomUUID()}`;
      const orderNumber = `BB-${Date.now().toString().slice(-6)}-${Math.floor(Math.random() * 90 + 10)}`;

      await tx.insert(orders).values({
        id: orderId,
        storeId: store.id,
        orderNumber,
        customerEmail: parsed.data.customerEmail,
        status: parsed.data.paymentMethod === 'COD' ? 'CONFIRMED' : 'PENDING',
        paymentStatus: 'UNPAID',
        currency: store.currency,
        subtotalMinor,
        taxMinor,
        shippingMinor,
        discountMinor: 0,
        totalMinor,
        lineItems,
        shippingAddress: parsed.data.shippingAddress,
      });

      return { orderId, orderNumber, subtotalMinor, taxMinor, shippingMinor, totalMinor };
    });

    // If COD, return confirmed order immediately
    if (parsed.data.paymentMethod === 'COD') {
      return {
        orderId: txResult.orderId,
        orderNumber: txResult.orderNumber,
        paymentMethod: 'COD',
        status: 'CONFIRMED',
        currency: store.currency,
        subtotalMinor: txResult.subtotalMinor,
        taxMinor: txResult.taxMinor,
        shippingMinor: txResult.shippingMinor,
        totalMinor: txResult.totalMinor,
      };
    }

    // Per-store encrypted Razorpay order (NEVER reads platform .env!)
    const [conn] = await db
      .select()
      .from(integrationConnections)
      .where(
        and(
          eq(integrationConnections.storeId, store.id),
          eq(integrationConnections.providerKey, 'razorpay'),
          eq(integrationConnections.status, 'ACTIVE'),
        ),
      )
      .limit(1);

    if (!conn) {
      return reply.code(400).send({
        error: 'RAZORPAY_NOT_ENABLED',
        message:
          'Online payment is not enabled for this store yet. Please choose Cash on Delivery.',
      });
    }

    const creds = decryptCredentials(
      {
        ciphertext: conn.ciphertext,
        iv: conn.iv,
        tag: conn.tag,
        keyVersion: conn.keyVersion,
      },
      {
        organizationId: conn.organizationId,
        storeId: store.id,
        providerKey: 'razorpay',
        environment: conn.environment,
      },
    ) as { keyId?: string; keySecret?: string };

    if (!creds.keyId || !creds.keySecret) {
      return reply.code(503).send({
        error: 'INVALID_STORE_GATEWAY',
        message: 'Store payment credentials are incomplete.',
      });
    }

    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${Buffer.from(`${creds.keyId}:${creds.keySecret}`).toString('base64')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: txResult.totalMinor,
        currency: store.currency,
        receipt: txResult.orderNumber,
        notes: { storeId: store.id, orderId: txResult.orderId },
      }),
    });

    if (!rzpRes.ok) {
      return reply.code(502).send({
        error: 'GATEWAY_ERROR',
        message: 'Could not initialize Razorpay checkout. Please try again.',
      });
    }

    const rzpOrder = (await rzpRes.json()) as { id: string };
    return {
      orderId: txResult.orderId,
      orderNumber: txResult.orderNumber,
      paymentMethod: 'RAZORPAY',
      razorpayOrderId: rzpOrder.id,
      razorpayKeyId: creds.keyId,
      currency: store.currency,
      totalMinor: txResult.totalMinor,
    };
  });

  // Verify per-store Razorpay payment capture
  app.post('/api/v1/storefront/:slug/checkout/verify', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const parsed = VerifyCheckoutSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply
        .code(400)
        .send({ error: 'INVALID_PAYLOAD', message: 'Invalid verification payload.' });
    }
    const store = await resolveActiveStoreBySlug(slug);
    if (!store) {
      return reply.code(404).send({ error: 'STORE_NOT_FOUND', message: 'Store not found.' });
    }
    const [conn] = await db
      .select()
      .from(integrationConnections)
      .where(
        and(
          eq(integrationConnections.storeId, store.id),
          eq(integrationConnections.providerKey, 'razorpay'),
          eq(integrationConnections.status, 'ACTIVE'),
        ),
      )
      .limit(1);
    if (!conn) {
      return reply
        .code(400)
        .send({ error: 'RAZORPAY_NOT_ENABLED', message: 'Gateway not configured.' });
    }
    const creds = decryptCredentials(
      {
        ciphertext: conn.ciphertext,
        iv: conn.iv,
        tag: conn.tag,
        keyVersion: conn.keyVersion,
      },
      {
        organizationId: conn.organizationId,
        storeId: store.id,
        providerKey: 'razorpay',
        environment: conn.environment,
      },
    ) as { keySecret?: string };

    if (!creds.keySecret) {
      return reply.code(500).send({ error: 'MISSING_SECRET', message: 'Gateway secret missing.' });
    }

    const expected = crypto
      .createHmac('sha256', creds.keySecret)
      .update(`${parsed.data.razorpayOrderId}|${parsed.data.razorpayPaymentId}`)
      .digest('hex');
    const valid =
      expected.length === parsed.data.razorpaySignature.length &&
      crypto.timingSafeEqual(
        Buffer.from(expected, 'hex'),
        Buffer.from(parsed.data.razorpaySignature, 'hex'),
      );

    if (!valid) {
      return reply
        .code(400)
        .send({ error: 'INVALID_SIGNATURE', message: 'Payment signature mismatch.' });
    }

    await db
      .update(orders)
      .set({ status: 'CONFIRMED', paymentStatus: 'PAID', updatedAt: new Date() })
      .where(and(eq(orders.id, parsed.data.orderId), eq(orders.storeId, store.id)));

    return {
      verified: true,
      orderId: parsed.data.orderId,
      status: 'CONFIRMED',
      paymentStatus: 'PAID',
    };
  });

  // Customer order lookup for /account
  app.get('/api/v1/storefront/:slug/orders/lookup', async (req, reply) => {
    const { slug } = req.params as { slug: string };
    const { email, orderNumber } = req.query as { email?: string; orderNumber?: string };
    const store = await resolveActiveStoreBySlug(slug);
    if (!store) {
      return reply.code(404).send({ error: 'STORE_NOT_FOUND', message: 'Store not found.' });
    }
    if (!email) {
      return reply
        .code(400)
        .send({ error: 'EMAIL_REQUIRED', message: 'Provide your email address.' });
    }
    const cleanEmail = email.trim().toLowerCase();
    const rows = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        paymentStatus: orders.paymentStatus,
        currency: orders.currency,
        totalMinor: orders.totalMinor,
        lineItems: orders.lineItems,
        createdAt: orders.createdAt,
      })
      .from(orders)
      .where(
        orderNumber
          ? and(
              eq(orders.storeId, store.id),
              eq(orders.customerEmail, cleanEmail),
              eq(orders.orderNumber, orderNumber.trim()),
            )
          : and(eq(orders.storeId, store.id), eq(orders.customerEmail, cleanEmail)),
      )
      .orderBy(desc(orders.createdAt))
      .limit(20);

    return { orders: rows };
  });
}
