import { z } from 'zod';

// ── Multi-Tenant Store & Plan Contracts ──────────────────────────────────────

export const PlanCodeSchema = z.enum(['STARTER', 'GROWTH', 'SCALE']);
export type PlanCode = z.infer<typeof PlanCodeSchema>;

export const IntegrationEnvironmentSchema = z.enum(['TEST', 'LIVE']);
export type IntegrationEnvironment = z.infer<typeof IntegrationEnvironmentSchema>;

export const PluginProviderKeySchema = z.enum([
  'razorpay',
  'shiprocket',
  'stripe',
  'delhivery',
  'whatsapp',
  'google_analytics',
  'meta_pixel',
]);
export type PluginProviderKey = z.infer<typeof PluginProviderKeySchema>;

export const StoreSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, 'Store handle must be at least 3 characters')
  .max(48, 'Store handle must be at most 48 characters')
  .regex(
    /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/,
    'Only lowercase letters, numbers, and hyphens allowed',
  );

export const CreateStoreSchema = z.object({
  name: z.string().trim().min(2).max(80),
  slug: StoreSlugSchema,
  currency: z.string().length(3).toUpperCase().default('INR'),
  country: z.string().length(2).toUpperCase().default('IN'),
});
export type CreateStoreInput = z.infer<typeof CreateStoreSchema>;

// ── Encrypted Per-Store Plugin Connection Contracts ──────────────────────────

export const SaveIntegrationConnectionSchema = z.object({
  providerKey: PluginProviderKeySchema,
  environment: IntegrationEnvironmentSchema.default('TEST'),
  credentials: z.record(z.string(), z.string().min(1)),
  settings: z.record(z.string(), z.unknown()).default({}),
});
export type SaveIntegrationConnectionInput = z.infer<typeof SaveIntegrationConnectionSchema>;

// ── Queue & Worker Job Event Contracts ───────────────────────────────────────

export const QueueNames = {
  EMAIL: 'email',
  STORE_PROVISIONING: 'store-provisioning',
  SEARCH_SYNC: 'search-sync',
  WEBHOOK_DISPATCH: 'webhook-dispatch',
  INVOICES: 'invoices',
} as const;

export const SendOtpEmailJobSchema = z.object({
  to: z.string().email(),
  code: z.string().regex(/^\d{6}$/),
  purpose: z.enum(['EMAIL_VERIFICATION', 'PASSWORD_RESET', 'LOGIN_OTP']),
  storeName: z.string().optional(),
});
export type SendOtpEmailJob = z.infer<typeof SendOtpEmailJobSchema>;

export const ProvisionStoreJobSchema = z.object({
  jobId: z.string().min(1),
  storeId: z.string().min(1),
  organizationId: z.string().min(1),
  storeName: z.string().min(1),
  storeSlug: StoreSlugSchema,
  ownerUserId: z.string().min(1),
  templateId: z.string().default('atelier-minimal'),
  currency: z.string().length(3).default('INR'),
  country: z.string().length(2).default('IN'),
});
export type ProvisionStoreJob = z.infer<typeof ProvisionStoreJobSchema>;

// ── Phase 2: Auth, Onboarding & Platform SaaS Billing Contracts ──────────────

export const BillingCycleSchema = z.enum(['monthly', 'yearly']);
export type BillingCycle = z.infer<typeof BillingCycleSchema>;

export const BillingCurrencySchema = z.enum(['INR', 'USD']);
export type BillingCurrency = z.infer<typeof BillingCurrencySchema>;

export const OnboardingStepSchema = z.enum([
  'EMAIL',
  'VERIFY_OTP',
  'BACKUP_PASSWORD',
  'STORE_SETUP',
  'PLAN_BILLING',
  'PROVISIONING',
  'COMPLETED',
]);
export type OnboardingStep = z.infer<typeof OnboardingStepSchema>;

export const StartAuthSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address'),
});
export type StartAuthInput = z.infer<typeof StartAuthSchema>;

export const VerifyEmailOtpSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  code: z.string().regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
});
export type VerifyEmailOtpInput = z.infer<typeof VerifyEmailOtpSchema>;

export const SetBackupPasswordSchema = z.object({
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(128, 'Password must be at most 128 characters'),
});
export type SetBackupPasswordInput = z.infer<typeof SetBackupPasswordSchema>;

export const LoginWithPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1, 'Enter your password'),
});
export type LoginWithPasswordInput = z.infer<typeof LoginWithPasswordSchema>;

export const StoreSetupSchema = z.object({
  storeName: z.string().trim().min(2, 'Store name must be at least 2 characters').max(80),
  slug: StoreSlugSchema,
  country: z.string().length(2).toUpperCase().default('IN'),
  currency: z.string().length(3).toUpperCase().default('INR'),
  templateId: z.string().min(1).default('atelier-minimal'),
});
export type StoreSetupInput = z.infer<typeof StoreSetupSchema>;

