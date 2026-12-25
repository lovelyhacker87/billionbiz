# 07 — Deployment, Hosting Split, DNS (`get.tech` → Cloudflare) & Performance Budget

## 1. Where Every App Runs (Two Production Options)

### Option A — Best Overall DX (Vercel Pro + Oracle Cloud 12 GB ARM + Cloudflare)
Use this when taking paid commercial customers on Vercel Pro ($20/mo):

| App / Service | Host | Domain | Notes |
| :--- | :--- | :--- | :--- |
| `apps/marketing` | **Vercel** | `yourdomain.tech`, `www.yourdomain.tech` | Root dir `apps/marketing`, SSG/ISR |
| `apps/admin` | **Vercel** | `admin.yourdomain.tech` | Root dir `apps/admin`, Vite SPA |
| `apps/storefront` | **Vercel** | `*.yourdomain.tech` + custom domains | Root dir `apps/storefront`, Edge Middleware + ISR |
| `apps/api` | **Oracle Cloud ARM (12 GB)** | `api.yourdomain.tech` (Cloudflare Proxied) | Managed via Coolify / Docker Compose |
| `apps/worker` | **Oracle Cloud ARM (12 GB)** | Internal only | Connects to `valkey-queue` + Postgres |
| Postgres 17, Dual Valkey, Meilisearch | **Oracle Cloud ARM (12 GB)** | Private Docker network | Never exposed to public internet |
| Media & Backups | **Cloudflare R2** | `media.yourdomain.tech` | Zero egress fees + `imgproxy` |

### Option B — $0/Month Commercial Launch (Cloudflare Pages + Oracle Cloud 12 GB ARM)
Because Vercel's free Hobby tier prohibits commercial use, you can launch commercially at **$0/month** with zero compromise on speed:
- Host `apps/marketing` and `apps/admin` on **Cloudflare Pages** (free commercial use, unlimited bandwidth).
- Run `apps/storefront` (Next.js standalone Node build) directly on your **12 GB Oracle Cloud ARM VM** alongside `apps/api` and `apps/worker`, fronted by **Cloudflare CDN + Cloudflare for SaaS** (free up to 100 merchant custom domains + wildcard `*.yourdomain.tech`).

---

## 2. Exact 12 GB Oracle Cloud ARM Memory Allocation Plan

Your 12 GB RAM OCI ARM instance comfortably handles **1,000+ active stores** when container memory limits are explicitly pinned:

| Container | Memory Cap | Key Production Config |
| :--- | :--- | :--- |
| **PostgreSQL 17 + PgBouncer** | `4.0 GB` | `shared_buffers=1GB`, `effective_cache_size=3GB`, transaction pooling in PgBouncer |
| **`valkey-cache`** | `1.5 GB` | `maxmemory 1400mb`, `maxmemory-policy allkeys-lru`, `save ""` |
| **`valkey-queue`** | `1.0 GB` | `maxmemory 900mb`, `maxmemory-policy noeviction`, `appendonly yes` |
| **`apps/api` (Fastify)** | `1.5 GB` | Node 22 LTS, `--max-old-space-size=1024`, graceful shutdown |
| **`apps/worker` (BullMQ)** | `1.0 GB` | Concurrency caps so spikes never starve API |
| **Meilisearch** | `1.0 GB` | `MEILI_MAX_INDEXING_MEMORY=512Mb` |
| **`apps/storefront` (if Option B) + Coolify/Caddy + OS headroom** | `2.0 GB` | Standalone Next.js + automatic TLS + OS page cache |

---

## 3. Domain & DNS Setup (`get.tech` → Cloudflare)

Keep registration at `get.tech`, switch Nameservers inside `get.tech` (**Manage Orders → List/Search Orders → Name Servers**) to your 2 Cloudflare nameservers, and configure Cloudflare DNS:

| Type | Name | Target | Proxy | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| `A` | `@` | Vercel apex IP (or CF Pages) | Gray (DNS only) | `apps/marketing` |
| `CNAME` | `www` | Vercel CNAME | Gray (DNS only) | `apps/marketing` |
| `CNAME` | `admin` | Vercel CNAME (or CF Pages) | Gray (DNS only) | `apps/admin` |
| `CNAME` / `A` | `*` | Vercel CNAME *(or OCI IP for Option B)* | Gray for Vercel / Orange for OCI | `apps/storefront` (`*.yourdomain.tech`) |
| `NS` | `_acme-challenge` | `ns1.vercel-dns.com.` & `ns2.vercel-dns.com.` | N/A | Only if `*.yourdomain.tech` is on Vercel |
| `A` | `api` | Oracle Cloud VM Public IP | **Orange (Proxied)** | `apps/api` behind Cloudflare WAF |
| `TXT` / `MX` | Resend values | SPF, DKIM, DMARC | Gray (DNS only) | Resend OTP & order emails |

Set Cloudflare **SSL/TLS Mode** to **Full (strict)** once Coolify/Caddy issues TLS on OCI.

---

## 4. CI/CD Pipeline (GitHub Actions + Native ARM64 Builds)

1. **On Pull Request (CI):**
   - `pnpm install --frozen-lockfile`
   - `pnpm turbo run lint typecheck test --affected` (with Postgres 17 + Valkey service containers running real RLS & inventory lock tests)
   - Gitleaks secret scan + Vercel/CF preview deploys.
2. **On Merge to `main` (CD):**
   - Build native `linux/arm64` Docker images for `apps/api` and `apps/worker` on `ubuntu-24.04-arm` runners (fast native builds, no QEMU slowdown).
   - Scan with Trivy → Push to GHCR → Run `pnpm --filter @billionbiz/db migrate` → Trigger Coolify rolling deploy webhook with `/health` check rollback.

---

## 5. Maximum Performance & Smoothness Checklist

- **Storefront Speed:** Zero heavy client JS on storefront pages; React Server Components render sections server-side, hydrating only interactive islands (Cart Drawer, Variant Picker, Search Box, and Editor Bridge only when `?preview=draft`).
- **Editor 60fps Smoothness:** Optimistic local state + direct `postMessage` JSON patches to the iframe + 800ms debounced background draft saves (`PATCH /draft`). Never reload the iframe while typing or dragging sections!
- **Database Speed:** Composite indexes on `(tenant_id, handle)`, `(tenant_id, status, created_at DESC)`, and `(tenant_id, email)` everywhere.
- **Image Speed:** Direct browser-to-R2 presigned uploads (never proxy multi-MB uploads through Fastify memory) + `imgproxy`/Cloudflare edge caching serving AVIF/WebP.
