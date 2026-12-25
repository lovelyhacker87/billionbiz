import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as legacySchema from './schema.js';

// Canonical blueprint exports (PostgreSQL 17 + postgres-js + UUID tenant_id RLS)
export { createPostgresDb, type BlueprintDb, type PostgresClientBundle } from './client.js';
export { withTenantContext, UUID_REGEX } from './tenant-context.js';
export * as storeProjectsSchema from './schema/store-projects.js';

// @deprecated Legacy pre-blueprint exports retained solely so apps/api & apps/worker
// stay green during Phase 1 before Phases 2–5 refactor them onto storeProjectsSchema.
export * from './schema.js';

export function createDbPool(connectionString: string, max = 20) {
  return new pg.Pool({
    connectionString,
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
  });
}

export function createDb(pool: pg.Pool) {
  return drizzle(pool, { schema: legacySchema });
}

export type BillionBizDb = ReturnType<typeof createDb>;

/**
 * @deprecated Use `withTenantContext` with `createPostgresDb` and UUID `tenant_id`.
 */
export async function withTenant<T>(
  db: BillionBizDb,
  storeId: string,
  fn: (tx: Parameters<Parameters<BillionBizDb['transaction']>[0]>[0]) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.current_store_id', ${storeId}, true)`);
    return fn(tx);
  });
}
