import { sql } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/**
 * Executes a Drizzle transaction with PostgreSQL Row-Level Security locked to a single tenantId.
 * Because set_config(..., true) is transaction-scoped (SET LOCAL), PgBouncer pooling never leaks tenant state.
 */
export async function withTenantContext<TSchema extends Record<string, unknown>, TResult>(
  db: PostgresJsDatabase<TSchema>,
  tenantId: string,
  fn: (
    tx: Parameters<Parameters<PostgresJsDatabase<TSchema>['transaction']>[0]>[0],
  ) => Promise<TResult>,
): Promise<TResult> {
  if (!UUID_REGEX.test(tenantId)) {
    throw new Error('Invalid tenantId format');
  }

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT set_config('app.current_tenant_id', ${tenantId}, true)`);
    return fn(tx);
  });
}
