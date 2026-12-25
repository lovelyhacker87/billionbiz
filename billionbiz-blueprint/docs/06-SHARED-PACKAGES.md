# 06 — Shared Monorepo Packages (`packages/*`)

Clean package boundaries prevent duplicate logic and keep Turborepo incremental builds fast.

```text
packages/
├── config/          # Shared tsconfig bases, Biome config, Tailwind v4 theme preset
├── contracts/       # Shared Zod DTOs for API requests/responses, webhook payloads, error codes
├── theme-sdk/       # StoreProjectManifest schema, section schemas, starter templates, iframe postMessage bridge
├── db/              # Drizzle ORM PostgreSQL 17 schemas, SQL migrations, RLS policies, withTenantContext()
├── core/            # Pure domain logic: money math (integer minor units), tax/discount engine, PaymentProvider interface
└── ui/              # Shared accessible React primitives (Shadcn + Radix + Tailwind v4) used by marketing & admin
```

## Dependency Direction Rules (Strictly Enforced)
- `packages/contracts` and `packages/theme-sdk` have **zero database or server dependencies** so they bundle cleanly inside both Next.js (`storefront`, `marketing`) and Vite (`admin`).
- `packages/db` is imported **only** by `apps/api` and `apps/worker` — never by any frontend app.
- `packages/core` holds pure TypeScript commerce rules (cart totals, discount rules, slug validation, HMAC helpers) testable with Vitest in milliseconds without spinning up Docker.
