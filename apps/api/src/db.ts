import { createDb, createDbPool } from '@billionbiz/db';
import { env } from './env.js';

export const pool = createDbPool(env.DATABASE_URL, Number(process.env.DATABASE_POOL_MAX ?? 20));
export const db = createDb(pool);
