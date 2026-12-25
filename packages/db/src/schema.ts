import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// ── Enums ────────────────────────────────────────────────────────────────────

export const storeStatusEnum = pgEnum('store_status', ['PROVISIONING', 'ACTIVE', 'SUSPENDED']);
export const integrationEnvEnum = pgEnum('integration_env', ['TEST', 'LIVE']);
export const integrationStatusEnum = pgEnum('integration_status', [
  'PENDING',
  'ACTIVE',
  'DEGRADED',
  'DISABLED',
  'DISCONNECTED',
]);
export const orderStatusEnum = pgEnum('order_status', [
  'PENDING',
  'CONFIRMED',
  'FULFILLED',
  'CANCELLED',
  'REFUNDED',
]);
export const paymentStatusEnum = pgEnum('payment_status', [
  'UNPAID',
  'AUTHORIZED',
  'PAID',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
  'FAILED',
]);

// ── Better Auth Core Tables (Identity, Sessions, Linked OAuth Accounts) ──────

export const user = pgTable('user', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  emailVerified: boolean('email_verified').notNull().default(false),
  image: text('image'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const session = pgTable(
  'session',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
  },
  (table) => [index('session_user_idx').on(table.userId)],
);

export const account = pgTable(
  'account',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('account_user_idx').on(table.userId)],
);

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

// ── Resumable Onboarding, Platform SaaS Billing & Store Provisioning Jobs ────

