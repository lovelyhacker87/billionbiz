# 04 — `apps/api` (Fastify Modular Monolith Commerce & SaaS Engine)

- **Framework:** Fastify 5 + Node 22 LTS + Zod (`fastify-type-provider-zod`) + Pino JSON logging + OpenAPI 3.1 (`@fastify/swagger`)
- **Hosting:** **Oracle Cloud Free Tier ARM VM (12 GB RAM)** behind Cloudflare Proxied DNS (`api.yourdomain.tech`)
- **Database & Cache:** PostgreSQL 17 (via PgBouncer + Drizzle ORM + RLS) + Dual Valkey (`valkey-cache` & `valkey-queue`)

---

## 1. Modular Monolith Plugin Structure

```text
apps/api/src/
├── server.ts                    # Fastify bootstrap, CORS, Helmet, Cookie, Rate Limit, OpenAPI
├── plugins/
│   ├── auth.plugin.ts           # Better Auth mount + requireMerchantAuth / requireTenantRole decorators
│   ├── tenant-rls.plugin.ts     # Resolves tenantId + attaches req.withTenantDb() RLS transaction helper
│   ├── idempotency.plugin.ts    # Valkey-backed Idempotency-Key guard for mutations
│   └── raw-body.plugin.ts       # Raw body buffer preservation for Razorpay/Stripe webhook HMAC verification
└── modules/
    ├── auth/                    # Email-first identify, OTP send/verify, Google OAuth, optional password
    ├── onboarding/              # Live slug check, idempotent store provisioning enqueue, live status
    ├── billing/                 # BillionBiz SaaS plans, platform Razorpay checkout/verify + unconfigured bypass
    ├── editor/                  # Draft manifest GET/PATCH, HMAC preview token, atomic Publish, Rollback, Export
    ├── storefront-runtime/      # Internal ultra-fast endpoints serving StoreProjectManifest & catalog to apps/storefront
    ├── catalog/                 # Products, variants, collections, R2 signed upload URLs
    ├── inventory/               # Stock levels, adjustments, row-locked checkout reservations
    ├── checkout/                # Cart calculation, discount validation, merchant payment intent, atomic order commit
    ├── orders/                  # Fulfillment, tracking, cancellations, refunds
    ├── customers/               # Per-tenant buyer auth (OTP) & merchant customer CRM
    ├── domains/                 # Subdomain check & Cloudflare for SaaS custom domain binding
    └── webhooks/                # Platform Razorpay webhook, Merchant payment webhooks, outgoing merchant webhook config
```

---

## 2. Core API Endpoints Map

### A. Auth & Onboarding
- `POST /v1/auth/identify` — Takes `{ email }`, determines `login_password | login_otp | signup_otp`, dispatches 6-digit OTP via Resend when needed.
- `POST /v1/auth/otp/send` — Rate-limited (per IP + email in `valkey-cache`) 6-digit OTP generator (10 min TTL, max 5 tries).
- `POST /v1/auth/otp/verify` — Verifies OTP, creates/loads Better Auth user + `HttpOnly` session cookie on `.yourdomain.tech`, returns `{ nextStep }`.
- `GET /v1/auth/google` & `/v1/auth/callback/google` — Better Auth Google OAuth PKCE flow with safe verified-email account linking.
- `POST /v1/auth/password/optional` — Sets `Argon2id`/`scrypt` backup password (or marks `passwordStepSkipped: true`).
- `GET /v1/onboarding/slug-check?slug=urban-loom` — Validates reserved words (`admin`, `api`, `www`, `app`, `mail`, `cdn`, `static`), checks DB uniqueness, returns `{ available, normalizedSlug, suggestions[] }`.

