import { ApiHealthResponseSchema } from '@billionbiz/contracts';
import { type WorkerHandle, startWorkers } from '@billionbiz/worker';
import cors from '@fastify/cors';
import Fastify from 'fastify';
import { auth } from './auth.js';
import { pgClient, platformPgClient, pool } from './db.js';
import { env } from './env.js';
import { registerV1AdminRoutes } from './modules/admin/v1-admin.routes.js';
import { registerPhase2Routes } from './modules/commerce/phase2-routes.js';
import { registerPhase34Routes } from './modules/commerce/phase34-routes.js';
import { registerV1EditorRoutes } from './modules/editor/v1-editor.routes.js';
import { registerV1AuthRoutes } from './modules/onboarding/v1-auth.routes.js';
import { registerV1OnboardingRoutes } from './modules/onboarding/v1-onboarding.routes.js';
import { registerV1StorefrontResolveRoutes } from './modules/storefront/v1-resolve.routes.js';
import { registerAdminRoutes } from './routes/admin.js';
import { registerEditorRoutes } from './routes/editor.js';
import { registerOnboardingRoutes } from './routes/onboarding.js';
import { registerStorefrontRoutes } from './routes/storefront.js';
import { registerSecurityBaseline } from './security.js';
import { valkeyCache, valkeyQueue } from './valkey.js';

function isAllowedCorsOrigin(origin?: string): boolean {
  if (!origin) return true;
  const extraOrigins = (process.env.CORS_EXTRA_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    origin === env.ADMIN_URL ||
    origin === env.MARKETING_URL ||
    origin === env.STOREFRONT_URL ||
    extraOrigins.includes(origin) ||
    origin === 'http://localhost:5173' ||
    origin === 'http://127.0.0.1:5173' ||
    origin === 'http://localhost:3000' ||
    origin === 'http://127.0.0.1:3000' ||
    origin === 'http://localhost:3001' ||
    origin === 'http://127.0.0.1:3001' ||
    origin === 'http://localhost:8080' ||
    origin === 'http://127.0.0.1:8080'
  ) {
    return true;
  }
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    const root = env.ROOT_DOMAIN.toLowerCase();
    const sfRoot = env.STOREFRONT_ROOT_DOMAIN.toLowerCase();
    return (
      host.endsWith('.lvh.me') ||
      host === root ||
      host.endsWith(`.${root}`) ||
      host === sfRoot ||
      host.endsWith(`.${sfRoot}`)
    );
  } catch {
    return false;
  }
}

async function main() {
  const app = Fastify({
    logger: { level: process.env.LOG_LEVEL ?? 'info' },
    trustProxy: true,
    bodyLimit: 1024 * 1024,
    requestTimeout: 15_000,
  });

  await app.register(cors, {
    origin(origin, cb) {
      cb(null, isAllowedCorsOrigin(origin));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: [
      'Content-Type',
      'Authorization',
      'If-Match',
      'Idempotency-Key',
      'X-Requested-With',
    ],
    exposedHeaders: ['ETag'],
  });

  await registerSecurityBaseline(app);

  // Liveness probe
  app.get('/health', async () => {
    return ApiHealthResponseSchema.parse({
      status: 'ok',
      service: '@billionbiz/api',
      timestamp: new Date().toISOString(),
      version: '0.2.0',
    });
  });

  // Readiness probe (PostgreSQL 17 + dual Valkey)
  app.get('/ready', async (_req, reply) => {
    const start = Date.now();
    try {
      await pgClient`SELECT 1`;
      let queueStatus = 'ok';
      let cacheStatus = 'ok';
      try {
        await valkeyQueue.ping();
      } catch {
        queueStatus = 'unreachable';
      }
      try {
        await valkeyCache.ping();
      } catch {
        cacheStatus = 'unreachable';
      }

      return {
        status: queueStatus === 'ok' && cacheStatus === 'ok' ? 'ready' : 'degraded',
        db: 'ok',
        valkeyQueue: queueStatus,
        valkeyCache: cacheStatus,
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

  // Better Auth handler (Google OAuth PKCE, sessions, verification)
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

  // Canonical blueprint v1 routes (Phases 2–5: Auth, Billing, Provisioning, Storefront, Editor, Admin)
  await registerV1AuthRoutes(app);
  await registerV1OnboardingRoutes(app);
  await registerV1StorefrontResolveRoutes(app);
  await registerV1EditorRoutes(app);
  await registerV1AdminRoutes(app);
  await registerPhase2Routes(app);
  await registerPhase34Routes(app);

  // Legacy routes retained solely until Phases 3–5 refactor them onto storeProjectsSchema
  await registerOnboardingRoutes(app);
  await registerStorefrontRoutes(app);
  await registerAdminRoutes(app);
  await registerEditorRoutes(app);

  let workerHandle: WorkerHandle | null = null;
  if (env.ENABLE_EMBEDDED_WORKER) {
    app.log.info('Starting embedded BullMQ workers inside apps/api...');
    workerHandle = startWorkers();
  }

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'Shutting down gracefully...');
    try {
      await app.close();
      await Promise.allSettled([
        workerHandle ? workerHandle.shutdown() : Promise.resolve(),
        pgClient.end({ timeout: 5 }),
        platformPgClient.end({ timeout: 5 }),
        pool.end(),
        valkeyQueue.quit(),
        valkeyCache.quit(),
      ]);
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
