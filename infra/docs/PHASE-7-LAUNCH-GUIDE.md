# Phase 7 — Production Launch Guide (Vercel + Oracle Cloud 12 GB ARM + Cloudflare)

This checklist takes the verified BillionBiz monorepo live using the hosting split in `billionbiz-blueprint/docs/07-DEPLOYMENT-HOSTING-PERFORMANCE.md`.

---

## 1. Domain & Cloudflare DNS (`get.tech` → Cloudflare)

1. Add your `.tech` domain to **Cloudflare** (Free plan) and copy the 2 assigned nameservers.
2. Inside your `get.tech` dashboard (**Manage Orders → Name Servers**), replace the defaults with Cloudflare's 2 nameservers.
3. Add these DNS records in Cloudflare:

| Type | Name | Target | Proxy | Purpose |
|---|---|---|---|---|
| `A` | `@` | Vercel Apex IP (`76.76.21.21`) | DNS only (Gray) | `apps/marketing` |
| `CNAME` | `www` | `cname.vercel-dns.com` | DNS only (Gray) | `apps/marketing` |
| `CNAME` | `admin` | `cname.vercel-dns.com` | DNS only (Gray) | `apps/admin` |
| `CNAME` | `*` | `cname.vercel-dns.com` | DNS only (Gray) | `apps/storefront` (`*.yourdomain.tech`) |
| `A` | `api` | `<ORACLE_VM_PUBLIC_IP>` | **Proxied (Orange)** | `apps/api` behind Cloudflare WAF |
| `TXT` / `MX` | Resend values | Copy from Resend Domains | DNS only (Gray) | Resend OTP & transactional emails |

4. Set Cloudflare **SSL/TLS → Overview** to **Full (strict)**.

---

## 2. Oracle Cloud Free Tier ARM VM (12 GB RAM, 200 GB Storage)

1. SSH into your OCI Ubuntu ARM VM (using your SSH key kept in `confidential/ssh/` — never commit it!).
2. Open OCI Security List ingress rules for ports **`22`**, **`80`**, and **`443`** only. (Never expose `5432`, `6379`, `6380`, `7700`, or `8080` publicly!)
3. Install Docker Engine & Compose v2:
   ```bash
   sudo apt-get update && sudo apt-get install -y docker.io docker-compose-v2
   sudo usermod -aG docker "$USER"
   ```
4. Clone this repo on the VM, copy `.env.production.example` → `.env.production`, fill in strong secrets (`openssl rand -hex 32`), and include your R2 + Resend keys from your local `confidential/r2-and-resend.env`.
5. Boot the memory-pinned 12 GB ARM stack:
   ```bash
   docker compose -f infra/docker/docker-compose.oci.yml up -d --build
   ```
6. Apply Drizzle migrations, mandatory RLS policies, and seed SaaS plans:
   ```bash
   docker compose -f infra/docker/docker-compose.oci.yml exec api \
     pnpm --filter @billionbiz/db db:migrate
   docker compose -f infra/docker/docker-compose.oci.yml exec api \
     pnpm --filter @billionbiz/db db:seed
   ```
7. Verify health:
   ```bash
   curl https://api.yourdomain.tech/ready
   ```

---

## 3. Frontend Apps (Vercel or Cloudflare Pages)

Create 3 projects pointing to this GitHub repo:

| Project | Root Directory | Build Config | Required Env Vars |
|---|---|---|---|
| **Marketing** | `apps/marketing` | `apps/marketing/vercel.json` | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_ADMIN_URL` |
| **Admin** | `apps/admin` | `apps/admin/vercel.json` | `VITE_API_URL`, `VITE_STOREFRONT_DOMAIN` |
| **Storefront** | `apps/storefront` | `apps/storefront/vercel.json` | `INTERNAL_API_URL`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_ROOT_DOMAIN`, `REVALIDATE_SECRET` |

*(For $0/mo commercial launch instead of Vercel Pro, deploy `marketing` and `admin` on Cloudflare Pages and uncomment the `*.ROOT_DOMAIN` block in `infra/caddy/Caddyfile` to serve `apps/storefront` directly from your 12 GB ARM VM.)*

---

## 4. Cloudflare R2 Media & Optional Backups

- Your `billionbiz-media` bucket is ready for direct browser-to-R2 presigned PUT uploads via `POST /v1/stores/:storeId/media/upload-url` (zero egress fees!).
- Daily encrypted Postgres backups stay toggled off (`ENABLE_DB_BACKUPS=false`) for free-tier optimization; flip to `true` and schedule `infra/backup/backup-pg-to-r2.sh` via cron whenever ready for commercial traffic.

---

## 5. Final Go-Live Smoke Checklist
- [ ] `https://api.yourdomain.tech/ready` returns `db: "ok"`, `valkeyQueue: "ok"`, `valkeyCache: "ok"`.
- [ ] `https://yourdomain.tech` renders Marketing + live `/pricing` + `/templates`.
- [ ] Sign up via `https://admin.yourdomain.tech/register` → OTP arrives via Resend → store provisions automatically.
- [ ] Open `https://<slug>.yourdomain.tech` → valid HTTPS + full multi-page storefront.
- [ ] Edit in `/editor` → Publish `v2` → live subdomain updates immediately via `/api/revalidate`.
- [ ] Connect a merchant's own Razorpay/Shiprocket test keys in Admin → Plugins (encrypted with AES-256-GCM + AAD).
