import { Redis } from 'ioredis';
import { env } from './env.js';

/**
 * Dual Valkey topology:
 * - valkeyQueue: BullMQ job queues & locks (`noeviction` + AOF persistence)
 * - valkeyCache: sessions, rate limits, tenant manifest resolve cache (`allkeys-lru`)
 */
export const valkeyQueue = new Redis(env.VALKEY_QUEUE_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: false,
  lazyConnect: true,
});

export const valkeyCache = new Redis(env.VALKEY_CACHE_URL, {
  maxRetriesPerRequest: 2,
  connectTimeout: 2000,
  enableReadyCheck: false,
  lazyConnect: true,
});

valkeyQueue.on('error', () => {
  // Handled cleanly at readiness/queue call sites
});
valkeyCache.on('error', () => {
  // Cache gracefully degrades to Postgres reads if unreachable
});
