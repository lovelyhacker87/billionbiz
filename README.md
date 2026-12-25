# BillionBiz

**Editorial Commerce OS** — a high-speed, multi-tenant e-commerce platform built to outperform legacy commerce stacks.

## Architecture

BillionBiz is structured as a **TypeScript Modular Monolith** powered by **pnpm workspaces** and **Turborepo**:

```text
billionbiz/
├── apps/
│   ├── marketing/           # Landing page, pricing, comparison (Next.js 15 App Router)
│   ├── storefront/          # Multi-tenant buyer storefronts (Next.js 15 RSC + live /editor preview bridge)
│   ├── admin/               # Merchant Admin Portal + visual /editor (Vite + React 19 + TanStack Router/Query)
│   ├── api/                 # Core commerce API, Better Auth, ACID checkout, Encrypted Plugin Vault (Fastify 5)
│   └── worker/              # Async jobs: Resend OTP emails & idempotent store provisioning (BullMQ + Valkey)
├── packages/
│   ├── db/                  # Drizzle ORM PostgreSQL 17 schema + Row-Level Security (RLS) policies
│   ├── core/                # AES-256-GCM envelope encryption, Resend email, OTP, store provisioning helpers
│   ├── contracts/           # Shared Zod schemas, DTOs, plans, and BullMQ job contracts
│   ├── theme-sdk/           # Canonical reusable storefront blocks & theme tokens
│   ├── ui/                  # BillionBiz Editorial Commerce design system (Tailwind CSS v4)
│   └── config/              # Shared TypeScript configurations
├── infra/
│   ├── docker/              # Local Compose, OCI 12 GB RAM Compose, ARM64 multi-stage Dockerfile
│   ├── caddy/               # Reverse proxy, auto-TLS & security headers
│   ├── backup/              # Encrypted R2 backup/restore scripts (paused on free tier by default)
│   ├── k6/                  # Production smoke & checkout concurrency load test suite
│   └── docs/                # OCI production runbook & manual setup checklist
└── .github/workflows/       # CI (Biome, Typecheck, Build) & native ARM64 CD (GHCR + Coolify)
```

## Design System

- **Primary Deep Teal:** `#074653` / `#03313A`
- **Accent Golden Yellow:** `#FCBB14`
- **Surfaces:** Warm Ivory `#F5F5EE`, Sidebar Beige `#EEEBE3`, Crisp White `#FFFFFF`
- **Typography:** Fraunces (display serif) + Inter (interface sans)

## Security Highlights

- **Strict Multi-Tenant Isolation:** PostgreSQL 17 Row-Level Security (`app.current_store_id`) across all store-scoped tables.
- **Per-Store Encrypted Plugin Vault:** Every merchant's Razorpay, Shiprocket, Stripe, Meta Pixel, and GA4 credentials are encrypted per store using **AES-256-GCM with tenant-bound AAD** inside PostgreSQL — never stored in `.env`.
- **Fail-Closed Auth:** Admin Portal and `/editor` require a verified Better Auth session (email OTP via Resend or Google OAuth); unauthenticated requests redirect to `/login`.
- **Real-Time Storefronts:** Buyer storefronts never render fabricated fallback stores; inactive/missing stores show a clean unavailable state.
- **Secrets Hygiene:** All local `.env` files, SSH keys, and tokens live strictly in gitignored paths (`confidential/`, `.env`).

## Quick Start

```bash
# 1. Copy environment template and fill in your credentials
cp .env.example .env

# 2. Install dependencies
pnpm install

# 3. Start local backing services (PostgreSQL 17, Valkey, Meilisearch, MinIO, Mailpit)
docker compose -f infra/docker/docker-compose.yml up -d

# 4. Push schema & apply Row-Level Security policies
pnpm db:push

# 5. Run all apps concurrently
pnpm dev
```

### Local URLs

| App | URL |
| :--- | :--- |
| Marketing Landing | `http://localhost:3000` |
| Storefront Runtime | `http://localhost:3001/?store=<slug>` |
| Merchant Admin | `http://localhost:5173/` |
| Login / Onboarding | `http://localhost:5173/login` |
| Visual `/editor` | `http://localhost:5173/editor/pages` |
| API Health / Ready | `http://localhost:8080/health` · `/ready` |

## Documentation

- [OCI 12 GB RAM Production Runbook](infra/docs/OCI_PRODUCTION_RUNBOOK.md)
- [Manual Setup Checklist](infra/docs/MANUAL_SETUP_CHECKLIST.md)
