import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

// -----------------------------------------------------------------------------
// PLATFORM-LEVEL TABLES (Not RLS-restricted by single tenant)
// -----------------------------------------------------------------------------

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
  (t) => [index('session_user_idx').on(t.userId)],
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
  (t) => [index('account_user_idx').on(t.userId)],
);

export const verification = pgTable('verification', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow(),
});

export const onboardingStates = pgTable('onboarding_states', {
  userId: text('user_id')
    .primaryKey()
    .references(() => user.id, { onDelete: 'cascade' }),
  currentStep: text('current_step').notNull().default('BACKUP_PASSWORD'),
  authProvider: text('auth_provider').notNull().default('email'),
  passwordSkipped: boolean('password_skipped').notNull().default(false),
  pendingStoreName: text('pending_store_name'),
  pendingStoreSlug: text('pending_store_slug'),
  pendingCountry: text('pending_country').notNull().default('IN'),
  pendingCurrency: text('pending_currency').notNull().default('INR'),
  pendingTemplateId: text('pending_template_id').notNull().default('minimal'),
  selectedSubscriptionId: uuid('selected_subscription_id'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const verificationOtps = pgTable(
  'verification_otps',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    identifier: text('identifier').notNull(),
    purpose: text('purpose').notNull(), // MERCHANT_AUTH | BUYER_AUTH | EMAIL_VERIFY
    tenantId: uuid('tenant_id'), // null for platform merchant auth, set for storefront buyer OTP
    codeHash: text('code_hash').notNull(),
    attempts: integer('attempts').notNull().default(0),
    isUsed: boolean('is_used').notNull().default(false),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('verification_otps_lookup_idx').on(t.identifier, t.purpose)],
);

export const saasPlans = pgTable('saas_plans', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(), // "starter", "growth", "scale"
  name: text('name').notNull(),
  description: text('description').notNull(),
  priceMonthlyMinor: integer('price_monthly_minor').notNull(), // e.g. 49900 = ₹499.00
  priceYearlyMinor: integer('price_yearly_minor').notNull(),
  currency: text('currency').notNull().default('INR'),
  limitsJson: jsonb('limits_json')
    .$type<{
      maxProducts: number;
      maxStaff: number;
      customDomain: boolean;
      staticExport: boolean;
    }>()
    .notNull(),
  razorpayPlanMonthlyId: text('razorpay_plan_monthly_id'),
  razorpayPlanYearlyId: text('razorpay_plan_yearly_id'),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tenants = pgTable(
  'tenants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerUserId: text('owner_user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'restrict' }),
    name: text('name').notNull(),
    slug: text('slug').notNull(), // urban-loom -> urban-loom.shop.sterova.tech
    country: text('country').notNull().default('IN'),
    currency: text('currency').notNull().default('INR'),
    status: text('status').notNull().default('PROVISIONING'), // PROVISIONING | ACTIVE | SUSPENDED
    planId: uuid('plan_id').references(() => saasPlans.id),
    planStatus: text('plan_status').notNull().default('TRIALING'), // TRIALING | ACTIVE | PAST_DUE | CANCELED
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
    pastDueUntil: timestamp('past_due_until', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('tenants_slug_uidx').on(t.slug)],
);

export const saasSubscriptions = pgTable(
  'saas_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id').references(() => tenants.id, { onDelete: 'cascade' }),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    planId: uuid('plan_id')
      .references(() => saasPlans.id)
      .notNull(),
    billingCycle: text('billing_cycle').notNull().default('MONTHLY'), // MONTHLY | YEARLY
    provider: text('provider').notNull(), // "razorpay_platform" | "trial" | "bypass_unconfigured"
    razorpayOrderId: text('razorpay_order_id'),
    razorpayPaymentId: text('razorpay_payment_id'),
    razorpaySubscriptionId: text('razorpay_subscription_id'),
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull().default('INR'),
    status: text('status').notNull().default('PENDING'), // PENDING | TRIALING | ACTIVE | PAST_DUE | CANCELED
    trialEndsAt: timestamp('trial_ends_at', { withTimezone: true }),
    gracePeriodEndsAt: timestamp('grace_period_ends_at', { withTimezone: true }),
    cancelAtPeriodEnd: boolean('cancel_at_period_end').notNull().default(false),
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index('saas_subs_user_idx').on(t.userId),
    index('saas_subs_tenant_idx').on(t.tenantId),
    index('saas_subs_rzp_sub_idx').on(t.razorpaySubscriptionId),
  ],
);

