# 00 — Master Architecture & Platform Engineering Specification

## 1. Core Architectural Thesis: Why BillionBiz Beats Legacy Platforms

Shopify carries over a decade of legacy Liquid templating overhead. BillionBiz is engineered from day one around four modern primitives:

1. **Per-Store Isolated Store Projects on a Shared Multi-Tenant Engine (Not Toy Components, Not 1-Container-Per-Store):**
   - **What was wrong before:** Rendering one generic hardcoded page component for every store feels fake and cannot support real brands. Conversely, spawning a separate Docker container or running on-demand Next.js builds per store will OOM-crash a 12 GB Oracle Cloud server after ~10–20 merchants.
   - **The World-Class Solution:** Every merchant owns an isolated **Store Project** stored as versioned, schema-validated JSON manifests (`store_projects` + `store_releases` + `store_pages` + `store_navigation` + `store_theme_tokens`) alongside RLS-isolated catalog, collections, orders, and customers.
   - A single high-performance multi-tenant Next.js runtime (`apps/storefront`) resolves the incoming hostname (`urban-loom.billionbiz.tech` or `shop.urbanloom.com`), loads **that specific store's immutable published release**, compiles its exact CSS design tokens, renders its full multi-page route tree (`/`, `/collections/[handle]`, `/products/[handle]`, `/cart`, `/checkout`, `/search`, `/pages/[slug]`), and caches it globally at the edge with tag-based instant invalidation (`store:{tenantId}:release`).
   - Result: Scales to **1,000+ active stores on 12 GB RAM**, publishes edits in **<300ms** (zero rebuild wait), and still supports **optional static bundle export** if a merchant wants to download/self-host their site.

2. **Strict Separation of Domains & Workloads (5 Purpose-Built Apps):**
   - `apps/marketing` (Next.js App Router) → Public landing page, pricing, interactive demo, SEO, registration entry.
   - `apps/admin` (Vite + React + TanStack Router/Query) → Authenticated merchant SaaS portal + Wix/Shopify-class visual `/editor`.
   - `apps/storefront` (Next.js App Router) → Multi-tenant buyer storefronts on `*.yourdomain.tech` & custom domains + live `/editor` preview renderer.
   - `apps/api` (Fastify Modular Monolith) → Sub-100ms commerce API, Better Auth, Razorpay SaaS billing, checkout inventory locking, editor draft/publish API, webhooks.
   - `apps/worker` (BullMQ + Valkey) → Background store provisioning, Resend OTP/transactional emails, Meilisearch indexing, webhook retries, PDF invoices, R2 backups, optional static export.

3. **Database-Enforced Multi-Tenant Isolation (PostgreSQL 17 + RLS):**
   - Every tenant-owned table includes `tenant_id UUID NOT NULL`.
   - Every request executes inside `withTenantContext(db, tenantId, fn)` which sets `SET LOCAL app.current_tenant_id = '<uuid>'`.
   - PostgreSQL Row-Level Security (RLS) physically blocks cross-tenant reads or writes even if application code has a bug.

4. **Dual-Instance Valkey (Never Mix Queues and Cache):**
   - `valkey-queue` (`maxmemory-policy noeviction`, `appendonly yes`) → BullMQ jobs, store provisioning, webhook retries, checkout locks. Never evicts queued work.
   - `valkey-cache` (`maxmemory-policy allkeys-lru`, `save ""`) → Better Auth session secondary storage, hostname→tenant cache, rate limiters, idempotency keys.

---

## 2. Locked-In Technology Stack

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Monorepo** | `pnpm` workspaces + `Turborepo` | Strict package boundaries, cached parallel builds |
| **Language** | TypeScript 5.x (`strict: true`) | End-to-end types across DB, API, Admin, Storefront, Theme SDK |
| **Marketing** | Next.js (App Router) + Tailwind CSS v4 | Crisp light-mode SaaS marketing site, SSG/ISR |
| **Storefront** | Next.js (App Router) + Edge Middleware | Multi-tenant Store Project engine + live preview iframe |
| **Merchant Admin** | Vite + React + TanStack Router + TanStack Query | Zero-SSR-overhead SPA dashboard + 60fps visual `/editor` |
| **API Server** | Fastify 5 + Zod + Pino + OpenAPI 3.1 | High-throughput modular monolith on Node 22 LTS |
| **Background Worker** | BullMQ + `ioredis` (`valkey-queue`) | Reliable async jobs, retries, DLQ, scheduled jobs |
| **Database & ORM** | PostgreSQL 17 + PgBouncer + Drizzle ORM | Strict ACID checkout locks (`SELECT ... FOR UPDATE`), RLS |
| **Cache & Queues** | Dual Valkey (`valkey-queue` + `valkey-cache`) | BSD-3-Clause Redis-compatible engine |
| **Search** | Meilisearch (self-hosted on OCI) | Sub-50ms typo-tolerant faceted search scoped by `tenant_id` |
| **Merchant Auth** | Better Auth (stateful `HttpOnly` cookies + `valkey-cache`) | Email 6-digit OTP, Google OAuth, optional password, Org RBAC |
| **Email** | Resend + React Email | OTP verification, order receipts, shipping alerts, SaaS invoices |
| **Media & Backups** | Cloudflare R2 + `imgproxy` | Zero-egress product media, on-the-fly WebP/AVIF, off-OCI DB backups |
| **SaaS Plan Billing** | BillionBiz Platform Razorpay (with auto-success dev/unconfigured bypass) | Strictly for merchant subscriptions to BillionBiz |
| **Merchant Payments** | Abstracted `PaymentProvider` (Merchant Razorpay / Stripe / COD) | Strictly for shoppers buying from a merchant's storefront |
| **Lint & Format** | Biome | Single Rust binary replacing ESLint + Prettier |

