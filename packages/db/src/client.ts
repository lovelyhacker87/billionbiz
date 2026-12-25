import { type PostgresJsDatabase, drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as storeProjectsSchema from './schema/store-projects.js';

export type BlueprintDb = PostgresJsDatabase<typeof storeProjectsSchema>;

export interface PostgresClientBundle {
  client: ReturnType<typeof postgres>;
  db: BlueprintDb;
}

/**
 * Creates a postgres-js + Drizzle client bundle safe for PgBouncer transaction pooling.
 * Note: prepare: false is required when connecting through PgBouncer in transaction mode.
 */
export function createPostgresDb(
  connectionString: string,
  options?: { max?: number; prepare?: boolean },
): PostgresClientBundle {
  const client = postgres(connectionString, {
    max: options?.max ?? 15,
    idle_timeout: 20,
    connect_timeout: 10,
    prepare: options?.prepare ?? false,
  });

  const db = drizzle(client, { schema: storeProjectsSchema });
  return { client, db };
}