export const provisioningJobs = pgTable(
  'provisioning_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    idempotencyKey: text('idempotency_key').notNull().unique(),
    templateId: text('template_id').notNull().default('minimal'),
    status: text('status').notNull().default('QUEUED'), // QUEUED | RUNNING | COMPLETED | FAILED
    stepsJson: jsonb('steps_json')
      .$type<
        Array<{ key: string; label: string; status: 'pending' | 'running' | 'done' | 'failed' }>
      >()
      .notNull(),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [index('provisioning_jobs_tenant_idx').on(t.tenantId)],
);

export const webhookInbox = pgTable(
  'webhook_inbox',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    provider: text('provider').notNull(), // platform_razorpay | merchant_razorpay | merchant_stripe
    eventId: text('event_id').notNull(),
    eventType: text('event_type').notNull(),
    tenantId: uuid('tenant_id'),
    rawPayload: text('raw_payload').notNull(),
    processingStatus: text('processing_status').notNull().default('RECEIVED'),
    errorMessage: text('error_message'),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (t) => [uniqueIndex('webhook_inbox_provider_event_uidx').on(t.provider, t.eventId)],
);

// -----------------------------------------------------------------------------
// TENANT-ISOLATED TABLES (Protected by mandatory PostgreSQL Row-Level Security)
// -----------------------------------------------------------------------------

export const organizationMembers = pgTable(
  'organization_members',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    userId: text('user_id')
      .references(() => user.id, { onDelete: 'cascade' })
      .notNull(),
    role: text('role').notNull().default('VIEWER'), // OWNER | ADMIN | EDITOR | FULFILLMENT | VIEWER
    invitedByUserId: text('invited_by_user_id'),
    status: text('status').notNull().default('ACTIVE'), // INVITED | ACTIVE | DISABLED
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('org_members_tenant_user_uidx').on(t.tenantId, t.userId),
    index('org_members_tenant_idx').on(t.tenantId),
  ],
);

export const storeDomains = pgTable(
  'store_domains',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    hostname: text('hostname').notNull(), // "urban-loom.billionbiz.tech" or "shop.urbanloom.com"
    type: text('type').notNull().default('SUBDOMAIN'), // SUBDOMAIN | CUSTOM
    isPrimary: boolean('is_primary').notNull().default(false),
    status: text('status').notNull().default('ACTIVE'), // PENDING_DNS | PROVISIONING_SSL | ACTIVE | ERROR
    sslStatus: text('ssl_status').notNull().default('ACTIVE'), // PENDING_DNS | PROVISIONING_SSL | ACTIVE | ERROR
    vercelDomainId: text('vercel_domain_id'),
    dnsRecordsJson: jsonb('dns_records_json')
      .$type<Array<{ type: string; name: string; value: string }>>()
      .notNull()
      .default([]),
    verificationError: text('verification_error'),
    lastCheckedAt: timestamp('last_checked_at', { withTimezone: true }),
    cfCustomHostnameId: text('cf_custom_hostname_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('store_domains_hostname_uidx').on(t.hostname),
    index('store_domains_tenant_idx').on(t.tenantId),
  ],
);

export const storeProjects = pgTable(
  'store_projects',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    templateId: text('template_id').notNull().default('minimal'),
    draftManifest: jsonb('draft_manifest').$type<StoreProjectManifest>().notNull(),
    publishedReleaseId: uuid('published_release_id'),
    taxConfigJson: jsonb('tax_config_json')
      .$type<{
        taxInclusive: boolean;
        gstin: string;
        originState: string;
        defaultTaxRate: number;
      }>()
      .notNull()
      .default({ taxInclusive: true, gstin: '', originState: '', defaultTaxRate: 18 }),
    trackingPixelsJson: jsonb('tracking_pixels_json')
      .$type<{
        metaPixelId: string;
        ga4MeasurementId: string;
        gtmContainerId: string;
      }>()
      .notNull()
      .default({ metaPixelId: '', ga4MeasurementId: '', gtmContainerId: '' }),
    checkoutSettingsJson: jsonb('checkout_settings_json')
      .$type<{
        codOtpEnabled: boolean;
        codOtpThresholdMinor: number;
        highRiskAutoFlag: boolean;
      }>()
      .notNull()
      .default({ codOtpEnabled: false, codOtpThresholdMinor: 200000, highRiskAutoFlag: true }),
    draftRevision: integer('draft_revision').notNull().default(1),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('store_projects_tenant_idx').on(t.tenantId)],
);

