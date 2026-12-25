# 08 — Antigravity Execution Playbook & Master Prompt

Drop this blueprint folder into `docs/blueprint/` inside your `billionbiz/` workspace, then give Antigravity the prompt below. **Enforce phase-by-phase verification** so it builds production-grade architecture rather than quick mockups.

---

## Copy-Paste Prompt for Antigravity

> Read every markdown file inside `docs/blueprint/docs/` and inspect every reference implementation inside `docs/blueprint/reference-code/` and `docs/blueprint/infra/`.
>
> Upgrade and refactor this `billionbiz/` monorepo to strictly match this blueprint. Do NOT build toy single-component storefronts or placeholder mocks. Specifically enforce:
> 1. **Shared `packages/theme-sdk`:** Implement the full `StoreProjectManifest` schema, all 3 rich multi-page starter templates (`minimal`, `boutique`, `catalog`), and the strict 2-way `postMessage` bridge (`reference-code/packages/theme-sdk/`).
> 2. **PostgreSQL 17 + Drizzle + RLS (`packages/db`):** Implement all tables, immutable `store_releases`, `provisioning_jobs`, and SQL Row-Level Security policies (`withTenantContext`).
> 3. **Exact Registration, Platform Razorpay Billing & Auto Project Provisioning (`apps/api` + `apps/worker`):**
>    - Single email input + Continue + "OR — Continue with Google" (auto-routes returning users to login).
>    - 6-digit Resend OTP (auto-paste/auto-submit) or Google OAuth → skippable optional backup password → lean Store Setup (Store Name, live-checked subdomain slug, Country/Currency, Starter Template) → BillionBiz SaaS Plan selection using **platform Razorpay credentials** (strictly separate from merchant store payments, auto-succeeding directly if `RAZORPAY_PLATFORM_KEY_ID` / `RAZORPAY_PLATFORM_KEY_SECRET` are not configured) → BullMQ `provision-store` worker that builds a complete isolated Store Project (subdomain, published v1 release, starter pages, starter collections & products, Meilisearch index) with a live 3-line progress checklist.
> 4. **Real Multi-Project Storefront (`apps/storefront`):** Subdomain (`*.yourdomain.tech` and `*.lvh.me:3001`) + custom domain Edge middleware, full per-store multi-page routes (`/`, `/collections/[handle]`, `/products/[handle]`, `/cart`, `/checkout`, `/search`, `/pages/[slug]`), per-store CSS design tokens, ISR tag caching + `/api/revalidate`, and signed `?preview=draft&token=...` iframe mode.
> 5. **Smooth Wix/Shopify-Class Visual `/editor` (`apps/admin`):** Full-screen split-pane editor rendering the real `apps/storefront` project inside an iframe with 60fps zero-reload `postMessage` sync, click-to-select highlights, section drag/reorder, theme token controls, undo/redo, 800ms debounced draft autosave, atomic 1-click Publish, and 1-click Rollback.
> 6. **Crisp Light-Mode Marketing Site (`apps/marketing`):** Linear/Stripe/Shopify polish landing page wired directly into registration, templates showcase, and live SaaS pricing.
>
> Execute strictly one phase at a time from `docs/08-ANTIGRAVITY-BUILD-PLAYBOOK.md`. After each phase, run `pnpm turbo run typecheck lint` and prove the acceptance criteria pass before continuing.

---

## Phase-by-Phase Acceptance Checklist

### Phase 1 — Foundation, Infra & Shared Packages
- [ ] `infra/docker-compose.yml` starts Postgres 17, `valkey-queue`, `valkey-cache`, Meilisearch, MinIO, Mailpit cleanly.
- [ ] `packages/db` migrations & `0001_rls_policies.sql` apply cleanly; automated test proves Tenant A cannot query Tenant B rows.
- [ ] `packages/theme-sdk` compiles with strict Zod schemas, 3 complete starter templates, and typed iframe bridge.

### Phase 2 — Auth, Platform Razorpay Billing & Automatic Store Project Provisioning
- [ ] Email-first signup sends 6-digit OTP (visible in Mailpit locally), verifies, allows skipping password, live-checks subdomain slug, processes SaaS plan (auto-succeeds when Razorpay env vars are empty), and triggers BullMQ provisioning.
- [ ] Provisioning worker creates `store_projects`, immutable `v1` `store_releases`, pages, starter collections & products, and updates the 3-step live UI to `COMPLETED`.
- [ ] Visiting `http://<slug>.lvh.me:3001` immediately loads that newly created store's full multi-page storefront!

### Phase 3 — Multi-Project Storefront (`apps/storefront`)
- [ ] Two different registered stores (`store-a.lvh.me:3001` and `store-b.lvh.me:3001`) display completely different brands, colors, fonts, sections, collections, and products simultaneously.
- [ ] `/`, `/collections/[handle]`, `/products/[handle]`, `/cart`, `/checkout`, `/search`, `/pages/[slug]` all work end-to-end with real API data and zero cross-tenant leakage.

### Phase 4 — Smooth Live Visual `/editor` (`apps/admin` + `apps/storefront`)
- [ ] Opening `/stores/:id/editor` loads the actual storefront in `?preview=draft&token=...` inside the center iframe.
- [ ] Typing a new Hero headline, switching brand accent color, or reordering sections updates the iframe **instantly without reloading the page**.
- [ ] Clicking a section in the iframe selects it in the Right Inspector.
- [ ] Undo/Redo works, draft autosaves after 800ms, and clicking **Publish** creates `v2`, triggers `/api/revalidate`, and updates the live subdomain immediately.

### Phase 5 — Full Merchant Admin Commerce Operations
- [ ] Products + Variants matrix + R2 image upload, Collections, Inventory, Orders + Fulfillment, Customers, Discounts, Custom Domains, Merchant Store Payments (separate from platform Razorpay), and Staff RBAC all persist cleanly to Postgres.

### Phase 6 — Marketing Site (`apps/marketing`) & Checkout Concurrency Test
- [ ] Crisp light-mode landing page with working Pricing, Templates preview, and inline email quick-start.
- [ ] Concurrent checkout test (10 simultaneous requests for last 1 item in stock) guarantees **exactly 1 succeeds and 9 cleanly fail** (zero overselling).

### Phase 7 — Production Deploy (Vercel + Oracle Cloud 12 GB ARM + Cloudflare)
- [ ] `get.tech` nameservers active on Cloudflare, `api.yourdomain.tech` proxied via Cloudflare WAF, `*.yourdomain.tech` resolving storefronts with valid HTTPS, and daily encrypted Postgres backup running to R2.
