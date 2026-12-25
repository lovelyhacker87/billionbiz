import { ApiHealthResponseSchema } from '@billionbiz/contracts';
import cors from '@fastify/cors';
import Fastify from 'fastify';
import { auth } from './auth.js';
import { pool } from './db.js';
import { env } from './env.js';
import { registerAdminRoutes } from './routes/admin.js';
import { registerEditorRoutes } from './routes/editor.js';
import { registerOnboardingRoutes } from './routes/onboarding.js';
import { registerStorefrontRoutes } from './routes/storefront.js';
import { registerSecurityBaseline } from './security.js';

async function main() {
  const app = Fastify({
    logger: {
      level: process.env.LOG_LEVEL ?? 'info',
    },
    trustProxy: true,
    bodyLimit: 1024 * 1024, // 1 MB
    requestTimeout: 15_000,
  });

  await app.register(cors, {
    origin: [env.ADMIN_URL, env.MARKETING_URL, 'http://localhost:5173', 'http://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // Security headers & rate limiting baseline
  await registerSecurityBaseline(app);

  // Liveness probe (container is up)
  app.get('/health', async () => {
    return ApiHealthResponseSchema.parse({
      status: 'ok',
      service: '@billionbiz/api',
      timestamp: new Date().toISOString(),
      version: '0.1.0',
    });
  });

  // Readiness probe (PostgreSQL reachable — used by Coolify/Caddy rolling swaps)
  app.get('/ready', async (_req, reply) => {
    const start = Date.now();
    try {
      await pool.query('SELECT 1');
      return {
        status: 'ready',
        db: 'ok',
        dbLatencyMs: Date.now() - start,
        timestamp: new Date().toISOString(),
      };
    } catch {
      return reply.code(503).send({
        status: 'degraded',
        db: 'unreachable',
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Mount Better Auth handler on /api/auth/*
  app.all('/api/auth/*', async (req, reply) => {
    const url = new URL(req.url, `${req.protocol}://${req.headers.host}`);
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value) headers.append(key, Array.isArray(value) ? value.join(', ') : value);
    }

    const request = new Request(url.toString(), {
      method: req.method,
      headers,
      body:
        req.method === 'GET' || req.method === 'HEAD' ? undefined : JSON.stringify(req.body ?? {}),
    });

    const response = await auth.handler(request);
    reply.status(response.status);
    response.headers.forEach((value, key) => {
      reply.header(key, value);
    });
    const text = await response.text();
    return reply.send(text);
  });

  // Mount Phase 2 onboarding, live slug check, platform SaaS billing & provisioning
  await registerOnboardingRoutes(app);

  // Mount Phase 3 multi-tenant storefront runtime & ACID checkout API
  await registerStorefrontRoutes(app);

  // Mount Phase 4 Merchant Admin CRUD & Encrypted Per-Store Plugins Vault API
  await registerAdminRoutes(app);

  // Mount Phase 5 Visual /editor Draft Save & Atomic Release Publish API
  await registerEditorRoutes(app);

  // Graceful shutdown for zero-downtime rolling container swaps
  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Shutting down gracefully...');
    try {
      await app.close();
      await pool.end();
      process.exit(0);
    } catch (err) {
      app.log.error(err, 'Error during shutdown');
      process.exit(1);
    }
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  await app.listen({ port: env.API_PORT, host: env.API_HOST });
}

main().catch((err) => {
  console.error('[api] Failed to start:', err);
  process.exit(1);
});
