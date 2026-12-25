# BillionBiz — World-Class Multi-Tenant E-Commerce Platform Blueprint

This archive is the **single source of truth** for upgrading and building **BillionBiz** into a production-grade, Shopify-class (and faster) multi-tenant SaaS e-commerce platform.

It replaces simple prototype stubs with:
- **Real Per-Store Multi-Page Projects** in `apps/storefront` (isolated per-tenant releases, custom CSS design tokens, multi-page storefront routes, subdomain & custom-domain routing, ISR tag caching, and optional static bundle export).
- **Automatic Store Project Provisioning** on merchant signup (`apps/api` + `apps/worker` + `packages/db`) including the exact email-first + Google OAuth + Resend OTP + optional password + Razorpay SaaS Plan Checkout (with automatic direct-success bypass when platform Razorpay keys are unconfigured).
- **Zero-Latency Live `/editor` Visual Store Builder** inside `apps/admin` connected to the real storefront iframe via a strict, origin-verified two-way `postMessage` bridge, immutable undo/redo, debounced draft autosave, and atomic 1-click Publish.
- **Complete App-by-App Specifications** covering every page, route, workflow, API endpoint, queue job, database table, RLS policy, hosting split (Vercel + Oracle Cloud 12 GB ARM + Cloudflare), and performance target.

---

## Directory Contents

```text
billionbiz-blueprint/
├── README.md                                        # You are here
├── docs/
│   ├── 00-MASTER-ARCHITECTURE.md                    # System design, multi-tenancy, security & missing essentials
│   ├── 01-APP-MARKETING.md                          # apps/marketing (Next.js) — every section, page & CTA
│   ├── 02-APP-ADMIN.md                              # apps/admin (Vite + React + TanStack) — every page & /editor
│   ├── 03-APP-STOREFRONT.md                         # apps/storefront (Next.js) — multi-project store engine
│   ├── 04-APP-API.md                                # apps/api (Fastify) — full REST/OpenAPI & auth spec
│   ├── 05-APP-WORKER.md                             # apps/worker (BullMQ + Valkey) — provisioning & async jobs
│   ├── 06-SHARED-PACKAGES.md                        # packages/* (db, theme-sdk, core, contracts, ui, config)
│   ├── 07-DEPLOYMENT-HOSTING-PERFORMANCE.md         # Vercel vs Oracle Cloud 12GB ARM vs Cloudflare + DNS + CI/CD
│   └── 08-ANTIGRAVITY-BUILD-PLAYBOOK.md             # Strict phase-by-phase build prompt & acceptance tests
├── reference-code/
│   ├── packages/
│   │   ├── theme-sdk/src/
│   │   │   ├── schema.ts                            # Strict Store Project Manifest (pages, sections, tokens, nav)
│   │   │   ├── bridge.ts                            # Typed 2-way Editor <-> Storefront iframe postMessage protocol
│   │   │   └── starter-templates.ts                 # 3 complete multi-page starter store projects (Minimal/Boutique/Catalog)
│   │   └── db/
│   │       ├── src/schema/store-projects.ts         # Production Drizzle schema (tenants, releases, plans, catalog, orders)
│   │       ├── src/tenant-context.ts                # Transaction-scoped PostgreSQL RLS helper
│   │       └── drizzle/0001_rls_policies.sql        # Strict Row-Level Security SQL policies
│   ├── apps/
│   │   ├── storefront/src/
│   │   │   ├── middleware.ts                        # Subdomain + custom domain + preview routing middleware
│   │   │   ├── lib/store-project-loader.ts          # Per-store project loader, signed draft verification & ISR cache
│   │   │   ├── components/StoreProjectRenderer.tsx  # Real multi-page renderer + live editor overlay bridge
│   │   │   ├── app/_stores/[host]/[[...slug]]/page.tsx # Dynamic multi-page store router (/, /products, /collections, etc.)
│   │   │   └── app/api/revalidate/route.ts          # Signed on-demand ISR cache invalidation endpoint
│   │   ├── api/src/modules/
│   │   │   ├── onboarding/onboarding.routes.ts      # Email-first auth, OTP, slug check, Razorpay SaaS billing & provisioning
│   │   │   └── editor/editor.routes.ts              # Draft autosave, HMAC preview token, atomic Publish & Rollback
│   │   ├── worker/src/queues/
│   │   │   └── provision-store.worker.ts            # BullMQ worker that creates an isolated Store Project on registration
│   │   └── admin/src/features/editor/
│   │       ├── useEditorHistory.ts                  # Immutable Undo/Redo + debounced autosave hook
│   │       └── StoreEditorShell.tsx                 # Wix/Shopify-class split-pane live visual editor shell
└── infra/
    ├── docker-compose.yml                           # Postgres 17 + dual Valkey (queue & cache) + Meilisearch + MinIO + Mailpit
    └── justfile                                     # One-command dev, DB, lint & load-test shortcuts
```

---

## How to Use This Zip with Antigravity

1. Extract this zip into `docs/blueprint/` inside your `billionbiz/` monorepo root.
2. Open Antigravity and paste the master instruction from **`docs/08-ANTIGRAVITY-BUILD-PLAYBOOK.md`**.
3. Build **one phase at a time** (Phase 1 → Phase 7) and verify each phase's acceptance checklist before moving to the next. Never let the agent collapse `apps/storefront` back into a single demo page or bypass PostgreSQL RLS.