export const storeReleases = pgTable(
  'store_releases',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    projectId: uuid('project_id')
      .references(() => storeProjects.id, { onDelete: 'cascade' })
      .notNull(),
    version: integer('version').notNull(),
    manifest: jsonb('manifest').$type<StoreProjectManifest>().notNull(),
    publishedByUserId: text('published_by_user_id').notNull(),
    note: text('note'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('store_releases_project_ver_uidx').on(t.projectId, t.version),
    index('store_releases_tenant_idx').on(t.tenantId),
  ],
);

export const collections = pgTable(
  'collections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    handle: text('handle').notNull(),
    description: text('description').default(''),
    imageUrl: text('image_url'),
    isStarterSample: boolean('is_starter_sample').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('collections_tenant_handle_uidx').on(t.tenantId, t.handle)],
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    collectionId: uuid('collection_id').references(() => collections.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    handle: text('handle').notNull(),
    descriptionHtml: text('description_html').default(''),
    status: text('status').notNull().default('ACTIVE'), // ACTIVE | DRAFT | ARCHIVED
    vendor: text('vendor'),
    productType: text('product_type'),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    featuredImageUrl: text('featured_image_url'),
    mediaJson: jsonb('media_json')
      .$type<Array<{ url: string; alt?: string }>>()
      .notNull()
      .default([]),
    priceMinor: integer('price_minor').notNull(),
    compareAtMinor: integer('compare_at_minor'),
    hsnCode: text('hsn_code'),
    taxRate: integer('tax_rate').notNull().default(18),
    weightGrams: integer('weight_grams').notNull().default(500),
    seoTitle: text('seo_title'),
    seoDescription: text('seo_description'),
    isStarterSample: boolean('is_starter_sample').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('products_tenant_handle_uidx').on(t.tenantId, t.handle),
    index('products_tenant_status_idx').on(t.tenantId, t.status),
  ],
);

export const productVariants = pgTable(
  'product_variants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    productId: uuid('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    sku: text('sku'),
    barcode: text('barcode'),
    priceMinor: integer('price_minor').notNull(),
    compareAtMinor: integer('compare_at_minor'),
    imageUrl: text('image_url'),
    weightGrams: integer('weight_grams'),
    costMinor: integer('cost_minor'),
    inventoryQty: integer('inventory_qty').notNull().default(0),
    reservedQty: integer('reserved_qty').notNull().default(0),
    trackInventory: boolean('track_inventory').notNull().default(true),
    allowBackorder: boolean('allow_backorder').notNull().default(false),
    optionsJson: jsonb('options_json').$type<Record<string, string>>().notNull().default({}),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('variants_tenant_product_idx').on(t.tenantId, t.productId)],
);

export const customers = pgTable(
  'customers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    email: text('email').notNull(),
    fullName: text('full_name').notNull().default(''),
    phone: text('phone'),
    notes: text('notes'),
    tags: jsonb('tags').$type<string[]>().notNull().default([]),
    defaultAddressJson: jsonb('default_address_json').$type<Record<string, unknown>>(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('customers_tenant_email_uidx').on(t.tenantId, t.email),
    index('customers_tenant_idx').on(t.tenantId),
  ],
);

