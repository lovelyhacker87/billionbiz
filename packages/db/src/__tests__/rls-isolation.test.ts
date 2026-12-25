import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { createPostgresDb } from '../client.js';
import { collections, products, tenants, user } from '../schema/store-projects.js';
import { UUID_REGEX, withTenantContext } from '../tenant-context.js';

describe('@billionbiz/db tenant context guard', () => {
  it('validates UUID v1-v5 tenant IDs strictly', () => {
    expect(UUID_REGEX.test('11111111-1111-4111-8111-111111111111')).toBe(true);
    expect(UUID_REGEX.test("'; DROP TABLE products; --")).toBe(false);
    expect(UUID_REGEX.test('not-a-uuid')).toBe(false);
    expect(UUID_REGEX.test('')).toBe(false);
  });

  it('rejects invalid tenantId before opening a DB transaction', async () => {
    let txCalled = false;
    const fakeDb = {
      transaction: async () => {
        txCalled = true;
      },
    } as unknown as Parameters<typeof withTenantContext>[0];

    await expect(withTenantContext(fakeDb, 'bad-tenant-id', async () => 'ok')).rejects.toThrow(
      'Invalid tenantId format',
    );
    expect(txCalled).toBe(false);
  });
});

// Live PostgreSQL RLS test runs only when DATABASE_URL points to a non-superuser role
// (e.g. `billionbiz_app`) with migrations + 0001_rls_policies.sql applied.
const liveDbUrl = process.env.DATABASE_APP_URL ?? process.env.DATABASE_URL;
const adminDbUrl = process.env.DATABASE_MIGRATION_URL ?? liveDbUrl;

describe.skipIf(!liveDbUrl)('@billionbiz/db PostgreSQL Row-Level Security isolation', () => {
  it('prevents Tenant A from reading or mutating Tenant B rows', async () => {
    const admin = createPostgresDb(adminDbUrl!, { max: 2, prepare: true });
    const app = createPostgresDb(liveDbUrl!, { max: 2, prepare: false });
    const suffix = Date.now().toString(36);
    const ownerA = `rls-user-a-${suffix}`;
    const ownerB = `rls-user-b-${suffix}`;

    let tenantAId = '';
    let tenantBId = '';

    try {
      await admin.db.insert(user).values([
        { id: ownerA, name: 'Owner A', email: `${ownerA}@test.local`, emailVerified: true },
        { id: ownerB, name: 'Owner B', email: `${ownerB}@test.local`, emailVerified: true },
      ]);

      const [tA] = await admin.db
        .insert(tenants)
        .values({ ownerUserId: ownerA, name: 'Store A', slug: `store-a-${suffix}` })
        .returning();
      const [tB] = await admin.db
        .insert(tenants)
        .values({ ownerUserId: ownerB, name: 'Store B', slug: `store-b-${suffix}` })
        .returning();

      tenantAId = tA!.id;
      tenantBId = tB!.id;

      await withTenantContext(app.db, tenantAId, async (tx) => {
        const [colA] = await tx
          .insert(collections)
          .values({ tenantId: tenantAId, title: 'Col A', handle: 'col-a' })
          .returning();
        await tx.insert(products).values({
          tenantId: tenantAId,
          collectionId: colA!.id,
          title: 'Secret Product A',
          handle: 'secret-product-a',
          priceMinor: 10000,
        });
      });

      await withTenantContext(app.db, tenantBId, async (tx) => {
        const [colB] = await tx
          .insert(collections)
          .values({ tenantId: tenantBId, title: 'Col B', handle: 'col-b' })
          .returning();
        await tx.insert(products).values({
          tenantId: tenantBId,
          collectionId: colB!.id,
          title: 'Secret Product B',
          handle: 'secret-product-b',
          priceMinor: 20000,
        });
      });

      // Tenant A MUST only see Tenant A's product
      const seenByA = await withTenantContext(app.db, tenantAId, async (tx) =>
        tx.select().from(products),
      );
      expect(seenByA).toHaveLength(1);
      expect(seenByA[0]?.title).toBe('Secret Product A');

      // Tenant A MUST NOT be able to insert a row claiming Tenant B's tenant_id
      await expect(
        withTenantContext(app.db, tenantAId, async (tx) => {
          await tx.insert(products).values({
            tenantId: tenantBId,
            title: 'Spoofed',
            handle: `spoofed-${suffix}`,
            priceMinor: 999,
          });
        }),
      ).rejects.toThrow();
    } finally {
      if (tenantAId) await admin.db.delete(tenants).where(eq(tenants.id, tenantAId));
      if (tenantBId) await admin.db.delete(tenants).where(eq(tenants.id, tenantBId));
      await admin.db.delete(user).where(eq(user.id, ownerA));
      await admin.db.delete(user).where(eq(user.id, ownerB));
      await app.client.end({ timeout: 5 });
      await admin.client.end({ timeout: 5 });
    }
  });
});