---

## 3. Critical Platform Components You Must Not Miss

Many DIY commerce platforms forget these until launch day. Build them cleanly from the start:

1. **Strict Split Between Platform Billing and Merchant Store Payments:**
   - **Platform Billing (`RAZORPAY_PLATFORM_*`):** Owned by BillionBiz. Used ONLY when a merchant subscribes/upgrades their BillionBiz SaaS plan during onboarding or inside `/settings/billing`. If platform Razorpay env vars are missing, checkout cleanly marks the plan active (`mode: "bypass_unconfigured"`) so development and testing never block.
   - **Merchant Store Payments (stored encrypted per tenant in `store_payment_providers`):** Owned by each individual store (their own Razorpay keys, Stripe Connect account, or Cash on Delivery). Shopper money goes to the merchant, never mixed with BillionBiz SaaS billing.
2. **Strict Split Between Merchant Auth and Storefront Buyer Auth:**
   - **Merchant Auth (Better Auth):** Platform-wide on `Domain=.yourdomain.tech`. One merchant can own or be invited to multiple stores via `organizations` + `members`.
   - **Buyer Auth (`customers` table scoped by `(tenant_id, email)`):** Isolated per store! A buyer using `alex@gmail.com` on `store-a.yourdomain.tech` and `store-b.yourdomain.tech` has completely separate accounts, orders, and per-domain sessions. Always support **Guest Checkout** by default.
3. **Concurrency-Safe Inventory Reservations:**
   - Never do `read stock -> check in JS -> update stock`. Always lock the variant row inside a PostgreSQL transaction (`SELECT inventory_qty FROM product_variants WHERE id = $1 FOR UPDATE`) or decrement atomically (`WHERE inventory_qty >= $qty`) so flash sales never oversell.
4. **Idempotency Keys Everywhere Money or Creation Happens:**
   - Store creation (`POST /v1/onboarding/provision`), SaaS plan payment verification, and buyer checkout (`POST /v1/storefront/checkout`) MUST require an `Idempotency-Key` header cached in `valkey-cache` for 24 hours so double-clicks or mobile network retries never create duplicate stores or double-charge cards.
5. **Custom Domain SSL Automation (Cloudflare for SaaS):**
   - Subdomains (`*.yourdomain.tech`) work immediately after signup. When a merchant connects `www.mybrand.com`, create a custom hostname via Cloudflare for SaaS API, show the merchant a single `CNAME` + TXT verification record in Admin, and poll verification in `apps/worker`.
6. **Per-Store SEO Automation:**
   - Every store project dynamically generates its own `/robots.txt`, `/sitemap.xml`, OpenGraph meta tags, canonical URLs (always pointing to primary custom domain if connected, else subdomain), and JSON-LD `Product` / `Organization` structured data.
7. **Automated Off-OCI Disaster Recovery Backups:**
   - Oracle Cloud Free Tier instances can occasionally be disrupted or reclaimed. Schedule a daily/hourly encrypted `pg_dump` (or WAL archive) worker job that uploads directly to **Cloudflare R2** so the entire platform can be restored on a new VPS in under 15 minutes.
8. **Tax, Shipping & Discount Engine (`packages/core`):**
   - Store prices in **integer minor units** (paise / cents — never floating point!) alongside ISO currency code (`INR`, `USD`). Calculate line-item totals, discount rules (percentage, fixed, minimum cart, usage caps, expiry), shipping rates, and GST/VAT deterministically on the server.
9. **Audit Logs & Webhook Delivery Logs:**
   - Record who changed prices, refunded an order, published a theme release, or edited staff roles. Sign all outgoing merchant webhooks with `HMAC-SHA256` and store delivery attempts so merchants can inspect and replay failed webhooks.
10. **Theme Release Versioning & 1-Click Rollback:**
    - Publishing in `/editor` never overwrites history. It creates an immutable `store_releases` row (`v1`, `v2`, `v3...`) and flips `store_projects.published_release_id`. If a merchant breaks their homepage, 1-click rollback restores `v2` in <200ms.
