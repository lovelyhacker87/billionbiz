# 01 — `apps/marketing` (BillionBiz Public SaaS Landing & Acquisition Site)

- **Framework:** Next.js (App Router) + Tailwind CSS v4 + `packages/ui`
- **Hosting:** **Vercel** (`yourdomain.tech` and `www.yourdomain.tech`)
- **Visual Direction:** Minimal, crisp light-mode SaaS (white/slate canvas `#FFFFFF` / `#F8FAFC`, sharp dark typography `#0F172A`, subtle 1px `#E2E8F0` borders, single confident brand accent color — Linear / Stripe / Shopify polish, `tabular-nums` for pricing and metrics).

---

## 1. Exact Pages & Routes

| Route | Rendering | Purpose |
| :--- | :--- | :--- |
| `/` | SSG + ISR | Flagship BillionBiz landing page (Hero, Interactive Store Preview, Features, Architecture Speed Proof, Pricing, FAQ, CTA, Footer) |
| `/pricing` | ISR (synced with API plans) | Full SaaS plan comparison table (Monthly / Yearly toggle), feature matrix, FAQ, direct CTA into registration with `?plan=<slug>` pre-selected |
| `/templates` | SSG | Live showcase of Starter Store Projects (`Minimal`, `Boutique`, `Catalog`) with interactive preview modal & "Use this template" CTA (`?template=minimal`) |
| `/features` | SSG | Deep dive into Visual `/editor`, Instant Subdomains & Custom Domains, Checkout & Inventory Engine, Multi-Channel Search & Analytics |
| `/login` | Dynamic | Clean redirect/entry into the shared email-first Auth screen (or directly renders the email-first auth shell that sets the `.yourdomain.tech` cookie and routes to `admin.yourdomain.tech`) |
| `/start` (or `/register`) | Dynamic | Email-first registration entry point preserving `?plan=` and `?template=` query params |
| `/legal/privacy`, `/legal/terms`, `/legal/refunds` | SSG | Required legal policies for Razorpay merchant verification & Google OAuth consent screen approval |

---

## 2. Homepage (`/`) Section-by-Section Blueprint

1. **Sticky Glass/White Header:**
   - Left: BillionBiz crisp geometric logo + wordmark.
   - Center: `Features`, `Templates`, `Pricing`, `Docs`.
   - Right: `Login` (ghost button) + `Start Free` (solid primary button).
   - Mobile: Clean slide-down sheet with zero layout shift.
2. **Hero Section (Above the Fold):**
   - Eyebrow badge: *"Sub-second storefronts • Built-in visual editor • Live in 60 seconds"*
   - Crisp H1: *"Launch an online store built to outperform."*
   - Subheadline: *"Create an isolated, lightning-fast storefront on your own subdomain, customize every section visually, and scale to thousands of orders without legacy bloat."*
   - **Inline Quick-Start Form:** Single email input (`Enter your work email`) + `Start Free` button (passes `?email=...` directly into registration Step 1/2) + secondary `Explore Live Demo Store` button.
   - Trust strip: Performance metrics (`<100ms checkout API`, `95+ Lighthouse storefronts`, `99.9% isolated uptime`).
3. **Interactive Store & Visual Editor Preview:**
   - A real interactive tabbed preview (not a blurry static JPEG): toggle between **Live Storefront** (Desktop / Mobile frames showing a real theme rendered via `packages/theme-sdk`), **Visual Editor** (live section editing preview), and **Merchant Dashboard** (real-time orders & inventory).
4. **Core Capabilities Bento Grid:**
   - **Visual Store Builder (`/editor`):** Live iframe preview, section reordering, theme tokens, 1-click publish & rollback.
   - **Instant Subdomain + Custom Domain:** Live at `yourbrand.yourdomain.tech` in 5 seconds, connect your `.com` anytime.
   - **Zero-Oversell Checkout:** Atomic PostgreSQL inventory locking + Razorpay/Stripe/COD support.
   - **Built-in Fast Search:** Typo-tolerant Meilisearch scoped per store.
   - **Real Analytics & Webhooks:** Live order tracking, revenue summaries, signed webhooks.
5. **Starter Templates Showcase:**
   - Side-by-side crisp previews of `Minimal`, `Boutique`, and `Catalog` with instant preview links and *"Start with this template"* buttons.
6. **Transparent Pricing Section:**
   - Pulls active BillionBiz SaaS plans from `GET /v1/billing/plans` (cached via ISR with fallback defaults).
   - Shows Free/Starter, Growth, and Scale tiers with Monthly/Annual switch and clear note on included stores, products, staff seats, and custom domains.
7. **FAQ Accordion + Final CTA Band + Structured Footer:**
   - 4-column footer (Product, Resources, Company, Legal) + live status link.

---

## 3. Performance & SEO Targets (`apps/marketing`)
- Lighthouse Performance **≥ 98**, SEO **100**, Accessibility **≥ 95**, CLS **< 0.02**, LCP **< 1.2s**.
- Use `next/font` for zero font-swap flicker, `next/image` with AVIF/WebP, and zero heavy client-side animation libraries on initial paint.