export const discounts = pgTable(
  'discounts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    code: text('code').notNull(),
    type: text('type').notNull().default('PERCENTAGE'), // PERCENTAGE | FIXED | FREE_SHIPPING
    value: integer('value').notNull().default(0), // integer % (0-100) or minor units
    minSubtotalMinor: integer('min_subtotal_minor').notNull().default(0),
    usageLimit: integer('usage_limit'),
    perCustomerLimit: integer('per_customer_limit'),
    usedCount: integer('used_count').notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('discounts_tenant_code_uidx').on(t.tenantId, t.code)],
);

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    customerId: uuid('customer_id').references(() => customers.id, { onDelete: 'set null' }),
    orderNumber: text('order_number').notNull(),
    customerEmail: text('customer_email').notNull(),
    status: text('status').notNull().default('PENDING'), // PENDING | CONFIRMED | FULFILLED | CANCELLED | REFUNDED
    paymentStatus: text('payment_status').notNull().default('UNPAID'), // UNPAID | AUTHORIZED | PAID | PARTIALLY_REFUNDED | REFUNDED | FAILED
    paymentProvider: text('payment_provider').notNull().default('cod'), // razorpay | stripe | cod | mock
    paymentOrderId: text('payment_order_id'),
    paymentRefId: text('payment_ref_id'),
    currency: text('currency').notNull().default('INR'),
    subtotalMinor: integer('subtotal_minor').notNull(),
    discountMinor: integer('discount_minor').notNull().default(0),
    shippingMinor: integer('shipping_minor').notNull().default(0),
    taxMinor: integer('tax_minor').notNull().default(0),
    cgstMinor: integer('cgst_minor').notNull().default(0),
    sgstMinor: integer('sgst_minor').notNull().default(0),
    igstMinor: integer('igst_minor').notNull().default(0),
    taxInclusive: boolean('tax_inclusive').notNull().default(true),
    gstSnapshotJson: jsonb('gst_snapshot_json').$type<Record<string, unknown>>(),
    totalMinor: integer('total_minor').notNull(),
    refundedMinor: integer('refunded_minor').notNull().default(0),
    discountCode: text('discount_code'),
    shippingAddressJson: jsonb('shipping_address_json').$type<Record<string, unknown>>(),
    fulfillmentStatus: text('fulfillment_status').notNull().default('UNFULFILLED'),
    trackingNumber: text('tracking_number'),
    trackingCarrier: text('tracking_carrier'),
    shiprocketOrderId: text('shiprocket_order_id'),
    shiprocketShipmentId: text('shiprocket_shipment_id'),
    isHighRiskCod: boolean('is_high_risk_cod').notNull().default(false),
    codVerifiedAt: timestamp('cod_verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('orders_tenant_number_uidx').on(t.tenantId, t.orderNumber),
    index('orders_tenant_created_idx').on(t.tenantId, t.createdAt),
  ],
);

export const orderItems = pgTable(
  'order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    orderId: uuid('order_id')
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull(),
    productId: uuid('product_id').references(() => products.id, { onDelete: 'set null' }),
    variantId: uuid('variant_id').references(() => productVariants.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    variantTitle: text('variant_title').notNull().default('Default'),
    sku: text('sku'),
    quantity: integer('quantity').notNull(),
    unitPriceMinor: integer('unit_price_minor').notNull(),
    lineTotalMinor: integer('line_total_minor').notNull(),
    imageUrl: text('image_url'),
  },
  (t) => [index('order_items_tenant_order_idx').on(t.tenantId, t.orderId)],
);

// Per-merchant encrypted payment & shipping provider vault (NEVER stored in .env)
export const storePaymentProviders = pgTable(
  'store_payment_providers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    providerKey: text('provider_key').notNull(), // razorpay | stripe | shiprocket | cod
    environment: text('environment').notNull().default('TEST'), // TEST | LIVE
    status: text('status').notNull().default('PENDING'), // PENDING | ACTIVE | DEGRADED | DISABLED
    accountIdentifier: text('account_identifier').notNull().default(''),
    ciphertext: text('ciphertext').notNull(),
    iv: text('iv').notNull(),
    tag: text('tag').notNull(),
    keyVersion: text('key_version').notNull().default('v1'),
    webhookSecretCiphertext: text('webhook_secret_ciphertext'),
    webhookSecretIv: text('webhook_secret_iv'),
    webhookSecretTag: text('webhook_secret_tag'),
    settingsJson: jsonb('settings_json').$type<Record<string, unknown>>().notNull().default({}),
    lastVerifiedAt: timestamp('last_verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('store_pay_prov_tenant_key_env_uidx').on(t.tenantId, t.providerKey, t.environment),
    index('store_pay_prov_tenant_idx').on(t.tenantId),
  ],
);

export const storeSubscribers = pgTable(
  'store_subscribers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    email: text('email').notNull(),
    name: text('name'),
    source: text('source').notNull().default('newsletter'), // newsletter | contact_form
    message: text('message'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('store_subscribers_tenant_idx').on(t.tenantId)],
);

