# 02 — `apps/admin` (Merchant Portal, Onboarding Wizard & Live Visual `/editor`)

- **Framework:** Vite + React 19 + TanStack Router + TanStack Query + Tailwind CSS v4 + `packages/ui`
- **Hosting:** **Vercel** (or Cloudflare Pages for $0 commercial hosting) at `admin.yourdomain.tech`
- **Auth:** Better Auth session cookie (`Domain=.yourdomain.tech`), fetched via `credentials: 'include'` against `https://api.yourdomain.tech`.

---

## 1. Complete Registration & Onboarding Flow (Exact User-Friendly Specification)

Every route inside `/auth/*` and `/onboarding/*` supports **resumable progress** (if a user verifies OTP and closes the tab, returning drops them directly into Store Setup or Plan Checkout instead of restarting).

### Step 1: Entry Screen (`/auth`)
- Single auto-focused **Email** input (`Enter your email`) + **Continue** primary button.
- Divider `OR` + **Continue with Google** button.
- Backend calls `POST /v1/auth/identify`:
  - Existing user with password → smoothly transitions to Password/OTP login (never shows "Email already exists" dead-end).
  - New user or passwordless user → automatically dispatches 6-digit Resend OTP and moves to Step 2A.

### Step 2A: Email Verification (`/auth/verify-otp`)
- Displays *"Enter the 6-digit code sent to `name@email.com`"* + inline **Change email** button.
- 6 individual numeric boxes (`inputMode="numeric"`, `autoComplete="one-time-code"`), supporting full clipboard paste and auto-submit on the 6th digit.
- 30-second resend countdown (`Resend code in 30s` → clickable resend button).

### Step 2B: Google OAuth Branch
- One click → Better Auth Google OAuth PKCE callback → auto-verifies email and pulls name/avatar → skips OTP completely.

### Step 3: Optional Backup Password (`/onboarding/password`)
- Shown to both Email and Google new users.
- Heading: *"Want to set a backup password?"*
- Subtext: *"Optional — you can always sign in with Google or an email code."*
- Single password input with show/hide toggle + clean strength bar.
- Two clear buttons: **Save & Continue** (primary) and **Skip for now** (visible secondary).

### Step 4: Lean Store Setup (`/onboarding/store`)
- Progress indicator: `Step 1 of 2 — Store Details`
- Fields (pre-filled with smart defaults so most users only type their store name):
  1. **Store Name** (e.g., `Urban Loom`)
  2. **Store URL / Subdomain** (auto-slugified as they type → `urban-loom.yourdomain.tech`, debounced live call to `GET /v1/onboarding/slug-check?slug=...` showing green checkmark or 2 clickable available suggestions if taken)
  3. **Country & Currency** (auto-detected from browser/locale, e.g., `India — INR ₹`, 1-click dropdown override)
  4. **Starter Template** (3 visual mini-cards: `Minimal`, `Boutique`, `Catalog` with `Minimal` pre-selected)
- Primary button: **Continue to Plan**

