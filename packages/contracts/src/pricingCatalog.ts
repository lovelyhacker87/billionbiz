export type ProductCategory = 'ecom' | 'hosting';
export type AddonAppGroup = 'pos' | 'bookings';
export type CatalogBillingCycle = 'MONTHLY' | 'YEARLY';

export interface CatalogPlanDef {
  slug: string;
  category: ProductCategory;
  name: string;
  description: string;
  priceMonthlyMinor: number;
  priceYearlyMinor: number;
  currency: 'INR';
  popular?: boolean;
  coreTier?: boolean;
  ctaLabel: string;
  limitsJson: {
    maxProducts: number;
    maxStaff: number;
    customDomain: boolean;
    staticExport: boolean;
  };
  highlights: string[];
}

export interface CatalogAddonDef {
  slug: string;
  group: AddonAppGroup;
  name: string;
  groupLabel: string;
  description: string;
  priceMonthlyMinor: number;
  priceYearlyMinor: number;
  currency: 'INR';
}

export const GST_RATE = 0.18;

/**
 * Canonical BillionBiz pricing catalog aligned with https://billionbiz.store/in/pricing
 * All amounts are stored in paise (minor units), excluding 18% GST.
 */
export const CATALOG_PLANS: CatalogPlanDef[] = [
  // ── Online Store (E-commerce) ─────────────────────────────────────────────
  {
    slug: 'free',
    category: 'ecom',
    name: 'Free',
    description: 'Try BillionBiz with a lightweight storefront.',
    priceMonthlyMinor: 0,
    priceYearlyMinor: 0,
    currency: 'INR',
    coreTier: false,
    ctaLabel: 'Start free',
    limitsJson: { maxProducts: 10, maxStaff: 1, customDomain: false, staticExport: false },
    highlights: [
      'Up to 10 products & 5 categories',
      '1 team member',
      '20 orders / month',
      'Visual block editor',
    ],
  },
  {
    slug: 'starter',
    category: 'ecom',
    name: 'Starter',
    description: 'Everything you need to launch and start selling.',
    priceMonthlyMinor: 54900,
    priceYearlyMinor: 549000,
    currency: 'INR',
    coreTier: true,
    ctaLabel: 'Get Starter',
    limitsJson: { maxProducts: 100, maxStaff: 2, customDomain: true, staticExport: false },
    highlights: [
      'Up to 100 products & 30 categories',
      '2 team members & 350 orders / month',
      'Custom domain with free SSL',
      '0% extra fee on Razorpay / Stripe',
    ],
  },
  {
    slug: 'growth',
    category: 'ecom',
    name: 'Growth',
    description: 'Scale your business with powerful tools and higher limits.',
    priceMonthlyMinor: 149900,
    priceYearlyMinor: 1499000,
    currency: 'INR',
    popular: true,
    coreTier: true,
    ctaLabel: 'Get Growth',
    limitsJson: { maxProducts: 500, maxStaff: 6, customDomain: true, staticExport: true },
    highlights: [
      'Up to 500 products & unlimited orders',
      '6 team members & 5 automations',
      'Abandoned cart recovery & 2,000 emails / mo',
      'Google sign-in for customers',
    ],
  },
  {
    slug: 'pro',
    category: 'ecom',
    name: 'Pro',
    description: 'Advanced features for growing brands and serious sellers.',
    priceMonthlyMinor: 299900,
    priceYearlyMinor: 2999000,
    currency: 'INR',
    coreTier: true,
    ctaLabel: 'Get Pro',
    limitsJson: { maxProducts: 2000, maxStaff: 15, customDomain: true, staticExport: true },
    highlights: [
      'Up to 2,000 products & unlimited orders',
      '15 team members & 20 automations',
      '10,000 emails / mo & API access',
      'Priority support & audit logs',
    ],
  },
  {
    slug: 'scale',
    category: 'ecom',
    name: 'Scale',
    description: 'High-volume commerce with expanded team & API throughput.',
    priceMonthlyMinor: 999900,
    priceYearlyMinor: 9999000,
    currency: 'INR',
    coreTier: false,
    ctaLabel: 'Get Scale',
    limitsJson: { maxProducts: 6000, maxStaff: 45, customDomain: true, staticExport: true },
    highlights: [
      'Up to 6,000 products & 45 team members',
      '30,000 emails / mo & 15,000 API calls / hr',
      'Custom RBAC roles & scheduled reports',
      '60 plugins & automation workflows',
    ],
  },
  {
    slug: 'max',
    category: 'ecom',
    name: 'Max',
    description: 'Unlimited capacity for large-scale enterprise operations.',
    priceMonthlyMinor: 6499900,
    priceYearlyMinor: 64999900,
    currency: 'INR',
    coreTier: false,
    ctaLabel: 'Get Max',
    limitsJson: { maxProducts: 999999, maxStaff: 999, customDomain: true, staticExport: true },
    highlights: [
      'Unlimited products, seats & orders',
      'Unlimited API calls & workflows',
      'SSO / SAML & enterprise compliance',
      'Dedicated priority infrastructure',
    ],
  },

  // ── Hosting Plans ─────────────────────────────────────────────────────────
  {
    slug: 'hosting_starter',
    category: 'hosting',
    name: 'Hosting Starter',
    description: 'Fast hosted static sites & apps for small businesses.',
    priceMonthlyMinor: 49900,
    priceYearlyMinor: 499000,
    currency: 'INR',
    coreTier: true,
    ctaLabel: 'Get Starter',
    limitsJson: { maxProducts: 100, maxStaff: 2, customDomain: true, staticExport: true },
    highlights: [
      'Global edge hosting with automatic SSL',
      'Custom domain mapping included',
      'Form submissions & SEO metadata',
      'Instant rollback deployments',
    ],
  },
  {
    slug: 'hosting_pro',
    category: 'hosting',
    name: 'Hosting Pro',
    description: 'More storage, bandwidth, and custom domains for brands.',
    priceMonthlyMinor: 149900,
    priceYearlyMinor: 1499000,
    currency: 'INR',
    popular: true,
    coreTier: true,
    ctaLabel: 'Get Pro',
    limitsJson: { maxProducts: 500, maxStaff: 6, customDomain: true, staticExport: true },
    highlights: [
      'Multiple hosted sites & staging URLs',
      'Expanded storage & monthly bandwidth',
      'Priority edge caching & analytics',
      'Team access controls',
    ],
  },
  {
    slug: 'hosting_business',
    category: 'hosting',
    name: 'Hosting Business',
    description: 'High-traffic hosted web apps for agencies & growing teams.',
    priceMonthlyMinor: 399900,
    priceYearlyMinor: 3999000,
    currency: 'INR',
    coreTier: true,
    ctaLabel: 'Get Business',
    limitsJson: { maxProducts: 2000, maxStaff: 15, customDomain: true, staticExport: true },
    highlights: [
      'High-volume traffic & custom SLAs',
      'Full team collaboration & audit trail',
      'Add extra sites & bandwidth anytime',
      'Priority engineering support',
    ],
  },
];

