import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';

interface RateBucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, RateBucket>();

/**
 * Lightweight zero-dependency security headers & in-memory rate-limit baseline.
 * Swap backing store to Valkey INCR/EXPIRE when running multi-replica API nodes.
 */
export async function registerSecurityBaseline(app: FastifyInstance) {
  app.addHook('onSend', async (_req: FastifyRequest, reply: FastifyReply, payload) => {
    reply.header('X-Content-Type-Options', 'nosniff');
    reply.header('X-Frame-Options', 'DENY');
    reply.header('Referrer-Policy', 'strict-origin-when-cross-origin');
    reply.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (process.env.NODE_ENV === 'production') {
      reply.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains; preload');
    }
    return payload;
  });

  // Periodic cleanup so the in-memory bucket map stays bounded on 12 GB RAM VMs
  const cleanupTimer = setInterval(() => {
    const now = Date.now();
    for (const [key, bucket] of buckets.entries()) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
  }, 60_000);
  cleanupTimer.unref();

  app.addHook('onRequest', async (req: FastifyRequest, reply: FastifyReply) => {
    const path = req.url.split('?')[0] ?? '';
    const isLocalDev =
      process.env.NODE_ENV !== 'production' &&
      (req.ip === '127.0.0.1' || req.ip === '::1' || req.ip === '::ffff:127.0.0.1');
    if (isLocalDev) return;

    let maxRequests = 0;
    const windowMs = 60_000;

    if (
      path.startsWith('/v1/auth/') ||
      path.startsWith('/api/v1/auth/') ||
      path.startsWith('/api/auth/')
    ) {
      maxRequests = 40;
    } else if (path.endsWith('/checkout') && req.method === 'POST') {
      maxRequests = 20;
    } else if (path.startsWith('/v1/') || path.startsWith('/api/v1/')) {
      maxRequests = 240;
    }

    if (maxRequests === 0) return;

    const key = `${req.ip}:${path.startsWith('/api/v1/auth') || path.startsWith('/api/auth') ? 'auth' : path.endsWith('/checkout') ? 'checkout' : 'api'}`;
    const now = Date.now();
    const current = buckets.get(key);

    if (!current || current.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + windowMs });
      return;
    }

    current.count += 1;
    if (current.count > maxRequests) {
      reply.header('Retry-After', String(Math.ceil((current.resetAt - now) / 1000)));
      return reply.code(429).send({
        error: 'RATE_LIMITED',
        message: 'Too many requests. Please slow down and try again shortly.',
      });
    }
  });
}
