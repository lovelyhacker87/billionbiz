import { type BlueprintDb, withTenantContext } from '@billionbiz/db';
import {
  collections,
  onboardingStates,
  organizationMembers,
  productVariants,
  products,
  provisioningJobs,
  storeDomains,
  storeProjects,
  storeReleases,
  tenants,
} from '@billionbiz/db/schema/store-projects';
import { type StarterTemplateId, buildStarterProjectBundle } from '@billionbiz/theme-sdk';
import { type Job, type Queue, Worker } from 'bullmq';
import { eq } from 'drizzle-orm';
import type { Redis } from 'ioredis';

export interface ProvisionStoreProjectJobData {
  jobId: string;
  tenantId: string;
  ownerUserId: string;
  ownerEmail: string;
  storeName: string;
  slug: string;
  currency: string;
  templateId: StarterTemplateId;
}

export interface WelcomeEmailJobPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
  purpose: 'WELCOME';
}

async function indexProductsInMeilisearch(
  meiliUrl: string,
  meiliKey: string,
  docs: Array<Record<string, unknown>>,
) {
  if (!meiliUrl || docs.length === 0) return;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(meiliKey ? { Authorization: `Bearer ${meiliKey}` } : {}),
  };

  try {
    // Ensure index & mandatory tenant_id filterable attribute exist (idempotent)
    await fetch(`${meiliUrl}/indexes/products/settings/filterable-attributes`, {
      method: 'PUT',
      headers,
      body: JSON.stringify(['tenant_id', 'collection_handle', 'status']),
    });
    const res = await fetch(`${meiliUrl}/indexes/products/documents?primaryKey=id`, {
      method: 'POST',
      headers,
      body: JSON.stringify(docs),
    });
    if (!res.ok) {
      console.warn(`[worker:meilisearch] Indexing returned HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn('[worker:meilisearch] Skipped indexing (service unreachable):', err);
  }
}

export function createStoreProvisioningWorker(deps: {
  appDb: BlueprintDb;
  platformDb: BlueprintDb;
  valkeyQueueConnection: Redis;
  emailQueue: Queue<WelcomeEmailJobPayload>;
  meilisearchUrl: string;
  meilisearchKey: string;
  rootDomain: string;
}) {
  const updateStep = async (
    jobId: string,
    stepKey: string,
    stepStatus: 'running' | 'done' | 'failed',
    overallStatus?: 'RUNNING' | 'COMPLETED' | 'FAILED',
    errorMessage?: string,
  ) => {
    const [jobRow] = await deps.platformDb
      .select()
      .from(provisioningJobs)
      .where(eq(provisioningJobs.id, jobId))
      .limit(1);

    if (!jobRow) return;

    const updatedSteps = jobRow.stepsJson.map((s) =>
      s.key === stepKey ? { ...s, status: stepStatus } : s,
    );

    await deps.platformDb
      .update(provisioningJobs)
      .set({
        stepsJson: updatedSteps,
        ...(overallStatus ? { status: overallStatus } : {}),
        ...(overallStatus === 'COMPLETED' ? { completedAt: new Date() } : {}),
        ...(errorMessage ? { errorMessage } : {}),
      })
      .where(eq(provisioningJobs.id, jobId));
  };

  return new Worker<ProvisionStoreProjectJobData>(
    'store-provisioning',
    async (job: Job<ProvisionStoreProjectJobData>) => {
      const { jobId, tenantId, ownerUserId, ownerEmail, storeName, slug, currency, templateId } =
        job.data;
      const subdomainHost = `${slug}.${deps.rootDomain}`.toLowerCase();

      try {
        // STEP 1: Workspace, Owner RBAC Membership & Starter Bundle
        await updateStep(jobId, 'workspace', 'running', 'RUNNING');
        const starterBundle = buildStarterProjectBundle({
          templateId,
          storeName,
          currency,
          contactEmail: ownerEmail,
        });

        await withTenantContext(deps.appDb, tenantId, async (tx) => {
          await tx
            .insert(organizationMembers)
            .values({
              tenantId,
              userId: ownerUserId,
              role: 'OWNER',
              status: 'ACTIVE',
            })
            .onConflictDoNothing();
        });
        await updateStep(jobId, 'workspace', 'done');

        // STEP 2: Reserve Subdomain & Create Isolated Store Project + Immutable v1 Release
        await updateStep(jobId, 'store_project', 'running');
        await withTenantContext(deps.appDb, tenantId, async (tx) => {
          await tx
            .insert(storeDomains)
            .values({
              tenantId,
              hostname: subdomainHost,
              type: 'SUBDOMAIN',
              isPrimary: true,
              status: 'ACTIVE',
            })
            .onConflictDoNothing();

          const [existingProj] = await tx
            .select()
            .from(storeProjects)
            .where(eq(storeProjects.tenantId, tenantId))
            .limit(1);

          let project = existingProj;
          if (!project) {
            const [inserted] = await tx
              .insert(storeProjects)
              .values({
                tenantId,
                templateId,
                draftManifest: starterBundle.manifest,
                draftRevision: 1,
              })
              .returning();
            project = inserted!;
          }

          if (!project.publishedReleaseId) {
            const [v1] = await tx
              .insert(storeReleases)
              .values({
                tenantId,
                projectId: project.id,
                version: 1,
                manifest: starterBundle.manifest,
                publishedByUserId: ownerUserId,
                note: 'Initial store project created on signup',
              })
              .onConflictDoNothing()
              .returning();

            if (v1) {
              await tx
                .update(storeProjects)
                .set({ publishedReleaseId: v1.id })
                .where(eq(storeProjects.id, project.id));
            }
          }
        });
        await updateStep(jobId, 'store_project', 'done');

        // STEP 3: Seed Starter Collections, Products, Variants & Meilisearch Tenant Index
        await updateStep(jobId, 'starter_catalog', 'running');
        const seededDocs: Array<Record<string, unknown>> = [];

        await withTenantContext(deps.appDb, tenantId, async (tx) => {
          const collectionMap = new Map<string, string>();

          for (const col of starterBundle.collections) {
            const [insertedCol] = await tx
              .insert(collections)
              .values({
                tenantId,
                title: col.title,
                handle: col.handle,
                description: col.description,
                isStarterSample: true,
              })
              .onConflictDoNothing()
              .returning();

            if (insertedCol) {
              collectionMap.set(col.handle, insertedCol.id);
            }
          }

          for (const prod of starterBundle.products) {
            const [insertedProd] = await tx
              .insert(products)
              .values({
                tenantId,
                collectionId: collectionMap.get(prod.collectionHandle) ?? null,
                title: prod.title,
                handle: prod.handle,
                descriptionHtml: prod.descriptionHtml,
                status: 'ACTIVE',
                featuredImageUrl: prod.imageUrl,
                mediaJson: prod.imageUrl ? [{ url: prod.imageUrl, alt: prod.title }] : [],
                priceMinor: prod.priceMinor,
                compareAtMinor: prod.compareAtMinor ?? null,
                isStarterSample: true,
              })
              .onConflictDoNothing()
              .returning();

            if (insertedProd) {
              for (const variant of prod.variants) {
                await tx.insert(productVariants).values({
                  tenantId,
                  productId: insertedProd.id,
                  title: variant.title,
                  sku: variant.sku,
                  priceMinor: variant.priceMinor,
                  inventoryQty: variant.inventoryQty,
                  trackInventory: true,
                });
              }

              seededDocs.push({
                id: insertedProd.id,
                tenant_id: tenantId,
                title: insertedProd.title,
                handle: insertedProd.handle,
                price_minor: insertedProd.priceMinor,
                collection_handle: prod.collectionHandle,
                status: 'ACTIVE',
              });
            }
          }
        });

        await indexProductsInMeilisearch(deps.meilisearchUrl, deps.meilisearchKey, seededDocs);

        await deps.platformDb
          .update(tenants)
          .set({ status: 'ACTIVE', updatedAt: new Date() })
          .where(eq(tenants.id, tenantId));

        await deps.platformDb
          .update(onboardingStates)
          .set({ currentStep: 'COMPLETED', updatedAt: new Date() })
          .where(eq(onboardingStates.userId, ownerUserId));

        await updateStep(jobId, 'starter_catalog', 'done', 'COMPLETED');

        // Send Welcome Email asynchronously
        const liveUrl =
          process.env.NODE_ENV === 'production'
            ? `https://${subdomainHost}`
            : `http://${slug}.lvh.me:3001`;
        await deps.emailQueue.add('welcome-email', {
          to: ownerEmail,
          subject: `Your store ${storeName} is live on BillionBiz!`,
          html: `<div style="font-family:Inter,system-ui,sans-serif;padding:24px;color:#0f172a">
            <h2 style="color:#074653;margin:0 0 8px">Welcome to BillionBiz, ${storeName}!</h2>
            <p style="color:#475569;margin:0 0 16px">Your isolated online store project has been provisioned with starter pages, collections, and products.</p>
            <p><a href="${liveUrl}" style="display:inline-block;padding:10px 18px;background:#fcbb14;color:#202019;font-weight:600;border-radius:8px;text-decoration:none">Visit your live storefront</a></p>
          </div>`,
          text: `Your store ${storeName} is live at ${liveUrl}`,
          purpose: 'WELCOME',
        });

        return { tenantId, subdomainHost, status: 'ACTIVE', seededProducts: seededDocs.length };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Unknown provisioning error';
        await updateStep(jobId, 'starter_catalog', 'failed', 'FAILED', message);
        throw err;
      }
    },
    {
      connection: deps.valkeyQueueConnection,
      concurrency: 5,
    },
  );
}
