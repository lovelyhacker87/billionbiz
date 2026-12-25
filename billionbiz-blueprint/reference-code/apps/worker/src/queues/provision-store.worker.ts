import {
  collections,
  productVariants,
  products,
  provisioningJobs,
  storeDomains,
  storeProjects,
  storeReleases,
  tenants,
} from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { type StarterTemplateId, buildStarterProjectBundle } from '@billionbiz/theme-sdk';
import { type Job, Worker } from 'bullmq';
import { eq } from 'drizzle-orm';

export interface ProvisionStoreJobData {
  jobId: string;
  tenantId: string;
  ownerUserId: string;
  ownerEmail: string;
  storeName: string;
  slug: string;
  currency: string;
  templateId: StarterTemplateId;
}

export function createStoreProvisioningWorker(deps: {
  db: any;
  valkeyQueueConnection: any;
  meilisearchClient: any;
  rootDomain: string;
}) {
  const updateStep = async (
    jobId: string,
    stepKey: string,
    stepStatus: 'running' | 'done' | 'failed',
    overallStatus?: 'RUNNING' | 'COMPLETED' | 'FAILED',
    errorMessage?: string,
  ) => {
    const [job] = await deps.db
      .select()
      .from(provisioningJobs)
      .where(eq(provisioningJobs.id, jobId))
      .limit(1);

    if (!job) return;

    const updatedSteps = job.stepsJson.map((s: any) =>
      s.key === stepKey ? { ...s, status: stepStatus } : s,
    );

    await deps.db
      .update(provisioningJobs)
      .set({
        stepsJson: updatedSteps,
        ...(overallStatus ? { status: overallStatus } : {}),
        ...(overallStatus === 'COMPLETED' ? { completedAt: new Date() } : {}),
        ...(errorMessage ? { errorMessage } : {}),
      })
      .where(eq(provisioningJobs.id, jobId));
  };

  return new Worker<ProvisionStoreJobData>(
    'store-provisioning',
    async (job: Job<ProvisionStoreJobData>) => {
      const { jobId, tenantId, ownerUserId, ownerEmail, storeName, slug, currency, templateId } =
        job.data;
      const subdomainHost = `${slug}.${deps.rootDomain}`.toLowerCase();

      try {
        // STEP 1: Workspace & Isolation Verification
        await updateStep(jobId, 'workspace', 'running', 'RUNNING');
        const starterBundle = buildStarterProjectBundle({
          templateId,
          storeName,
          currency,
          contactEmail: ownerEmail,
        });
        await updateStep(jobId, 'workspace', 'done');

        // STEP 2: Reserve Subdomain & Create Isolated Store Project + Immutable v1 Release
        await updateStep(jobId, 'store_project', 'running');
        await withTenantContext(deps.db, tenantId, async (tx) => {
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

          const [project] = await tx
            .insert(storeProjects)
            .values({
              tenantId,
              templateId,
              draftManifest: starterBundle.manifest,
              draftRevision: 1,
            })
            .onConflictDoNothing()
            .returning();

          if (project) {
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
              .returning();

            await tx
              .update(storeProjects)
              .set({ publishedReleaseId: v1.id })
              .where(eq(storeProjects.id, project.id));
          }
        });
        await updateStep(jobId, 'store_project', 'done');

        // STEP 3: Seed Starter Collections, Products, Variants & Meilisearch Tenant Index
        await updateStep(jobId, 'starter_catalog', 'running');
        const seededDocs: Array<Record<string, unknown>> = [];

        await withTenantContext(deps.db, tenantId, async (tx) => {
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

        // Index starter products into Meilisearch scoped strictly by tenant_id
        if (deps.meilisearchClient && seededDocs.length > 0) {
          const index = deps.meilisearchClient.index('products');
          await index.addDocuments(seededDocs);
        }

        // Flip tenant ACTIVE & complete job
        await deps.db
          .update(tenants)
          .set({ status: 'ACTIVE', updatedAt: new Date() })
          .where(eq(tenants.id, tenantId));

        await updateStep(jobId, 'starter_catalog', 'done', 'COMPLETED');

        return { tenantId, subdomainHost, status: 'ACTIVE' };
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
