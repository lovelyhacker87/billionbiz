import { createDb, createDbPool, createPostgresDb } from '@billionbiz/db';
import { env } from './env.js';

// Canonical blueprint PostgreSQL 17 client (non-superuser role enforces RLS on every tenant table)
const appBundle = createPostgresDb(env.DATABASE_APP_URL, {
  max: Number(process.env.DATABASE_POOL_MAX ?? 15),
  prepare: false,
});
export const pgClient = appBundle.client;
export const blueprintDb = appBundle.db;

// Separate migration/platform-owner pool strictly for platform-wide queries (e.g. Better Auth user lookup,
// host -> tenantId resolution, provisioning job tracking). NEVER use for un-scoped tenant table queries!
const adminBundle = createPostgresDb(env.DATABASE_MIGRATION_URL, {
  max: 5,
  prepare: false,
});
export const platformPgClient = adminBundle.client;
export const platformDb = adminBundle.db;

// @deprecated Legacy pre-blueprint pool kept solely so pre-Phase-3/4/5 routes stay green in typecheck.
export const pool = createDbPool(env.DATABASE_URL, 5);
export const db = createDb(pool);
