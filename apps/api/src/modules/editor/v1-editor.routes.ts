import { signPreviewToken } from '@billionbiz/core';
import {
  organizationMembers,
  storeDomains,
  storeProjects,
  storeReleases,
  tenants,
} from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { StoreProjectManifestSchema } from '@billionbiz/theme-sdk';
import { and, desc, eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { blueprintDb, platformDb } from '../../db.js';
import { env } from '../../env.js';
import { valkeyCache } from '../../valkey.js';
import { requireMerchantAuth } from '../onboarding/v1-auth.routes.js';

async function requireStoreAccess(req: FastifyRequest, reply: FastifyReply, storeId: string) {
  const merchant = await requireMerchantAuth(req, reply);
  if (!merchant || reply.sent) return null;

  const [tenantRow] = await platformDb
    .select()
    .from(tenants)
    .where(eq(tenants.id, storeId))
    .limit(1);

  if (!tenantRow) {
    reply.status(404).send({ error: 'STORE_NOT_FOUND' });
    return null;
  }

  if (tenantRow.ownerUserId === merchant.id) {
    return { merchant, tenant: tenantRow };
  }

  const membership = await withTenantContext(blueprintDb, storeId, async (tx) => {
    const [m] = await tx
      .select()
      .from(organizationMembers)
      .where(
        and(eq(organizationMembers.userId, merchant.id), eq(organizationMembers.status, 'ACTIVE')),
      )
      .limit(1);
    return m;
  });

  if (!membership || !['OWNER', 'ADMIN', 'EDITOR'].includes(membership.role)) {
    reply.status(403).send({ error: 'FORBIDDEN' });
    return null;
  }

  return { merchant, tenant: tenantRow };
}

async function invalidateStoreHosts(
  storeId: string,
  slug: string,
  hostnames: string[],
  log: FastifyRequest['log'],
) {
  const keys = new Set<string>([
    `sf:resolve:${slug.toLowerCase()}.lvh.me`,
    `sf:resolve:${slug.toLowerCase()}.${env.STOREFRONT_ROOT_DOMAIN}`,
  ]);
  const allHosts = new Set<string>([
    `${slug.toLowerCase()}.lvh.me`,
    `${slug.toLowerCase()}.${env.STOREFRONT_ROOT_DOMAIN}`,
  ]);

  for (const h of hostnames) {
    const clean = h.toLowerCase().split(':')[0] ?? h.toLowerCase();
    keys.add(`sf:resolve:${clean}`);
    allHosts.add(clean);
  }

  await Promise.allSettled(Array.from(keys).map((k) => valkeyCache.del(k)));

  const revalidateUrl =
    env.STOREFRONT_REVALIDATE_URL || `${env.STOREFRONT_URL.replace(/\/$/, '')}/api/revalidate`;
  const revalidateSecret = env.REVALIDATE_SECRET;
  if (revalidateUrl && revalidateSecret) {
    await fetch(revalidateUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-revalidate-secret': revalidateSecret,
      },
      body: JSON.stringify({
        tenantId: storeId,
        hosts: Array.from(allHosts),
        tags: [`store:${storeId}:theme`, `store:${storeId}:release`],
      }),
    }).catch((err) => log.warn({ err }, 'Storefront revalidate webhook failed'));
  }
}

