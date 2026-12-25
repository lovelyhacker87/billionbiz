# BillionBiz — Complete $0/Month 9-Service Production Deployment Guide

Deploy every service in exact dependency order so URLs and secrets wire together cleanly on the first try.

| App / Service | Platform | Domain |
|---|---|---|
| `apps/marketing` | **Cloudflare Workers (`@opennextjs/cloudflare`)** | `yourdomain.tech` & `www.yourdomain.tech` |
| `apps/admin` | **Cloudflare Workers (Static Assets)** | `admin.yourdomain.tech` |
| `apps/storefront` | **Vercel** | `*.yourdomain.tech` + custom domains |
| `apps/api` | **Northflank (Free Sandbox — Service #1)** | `api.yourdomain.tech` |
| `apps/worker` | **Northflank (Free Sandbox — Service #2)** | Internal only (no public port) |
| **PostgreSQL 17 (RLS + FTS)** | **Neon (Free Tier)** | Managed URL |
| **Valkey (BullMQ + Cache)** | **Aiven (Free Tier)** | Managed `rediss://` URL |
| **Product Images & Assets** | **Cloudflare R2** | `media.yourdomain.tech` |
| **OTP & Transactional Emails** | **Resend (Free Tier)** | SPF/DKIM DNS |

---

## Step 1 — Neon (Free Tier PostgreSQL 17 + RLS + Full-Text Search)

1. Create a free account at https://neon.tech and create a project (`postgres 17`).
2. Copy the **Direct connection string** (`DATABASE_MIGRATION_URL`, e.g. `postgresql://neondb_owner:...@ep-xxx.aws.neon.tech/neondb?sslmode=require`).
3. Create the **non-superuser RLS-enforced app role** inside Neon's **SQL Editor**:
   ```sql
   CREATE EXTENSION IF NOT EXISTS "pgcrypto";
   CREATE EXTENSION IF NOT EXISTS "citext";
   CREATE ROLE billionbiz_app NOINHERIT LOGIN PASSWORD 'STRONG_APP_ROLE_PASSWORD';
   GRANT USAGE ON SCHEMA public TO billionbiz_app;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public
     GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO billionbiz_app;
   ALTER DEFAULT PRIVILEGES IN SCHEMA public
     GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO billionbiz_app;
   ```
4. Apply migrations, mandatory RLS policies, GIN full-text search index, and seed SaaS plans from your laptop:
   ```bash
   DATABASE_MIGRATION_URL="postgresql://neondb_owner:...@ep-xxx.aws.neon.tech/neondb?sslmode=require" \
     pnpm --filter @billionbiz/db db:migrate

   DATABASE_MIGRATION_URL="postgresql://neondb_owner:...@ep-xxx.aws.neon.tech/neondb?sslmode=require" \
     pnpm --filter @billionbiz/db db:seed
   ```
5. Build your **pooled app URL** (`DATABASE_APP_URL`) by copying Neon's **Pooled connection string** (with `-pooler` in hostname) and swapping the user/password to `billionbiz_app` / `STRONG_APP_ROLE_PASSWORD`.

*(Why? `billionbiz_app` cannot bypass PostgreSQL Row-Level Security even if a query forgets a `WHERE` clause!)*

---

## Step 2 — Aiven (Free Tier Managed Valkey — 1 GB RAM)

1. Sign up at https://aiven.io (no credit card required).
2. Create Service → **Valkey** → Free plan → pick a region closest to your Northflank Sandbox.
3. Copy the **Service URI** starting with `rediss://default:<password>@<host>:<port>`.
   - This single `VALKEY_URL` powers **both** BullMQ (`store-provisioning`, `transactional-email`) and caching/rate-limiting. Our code automatically enables TLS for `rediss://`.

---

## Step 3 — Cloudflare R2 (Product Images & Assets)

1. In Cloudflare Dashboard → **R2** → confirm bucket `billionbiz-media` exists.
2. Attach Custom Domain `media.yourdomain.tech` under **Bucket → Settings → Custom Domains**.
3. Under **Bucket → Settings → CORS Policy**, allow browser direct PUT uploads from `https://admin.yourdomain.tech`:
   ```json
   [
     {
       "AllowedOrigins": ["https://admin.yourdomain.tech", "http://localhost:5173"],
       "AllowedMethods": ["GET", "PUT", "HEAD"],
       "AllowedHeaders": ["*"],
       "MaxAgeSeconds": 3600
     }
   ]
   ```
4. Keep your R2 Access Key ID, Secret Access Key, and S3 Endpoint handy from your local `confidential/r2-and-resend.env` (never commit them!).

---

## Step 4 — Resend (OTP & Transactional Emails)

1. In https://resend.com → **Domains** → add `yourdomain.tech`.
2. Add the **SPF, DKIM, and DMARC** TXT/MX records shown by Resend into **Cloudflare DNS** (Proxy: **DNS only / Gray cloud**).
3. Wait until Resend shows **Verified** and use `EMAIL_FROM="BillionBiz <noreply@yourdomain.tech>"`.

---

## Step 5 — Generate Production Secrets (Once, on Your Laptop)

Run this 3 times to generate unique 64-char hex secrets:
```bash
openssl rand -hex 32   # -> BETTER_AUTH_SECRET
openssl rand -hex 32   # -> INTEGRATION_CREDENTIALS_KEK
openssl rand -hex 32   # -> REVALIDATE_SECRET
```

---

## Step 6 — Northflank Free Sandbox (Service #1 `api` + Service #2 `worker`)

1. Sign up at https://northflank.com (no credit card required for Free Sandbox — includes 2 always-on services!).
2. Create a Project (e.g. `billionbiz-prod`) → connect GitHub repo `lovelyhacker87/billionbiz` (`main` branch).

### Service #1: `billionbiz-api` (Combined / Build Service)
- **Build Type:** Dockerfile
- **Build Context:** `/` (repo root)
- **Dockerfile Path:** `infra/docker/Dockerfile.node`
- **Build Argument:** `APP_NAME=api`
- **Port:** `8080` (Public HTTP enabled)
- **Health Check:** HTTP `GET /ready`
- **Environment Variables:**
  ```env
  NODE_ENV=production
  PORT=8080
  ROOT_DOMAIN=yourdomain.tech
  DATABASE_APP_URL=<Neon Pooled billionbiz_app URL>
  DATABASE_MIGRATION_URL=<Neon Direct owner URL>
  VALKEY_URL=<Aiven rediss:// URL>
  MEILISEARCH_URL=
  BETTER_AUTH_SECRET=<generated>
  BETTER_AUTH_URL=https://api.yourdomain.tech
  INTEGRATION_CREDENTIALS_KEK=<generated>
  MARKETING_URL=https://yourdomain.tech
  ADMIN_URL=https://admin.yourdomain.tech
  STOREFRONT_URL=https://yourdomain.tech
  REVALIDATE_SECRET=<generated>
  STOREFRONT_REVALIDATE_URL=https://yourdomain.tech/api/revalidate
  RESEND_API_KEY=<your re_... key>
  EMAIL_FROM=BillionBiz <noreply@yourdomain.tech>
  S3_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
  S3_REGION=auto
  S3_BUCKET=billionbiz-media
  S3_PUBLIC_URL=https://media.yourdomain.tech
  S3_ACCESS_KEY_ID=<your R2 access key>
  S3_SECRET_ACCESS_KEY=<your R2 secret key>
  ```
- *(Optional)* Add `RAZORPAY_PLATFORM_KEY_ID` + `RAZORPAY_PLATFORM_KEY_SECRET` **only** for BillionBiz SaaS plan billing (leave empty to auto-bypass during beta!). Never add merchant store keys here.
- Add Custom Domain **`api.yourdomain.tech`** inside Northflank → copy the shown CNAME/A target into Cloudflare DNS.

### Service #2: `billionbiz-worker` (Background Worker — Internal Only)
- **Build Type:** Dockerfile
- **Build Context:** `/` (repo root)
- **Dockerfile Path:** `infra/docker/Dockerfile.node`
- **Build Argument:** `APP_NAME=worker`
- **Ports:** **None** (internal background worker, no public port!)
- **Environment Variables:** Same `NODE_ENV`, `ROOT_DOMAIN`, `DATABASE_APP_URL`, `DATABASE_MIGRATION_URL`, `VALKEY_URL`, `MEILISEARCH_URL=` (empty), `RESEND_API_KEY`, `EMAIL_FROM` as `billionbiz-api`.
- After both start, confirm: `curl https://api.yourdomain.tech/ready` returns `db: "ok"`, `valkeyQueue: "ok"`, `valkeyCache: "ok"`.

---

## Step 7 — Cloudflare Workers: `apps/marketing` (`@opennextjs/cloudflare`)

1. From your laptop (or Cloudflare Workers Git integration):
   ```bash
   NEXT_PUBLIC_API_URL=https://api.yourdomain.tech \
   NEXT_PUBLIC_ADMIN_URL=https://admin.yourdomain.tech \
   pnpm --filter @billionbiz/marketing deploy:cf
   ```
   *(If deploying via Cloudflare Dashboard → Workers & Pages → Connect Git repo `lovelyhacker87/billionbiz`:*
   - *Root directory:* `apps/marketing`
   - *Build command:* `cd ../.. && pnpm install --frozen-lockfile && pnpm --filter @billionbiz/marketing build:cf`
   - *Deploy command:* `npx wrangler deploy`
   - *Env vars:* `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_ADMIN_URL`)*
2. In Worker **Settings → Domains & Routes**, attach custom domains:
   - `yourdomain.tech`
   - `www.yourdomain.tech`

---

## Step 8 — Cloudflare Workers (Static Assets): `apps/admin`

1. From your laptop (or Cloudflare Dashboard Git integration):
   ```bash
   VITE_API_URL=https://api.yourdomain.tech \
   VITE_STOREFRONT_DOMAIN=yourdomain.tech \
   pnpm --filter @billionbiz/admin deploy:cf
   ```
   *(If deploying via Cloudflare Dashboard:*
   - *Root directory:* `apps/admin`
   - *Build command:* `cd ../.. && pnpm install --frozen-lockfile && pnpm turbo run build --filter=@billionbiz/admin...`
   - *Deploy command:* `npx wrangler deploy`
   - *Build env vars:* `VITE_API_URL=https://api.yourdomain.tech`, `VITE_STOREFRONT_DOMAIN=yourdomain.tech`)*
2. In Worker **Settings → Domains & Routes**, attach custom domain **`admin.yourdomain.tech`**.
   - Single-page-application routing (`/login`, `/register`, `/editor`, `/stores/:id/editor`) works automatically via `not_found_handling: "single-page-application"` in `apps/admin/wrangler.jsonc`.

---

## Step 9 — Vercel: `apps/storefront` (Multi-Tenant `*.yourdomain.tech` + Custom Domains)

1. Go to https://vercel.com → **Add New Project** → import `lovelyhacker87/billionbiz`.
2. Set **Root Directory** to **`apps/storefront`** (auto-reads `apps/storefront/vercel.json`).
3. Set Environment Variables:
   ```env
   INTERNAL_API_URL=https://api.yourdomain.tech
   NEXT_PUBLIC_API_URL=https://api.yourdomain.tech
   NEXT_PUBLIC_ROOT_DOMAIN=yourdomain.tech
   NEXT_PUBLIC_ADMIN_URL=https://admin.yourdomain.tech
   REVALIDATE_SECRET=<same generated secret as Northflank api>
   ```
4. Deploy!
5. In Vercel **Project → Settings → Domains**, add:
   - **`*.yourdomain.tech`** (follow Vercel's `_acme-challenge` NS verification record in Cloudflare DNS for wildcard HTTPS certificates).
   - Add the wildcard CNAME `*` → `cname.vercel-dns.com` (Proxy: **DNS only / Gray cloud** for Vercel SSL).

*(Start free on Vercel Hobby while building; upgrade to Vercel Pro $20/mo before taking paid commercial merchants.)*

---

## Final Live Smoke Test Checklist
- [ ] `https://api.yourdomain.tech/ready` → `{"status":"ready","db":"ok","valkeyQueue":"ok","valkeyCache":"ok"}`
- [ ] `https://yourdomain.tech` → Marketing site loads fast from Cloudflare edge + live `/pricing` pulls plans from Neon via Northflank API
- [ ] `https://admin.yourdomain.tech/register` → enter email → 6-digit Resend OTP arrives → skip password → create store → BullMQ worker on Northflank completes all 3 steps
- [ ] `https://<your-slug>.yourdomain.tech` → loads full isolated multi-page storefront on Vercel
- [ ] Search works via **Neon PostgreSQL 17 Full-Text Search** (`source: "postgres_fts"`)
- [ ] Edit in `/editor` → Publish `v2` → live subdomain updates immediately via `/api/revalidate`
- [ ] Upload a product image → direct browser PUT to **Cloudflare R2** (`media.yourdomain.tech`)