### B. BillionBiz Platform SaaS Billing (Strictly Separate from Store Payments)
- `GET /v1/billing/plans` — Lists active BillionBiz SaaS plans (`starter`, `growth`, `scale`).
- `POST /v1/billing/checkout` — Creates a Razorpay order using `RAZORPAY_PLATFORM_KEY_ID` / `RAZORPAY_PLATFORM_KEY_SECRET`.
  - **Auto-Success Bypass Rule:** If `RAZORPAY_PLATFORM_KEY_ID` or `RAZORPAY_PLATFORM_KEY_SECRET` is empty/unconfigured, immediately marks the tenant's pending subscription `ACTIVE` (`provider: "bypass_unconfigured"`) and returns `{ mode: "bypass_unconfigured", status: "paid", subscriptionId }` so onboarding completes seamlessly.
- `POST /v1/billing/verify` — Verifies `HMAC-SHA256(orderId + "|" + paymentId, RAZORPAY_PLATFORM_KEY_SECRET)` using timing-safe comparison and activates the subscription.
- `POST /v1/webhooks/platform-razorpay` — Idempotent server-to-server backup verification for Razorpay `payment.captured` and `subscription.charged` events.

### C. Store Project Provisioning
- `POST /v1/onboarding/provision` — Requires `Idempotency-Key`. Validates slug + paid/active plan, creates `tenants` + `provisioning_jobs` row, enqueues `provision-store-project` in `valkey-queue` (BullMQ), returns `{ jobId, tenantId }`.
- `GET /v1/onboarding/provision/:jobId` — Returns real-time 3-step progress (`steps: [{ key, label, status }]`, `storeUrl`, `adminUrl`).

### D. Visual `/editor` & Store Releases
- `GET /v1/stores/:storeId/editor/draft` — Returns current draft `StoreProjectManifest`, active published release metadata, and recent release history.
- `PATCH /v1/stores/:storeId/editor/draft` — Validates manifest against `StoreProjectManifestSchema` (Zod) and saves draft atomically.
- `POST /v1/stores/:storeId/editor/preview-token` — Issues a short-lived (15 min) HMAC-SHA256 signed token scoped strictly to `{ tenantId, userId, mode: 'draft' }` for the storefront iframe.
- `POST /v1/stores/:storeId/editor/publish` — Creates an immutable `store_releases` version (`vN`), points `store_projects.published_release_id` to it, invalidates `valkey-cache`, and calls `apps/storefront`'s signed `/api/revalidate` endpoint.
- `POST /v1/stores/:storeId/editor/rollback/:releaseId` — Instant pointer swap to a prior immutable release + cache invalidation.

### E. Internal Storefront Runtime Endpoints (Called by `apps/storefront`)
- `GET /v1/internal/storefront/resolve?host=<host>&previewToken=<opt>` — Returns tenant ID, domain metadata, active (or verified draft) `StoreProjectManifest`, navigation, and store settings. Cached in `valkey-cache` for live traffic (`TTL 300s`, actively purged on publish).
- `GET /v1/internal/storefront/:tenantId/products` & `/products/:handle` & `/collections/:handle` — Fast read-only catalog queries enforcing `status = 'ACTIVE'`.
- `POST /v1/storefront/:tenantId/checkout` — Runs inside PostgreSQL transaction with `SELECT ... FOR UPDATE` on every variant row, verifies inventory & promo codes, initializes **the merchant's own payment provider** (or COD), writes `orders` + `order_items`, and enqueues confirmation email + webhook jobs in `valkey-queue`.

---

## 3. Security & Performance Guardrails
- **Cookies:** `HttpOnly`, `Secure`, `SameSite=Lax`, `Domain=.yourdomain.tech`.
- **Rate Limiting (`@fastify/rate-limit` backed by `valkey-cache`):** Strict buckets on `/v1/auth/otp/send` (5/10min per email, 15/10min per IP), `/v1/storefront/*/checkout` (20/min per IP), and general API (300/min per tenant).
- **Secrets Encryption:** Merchant payment keys (each store's own Razorpay/Stripe secret) encrypted at rest with AES-256-GCM using `MASTER_ENCRYPTION_KEY`.
- **Latency Target:** `< 40ms` p50 and `< 100ms` p95 for storefront resolve & catalog reads; `< 150ms` p95 for transactional checkout.
