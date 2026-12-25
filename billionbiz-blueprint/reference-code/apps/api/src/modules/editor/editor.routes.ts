import crypto from 'node:crypto';
import { storeDomains, storeProjects, storeReleases } from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { StoreProjectManifestSchema } from '@billionbiz/theme-sdk';
import { desc, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

function signPreviewToken(payload: { tenantId: string; userId: string; exp: number }): string {
  const secret = process.env.PREVIEW_TOKEN_SECRET ?? 'dev-preview-secret';
  const encoded = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export async function editorRoutes(app: FastifyInstance) {
  // 1. Load Draft Manifest & Recent Releases
  app.get(
    '/v1/stores/:storeId/editor/draft',
    { preHandler: [app.requireMerchantAuth, app.requireTenantMember] },
    async (req, reply) => {
      const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);

      const result = await withTenantContext(app.db, storeId, async (tx) => {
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
          .limit(10);

        const domains = await tx
          .select()
          .from(storeDomains)
          .where(eq(storeDomains.tenantId, storeId));

        return { project, releases, domains };
      });

      if (!result.project) {
        return reply.status(404).send({ error: 'Store project not found' });
      }

      const primaryDomain =
        result.domains.find((d) => d.isPrimary)?.hostname ?? result.domains[0]?.hostname;

      return reply.send({
        projectId: result.project.id,
        draftRevision: result.project.draftRevision,
        publishedReleaseId: result.project.publishedReleaseId,
        manifest: result.project.draftManifest,
        primaryHost: primaryDomain,
        releases: result.releases,
      });
    },
  );

  // 2. Debounced Draft Autosave
  app.patch(
    '/v1/stores/:storeId/editor/draft',
    { preHandler: [app.requireMerchantAuth, app.requireTenantMember] },
    async (req, reply) => {
      const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
      const body = z.object({ manifest: StoreProjectManifestSchema }).parse(req.body);

      const updated = await withTenantContext(app.db, storeId, async (tx) => {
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
    },
  );

  // 3. Issue Short-Lived Signed Preview Token for Live Storefront Iframe
  app.post(
    '/v1/stores/:storeId/editor/preview-token',
    { preHandler: [app.requireMerchantAuth, app.requireTenantMember] },
    async (req, reply) => {
      const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
      const exp = Date.now() + 15 * 60 * 1000; // 15 minutes
      const token = signPreviewToken({ tenantId: storeId, userId: req.merchantUser.id, exp });
      return reply.send({ token, expiresAt: exp });
    },
  );

  // 4. Atomic 1-Click Publish -> Immutable Release + Global CDN Revalidation
  app.post(
    '/v1/stores/:storeId/editor/publish',
    { preHandler: [app.requireMerchantAuth, app.requireTenantMember] },
    async (req, reply) => {
      const { storeId } = z.object({ storeId: z.string().uuid() }).parse(req.params);
      const body = z.object({ note: z.string().max(160).optional() }).parse(req.body ?? {});

      const { release, hostnames } = await withTenantContext(app.db, storeId, async (tx) => {
        const [project] = await tx
          .select()
          .from(storeProjects)
          .where(eq(storeProjects.tenantId, storeId))
          .limit(1);

        if (!project) throw new Error('Store project not found');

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
            publishedByUserId: req.merchantUser.id,
            note: body.note ?? `Published v${nextVersion}`,
          })
          .returning();

        await tx
          .update(storeProjects)
          .set({ publishedReleaseId: createdRelease.id, updatedAt: new Date() })
          .where(eq(storeProjects.id, project.id));

        const domains = await tx
          .select({ hostname: storeDomains.hostname })
          .from(storeDomains)
          .where(eq(storeDomains.tenantId, storeId));

        return { release: createdRelease, hostnames: domains.map((d) => d.hostname) };
      });

      // Purge Valkey cache + trigger Next.js on-demand ISR revalidation
      for (const host of hostnames) {
        await app.valkeyCache.del(`store:resolve:${host.toLowerCase()}`);
      }

      if (process.env.STOREFRONT_REVALIDATE_URL && process.env.REVALIDATE_SECRET) {
        await fetch(process.env.STOREFRONT_REVALIDATE_URL, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-revalidate-secret': process.env.REVALIDATE_SECRET,
          },
          body: JSON.stringify({ tenantId: storeId, hosts: hostnames }),
        }).catch((err) => req.log.warn({ err }, 'Storefront revalidate webhook failed'));
      }

      return reply.send({
        published: true,
        releaseId: release.id,
        version: release.version,
        hosts: hostnames,
      });
    },
  );
}
