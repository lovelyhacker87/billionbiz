import { createPostgresDb } from './client.js';
import { saasPlans } from './schema/store-projects.js';

const DEFAULT_PLANS = [
  {
    slug: 'starter',
    name: 'Starter',
    description: 'Everything you need to launch your first online storefront.',
    priceMonthlyMinor: 49900, // ₹499/mo
    priceYearlyMinor: 499000, // ₹4,990/yr
    currency: 'INR',
    limitsJson: {
      maxProducts: 100,
      maxStaff: 2,
      customDomain: true,
      staticExport: false,
    },
    isActive: true,
  },
  {
    slug: 'growth',
    name: 'Growth',
    description: 'Scale your catalog, team, and automations with lower friction.',
    priceMonthlyMinor: 149900, // ₹1,499/mo
    priceYearlyMinor: 1499000, // ₹14,990/yr
    currency: 'INR',
    limitsJson: {
      maxProducts: 2500,
      maxStaff: 10,
      customDomain: true,
      staticExport: true,
    },
    isActive: true,
  },
  {
    slug: 'scale',
    name: 'Scale',
    description: 'High-volume commerce with unlimited catalog and priority infra.',
    priceMonthlyMinor: 399900, // ₹3,999/mo
    priceYearlyMinor: 3999000, // ₹39,990/yr
    currency: 'INR',
    limitsJson: {
      maxProducts: 50000,
      maxStaff: 50,
      customDomain: true,
      staticExport: true,
    },
    isActive: true,
  },
];

async function seed() {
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
