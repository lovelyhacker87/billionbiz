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
// PLATFORM-LEVEL TABLES (Not RLS-restricted by single store)
// -----------------------------------------------------------------------------

export const saasPlans = pgTable('saas_plans', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(), // "starter", "growth", "scale"
  name: text('name').notNull(),
  description: text('description').notNull(),
  priceMonthlyMinor: integer('price_monthly_minor').notNull(), // e.g., 49900 = ₹499.00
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
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const tenants = pgTable(
  'tenants',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerUserId: text('owner_user_id').notNull(), // Better Auth user ID
    name: text('name').notNull(),
    slug: text('slug').notNull(), // urban-loom -> urban-loom.yourdomain.tech
    country: text('country').notNull().default('IN'),
    currency: text('currency').notNull().default('INR'),
    status: text('status').notNull().default('PROVISIONING'), // PROVISIONING | ACTIVE | SUSPENDED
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
    userId: text('user_id').notNull(),
    planId: uuid('plan_id')
      .references(() => saasPlans.id)
      .notNull(),
    billingCycle: text('billing_cycle').notNull().default('MONTHLY'), // MONTHLY | YEARLY
    provider: text('provider').notNull(), // "razorpay_platform" | "bypass_unconfigured"
    razorpayOrderId: text('razorpay_order_id'),
    razorpayPaymentId: text('razorpay_payment_id'),
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull().default('INR'),
    status: text('status').notNull().default('PENDING'), // PENDING | ACTIVE | PAST_DUE | CANCELED
    currentPeriodEnd: timestamp('current_period_end', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index('saas_subs_user_idx').on(t.userId)],
);

export const provisioningJobs = pgTable('provisioning_jobs', {
  id: uuid('id').defaultRandom().primaryKey(),
  tenantId: uuid('tenant_id')
    .references(() => tenants.id, { onDelete: 'cascade' })
    .notNull(),
  userId: text('user_id').notNull(),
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
});

// -----------------------------------------------------------------------------
// TENANT-ISOLATED TABLES (Protected by PostgreSQL Row-Level Security)
// -----------------------------------------------------------------------------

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
    status: text('status').notNull().default('ACTIVE'), // PENDING_DNS | ACTIVE | FAILED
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
    featuredImageUrl: text('featured_image_url'),
    priceMinor: integer('price_minor').notNull(),
    compareAtMinor: integer('compare_at_minor'),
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
    priceMinor: integer('price_minor').notNull(),
    inventoryQty: integer('inventory_qty').notNull().default(0),
    trackInventory: boolean('track_inventory').notNull().default(true),
  },
  (t) => [index('variants_tenant_product_idx').on(t.tenantId, t.productId)],
);