export const webhooks = pgTable(
  'webhooks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    url: text('url').notNull(),
    eventsJson: jsonb('events_json').$type<string[]>().notNull().default([]),
    secretCiphertext: text('secret_ciphertext').notNull(),
    secretIv: text('secret_iv').notNull(),
    secretTag: text('secret_tag').notNull(),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('webhooks_tenant_idx').on(t.tenantId)],
);

export const webhookDeliveries = pgTable(
  'webhook_deliveries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    webhookId: uuid('webhook_id')
      .references(() => webhooks.id, { onDelete: 'cascade' })
      .notNull(),
    eventType: text('event_type').notNull(),
    payloadJson: jsonb('payload_json').$type<Record<string, unknown>>().notNull(),
    statusCode: integer('status_code'),
    status: text('status').notNull().default('PENDING'), // PENDING | DELIVERED | FAILED
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
  },
  (t) => [index('webhook_deliveries_tenant_idx').on(t.tenantId)],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    actorUserId: text('actor_user_id'),
    action: text('action').notNull(),
    resourceType: text('resource_type').notNull(),
    resourceId: text('resource_id'),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().notNull().default({}),
    ipAddress: text('ip_address'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('audit_logs_tenant_created_idx').on(t.tenantId, t.createdAt)],
);

// -----------------------------------------------------------------------------
// PHASES 2–4 TENANT-ISOLATED TABLES (RLS-ENFORCED IN 0004_phases234_shopify_plus.sql)
// -----------------------------------------------------------------------------

export const inventoryReservations = pgTable(
  'inventory_reservations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    variantId: uuid('variant_id')
      .references(() => productVariants.id, { onDelete: 'cascade' })
      .notNull(),
    checkoutSessionId: uuid('checkout_session_id'),
    quantity: integer('quantity').notNull(),
    status: text('status').notNull().default('HELD'), // HELD | COMMITTED | RELEASED
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('inv_res_tenant_variant_idx').on(t.tenantId, t.variantId, t.status)],
);

export const shippingZones = pgTable(
  'shipping_zones',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    countriesJson: jsonb('countries_json').$type<string[]>().notNull().default(['IN']),
    statesJson: jsonb('states_json').$type<string[]>().notNull().default([]),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('shipping_zones_tenant_idx').on(t.tenantId)],
);

export const shippingRates = pgTable(
  'shipping_rates',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    zoneId: uuid('zone_id')
      .references(() => shippingZones.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    type: text('type').notNull().default('FLAT'), // FLAT | FREE_ABOVE | WEIGHT
    amountMinor: integer('amount_minor').notNull().default(0),
    freeAboveMinor: integer('free_above_minor'),
    minWeightGrams: integer('min_weight_grams'),
    maxWeightGrams: integer('max_weight_grams'),
    estimatedDays: text('estimated_days').notNull().default('3-5 business days'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('shipping_rates_tenant_zone_idx').on(t.tenantId, t.zoneId)],
);

export const checkoutSessions = pgTable(
  'checkout_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    email: text('email'),
    phone: text('phone'),
    cartSnapshotJson: jsonb('cart_snapshot_json')
      .$type<Array<{ variantId: string; quantity: number; title?: string; priceMinor?: number }>>()
      .notNull()
      .default([]),
    shippingAddressJson: jsonb('shipping_address_json').$type<Record<string, unknown>>(),
    recoveryToken: text('recovery_token').notNull().unique(),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    abandonedEmailSentAt: timestamp('abandoned_email_sent_at', { withTimezone: true }),
    status: text('status').notNull().default('OPEN'), // OPEN | COMPLETED | ABANDONED | EXPIRED
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('checkout_sessions_tenant_idx').on(t.tenantId, t.status)],
);

export const returnRequests = pgTable(
  'return_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    orderId: uuid('order_id')
      .references(() => orders.id, { onDelete: 'cascade' })
      .notNull(),
    orderNumber: text('order_number').notNull(),
    customerEmail: text('customer_email').notNull(),
    reason: text('reason').notNull(),
    status: text('status').notNull().default('REQUESTED'), // REQUESTED | APPROVED | REJECTED | REFUNDED
    resolutionNote: text('resolution_note'),
    refundAmountMinor: integer('refund_amount_minor'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('return_requests_tenant_idx').on(t.tenantId, t.status)],
);