export const CATALOG_ADDONS: CatalogAddonDef[] = [
  {
    slug: 'counter',
    group: 'pos',
    groupLabel: 'Counter (POS)',
    name: 'Counter',
    description: '1 billing register & 2 PIN cashier seats for your shop.',
    priceMonthlyMinor: 59900,
    priceYearlyMinor: 599000,
    currency: 'INR',
  },
  {
    slug: 'counter_plus',
    group: 'pos',
    groupLabel: 'Counter (POS)',
    name: 'Counter Plus',
    description: '3 billing registers & 6 PIN cashier seats for busy stores.',
    priceMonthlyMinor: 119900,
    priceYearlyMinor: 1199000,
    currency: 'INR',
  },
  {
    slug: 'bookings_base',
    group: 'bookings',
    groupLabel: 'Appointments',
    name: 'Bookings',
    description: 'Service scheduling, staff calendars & video appointments.',
    priceMonthlyMinor: 24900,
    priceYearlyMinor: 249000,
    currency: 'INR',
  },
  {
    slug: 'bookings_plus',
    group: 'bookings',
    groupLabel: 'Appointments',
    name: 'Bookings Team',
    description: 'Classes, packages, agents & up to 30 staff calendars.',
    priceMonthlyMinor: 59900,
    priceYearlyMinor: 599000,
    currency: 'INR',
  },
];

export function findCatalogPlan(slug: string): CatalogPlanDef | undefined {
  return CATALOG_PLANS.find((p) => p.slug === slug);
}

export function findCatalogAddon(slug: string): CatalogAddonDef | undefined {
  return CATALOG_ADDONS.find((a) => a.slug === slug);
}

export function getCyclePriceMinor(
  item: { priceMonthlyMinor: number; priceYearlyMinor: number },
  cycle: CatalogBillingCycle,
): number {
  return cycle === 'YEARLY' ? item.priceYearlyMinor : item.priceMonthlyMinor;
}

export function computeCheckoutTotals(
  plan: { priceMonthlyMinor: number; priceYearlyMinor: number },
  addons: Array<{ priceMonthlyMinor: number; priceYearlyMinor: number }>,
  cycle: CatalogBillingCycle,
) {
  const planMinor = getCyclePriceMinor(plan, cycle);
  const addonsMinor = addons.reduce((sum, a) => sum + getCyclePriceMinor(a, cycle), 0);
  const subtotalMinor = planMinor + addonsMinor;
  const gstMinor = subtotalMinor > 0 ? Math.round(subtotalMinor * GST_RATE) : 0;
  const totalMinor = subtotalMinor + gstMinor;
  return { planMinor, addonsMinor, subtotalMinor, gstMinor, totalMinor };
}
