import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createPostgresDb } from './client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DRIZZLE_DIR = path.resolve(__dirname, '../drizzle');
const RLS_SQL_PATH = path.join(DRIZZLE_DIR, '0001_rls_policies.sql');

async function runMigrations() {
  const connectionString =
    process.env.DATABASE_MIGRATION_URL ??
    process.env.DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/billionbiz';

  const { client, db } = createPostgresDb(connectionString, { max: 1, prepare: true });
  try {
    const journalPath = path.join(DRIZZLE_DIR, 'meta', '_journal.json');
    if (fs.existsSync(journalPath)) {
      console.log('[db:migrate] Applying Drizzle schema migrations...');
      await migrate(db, { migrationsFolder: DRIZZLE_DIR });
    } else {
      console.log(
        '[db:migrate] No meta/_journal.json found yet — run `pnpm --filter @billionbiz/db db:generate` first.',
      );
    }

    if (fs.existsSync(RLS_SQL_PATH)) {
      console.log('[db:migrate] Applying mandatory RLS policies (0001_rls_policies.sql)...');
      const rlsSql = fs.readFileSync(RLS_SQL_PATH, 'utf8');
      await client.unsafe(rlsSql);
    }

    console.log('[db:migrate] Completed successfully.');
  } finally {
    await client.end({ timeout: 5 });
  }
}

runMigrations().catch((err) => {
  console.error('[db:migrate] Failed:', err);
  process.exitCode = 1;
});
