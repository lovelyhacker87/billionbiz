import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import { createPostgresDb } from './client.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DRIZZLE_DIR = path.resolve(__dirname, '../drizzle');
const RLS_SQL_PATH = path.join(DRIZZLE_DIR, '0001_rls_policies.sql');
const FTS_SQL_PATH = path.join(DRIZZLE_DIR, '0002_fts_index.sql');
const PHASE1_SQL_PATH = path.join(DRIZZLE_DIR, '0003_phase1_trial_domains.sql');
const PHASE234_SQL_PATH = path.join(DRIZZLE_DIR, '0004_phases234_shopify_plus.sql');
const EDITOR_V2_SQL_PATH = path.join(DRIZZLE_DIR, '0005_editor_v2_foundations.sql');

function loadRootEnv() {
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

async function runMigrations() {
  loadRootEnv();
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

    if (fs.existsSync(PHASE1_SQL_PATH)) {
      console.log(
        '[db:migrate] Applying Phase 1 additive migration (0003_phase1_trial_domains.sql)...',
      );
      await client.unsafe(fs.readFileSync(PHASE1_SQL_PATH, 'utf8'));
    }

    if (fs.existsSync(PHASE234_SQL_PATH)) {
      console.log(
        '[db:migrate] Applying Phases 2–4 additive migration (0004_phases234_shopify_plus.sql)...',
      );
      await client.unsafe(fs.readFileSync(PHASE234_SQL_PATH, 'utf8'));
    }

    if (fs.existsSync(EDITOR_V2_SQL_PATH)) {
      console.log(
        '[db:migrate] Applying Editor v2.0 foundations migration (0005_editor_v2_foundations.sql)...',
      );
      await client.unsafe(fs.readFileSync(EDITOR_V2_SQL_PATH, 'utf8'));
    }

    if (fs.existsSync(RLS_SQL_PATH)) {
      console.log('[db:migrate] Applying mandatory RLS policies (0001_rls_policies.sql)...');
      await client.unsafe(fs.readFileSync(RLS_SQL_PATH, 'utf8'));
    }

    if (fs.existsSync(FTS_SQL_PATH)) {
      console.log(
        '[db:migrate] Applying PostgreSQL Full-Text Search index (0002_fts_index.sql)...',
      );
      await client.unsafe(fs.readFileSync(FTS_SQL_PATH, 'utf8'));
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