export const SelectPlanSchema = z.object({
  planCode: PlanCodeSchema,
  billingCycle: BillingCycleSchema.default('monthly'),
  currency: BillingCurrencySchema.default('INR'),
});
export type SelectPlanInput = z.infer<typeof SelectPlanSchema>;

export const VerifySaasPaymentSchema = z.object({
  subscriptionId: z.string().min(1),
  razorpayOrderId: z.string().min(1),
  razorpayPaymentId: z.string().min(1),
  razorpaySignature: z.string().min(1),
});
export type VerifySaasPaymentInput = z.infer<typeof VerifySaasPaymentSchema>;

export interface PlanCatalogItem {
  code: PlanCode;
  name: string;
  tagline: string;
  popular?: boolean;
  priceMinor: Record<BillingCurrency, Record<BillingCycle, number>>;
  features: string[];
}

export const BILLIONBIZ_PLANS: PlanCatalogItem[] = [
  {
    code: 'STARTER',
    name: 'Starter',
    tagline: 'Launch your first store with zero upfront risk.',
    priceMinor: {
      INR: { monthly: 0, yearly: 0 },
      USD: { monthly: 0, yearly: 0 },
    },
    features: [
      'Free trial storefront on *.billionbiz.com',
      'Full visual /editor & starter themes',
      'Up to 100 products & unlimited pages',
      'Encrypted per-store Razorpay & Shiprocket keys',
    ],
  },
  {
    code: 'GROWTH',
    name: 'Growth',
    tagline: 'For scaling D2C brands leaving Shopify fees behind.',
    popular: true,
    priceMinor: {
      INR: { monthly: 199900, yearly: 159900 },
      USD: { monthly: 2400, yearly: 1900 },
    },
    features: [
      'Unlimited products, variants & collections',
      'Custom domain with automatic Cloudflare SSL',
      '0% extra platform transaction fee',
      'Meilisearch instant search & analytics',
    ],
  },
  {
    code: 'SCALE',
    name: 'Scale',
    tagline: 'High-concurrency brands with flash sales & APIs.',
    priceMinor: {
      INR: { monthly: 599900, yearly: 479900 },
      USD: { monthly: 6900, yearly: 5500 },
    },
    features: [
      'Multi-store orgs & strict ACID inventory locks',
      'Scoped API keys & signed webhook delivery',
      'Priority BullMQ workers & R2 backups',
      'Optional POS & Appointments modules',
    ],
  },
];

export interface ProvisioningChecklistItem {
  key: 'workspace' | 'storefront' | 'domain';
  label: string;
  status: 'pending' | 'running' | 'done' | 'failed';
}

export interface OnboardingStateDTO {
  user: {
    id: string;
    email: string;
    name: string;
    emailVerified: boolean;
    hasPassword: boolean;
    authProvider: 'email' | 'google';
  };
  currentStep: OnboardingStep;
  passwordSkipped: boolean;
  store: {
    id: string;
    name: string;
    slug: string;
    country: string;
    currency: string;
    templateId: string;
    status: 'PROVISIONING' | 'ACTIVE' | 'SUSPENDED';
    domain: string;
  } | null;
  subscription: {
    id: string;
    planCode: PlanCode;
    billingCycle: BillingCycle;
    currency: BillingCurrency;
    status: 'PENDING' | 'ACTIVE' | 'BYPASSED';
    amountMinor: number;
  } | null;
  provisioning: {
    jobId: string;
    status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';
    checklist: ProvisioningChecklistItem[];
    error?: string | null;
  } | null;
}

// ── Theme & Visual Block Contracts (packages/theme-sdk) ──────────────────────

export const ThemeBlockSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  enabled: z.boolean().default(true),
  settings: z.record(z.string(), z.unknown()).default({}),
});
export type ThemeBlock = z.infer<typeof ThemeBlockSchema>;

export const ThemeSectionSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  name: z.string().min(1),
  isHidden: z.boolean().default(false),
  schemaVersion: z.number().int().positive().default(1),
  settings: z.record(z.string(), z.unknown()).default({}),
  blocks: z.array(ThemeBlockSchema).default([]),
});
export type ThemeSection = z.infer<typeof ThemeSectionSchema>;

// ── Standard API Envelope ────────────────────────────────────────────────────

export const ApiHealthResponseSchema = z.object({
  status: z.enum(['ok', 'degraded']),
  service: z.string(),
  timestamp: z.string(),
  version: z.string(),
});
export type ApiHealthResponse = z.infer<typeof ApiHealthResponseSchema>;

export * from './pricingCatalog.js';
