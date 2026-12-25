import { Redis, type RedisOptions } from 'ioredis';
import { env } from './env.js';

function buildTlsOptions(url: string): Pick<RedisOptions, 'tls'> {
  return url.startsWith('rediss://') ? { tls: {} } : {};
}

/**
 * Supports BOTH:
 * - Single managed Aiven Valkey Free Tier (`VALKEY_URL=rediss://...`) with TLS
 * - Dual local/OCI Valkey (`VALKEY_QUEUE_URL` noeviction + `VALKEY_CACHE_URL` allkeys-lru)
 */
export const valkeyQueue = new Redis(env.VALKEY_QUEUE_URL, {
  ...buildTlsOptions(env.VALKEY_QUEUE_URL),
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: true,
});

export const valkeyCache = new Redis(env.VALKEY_CACHE_URL, {
  ...buildTlsOptions(env.VALKEY_CACHE_URL),
  maxRetriesPerRequest: 2,
  connectTimeout: 3000,
  enableReadyCheck: false,
  lazyConnect: true,
});

valkeyQueue.on('error', () => {
  // Handled cleanly at readiness/queue call sites
});
valkeyCache.on('error', () => {
  // Cache gracefully degrades to Postgres reads if unreachable
});
