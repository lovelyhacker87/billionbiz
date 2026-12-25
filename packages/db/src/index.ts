import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import * as schema from './schema.js';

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
  return drizzle(pool, { schema });
}

export type BillionBizDb = ReturnType<typeof createDb>;

/**
 * Execute database operations inside a transaction with PostgreSQL RLS
 * scoped strictly to a single store/tenant (`app.current_store_id`).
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
