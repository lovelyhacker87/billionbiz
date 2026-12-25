# BillionBiz — Complete Manual Setup Checklist

Follow these steps **in order** so every key, DNS record, and webhook connects smoothly on the first try.

> **Golden Security Rule:** Put **only platform-level credentials** in `.env.production` / Vercel / GitHub Secrets. **Never** put individual merchant store Razorpay, Shiprocket, or Stripe keys in `.env` — merchants enter those inside **Admin → Plugins & Encrypted Vault**, where BillionBiz encrypts them with AES-256-GCM + tenant-bound AAD.

---

## Step 1: Buy / Point Your Domain & Set Up Cloudflare (DNS + WAF + SSL)

1. Create a free account at [Cloudflare](https://dash.cloudflare.com) and add your root domain (e.g. `billionbiz.com`).
2. Update your domain registrar's nameservers to the two nameservers Cloudflare gives you.
3. Wait until Cloudflare shows **Active** (usually 5–30 minutes).
4. Under **SSL/TLS → Overview**, set encryption mode to **Full (strict)**.
5. Under **SSL/TLS → Edge Certificates**, enable **Always Use HTTPS** and **Minimum TLS Version: 1.2**.
6. Under **SSL/TLS → Custom Hostnames** *(Cloudflare for SaaS)*:
   - Enable it (first **100 custom merchant hostnames are free**; requires a card on file for overage protection).
   - Set **Fallback Origin** to your storefront domain once Step 6 is live (e.g. `fallback.billionbiz.com`).

---

## Step 2: Set Up Cloudflare R2 (Media Uploads + Encrypted DB Backups)

1. In Cloudflare Dashboard, go to **R2 Object Storage → Overview** (activate R2; free tier includes **10 GB storage + zero egress fees**).
2. Create **two buckets**:
   - `billionbiz-media` (for product images, logos, favicons, theme assets)
   - `billionbiz-backups` (private — strictly for hourly encrypted PostgreSQL dumps)
3. Note your **R2 S3 Endpoint**: `https://<ACCOUNT_ID>.r2.cloudflarestorage.com` (shown on the R2 overview page).
4. Under **R2 → Manage R2 API Tokens → Create API token**:
   - Permission: **Object Read & Write** scoped to `billionbiz-media` and `billionbiz-backups`
   - Save immediately (shown once):
     - `S3_ACCESS_KEY_ID` (Access Key ID)
     - `S3_SECRET_ACCESS_KEY` (Secret Access Key)
5. Optional for `billionbiz-media`: under bucket **Settings → Public access**, connect a custom domain like `media.billionbiz.com` → set that as `S3_PUBLIC_URL`.
6. **Keep `billionbiz-backups` strictly private.**

---

## Step 3: Set Up Resend (OTP Verification & Transactional Emails)

1. Create an account at [Resend](https://resend.com).
2. Go to **Domains → Add Domain** → enter `billionbiz.com` (or `mail.billionbiz.com` — subdomain is cleaner!).
3. Copy the **SPF / DKIM / DMARC** DNS records Resend displays and paste them into **Cloudflare → DNS** (with **Proxy status: DNS only / gray cloud**).
4. Click **Verify DNS Records** in Resend until status turns **Verified**.
5. Go to **API Keys → Create API Key**:
   - Name: `billionbiz-prod`
   - Permission: **Sending access** scoped to your verified domain
   - Copy immediately: `RESEND_API_KEY`
6. Set `EMAIL_FROM="BillionBiz <noreply@billionbiz.com>"`.

---

## Step 4: Set Up Oracle Cloud Always Free VM (Ampere A1 — 12 GB RAM, 200 GB Disk)

1. Sign up / log in at [Oracle Cloud Console](https://cloud.oracle.com).
2. Pick your **Home Region** carefully (free ARM instances are only created in your home region).
3. Go to **Compute → Instances → Create instance**:
   - **Image:** `Ubuntu 24.04 Minimal aarch64` (or Ubuntu 24.04 LTS ARM64)
   - **Shape:** `VM.Standard.A1.Flex` → **2 OCPUs, 12 GB RAM** *(within Always Free quota)*
   - **Boot Volume:** Check **Specify a custom boot volume size** → set **200 GB** *(Always Free limit)*
   - **SSH Key:** Upload or download your SSH key pair and save the `.key` file safely!
   - Click **Create**.
   - *(Tip: If Oracle says "Out of capacity", retry during off-peak hours or pick a different Availability Domain.)*
4. Reserve the public IP:
   - On your instance page → **Attached VNICs → IPv4 Addresses → Edit** → change to **Reserved public IP** so the IP never changes.
5. **Open Firewall Ports (BOTH places!):**
   - **OCI VCN Security List:** Networking → Virtual Cloud Networks → your VCN → Security Lists → Default Security List → **Add Ingress Rules**:
     - Source `0.0.0.0/0`, TCP port `80` (HTTP)
     - Source `0.0.0.0/0`, TCP port `443` (HTTPS)
     - *(Keep `22` open only to your IP if possible)*
   - **Point DNS in Cloudflare** (`Proxy: Proxied / Orange cloud`):
     - `A` record: `api` → `<OCI_PUBLIC_IP>`
     - `A` record: `img` → `<OCI_PUBLIC_IP>`
6. SSH into your OCI server and install Docker + tools:
   ```bash
   ssh -i /path/to/your.key ubuntu@<OCI_PUBLIC_IP>

   # Update & configure Ubuntu firewall
   sudo apt update && sudo apt upgrade -y
   sudo apt install -y curl git openssl postgresql-client awscli ufw
   sudo ufw allow OpenSSH
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw --force enable

   # Install Docker Engine + Compose plugin
   curl -fsSL https://get.docker.com | sh
   sudo usermod -aG docker $USER
   newgrp docker

   # Install Node 22 + pnpm (for running Drizzle migrations from the server)
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
   sudo apt install -y nodejs
   sudo npm install -g pnpm@10
   ```
7. Clone your repo & generate secrets on the server:
   ```bash
   sudo mkdir -p /opt/billionbiz && sudo chown $USER:$USER /opt/billionbiz
   git clone <YOUR_GITHUB_REPO_URL> /opt/billionbiz
   cd /opt/billionbiz
   cp .env.example .env.production

   # Generate strong secrets (run each and paste into .env.production):
   openssl rand -hex 32   # → BETTER_AUTH_SECRET
   openssl rand -hex 32   # → INTEGRATION_CREDENTIALS_KEK (NEVER lose this!)
   openssl rand -hex 24   # → POSTGRES_PASSWORD
   openssl rand -hex 24   # → VALKEY_PASSWORD
   openssl rand -hex 24   # → MEILISEARCH_MASTER_KEY
   openssl rand -base64 32 # → BACKUP_ENC_KEY (store a copy in a password manager!)
   ```
   > **CRITICAL:** Back up `INTEGRATION_CREDENTIALS_KEK` and `BACKUP_ENC_KEY` in a password manager (Bitwarden/1Password). If lost, encrypted merchant plugin keys and backups cannot be decrypted!
8. Update `infra/caddy/Caddyfile` to replace `api.billionbiz.com` and `img.billionbiz.com` with your real domains.
9. Start the production stack, push schema, and enforce Row-Level Security:
   ```bash
   docker compose -f infra/docker/docker-compose.oci.yml up -d --build
   set -a && source .env.production && set +a
   pnpm install --frozen-lockfile
   pnpm db:push
   psql "$DATABASE_URL" -f packages/db/sql/rls-policies.sql
   curl -s https://api.billionbiz.com/ready
   ```
10. **Turn on hourly encrypted R2 backups** (protects against OCI Free Tier reclamation):
    - Create `/opt/billionbiz/.env.backup`:
      ```env
      DATABASE_URL=postgresql://billionbiz:<PASS>@127.0.0.1:5432/billionbiz
      BACKUP_ENC_KEY=<your-backup-enc-key>
      R2_BUCKET=billionbiz-backups
      R2_ENDPOINT=https://<ACCOUNT_ID>.r2.cloudflarestorage.com
      AWS_ACCESS_KEY_ID=<r2-access-key>
      AWS_SECRET_ACCESS_KEY=<r2-secret-key>
      RETENTION_DAYS=14
      ```
    - Add cron job via `crontab -e`:
      ```cron
      0 * * * * set -a && . /opt/billionbiz/.env.backup && set +a && /opt/billionbiz/infra/backup/backup-pg-to-r2.sh >> /var/log/bbiz-backup.log 2>&1
      ```
    - Run it once manually to verify the file appears in Cloudflare R2 `billionbiz-backups/postgres/`.

---

## Step 5: Set Up Google OAuth (1-Click Sign-In & Verification)

1. Go to [Google Cloud Console](https://console.cloud.google.com) → create/select a project.
2. Open **APIs & Services → OAuth consent screen**:
   - User type: **External**
   - Fill app name (`BillionBiz`), support email, logo, authorized domain (`billionbiz.com`).
3. Go to **Credentials → Create Credentials → OAuth client ID**:
   - Application type: **Web application**
   - **Authorized JavaScript origins:**
     - `https://admin.billionbiz.com`
     - `http://localhost:5173` *(for local dev)*
   - **Authorized redirect URIs:**
     - `https://api.billionbiz.com/api/auth/callback/google`
     - `http://localhost:8080/api/auth/callback/google` *(for local dev)*
4. Copy `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` into `.env.production` and restart `api`.

---

## Step 6: Set Up Vercel (Deploy the 3 Frontends)

Create **3 separate projects** on [Vercel](https://vercel.com) pointing to the same GitHub repo:

| Project | Root Directory | Domain | Required Env Vars |
| :--- | :--- | :--- | :--- |
| **billionbiz-marketing** | `apps/marketing` | `billionbiz.com`, `www.billionbiz.com` | `NEXT_PUBLIC_API_URL=https://api.billionbiz.com`<br>`NEXT_PUBLIC_ADMIN_URL=https://admin.billionbiz.com` |
| **billionbiz-admin** | `apps/admin` | `admin.billionbiz.com` | `VITE_API_URL=https://api.billionbiz.com`<br>`VITE_MARKETING_URL=https://billionbiz.com`<br>`VITE_STOREFRONT_DOMAIN=billionbiz.com` |
| **billionbiz-storefront** | `apps/storefront` | `*.billionbiz.com` (wildcard) + `fallback.billionbiz.com` | `API_BASE_URL=https://api.billionbiz.com`<br>`NEXT_PUBLIC_API_URL=https://api.billionbiz.com`<br>`NEXT_PUBLIC_STOREFRONT_DOMAIN=billionbiz.com` |

> In Cloudflare DNS, add the `A`/`CNAME` records Vercel displays for each project.

---

## Step 7: Set Up BillionBiz **Platform** Razorpay (SaaS Plan Billing ONLY)

> Skip this during testing if you want! Remember: BillionBiz **automatically bypasses checkout and marks the plan successful** whenever these keys are empty.

1. Log in to **BillionBiz's own** [Razorpay Dashboard](https://dashboard.razorpay.com).
2. Complete KYC for your BillionBiz business account to unlock **Live Mode**.
3. Go to **Account & Settings → API Keys → Generate Key** (start in **Test Mode**, then switch to Live).
4. Add to `.env.production` on OCI (and restart `api`):
   - `PLATFORM_RAZORPAY_KEY_ID`
   - `PLATFORM_RAZORPAY_KEY_SECRET`
5. *(Optional)* Add webhook `https://api.billionbiz.com/api/v1/billing/webhook` → set `PLATFORM_RAZORPAY_WEBHOOK_SECRET`.

*(Individual store owners add **their own** Razorpay / Shiprocket / Stripe keys inside **Admin → Plugins & Encrypted Vault** — never here!)*

---

## Step 8: Set Up GitHub Actions Secrets (Automated ARM64 CI/CD)

1. Push your repo to **GitHub**.
2. Go to **Repository → Settings → Secrets and variables → Actions**.
3. If using **Coolify** for auto-deploy on OCI (recommended):
   - `COOLIFY_API_WEBHOOK`
   - `COOLIFY_WORKER_WEBHOOK`
   - `COOLIFY_TOKEN`
4. Every push to `main` automatically runs:
   - `.github/workflows/ci.yml` — Biome lint, TypeScript typecheck, full build
   - `.github/workflows/deploy-oci.yml` — Native `linux/arm64` Docker builds, Trivy scan, GHCR push, Coolify rolling swap

---

## Step 9: Post-Launch Verification Checklist

- [ ] `https://billionbiz.com` loads with valid HTTPS lock icon.
- [ ] `https://api.billionbiz.com/health` returns `{ "status": "ok" }`.
- [ ] `https://api.billionbiz.com/ready` returns `{ "status": "ready", "db": "ok" }`.
- [ ] Sign up with a real email on `https://admin.billionbiz.com/login` → confirm **6-digit Resend OTP** arrives in inbox (not spam).
- [ ] Test **1-click Google Sign-In**.
- [ ] Complete Store Setup (live subdomain slug check) → Plan selection → 3-line provisioning completes.
- [ ] Open **View Store** (`https://<slug>.billionbiz.com`) → loads cleanly with empty Home canvas.
- [ ] Connect a test **Razorpay** key inside **Admin → Plugins & Encrypted Vault** → click **Verify** → confirm status shows **Active** and key is masked.
- [ ] Check Cloudflare R2 `billionbiz-backups/postgres/` contains an encrypted `.dump.gz.enc` file.
- [ ] Install `k6` and run the smoke load test:
  ```bash
  k6 run -e API_BASE_URL=https://api.billionbiz.com infra/k6/checkout-concurrency.js
  ```
- [ ] Set up free uptime monitoring at [UptimeRobot](https://uptimerobot.com) or self-hosted **Uptime Kuma** watching `/ready` and `billionbiz.com`.
