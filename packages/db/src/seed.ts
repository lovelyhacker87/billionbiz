import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPostgresDb } from './client.js';
import { saasPlans } from './schema/store-projects.js';

function loadRootEnv() {
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const candidates = [
    path.resolve(process.cwd(), '.env'),
    path.resolve(process.cwd(), '../../.env'),
    path.resolve(__dirname, '../../../.env'),
  ];
  for (const file of candidates) {
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, 'utf8');
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line || line.startsWith('#')) continue;
      const eq = line.indexOf('=');
      if (eq <= 0) continue;
      const key = line.slice(0, eq).trim();
      if (process.env[key] !== undefined) continue;
      let val = line.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      process.env[key] = val;
    }
    break;
  }
}

const DEFAULT_PLANS = [
  {
    slug: 'free',
    name: 'Free',
    description: 'Try BillionBiz with a lightweight storefront.',
    priceMonthlyMinor: 0,
    priceYearlyMinor: 0,
    currency: 'INR',
    limitsJson: { maxProducts: 10, maxStaff: 1, customDomain: false, staticExport: false },
    isActive: true,
  },
  {
    slug: 'starter',
    name: 'Starter',
    description: 'Everything you need to launch and start selling.',
    priceMonthlyMinor: 54900,
    priceYearlyMinor: 549000,
    currency: 'INR',
    limitsJson: { maxProducts: 100, maxStaff: 2, customDomain: true, staticExport: false },
    isActive: true,
  },
  {
    slug: 'growth',
    name: 'Growth',
    description: 'Scale your business with powerful tools and higher limits.',
    priceMonthlyMinor: 149900,
    priceYearlyMinor: 1499000,
    currency: 'INR',
    limitsJson: { maxProducts: 500, maxStaff: 6, customDomain: true, staticExport: true },
    isActive: true,
  },
  {
    slug: 'pro',
    name: 'Pro',
    description: 'Advanced features for growing brands and serious sellers.',
    priceMonthlyMinor: 299900,
    priceYearlyMinor: 2999000,
    currency: 'INR',
    limitsJson: { maxProducts: 2000, maxStaff: 15, customDomain: true, staticExport: true },
    isActive: true,
  },
  {
    slug: 'scale',
    name: 'Scale',
    description: 'High-volume commerce with expanded team & API throughput.',
    priceMonthlyMinor: 999900,
    priceYearlyMinor: 9999000,
    currency: 'INR',
    limitsJson: { maxProducts: 6000, maxStaff: 45, customDomain: true, staticExport: true },
    isActive: true,
  },
  {
    slug: 'max',
    name: 'Max',
    description: 'Unlimited capacity for large-scale enterprise operations.',
    priceMonthlyMinor: 6499900,
    priceYearlyMinor: 64999900,
    currency: 'INR',
    limitsJson: { maxProducts: 999999, maxStaff: 999, customDomain: true, staticExport: true },
    isActive: true,
  },
  {
    slug: 'hosting_starter',
    name: 'Hosting Starter',
    description: 'Fast hosted static sites & apps for small businesses.',
    priceMonthlyMinor: 49900,
    priceYearlyMinor: 499000,
    currency: 'INR',
    limitsJson: { maxProducts: 100, maxStaff: 2, customDomain: true, staticExport: true },
    isActive: true,
  },
  {
    slug: 'hosting_pro',
    name: 'Hosting Pro',
    description: 'More storage, bandwidth, and custom domains for brands.',
    priceMonthlyMinor: 149900,
    priceYearlyMinor: 1499000,
    currency: 'INR',
    limitsJson: { maxProducts: 500, maxStaff: 6, customDomain: true, staticExport: true },
    isActive: true,
  },
  {
    slug: 'hosting_business',
    name: 'Hosting Business',
    description: 'High-traffic hosted web apps for agencies & growing teams.',
    priceMonthlyMinor: 399900,
    priceYearlyMinor: 3999000,
    currency: 'INR',
    limitsJson: { maxProducts: 2000, maxStaff: 15, customDomain: true, staticExport: true },
    isActive: true,
  },
];

async function seed() {
  loadRootEnv();
  const connectionString =
    process.env.DATABASE_MIGRATION_URL ??
    process.env.DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/billionbiz';

  const { client, db } = createPostgresDb(connectionString, { max: 2, prepare: true });
  try {
    for (const plan of DEFAULT_PLANS) {
      await db
        .insert(saasPlans)
        .values(plan)
        .onConflictDoUpdate({
          target: saasPlans.slug,
          set: {
            name: plan.name,
            description: plan.description,
            priceMonthlyMinor: plan.priceMonthlyMinor,
            priceYearlyMinor: plan.priceYearlyMinor,
            currency: plan.currency,
            limitsJson: plan.limitsJson,
            isActive: plan.isActive,
          },
        });
    }
    console.log(`[db:seed] Seeded ${DEFAULT_PLANS.length} SaaS plans cleanly.`);
  } finally {
    await client.end({ timeout: 5 });
  }
}

seed().catch((err) => {
  console.error('[db:seed] Failed:', err);
  process.exitCode = 1;
});
