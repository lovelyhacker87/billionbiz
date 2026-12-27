import { createHash, randomBytes } from 'node:crypto';
import { signPreviewToken } from '@billionbiz/core';
import {
  organizationMembers,
  storeDomains,
  storeMediaAssets,
  storePreviewTokens,
  storeProjects,
  storeReleases,
  storeThemePresets,
  tenants,
} from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { StoreProjectManifestSchema } from '@billionbiz/theme-sdk';
import { and, desc, eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { blueprintDb, platformDb } from '../../db.js';
import { env } from '../../env.js';
import { sanitizeManifestValue } from '../../lib/editor-sanitizer.js';
import { valkeyCache } from '../../valkey.js';
import { requireMerchantAuth } from '../onboarding/v1-auth.routes.js';

function parseIfMatchRevision(header: string | string[] | undefined): number | undefined {
  const raw = Array.isArray(header) ? header[0] : header;
  if (!raw) return undefined;
  const cleaned = raw.trim().replace(/^W\//, '').replace(/^"|"$/g, '');
  const parsed = Number.parseInt(cleaned, 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
}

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

    reply.header('ETag', `"${result.project.draftRevision}"`);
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

  // 2. 800ms Debounced Draft Autosave (Zod validation + CSS/HTML sanitization + ETag 409 conflict guard)
  app.patch('/v1/stores/:storeId/editor/draft', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const body = z
      .object({
        manifest: StoreProjectManifestSchema,
        draftRevision: z.number().int().nonnegative().optional(),
      })
      .parse(req.body);

    const expectedRevision = parseIfMatchRevision(req.headers['if-match']) ?? body.draftRevision;
    const sanitizedManifest = sanitizeManifestValue(body.manifest);

    const outcome = await withTenantContext(blueprintDb, storeId, async (tx) => {
      const [current] = await tx
        .select({
          draftRevision: storeProjects.draftRevision,
          draftManifest: storeProjects.draftManifest,
          updatedAt: storeProjects.updatedAt,
        })
        .from(storeProjects)
        .where(eq(storeProjects.tenantId, storeId))
        .limit(1);

      if (!current) return { kind: 'missing' as const };

      if (expectedRevision !== undefined && expectedRevision !== current.draftRevision) {
        return {
          kind: 'conflict' as const,
          serverRevision: current.draftRevision,
          serverUpdatedAt: current.updatedAt,
          serverManifest: current.draftManifest,
        };
      }

      const nextRevision = current.draftRevision + 1;
      const whereClause =
        expectedRevision !== undefined
          ? and(
              eq(storeProjects.tenantId, storeId),
              eq(storeProjects.draftRevision, expectedRevision),
            )
          : eq(storeProjects.tenantId, storeId);

      const [row] = await tx
        .update(storeProjects)
        .set({
          draftManifest: sanitizedManifest,
          draftRevision: nextRevision,
          updatedAt: new Date(),
        })
        .where(whereClause)
        .returning({
          draftRevision: storeProjects.draftRevision,
          updatedAt: storeProjects.updatedAt,
        });

      if (!row) {
        const [latest] = await tx
          .select({
            draftRevision: storeProjects.draftRevision,
            draftManifest: storeProjects.draftManifest,
            updatedAt: storeProjects.updatedAt,
          })
          .from(storeProjects)
          .where(eq(storeProjects.tenantId, storeId))
          .limit(1);
        return {
          kind: 'conflict' as const,
          serverRevision: latest?.draftRevision ?? current.draftRevision,
          serverUpdatedAt: latest?.updatedAt ?? current.updatedAt,
          serverManifest: latest?.draftManifest ?? current.draftManifest,
        };
      }

      return { kind: 'saved' as const, ...row };
    });

    if (outcome.kind === 'missing') {
      return reply.status(404).send({ error: 'STORE_PROJECT_NOT_FOUND' });
    }
    if (outcome.kind === 'conflict') {
      reply.header('ETag', `"${outcome.serverRevision}"`);
      return reply.status(409).send({
        error: 'DRAFT_CONFLICT',
        message: 'This draft was updated in another tab or by a teammate.',
        serverRevision: outcome.serverRevision,
        serverUpdatedAt: outcome.serverUpdatedAt,
        serverManifest: outcome.serverManifest,
      });
    }

    reply.header('ETag', `"${outcome.draftRevision}"`);
    return reply.send({
      saved: true,
      draftRevision: outcome.draftRevision,
      updatedAt: outcome.updatedAt,
    });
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
          manifest: sanitizeManifestValue(project.draftManifest),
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

      const [currentProj] = await tx
        .select({ draftRevision: storeProjects.draftRevision })
        .from(storeProjects)
        .where(eq(storeProjects.tenantId, storeId))
        .limit(1);
      const nextRevision = (currentProj?.draftRevision ?? 0) + 1;

      await tx
        .update(storeProjects)
        .set({
          publishedReleaseId: target.id,
          draftManifest: target.manifest,
          draftRevision: nextRevision,
          updatedAt: new Date(),
        })
        .where(eq(storeProjects.tenantId, storeId));

      const domains = await tx
        .select({ hostname: storeDomains.hostname })
        .from(storeDomains)
        .where(eq(storeDomains.tenantId, storeId));

      return {
        release: target,
        draftRevision: nextRevision,
        hostnames: domains.map((d) => d.hostname),
      };
    });

    if (!result) {
      return reply.status(404).send({ error: 'RELEASE_NOT_FOUND' });
    }

    await invalidateStoreHosts(storeId, access.tenant.slug, result.hostnames, req.log);

    reply.header('ETag', `"${result.draftRevision}"`);
    return reply.send({
      rolledBack: true,
      releaseId: result.release.id,
      version: result.release.version,
      draftRevision: result.draftRevision,
      manifest: result.release.manifest,
    });
  });

  // 6. Editor v2: Saved Theme Presets (full or per-category JSON envelopes)
  const PRESET_SCOPES = [
    'full',
    'colors',
    'typography',
    'buttons',
    'layout',
    'effects',
    'custom-css',
  ] as const;

  app.get('/v1/stores/:storeId/editor/presets', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const presets = await withTenantContext(blueprintDb, storeId, async (tx) =>
      tx
        .select()
        .from(storeThemePresets)
        .where(eq(storeThemePresets.tenantId, storeId))
        .orderBy(desc(storeThemePresets.createdAt)),
    );
    return reply.send({ presets });
  });

  app.post('/v1/stores/:storeId/editor/presets', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const body = z
      .object({
        name: z.string().trim().min(1).max(60),
        scope: z.enum(PRESET_SCOPES).default('full'),
        envelopeJson: z.record(z.string(), z.unknown()),
      })
      .parse(req.body);

    const sanitizedEnvelope = sanitizeManifestValue(body.envelopeJson);

    const [created] = await withTenantContext(blueprintDb, storeId, async (tx) =>
      tx
        .insert(storeThemePresets)
        .values({
          tenantId: storeId,
          name: body.name,
          scope: body.scope,
          envelopeJson: sanitizedEnvelope,
          createdByUserId: access.merchant.id,
        })
        .returning(),
    );

    return reply.status(201).send({ preset: created });
  });

  app.delete('/v1/stores/:storeId/editor/presets/:presetId', async (req, reply) => {
    const { storeId, presetId } = z
      .object({ storeId: z.string().uuid(), presetId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const [deleted] = await withTenantContext(blueprintDb, storeId, async (tx) =>
      tx
        .delete(storeThemePresets)
        .where(and(eq(storeThemePresets.id, presetId), eq(storeThemePresets.tenantId, storeId)))
        .returning({ id: storeThemePresets.id }),
    );
    if (!deleted) return reply.status(404).send({ error: 'PRESET_NOT_FOUND' });
    return reply.send({ deleted: true, id: deleted.id });
  });

  // 7. Editor v2: Media Assets Catalog (records R2 / CDN uploaded assets)
  app.get('/v1/stores/:storeId/editor/media', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const assets = await withTenantContext(blueprintDb, storeId, async (tx) =>
      tx
        .select()
        .from(storeMediaAssets)
        .where(eq(storeMediaAssets.tenantId, storeId))
        .orderBy(desc(storeMediaAssets.createdAt))
        .limit(100),
    );
    return reply.send({ assets });
  });

  app.post('/v1/stores/:storeId/editor/media', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const body = z
      .object({
        r2Key: z.string().trim().min(1).max(300),
        cdnUrl: z.string().url().max(500),
        mimeType: z.enum([
          'image/webp',
          'image/avif',
          'image/png',
          'image/jpeg',
          'image/svg+xml',
          'image/x-icon',
          'video/mp4',
        ]),
        width: z.number().int().positive().max(10000).optional(),
        height: z.number().int().positive().max(10000).optional(),
        altText: z.string().max(240).optional(),
        bytes: z.number().int().min(0).max(52_428_800).default(0),
      })
      .parse(req.body);

    const maxBytes = body.mimeType.startsWith('video/') ? 52_428_800 : 10_485_760;
    if (body.bytes > maxBytes) {
      return reply.status(400).send({ error: 'FILE_TOO_LARGE' });
    }

    const [created] = await withTenantContext(blueprintDb, storeId, async (tx) =>
      tx
        .insert(storeMediaAssets)
        .values({
          tenantId: storeId,
          r2Key: body.r2Key,
          cdnUrl: body.cdnUrl,
          mimeType: body.mimeType,
          width: body.width ?? null,
          height: body.height ?? null,
          altText: body.altText ?? '',
          bytes: body.bytes,
          uploadedByUserId: access.merchant.id,
        })
        .returning(),
    );
    return reply.status(201).send({ asset: created });
  });

  app.delete('/v1/stores/:storeId/editor/media/:assetId', async (req, reply) => {
    const { storeId, assetId } = z
      .object({ storeId: z.string().uuid(), assetId: z.string().uuid() })
      .parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const [deleted] = await withTenantContext(blueprintDb, storeId, async (tx) =>
      tx
        .delete(storeMediaAssets)
        .where(and(eq(storeMediaAssets.id, assetId), eq(storeMediaAssets.tenantId, storeId)))
        .returning({ id: storeMediaAssets.id }),
    );
    if (!deleted) return reply.status(404).send({ error: 'ASSET_NOT_FOUND' });
    return reply.send({ deleted: true, id: deleted.id });
  });

  // 8. Editor v2: Persist 24h Shareable Preview Token Hash (store_preview_tokens)
  app.post('/v1/stores/:storeId/editor/preview-link', async (req, reply) => {
    const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
    const access = await requireStoreAccess(req, reply, storeId);
    if (!access) return;

    const body = z
      .object({ ttlSeconds: z.number().int().min(300).max(86400).optional() })
      .parse(req.body ?? {});
    const ttl = body.ttlSeconds ?? 86400;
    const expiresAt = new Date(Date.now() + ttl * 1000);

    // Opaque token hash persisted in Postgres + HMAC token returned for immediate preview compatibility
    const nonce = randomBytes(24).toString('base64url');
    const tokenHash = createHash('sha256').update(nonce).digest('hex');

    await withTenantContext(blueprintDb, storeId, async (tx) =>
      tx.insert(storePreviewTokens).values({
        tokenHash,
        tenantId: storeId,
        expiresAt,
        createdByUserId: access.merchant.id,
      }),
    );

    const token = signPreviewToken(
      { tenantId: storeId, userId: access.merchant.id, mode: 'draft' },
      env.PREVIEW_TOKEN_SECRET,
      ttl,
    );

    return reply.status(201).send({
      token,
      tokenHash,
      expiresAt: expiresAt.toISOString(),
      expiresInSeconds: ttl,
    });
  });
}