export async function registerV1EditorRoutes(app: FastifyInstance) {
  // 1. Load Draft Manifest, Preview Host & Release History
  app.get('/v1/stores/:storeId/editor/draft', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const result = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [project] = await tx
        .select()
        .from(storeProjects)
        .where(eq(storeProjects.tenantId, storeId))
        .limit(1);

      const releases = await tx
        .select({
          id: storeReleases.id,
          version: storeReleases.version,
          note: storeReleases.note,
          createdAt: storeReleases.createdAt,
        })
        .from(storeReleases)
        .where(eq(storeReleases.tenantId, storeId))
        .orderBy(desc(storeReleases.version))
        .limit(15);

      const domains = await tx
        .select()
        .from(storeDomains)
        .where(eq(storeDomains.tenantId, storeId));

      return { project, releases, domains };
    });

    if (!result.project) {
      return reply.status(404).send({ error: 'STORE_PROJECT_NOT_FOUND' });
    }

    const primaryDomain =
      result.domains.find((d) => d.isPrimary)?.hostname ??
      result.domains[0]?.hostname ??
      `${access.tenant.slug}.${env.STOREFRONT_ROOT_DOMAIN}`;

    const previewHost =
      env.NODE_ENV === 'production' ? primaryDomain : `${access.tenant.slug}.lvh.me:3001`;

    return reply.send({
      storeId,
      storeName: access.tenant.name,
      storeSlug: access.tenant.slug,
      projectId: result.project.id,
      draftRevision: result.project.draftRevision,
      publishedReleaseId: result.project.publishedReleaseId,
      manifest: result.project.draftManifest,
      primaryHost: primaryDomain,
      previewHost,
      rootDomain: env.ROOT_DOMAIN,
      releases: result.releases,
    });
  });

  // 2. 800ms Debounced Draft Autosave (strict Zod validation against StoreProjectManifestSchema)
  app.patch('/v1/stores/:storeId/editor/draft', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const body = z.object({ manifest: StoreProjectManifestSchema }).parse(req.body);

    const updated = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [current] = await tx
        .select({ draftRevision: storeProjects.draftRevision })
        .from(storeProjects)
        .where(eq(storeProjects.tenantId, storeId))
        .limit(1);

      const [row] = await tx
        .update(storeProjects)
        .set({
          draftManifest: body.manifest,
          draftRevision: (current?.draftRevision ?? 0) + 1,
          updatedAt: new Date(),
        })
        .where(eq(storeProjects.tenantId, storeId))
        .returning({
          draftRevision: storeProjects.draftRevision,
          updatedAt: storeProjects.updatedAt,
        });
      return row;
    });

    return reply.send({ saved: true, ...updated });
  });

  // 3. Issue Signed HMAC Preview Token (default 15m; up to 24h for shareable preview links)
  app.post('/v1/stores/:storeId/editor/preview-token', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const body = z
      .object({ ttlSeconds: z.number().int().min(60).max(86400).optional() })
      .parse(req.body ?? {});
    const ttl = body.ttlSeconds ?? 900;

    const token = signPreviewToken(
      { tenantId: storeId, userId: access.merchant.id, mode: 'draft' },
      env.PREVIEW_TOKEN_SECRET,
      ttl,
    );
    return reply.send({ token, expiresInSeconds: ttl });
  });

  // 4. Atomic 1-Click Publish -> Immutable Release (vN) + Cache Purge + Revalidate
  app.post('/v1/stores/:storeId/editor/publish', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const body = z.object({ note: z.string().max(160).optional() }).parse(req.body ?? {});

    const { release, hostnames } = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [project] = await tx
        .select()
        .from(storeProjects)
        .where(eq(storeProjects.tenantId, storeId))
        .limit(1);

      if (!project) throw Object.assign(new Error('Store project not found'), { statusCode: 404 });

      const [latest] = await tx
        .select({ version: storeReleases.version })
        .from(storeReleases)
        .where(eq(storeReleases.projectId, project.id))
        .orderBy(desc(storeReleases.version))
        .limit(1);

      const nextVersion = (latest?.version ?? 0) + 1;

      const [createdRelease] = await tx
        .insert(storeReleases)
        .values({
          tenantId: storeId,
          projectId: project.id,
          version: nextVersion,
          manifest: project.draftManifest,
          publishedByUserId: access.merchant.id,
          note: body.note ?? `Published v${nextVersion}`,
        })
        .returning();

      await tx
        .update(storeProjects)
        .set({ publishedReleaseId: createdRelease!.id, updatedAt: new Date() })
        .where(eq(storeProjects.id, project.id));

      const domains = await tx
        .select({ hostname: storeDomains.hostname })
        .from(storeDomains)
        .where(eq(storeDomains.tenantId, storeId));

      return { release: createdRelease!, hostnames: domains.map((d) => d.hostname) };
    });

    await invalidateStoreHosts(storeId, access.tenant.slug, hostnames, req.log);

    return reply.send({
      published: true,
      releaseId: release.id,
      version: release.version,
      note: release.note,
      createdAt: release.createdAt,
      hosts: hostnames,
    });
  });

  // 5. Instant 1-Click Rollback to Prior Immutable Release
  app.post('/v1/stores/:storeId/editor/rollback/:releaseId', async (req, reply) => {
    const { storeId, releaseId } = z
      .object({ storeId: z.string().uuid(), releaseId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const result = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [target] = await tx
        .select()
        .from(storeReleases)
        .where(and(eq(storeReleases.id, releaseId), eq(storeReleases.tenantId, storeId)))
        .limit(1);

      if (!target) return null;

      await tx
        .update(storeProjects)
        .set({
          publishedReleaseId: target.id,
          draftManifest: target.manifest,
          updatedAt: new Date(),
        })
        .where(eq(storeProjects.tenantId, storeId));

      const domains = await tx
        .select({ hostname: storeDomains.hostname })
        .from(storeDomains)
        .where(eq(storeDomains.tenantId, storeId));

      return { release: target, hostnames: domains.map((d) => d.hostname) };
    });

    if (!result) {
      return reply.status(404).send({ error: 'RELEASE_NOT_FOUND' });
    }

    await invalidateStoreHosts(storeId, access.tenant.slug, result.hostnames, req.log);

    return reply.send({
      rolledBack: true,
      releaseId: result.release.id,
      version: result.release.version,
      manifest: result.release.manifest,
    });
  });
}
