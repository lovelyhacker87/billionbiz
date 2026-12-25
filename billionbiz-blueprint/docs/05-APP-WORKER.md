# 05 — `apps/worker` (BullMQ Background Job & Provisioning Engine)

- **Runtime:** Node 22 LTS + BullMQ + `ioredis` connected strictly to **`valkey-queue`** (`noeviction` + AOF persistence)
- **Hosting:** **Oracle Cloud Free Tier ARM VM (12 GB RAM)** — internal Docker network only (no public port exposed).

---

## 1. All Queues & Exact Responsibilities

| Queue Name | Triggered By | Concurrency | Retry Policy | What It Does |
| :--- | :--- | :--- | :--- | :--- |
| **`store-provisioning`** | `POST /v1/onboarding/provision` | `5` | 3 attempts, exponential backoff | **Creates the individual Store Project** on registration (detailed below). Updates the 3-line progress tracker in real time. |
| **`transactional-email`** | Auth OTP, Order Created, Order Fulfilled, Plan Receipt, Staff Invite | `10` | 5 attempts (2s → 60s) | Renders React Email templates and dispatches via Resend API (or local Mailpit in dev). |
| **`search-sync`** | Product Create/Update/Delete, Store Provisioning | `5` | 5 attempts | Upserts/deletes product documents inside Meilisearch with mandatory `tenant_id` filterable attribute so search stays sub-50ms and strictly isolated. |
| **`merchant-webhooks`** | Order Paid, Order Fulfilled, Product Updated | `10` | 8 attempts (exponential up to 6h) → DLQ | Signs payload with `HMAC-SHA256`, POSTs with 10s timeout, logs status code & response snippet to `webhook_deliveries`. |
| **`domain-verification`** | Merchant adds custom domain | `3` | Polling / delayed jobs | Checks DNS CNAME/TXT propagation and syncs TLS status with Cloudflare for SaaS. |
| **`store-export`** | Merchant clicks "Export Static Store" | `2` | 2 attempts | Compiles store release manifest + assets into a clean static `.zip` bundle and uploads to Cloudflare R2 with a signed download link. |
| **`platform-maintenance`** | BullMQ Repeatable Cron | `1` | 2 attempts | Hourly/daily encrypted `pg_dump` backup to Cloudflare R2, cleanup of expired draft preview tokens and abandoned reservations. |

---

## 2. Exact `store-provisioning` Pipeline (What Runs When a User Registers)

When `POST /v1/onboarding/provision` enqueues a job, `provision-store.worker.ts` executes three idempotent milestones so the UI shows smooth real-time progress:

1. **Step 1 — Workspace & Tenant Isolation (`workspace`):**
   - Verifies tenant row and links the owner inside `organization_members` with role `owner`.
   - Sets default store currency, country, timezone, and tax defaults.
2. **Step 2 — Subdomain & Store Project Release (`store_project`):**
   - Inserts primary subdomain record (`<slug>.yourdomain.tech`) into `store_domains` (`status: 'ACTIVE'`, `is_primary: true`).
   - Loads the chosen rich starter template (`minimal`, `boutique`, or `catalog`) from `packages/theme-sdk`, customizing brand name, currency formatting, and contact email.
   - Inserts `store_projects`, creates initial immutable `store_releases` (`version: 1`, `status: 'PUBLISHED'`), sets both `draft_manifest` and `published_release_id`, and writes individual `store_pages` records (`home`, `catalog`, `product`, `about`, `contact`).
3. **Step 3 — Starter Catalog, Search Index & Cache Warmup (`starter_catalog`):**
   - Seeds 2 realistic starter collections (e.g., `New Arrivals`, `Best Sellers`) and 4–6 demo products with variants and clean placeholder imagery so the storefront immediately looks alive in `/editor` and on the live subdomain (tagged `is_starter_sample: true` so the merchant can bulk-clear them with 1 click later).
   - Indexes starter products in Meilisearch scoped to `tenant_id`.
   - Warms `valkey-cache` for `<slug>.yourdomain.tech` and triggers `/api/revalidate` on `apps/storefront`.
   - Marks `provisioning_jobs.status = 'COMPLETED'` and enqueues a Welcome Email.