export const onboardingStates = pgTable('onboarding_states', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  currentStep: text('current_step').notNull().default('BACKUP_PASSWORD'),
  authProvider: text('auth_provider').notNull().default('email'),
  passwordSkipped: boolean('password_skipped').notNull().default(false),
  pendingStoreId: text('pending_store_id'),
  pendingStoreName: text('pending_store_name'),
  pendingStoreSlug: text('pending_store_slug'),
  pendingCountry: text('pending_country').notNull().default('IN'),
  pendingCurrency: text('pending_currency').notNull().default('INR'),
  pendingTemplateId: text('pending_template_id').notNull().default('atelier-minimal'),
  selectedSubscriptionId: text('selected_subscription_id'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

// Strictly BillionBiz SaaS subscription billing (NOT merchant store payments!)
export const saasSubscriptions = pgTable(
  'saas_subscriptions',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    organizationId: text('organization_id'),
    planCode: text('plan_code').notNull().default('STARTER'),
    billingCycle: text('billing_cycle').notNull().default('monthly'),
    currency: text('currency').notNull().default('INR'),
    amountMinor: integer('amount_minor').notNull().default(0),
    status: text('status').notNull().default('PENDING'), // PENDING | ACTIVE | BYPASSED | CANCELLED
    provider: text('provider').notNull().default('PLATFORM_RAZORPAY'),
    providerOrderId: text('provider_order_id'),
    providerPaymentId: text('provider_payment_id'),
    paidAt: timestamp('paid_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('saas_subs_user_idx').on(table.userId)],
);

export const storeProvisioningJobs = pgTable(
  'store_provisioning_jobs',
  {
    id: text('id').primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    storeId: text('store_id').notNull(),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    status: text('status').notNull().default('QUEUED'), // QUEUED | RUNNING | COMPLETED | FAILED
    checklist: jsonb('checklist')
      .$type<
        Array<{
          key: 'workspace' | 'storefront' | 'domain';
          label: string;
          status: 'pending' | 'running' | 'done' | 'failed';
        }>
      >()
      .notNull(),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('prov_jobs_store_idx').on(table.storeId)],
);

// ── Multi-Tenant Identity & Store Core ───────────────────────────────────────

export const organizations = pgTable('organizations', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  slug: text('slug').notNull().unique(),
  ownerUserId: text('owner_user_id').notNull(),
  planCode: text('plan_code').notNull().default('STARTER'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const stores = pgTable(
  'stores',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    status: storeStatusEnum('status').notNull().default('PROVISIONING'),
    currency: text('currency').notNull().default('INR'),
    country: text('country').notNull().default('IN'),
    activeReleaseId: text('active_release_id'),
    capabilities: jsonb('capabilities')
      .$type<{ ecommerce: boolean; pos: boolean; appointments: boolean }>()
      .notNull()
      .default({ ecommerce: true, pos: false, appointments: false }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('stores_org_idx').on(table.organizationId)],
);

export const storeDomains = pgTable(
  'store_domains',
  {
    id: text('id').primaryKey(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    domain: text('domain').notNull().unique(),
    isPrimary: boolean('is_primary').notNull().default(false),
    isVerified: boolean('is_verified').notNull().default(false),
    sslStatus: text('ssl_status').notNull().default('PENDING'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('store_domains_store_idx').on(table.storeId)],
);

// ── Per-Store Encrypted Plugin Vault (NO merchant secrets in .env!) ──────────

export const integrationConnections = pgTable(
  'integration_connections',
  {
    id: text('id').primaryKey(),
    organizationId: text('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    providerKey: text('provider_key').notNull(), // razorpay | shiprocket | stripe | etc.
    environment: integrationEnvEnum('environment').notNull().default('TEST'),
    status: integrationStatusEnum('status').notNull().default('PENDING'),
    accountIdentifier: text('account_identifier').notNull().default(''),
    // AES-256-GCM envelope ciphertext bound via AAD to (org, store, provider, env)
    ciphertext: text('ciphertext').notNull(),
    iv: text('iv').notNull(),
    tag: text('tag').notNull(),
    keyVersion: text('key_version').notNull().default('v1'),
    webhookSecretCiphertext: text('webhook_secret_ciphertext'),
    webhookSecretIv: text('webhook_secret_iv'),
    webhookSecretTag: text('webhook_secret_tag'),
    settings: jsonb('settings').$type<Record<string, unknown>>().notNull().default({}),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    lastErrorCode: text('last_error_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('integration_store_provider_env_uq').on(
      table.storeId,
      table.providerKey,
      table.environment,
    ),
    index('integration_store_idx').on(table.storeId),
  ],
);

// ── OTP Verification (HMAC-hashed codes sent via Resend) ─────────────────────

export const verificationOtps = pgTable(
  'verification_otps',
  {
    id: text('id').primaryKey(),
    identifier: text('identifier').notNull(),
    purpose: text('purpose').notNull(),
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    isUsed: boolean('is_used').notNull().default(false),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('otps_identifier_purpose_idx').on(table.identifier, table.purpose)],
);

// ── Storefront Theme, Pages & Atomic Release Snapshots ───────────────────────

export const storeThemes = pgTable('store_themes', {
  id: text('id').primaryKey(),
  storeId: text('store_id')
    .notNull()
    .unique()
    .references(() => stores.id, { onDelete: 'cascade' }),
  presetName: text('preset_name').notNull().default('modern'),
  palette: jsonb('palette').$type<Record<string, unknown>>().notNull().default({}),
  typography: jsonb('typography').$type<Record<string, unknown>>().notNull().default({}),
  buttons: jsonb('buttons').$type<Record<string, unknown>>().notNull().default({}),
  effects: jsonb('effects').$type<Record<string, unknown>>().notNull().default({}),
  version: integer('version').notNull().default(1),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const storePages = pgTable(
  'store_pages',
  {
    id: text('id').primaryKey(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    path: text('path').notNull(),
    type: text('type').notNull().default('standard'),
    category: text('category').notNull().default('storefront'),
    status: text('status').notNull().default('draft'),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    draftSections: jsonb('draft_sections').$type<unknown[]>().notNull().default([]),
    pageProps: jsonb('page_props').$type<Record<string, unknown>>().notNull().default({}),
    isSystem: boolean('is_system').notNull().default(false),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('store_pages_store_path_uq').on(table.storeId, table.path)],
);

export const storeReleases = pgTable(
  'store_releases',
  {
    id: text('id').primaryKey(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    releaseNumber: integer('release_number').notNull(),
    contentHash: text('content_hash').notNull(),
    snapshot: jsonb('snapshot').$type<Record<string, unknown>>().notNull(),
    publishedBy: text('published_by'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('store_releases_number_uq').on(table.storeId, table.releaseNumber)],
);

// ── Catalog & ACID Inventory Locking ─────────────────────────────────────────

export const products = pgTable(
  'products',
  {
    id: text('id').primaryKey(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    handle: text('handle').notNull(),
    description: text('description').default(''),
    status: text('status').notNull().default('draft'), // draft | active | archived
    vendor: text('vendor'),
    productType: text('product_type'),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    media: jsonb('media').$type<Array<{ url: string; alt?: string }>>().notNull().default([]),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('products_store_handle_uq').on(table.storeId, table.handle)],
);

export const productVariants = pgTable(
  'product_variants',
  {
    id: text('id').primaryKey(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    title: text('title').notNull().default('Default'),
    sku: text('sku'),
    barcode: text('barcode'),
    priceMinor: integer('price_minor').notNull(),
    compareAtMinor: integer('compare_at_minor'),
    costMinor: integer('cost_minor'),
    inventoryQuantity: integer('inventory_quantity').notNull().default(0),
    reservedQuantity: integer('reserved_quantity').notNull().default(0),
    trackInventory: boolean('track_inventory').notNull().default(true),
    allowBackorder: boolean('allow_backorder').notNull().default(false),
    options: jsonb('options').$type<Record<string, string>>().notNull().default({}),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('variants_store_product_idx').on(table.storeId, table.productId)],
);

// ── Collections, Customers & Discounts (Phase 4 Merchant Admin) ──────────────

export const collections = pgTable(
  'collections',
  {
    id: text('id').primaryKey(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    handle: text('handle').notNull(),
    description: text('description').default(''),
    imageUrl: text('image_url'),
    productIds: jsonb('product_ids').$type<string[]>().notNull().default([]),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('collections_store_handle_uq').on(table.storeId, table.handle)],
);

export const customers = pgTable(
  'customers',
  {
    id: text('id').primaryKey(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    email: text('email').notNull(),
    fullName: text('full_name').notNull().default(''),
    phone: text('phone').default(''),
    notes: text('notes').default(''),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('customers_store_email_uq').on(table.storeId, table.email)],
);

export const discounts = pgTable(
  'discounts',
  {
    id: text('id').primaryKey(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    code: text('code').notNull(),
    type: text('type').notNull().default('PERCENTAGE'), // PERCENTAGE | FIXED | FREE_SHIPPING
    value: integer('value').notNull().default(0), // % or minor units
    minSubtotalMinor: integer('min_subtotal_minor').notNull().default(0),
    usageLimit: integer('usage_limit'),
    usedCount: integer('used_count').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [uniqueIndex('discounts_store_code_uq').on(table.storeId, table.code)],
);

// ── Orders & Idempotent Webhook Inbox ────────────────────────────────────────

export const orders = pgTable(
  'orders',
  {
    id: text('id').primaryKey(),
    storeId: text('store_id')
      .notNull()
      .references(() => stores.id, { onDelete: 'cascade' }),
    orderNumber: text('order_number').notNull(),
    customerEmail: text('customer_email').notNull(),
    status: orderStatusEnum('status').notNull().default('PENDING'),
    paymentStatus: paymentStatusEnum('payment_status').notNull().default('UNPAID'),
    currency: text('currency').notNull().default('INR'),
    subtotalMinor: integer('subtotal_minor').notNull(),
    taxMinor: integer('tax_minor').notNull().default(0),
    shippingMinor: integer('shipping_minor').notNull().default(0),
    discountMinor: integer('discount_minor').notNull().default(0),
    totalMinor: integer('total_minor').notNull(),
    lineItems: jsonb('line_items').$type<unknown[]>().notNull().default([]),
    shippingAddress: jsonb('shipping_address').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('orders_store_number_uq').on(table.storeId, table.orderNumber),
    index('orders_store_created_idx').on(table.storeId, table.createdAt),
  ],
);

export const webhookInbox = pgTable(
  'webhook_inbox',
  {
    id: text('id').primaryKey(),
    provider: text('provider').notNull(),
    eventId: text('event_id').notNull(),
    eventType: text('event_type').notNull(),
    storeId: text('store_id'),
    rawPayload: text('raw_payload').notNull(),
    processingStatus: text('processing_status').notNull().default('RECEIVED'),
    errorMessage: text('error_message'),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (table) => [uniqueIndex('webhook_inbox_provider_event_uq').on(table.provider, table.eventId)],
);
