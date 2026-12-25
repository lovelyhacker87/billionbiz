import crypto from 'node:crypto';
import {
  organizations,
  storePages,
  storeReleases,
  storeThemes,
  stores,
} from '@billionbiz/db/schema';
import { desc, eq } from 'drizzle-orm';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { auth } from '../auth.js';
import { db } from '../db.js';

function toWebHeaders(req: FastifyRequest): Headers {
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (v) headers.append(k, Array.isArray(v) ? v.join(', ') : v);
  }
  return headers;
}

async function requireEditorStore(req: FastifyRequest, reply: FastifyReply) {
  const session = await auth.api.getSession({ headers: toWebHeaders(req) });
  if (!session?.user) {
    reply.code(401).send({ error: 'UNAUTHORIZED', message: 'Please sign in.' });
    return null;
  }
  const [org] = await db
    .select()
    .from(organizations)
    .where(eq(organizations.ownerUserId, session.user.id))
    .limit(1);
  if (!org) {
    reply.code(404).send({ error: 'NO_STORE', message: 'No store found.' });
    return null;
  }
  const [store] = await db.select().from(stores).where(eq(stores.organizationId, org.id)).limit(1);
  if (!store) {
    reply.code(404).send({ error: 'NO_STORE', message: 'No store found.' });
    return null;
  }
  return { user: session.user, store };
}

const SaveDraftSchema = z.object({
  presetName: z.string().optional(),
  palette: z.record(z.string(), z.unknown()).optional(),
  typography: z.record(z.string(), z.unknown()).optional(),
  buttons: z.record(z.string(), z.unknown()).optional(),
  effects: z.record(z.string(), z.unknown()).optional(),
});

export async function registerEditorRoutes(app: FastifyInstance) {
  // Fetch editor draft state + latest release number
  app.get('/api/v1/admin/editor/state', async (req, reply) => {
    const ctx = await requireEditorStore(req, reply);
    if (!ctx) return;

    const [[theme], pages, latestReleaseRows] = await Promise.all([
      db.select().from(storeThemes).where(eq(storeThemes.storeId, ctx.store.id)).limit(1),
      db.select().from(storePages).where(eq(storePages.storeId, ctx.store.id)),
      db
        .select({ releaseNumber: storeReleases.releaseNumber, createdAt: storeReleases.createdAt })
        .from(storeReleases)
        .where(eq(storeReleases.storeId, ctx.store.id))
        .orderBy(desc(storeReleases.releaseNumber))
        .limit(1),
    ]);

    return {
      store: { id: ctx.store.id, name: ctx.store.name, slug: ctx.store.slug },
      theme: theme ?? null,
      pages,
      latestRelease: latestReleaseRows[0] ?? null,
    };
  });

  // Save draft changes (debounced from /editor)
  app.put('/api/v1/admin/editor/draft', async (req, reply) => {
    const ctx = await requireEditorStore(req, reply);
    if (!ctx) return;

    const parsed = SaveDraftSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: 'INVALID_DRAFT', message: 'Invalid editor draft.' });
    }

    await db
      .insert(storeThemes)
      .values({
        id: `thm-${ctx.store.id}`,
        storeId: ctx.store.id,
        presetName: parsed.data.presetName ?? 'modern-light',
        palette: parsed.data.palette ?? {},
        typography: parsed.data.typography ?? {},
        buttons: parsed.data.buttons ?? {},
        effects: parsed.data.effects ?? {},
      })
      .onConflictDoUpdate({
        target: storeThemes.storeId,
        set: {
          presetName: parsed.data.presetName ?? 'modern-light',
          palette: parsed.data.palette ?? {},
          typography: parsed.data.typography ?? {},
          buttons: parsed.data.buttons ?? {},
          effects: parsed.data.effects ?? {},
          updatedAt: new Date(),
        },
      });

    return { saved: true, savedAt: new Date().toISOString() };
  });

  // Atomic publish — creates immutable store_releases snapshot & swaps activeReleaseId
  app.post('/api/v1/admin/editor/publish', async (req, reply) => {
    const ctx = await requireEditorStore(req, reply);
    if (!ctx) return;

    const [[theme], pages, latestRows] = await Promise.all([
      db.select().from(storeThemes).where(eq(storeThemes.storeId, ctx.store.id)).limit(1),
      db.select().from(storePages).where(eq(storePages.storeId, ctx.store.id)),
      db
        .select({ releaseNumber: storeReleases.releaseNumber })
        .from(storeReleases)
        .where(eq(storeReleases.storeId, ctx.store.id))
        .orderBy(desc(storeReleases.releaseNumber))
        .limit(1),
    ]);

    const nextReleaseNumber = (latestRows[0]?.releaseNumber ?? 0) + 1;
    const releaseId = `rel-${ctx.store.id}-${nextReleaseNumber}`;
    const snapshot = {
      theme: theme ?? {},
      pages: pages.map((p) => ({
        id: p.id,
        name: p.name,
        path: p.path,
        sections: p.draftSections,
      })),
      publishedAt: new Date().toISOString(),
    };
    const contentHash = crypto.createHash('sha256').update(JSON.stringify(snapshot)).digest('hex');

    await db.transaction(async (tx) => {
      await tx.insert(storeReleases).values({
        id: releaseId,
        storeId: ctx.store.id,
        releaseNumber: nextReleaseNumber,
        contentHash,
        snapshot,
        publishedBy: ctx.user.id,
        notes: (req.body as { notes?: string })?.notes ?? `Release v${nextReleaseNumber}`,
      });

      await tx
        .update(stores)
        .set({ activeReleaseId: releaseId, updatedAt: new Date() })
        .where(eq(stores.id, ctx.store.id));
    });

    return { published: true, releaseId, releaseNumber: nextReleaseNumber };
  });
}