export const storeAnalyticsDaily = pgTable(
  'store_analytics_daily',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    dateKey: text('date_key').notNull(),
    pageViews: integer('page_views').notNull().default(0),
    sessions: integer('sessions').notNull().default(0),
    viewProduct: integer('view_product').notNull().default(0),
    addToCart: integer('add_to_cart').notNull().default(0),
    beginCheckout: integer('begin_checkout').notNull().default(0),
    ordersPaid: integer('orders_paid').notNull().default(0),
    revenueMinor: integer('revenue_minor').notNull().default(0),
    refundedMinor: integer('refunded_minor').notNull().default(0),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('store_analytics_tenant_date_uidx').on(t.tenantId, t.dateKey)],
);

export const catalogImportJobs = pgTable(
  'catalog_import_jobs',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    direction: text('direction').notNull().default('IMPORT'), // IMPORT | EXPORT
    status: text('status').notNull().default('QUEUED'), // QUEUED | RUNNING | COMPLETED | FAILED
    totalRows: integer('total_rows').notNull().default(0),
    processedRows: integer('processed_rows').notNull().default(0),
    errorsJson: jsonb('errors_json')
      .$type<Array<{ row: number; error: string }>>()
      .notNull()
      .default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (t) => [index('catalog_import_jobs_tenant_idx').on(t.tenantId)],
);

export const notificationChannels = pgTable(
  'notification_channels',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    channel: text('channel').notNull(), // whatsapp_cloud | custom_webhook
    enabled: boolean('enabled').notNull().default(true),
    eventsJson: jsonb('events_json')
      .$type<string[]>()
      .notNull()
      .default(['order.confirmed', 'order.shipped', 'checkout.abandoned']),
    accountLabel: text('account_label').notNull().default(''),
    configCiphertext: text('config_ciphertext').notNull(),
    configIv: text('config_iv').notNull(),
    configTag: text('config_tag').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [uniqueIndex('notification_channels_tenant_channel_uidx').on(t.tenantId, t.channel)],
);

export const productReviews = pgTable(
  'product_reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    productId: uuid('product_id')
      .references(() => products.id, { onDelete: 'cascade' })
      .notNull(),
    orderId: uuid('order_id').references(() => orders.id, { onDelete: 'set null' }),
    buyerEmail: text('buyer_email').notNull(),
    buyerName: text('buyer_name').notNull().default('Verified Buyer'),
    rating: integer('rating').notNull(),
    title: text('title').notNull().default(''),
    body: text('body').notNull().default(''),
    mediaUrlsJson: jsonb('media_urls_json').$type<string[]>().notNull().default([]),
    status: text('status').notNull().default('PENDING'), // PENDING | APPROVED | REJECTED
    verifiedPurchase: boolean('verified_purchase').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('product_reviews_tenant_product_idx').on(t.tenantId, t.productId, t.status)],
);

// -----------------------------------------------------------------------------
// EDITOR v2.0 FOUNDATION TABLES (RLS-ENFORCED IN 0005_editor_v2_foundations.sql)
// -----------------------------------------------------------------------------

export const storeThemePresets = pgTable(
  'store_theme_presets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    scope: text('scope').notNull().default('full'), // full | colors | typography | buttons | layout | effects | custom-css
    envelopeJson: jsonb('envelope_json').$type<Record<string, unknown>>().notNull(),
    createdByUserId: text('created_by_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('store_theme_presets_tenant_idx').on(t.tenantId, t.scope)],
);

export const storeMediaAssets = pgTable(
  'store_media_assets',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    r2Key: text('r2_key').notNull(),
    cdnUrl: text('cdn_url').notNull(),
    mimeType: text('mime_type').notNull(),
    width: integer('width'),
    height: integer('height'),
    altText: text('alt_text').notNull().default(''),
    bytes: integer('bytes').notNull().default(0),
    uploadedByUserId: text('uploaded_by_user_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex('store_media_assets_tenant_r2_uidx').on(t.tenantId, t.r2Key),
    index('store_media_assets_tenant_idx').on(t.tenantId, t.createdAt),
  ],
);

export const storePreviewTokens = pgTable(
  'store_preview_tokens',
  {
    tokenHash: text('token_hash').primaryKey(),
    tenantId: uuid('tenant_id')
      .references(() => tenants.id, { onDelete: 'cascade' })
      .notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdByUserId: text('created_by_user_id').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('store_preview_tokens_tenant_idx').on(t.tenantId, t.expiresAt)],
);
