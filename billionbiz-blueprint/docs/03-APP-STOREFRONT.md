# 03 — `apps/storefront` (Multi-Tenant Store Project Engine)

- **Framework:** Next.js (App Router) + Edge Middleware + Tailwind CSS v4 + `packages/theme-sdk`
- **Hosting:** **Vercel** (`*.yourdomain.tech` + custom domains) — OR **Oracle Cloud ARM behind Cloudflare CDN + Cloudflare for SaaS** for $0 commercial launch.

---

## 1. How `apps/storefront` Runs Individual Projects for Every Store

Instead of rendering one hardcoded placeholder page, `apps/storefront` acts as a **compiled multi-tenant Store Project Runtime**:

1. **Incoming Request Resolution (`src/middleware.ts`):**
   - Reads the `Host` header (`urban-loom.yourdomain.tech`, `shop.urbanloom.com`, or local `urban-loom.lvh.me:3001`).
   - Ignores platform hosts (`yourdomain.tech`, `www.yourdomain.tech`, `admin.yourdomain.tech`, `api.yourdomain.tech`).
   - Rewrites internally to `/_stores/<normalizedHost><originalPathname>`, preserving query params (`?preview=draft&token=...`, search filters, UTM params) and setting `x-billionbiz-host` header.

2. **Per-Store Project Manifest Loading (`src/lib/store-project-loader.ts`):**
   - **Live Mode (Shoppers):** Fetches the store's **published release** (`StoreProjectManifest`) + navigation + domain metadata via `apps/api` internal endpoint, cached with Next.js cache tags:
     - `store:host:<host>`
     - `store:<tenantId>:release`
     - `store:<tenantId>:products`
   - **Preview Mode (Inside `/editor` iframe):** Detects `?preview=draft&token=<hmac>`. Verifies the signed short-lived preview token against `apps/api` (`cache: 'no-store'`), loads the store's **unpublished draft manifest**, and injects the live `EditorPreviewBridge` client wrapper so the merchant can click sections and see 60fps edits live.

3. **Per-Store Visual Identity Isolation:**
   - Every store project compiles its own `<style>` block of CSS Custom Properties (`--bb-bg`, `--bb-surface`, `--bb-text`, `--bb-primary`, `--bb-accent`, `--bb-radius`, `--bb-font-heading`, `--bb-font-body`) and loads only its chosen Google Fonts.
   - Two stores running on the same runtime look **100% distinct** in colors, typography, header/footer layout, section order, copy, collections, and catalog.

---

## 2. Complete Multi-Page Route Tree Per Store Project

Every single store automatically gets a full e-commerce storefront route tree:

| Store URL | Page Type | What It Renders |
| :--- | :--- | :--- |
| `/` | `home` | The store's custom homepage sections from its `StoreProjectManifest` (Announcement Bar, Hero Banner, Featured Collection Grid, Split Story/Feature, Trust Badges, Testimonials, Newsletter, etc.). |
| `/collections` | `collections_index` | All active collections for this store with cover images and item counts. |
| `/collections/[handle]` | `collection` | Collection hero + Meilisearch-powered faceted filter sidebar (price range, availability, tags, sort) + paginated product grid. |
| `/products/[handle]` | `product` | Gallery with zoom/thumbnails, variant option pills (Size/Color) dynamically updating price & live stock status, quantity selector, Add to Cart + Buy Now, rich description tabs, related products, JSON-LD `Product` schema. |
| `/search?q=...` | `search` | Instant typo-tolerant storefront search via Meilisearch strictly filtered by `tenant_id`. |
| `/cart` | `cart` | Full cart view + slide-over Cart Drawer available on every page, promo code input validated against `apps/api`, live subtotal & shipping estimator. |
| `/checkout` | `checkout` | Distraction-free, high-conversion checkout: Guest email + shipping address + shipping method + **this store's own payment provider** (Merchant Razorpay / Stripe / COD) + idempotent order creation. |
| `/orders/[orderNumber]` | `order_confirmation` | Secure tokenized order confirmation & live fulfillment/tracking page. |
| `/account` | `buyer_account` | Per-tenant shopper login (Email OTP) to view past orders and saved addresses strictly for **this store**. |
| `/pages/[slug]` | `custom` | Any custom page created by the merchant (e.g., `/pages/about`, `/pages/contact`, `/pages/returns`) rendered through the exact same section engine! |
| `/robots.txt` & `/sitemap.xml` | Dynamic SEO | Auto-generated per store listing its live products, collections, and custom pages using its primary domain. |

---

## 3. Section Engine Library (`packages/theme-sdk`)

Every section is strictly typed with Zod schemas so both `apps/storefront` (rendering) and `apps/admin` (`/editor` inspector form generation) share one source of truth:

- `announcement_bar` — Dismissible top promo strip with link & custom colors.
- `hero_banner` — Full-bleed or split hero with eyebrow, headline, subheadline, primary/secondary CTAs, background image/overlay opacity, alignment.
- `featured_products` — Dynamic grid bound to a collection handle or manual product IDs (live prices, badges, quick-add to cart).
- `collection_grid` — Visual category cards (2, 3, or 4 columns).
- `image_with_text` — Asymmetric brand story split section (image left/right, CTA).
- `trust_badges` — 3–4 icon/text guarantees (Fast Shipping, Easy Returns, Secure Checkout).
- `testimonials` — Verified customer review cards with star ratings.
- `faq_accordion` — Expandable store Q&A block.
- `newsletter_signup` — Email capture persisted to `store_subscribers` scoped by `tenant_id`.
- `rich_text` — Custom editorial content block for About/Policies.
- `contact_form` — Enquiry form delivering directly to the merchant's store email via `apps/worker`.

---

## 4. Optional Static Bundle Export
If a merchant upgrades to an export-enabled tier and clicks **Export Static Store** in Admin:
1. `apps/worker` compiles the store's `StoreProjectManifest` + active catalog JSON + self-contained Tailwind CSS + clean HTML/JS templates into a downloadable `.zip` uploaded to Cloudflare R2 with a 15-minute signed download URL.
2. Zero impact on live multi-tenant server RAM because export runs asynchronously inside `apps/worker`.
