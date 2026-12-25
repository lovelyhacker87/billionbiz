# BillionBiz — Oracle Cloud Free Tier (12 GB RAM, 200 GB Storage) Production Runbook

This runbook documents the exact production topology, memory budget, security hardening, and backup/restore procedures for running BillionBiz reliably at near-$0/month on **Oracle Cloud Always Free Ampere A1 (ARM64)**.

---

## 1. Architecture Split

| Layer | Host | What Runs |
| :--- | :--- | :--- |
| **Edge & Frontends** | **Vercel** | `apps/marketing`, `apps/admin`, `apps/storefront` (Edge Middleware multi-tenant routing + global CDN + ISR) |
| **Compute & Data Core** | **OCI Ampere A1 (12 GB RAM / 200 GB Disk)** | `postgres` (17), `pgbouncer`, `valkey` (8), `meilisearch`, `imgproxy`, `api`, `worker`, `caddy` |
| **DNS, TLS & Storage** | **Cloudflare** | DNS + WAF + **Cloudflare for SaaS** (free up to 100 custom merchant domains) + **R2** (media + encrypted DB backups, zero egress) |
| **Email & OTP** | **Resend** | Transactional OTP codes, order receipts, shipping alerts dispatched from `apps/worker` |

---

## 2. Exact 12 GB RAM Memory Budget

Configured directly inside `infra/docker/docker-compose.oci.yml`:

| Service | Limit | Notes |
| :--- | ---: | :--- |
| `postgres` (17) | 4.0 GB | `shared_buffers=2GB`, `effective_cache_size=6GB`, `max_connections=100` |
| `pgbouncer` | 128 MB | Transaction pooling (`MAX_CLIENT_CONN=1000`, `DEFAULT_POOL_SIZE=30`) |
| `valkey` (8) | 1.0 GB | `maxmemory 768mb`, `noeviction` (required for BullMQ reliability) |
| `meilisearch` | 1.0 GB | `MEILI_MAX_INDEXING_MEMORY=512Mb` |
| `imgproxy` | 512 MB | On-the-fly WebP/AVIF resizing (`IMGPROXY_CONCURRENCY=2`) |
| `api` (Fastify) | 1.25 GB | `--max-old-space-size=1024`, `/health` + `/ready` + rate limiting |
| `worker` (BullMQ) | 1.25 GB | `--max-old-space-size=1024`, handles Resend OTP + store provisioning |
| `caddy` | 256 MB | Auto TLS, HTTP/3, zstd/gzip, HSTS security headers |
| **Total Allocated** | **~9.4 GB** | **~2.6 GB OS + spike headroom** |

---

## 3. Initial Server Deployment

```bash
# 1. Clone repo on OCI Ubuntu 24.04 ARM64 VM
git clone <your-repo-url> /opt/billionbiz && cd /opt/billionbiz

# 2. Create production environment file (NEVER commit this file!)
cp .env.example .env.production
# Fill in: DATABASE_URL, VALKEY_PASSWORD, MEILISEARCH_MASTER_KEY,
# BETTER_AUTH_SECRET, INTEGRATION_CREDENTIALS_KEK (64 hex chars),
# RESEND_API_KEY, optional PLATFORM_RAZORPAY_* (platform SaaS billing ONLY).
# NEVER put individual merchant store Razorpay/Shiprocket keys in .env!

# 3. Start core stack
docker compose -f infra/docker/docker-compose.oci.yml up -d --build

# 4. Push Drizzle schema & enforce PostgreSQL Row-Level Security (RLS)
pnpm db:push
psql "$DATABASE_URL" -f packages/db/sql/rls-policies.sql
```

---

## 4. Automated Encrypted Backups to Cloudflare R2 (Critical!)

Oracle can reclaim idle/flagged Always Free instances. Run hourly encrypted backups off-box to Cloudflare R2:

```bash
chmod +x infra/backup/backup-pg-to-r2.sh infra/backup/restore-pg-from-r2.sh

# Add to crontab (`crontab -e`):
0 * * * * . /opt/billionbiz/.env.backup && /opt/billionbiz/infra/backup/backup-pg-to-r2.sh >> /var/log/bbiz-backup.log 2>&1
```

Test a restore drill into a fresh scratch database monthly:

```bash
DATABASE_URL="postgresql://.../billionbiz_drill" \
  BACKUP_ENC_KEY="..." R2_BUCKET="billionbiz-backups" R2_ENDPOINT="https://..." \
  ./infra/backup/restore-pg-from-r2.sh billionbiz-20261224T120000Z.dump.gz.enc
```

---

## 5. Secrets Checklist

- **Platform `.env.production` only:** DB, Valkey, Meilisearch, Better Auth, Resend, Cloudflare R2, `INTEGRATION_CREDENTIALS_KEK`, and optional `PLATFORM_RAZORPAY_*` (for BillionBiz SaaS plan billing).
- **Per-Store Encrypted DB Vault (`integration_connections`):** Every merchant's own Razorpay, Shiprocket, Stripe, Meta Pixel, and GA4 keys — encrypted with AES-256-GCM + tenant-bound AAD.
- **Health Checks:**
  - Liveness: `GET /health` → `200 { status: "ok" }`
  - Readiness: `GET /ready` → `200 { status: "ready", db: "ok", dbLatencyMs }` (returns `503` if Postgres drops, triggering automatic Coolify rollback)
- **Load Test Gate:** `k6 run -e API_BASE_URL=https://api.billionbiz.com infra/k6/checkout-concurrency.js`