### Step 5: BillionBiz SaaS Plan Selection & Razorpay Checkout (`/onboarding/plan`)
- Progress indicator: `Step 2 of 2 — Choose Your Plan`
- Displays BillionBiz subscription plans fetched from `GET /v1/billing/plans` (Starter / Growth / Scale, Monthly/Yearly).
- Clicking **Pay & Create Store** calls `POST /v1/billing/checkout` (strictly using **BillionBiz's own platform Razorpay credentials** — never merchant store keys):
  - **If platform Razorpay is configured (`mode: "razorpay"`):** Opens Razorpay Checkout modal; on payment success sends `razorpay_order_id`, `razorpay_payment_id`, `razorpay_signature` to `POST /v1/billing/verify`.
  - **If platform Razorpay is NOT configured (`mode: "bypass_unconfigured"`):** API automatically marks the subscription active and returns `status: "PAID_BYPASS"`, immediately advancing to Step 6 with zero friction!

### Step 6: Live Provisioning Checklist (`/onboarding/provisioning/:jobId`)
- Calls `POST /v1/onboarding/provision` with an idempotency key.
- Displays a crisp 3-line live progress checklist (polled every 800ms or via SSE):
  1. `Creating your account & isolated workspace…`
  2. `Reserving urban-loom.yourdomain.tech…`
  3. `Preparing your starter storefront project…`
- On `COMPLETED`, automatically redirects to `/stores/:storeId/dashboard?welcome=1` showing a *"Your store is live!"* banner with a 1-click **Open Live Store** button and **Customize in Editor** button.

---

## 2. Full Merchant Dashboard Sitemap (Every Page & Capability)

Once inside `/stores/:storeId/*` (with a top-left **Store Switcher** if a merchant owns multiple stores):

| Route | Page | Core Features |
| :--- | :--- | :--- |
| `/dashboard` | **Overview** | KPI cards (Gross Sales, Orders, Conversion, Active Products), 30-day revenue chart, Quick-Launch Setup Checklist, Recent Orders table, 1-click **View Live Store** & **Open Visual Editor**. |
| `/products` | **Products** | Searchable/filterable table (Active/Draft/Archived), bulk status update, duplicate product, CSV import/export. |
| `/products/new` & `/products/:id` | **Product Editor** | Title, rich description, handle/SEO preview, multi-image uploader to Cloudflare R2 (drag reorder), **Options & Variants matrix** (Size/Color with per-variant price, compare-at price, SKU, barcode, tracked inventory quantity), tags, collection assignment. |
| `/collections` | **Collections** | Manual and automated rule-based collections, collection cover image, sort order, SEO handle. |
| `/inventory` | **Inventory** | Inline stock adjustments with reason codes (`received`, `correction`, `damaged`), low-stock alerts. |
| `/orders` & `/orders/:id` | **Orders** | Filter by payment/fulfillment status, line items, buyer address, payment transaction reference, **Fulfill Order** (adds tracking number + triggers Resend shipping email), **Cancel/Refund** (restocks inventory atomically). |
| `/customers` & `/customers/:id` | **Customers** | Per-tenant buyer directory, order history, total spent, tags, email marketing status. |
| `/discounts` | **Discounts** | Percentage or fixed-amount promo codes, minimum order value, usage limits, start/end dates, scoped to entire store / collections / specific products. |
| `/editor` | **Visual Store Builder (Full-Screen)** | Dedicated full-viewport Wix/Shopify-class editor (detailed in Section 3 below). |
| `/store/pages` | **Custom Pages** | Create/edit/delete storefront pages (`/pages/about`, `/pages/shipping-policy`, `/pages/contact`) editable directly in `/editor`. |
| `/store/navigation` | **Menus & Navigation** | Drag-and-drop Header & Footer menu links pointing to Home, Collections, Products, Custom Pages, or external URLs. |
| `/store/domains` | **Domains** | Displays active `slug.yourdomain.tech`, plus **Connect Custom Domain** workflow (shows exact CNAME/TXT records, verifies via Cloudflare for SaaS, sets primary domain). |
| `/settings/general` | **Store Settings** | Store name, contact email, currency, timezone, logo & favicon upload, social links, SEO defaults. |
| `/settings/payments` | **Merchant Store Payments** | Configure **this store's own** checkout gateways (Merchant Razorpay Key ID/Secret encrypted at rest, Stripe Connect, Cash on Delivery toggle). Clearly labeled as separate from BillionBiz billing. |
| `/settings/shipping-tax` | **Shipping & Taxes** | Shipping zones, flat/free-over-X rates, GST/VAT percentage rules. |
| `/settings/team` | **Staff & Roles** | Invite team members via email with `owner`, `admin`, `staff` RBAC permissions. |
| `/settings/billing` | **BillionBiz Plan & Invoices** | Current SaaS tier, usage meters (products/staff/domains), upgrade/downgrade via BillionBiz platform Razorpay, invoice history. |
| `/settings/webhooks` | **Developers & Webhooks** | Register webhook URLs (`order.created`, `order.paid`, `product.updated`), copy signing secret, inspect delivery logs & replay failed events. |

---

## 3. World-Class Visual `/editor` Architecture (Zero-Lag Live Preview)

Never build a fake static mock inside the admin dashboard. The `/editor` renders the **real `apps/storefront` project inside an iframe**:

1. **Full-Viewport Layout:**
   - **Top Bar (52px):** Back to Admin, **Page Switcher** (`Home`, `Catalog`, `Product Page`, `About`, `Contact`, `+ New Page`), **Viewport Toggle** (`Desktop 100%`, `Tablet 768px`, `Mobile 390px`), **Undo / Redo** (`Ctrl+Z` / `Ctrl+Shift+Z`), **Autosave Indicator** (`Saved 2s ago`), **Open Preview Tab**, **Release History / Rollback**, and primary **Publish** button.
   - **Left Panel (280px):** Tabbed between:
     - **Sections (Layers Tree):** Header, Page Sections (drag-and-drop reorder, eye toggle visibility, duplicate, delete, `+ Add Section` catalog drawer), Footer.
     - **Theme Settings:** Global brand palette (Primary, Background, Surface, Text, Accent), Typography pairing (Heading & Body Google Fonts), Border Radius scale, Button style, Container width.
     - **Media Library:** Store's Cloudflare R2 assets with instant upload & click-to-insert.
   - **Center Stage (Fluid Canvas):**
     - Loads `https://<slug>.yourdomain.tech/<activeRoute>?preview=draft&token=<shortLivedHmacToken>` inside a sandboxed `<iframe>`.
     - Smooth CSS width transition when switching Desktop / Tablet / Mobile.
   - **Right Inspector (320px):**
     - Dynamically renders schema-driven controls (text, rich text, image picker, color swatch, slider, select, link picker, array item editor) for whichever section is currently selected.

2. **60fps Zero-Reload Sync Protocol (`packages/theme-sdk/src/bridge.ts`):**
   - When the merchant edits a headline, changes a color, or drags a section, `StoreEditorShell` **immediately posts `EDITOR_PATCH_MANIFEST`** via `iframe.contentWindow.postMessage(...)`.
   - `StoreProjectRenderer` inside the storefront iframe receives the patch and updates React state + CSS custom properties in **<16ms** — **zero iframe reload, zero flicker, scroll position preserved**.
   - Clicking any section inside the storefront iframe highlights it with a crisp blue selection frame + floating quick actions (Move Up, Move Down, Duplicate, Delete) and posts `PREVIEW_SELECT_SECTION` back to Admin so the Right Inspector opens that exact section.
   - In parallel, `useEditorHistory` debounces edits (800ms) and saves the draft JSON to `PATCH /v1/stores/:storeId/editor/draft`.
   - Clicking **Publish** calls `POST /v1/stores/:storeId/editor/publish`: creates an immutable `store_releases` snapshot, promotes it as `published_release_id`, and triggers `apps/storefront`'s `/api/revalidate` endpoint so the live subdomain updates globally in under 1 second!
