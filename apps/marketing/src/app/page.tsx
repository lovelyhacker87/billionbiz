import { InteractiveShowcase } from '@/components/InteractiveShowcase';
import { Navbar } from '@/components/Navbar';
import { PricingSection } from '@/components/PricingSection';
import { QuickStartEmailForm } from '@/components/QuickStartEmailForm';
import { LOGIN_URL, REGISTER_URL } from '@/lib/links';
import { Badge, Button } from '@billionbiz/ui';
import {
  ArrowRight,
  Check,
  Database,
  Globe,
  Layers,
  Lock,
  Minus,
  Search,
  ShieldCheck,
  Zap,
} from 'lucide-react';

const FEATURES = [
  {
    icon: Zap,
    title: 'Sub-second React Server Storefronts',
    description:
      'Ditch legacy Liquid templates. Every store renders modern Next.js React Server Components with edge caching and on-demand ISR invalidation.',
  },
  {
    icon: Layers,
    title: 'Visual Block /editor',
    description:
      'Design every page with drag-and-drop sections, header/footer trees, instant theme presets, responsive previews, and atomic release publishing.',
  },
  {
    icon: Lock,
    title: 'Encrypted Per-Store Plugin Vault',
    description:
      'Every merchant connects their own Razorpay, Shiprocket, or Stripe keys encrypted with AES-256-GCM + tenant-bound AAD — never in .env files.',
  },
  {
    icon: Database,
    title: 'Strict ACID Inventory Locking',
    description:
      'PostgreSQL 17 transactions with Row-Level Security guarantee zero overselling during flash sales and strict tenant data isolation.',
  },
  {
    icon: Search,
    title: 'Fast Workers & Instant Search',
    description:
      'BullMQ + Valkey offload Resend OTP emails, webhooks, and invoices so checkouts stay under 100ms. Meilisearch powers sub-50ms product search.',
  },
  {
    icon: Globe,
    title: 'Custom Domains & Free SSL',
    description:
      'Launch immediately on yourname.billionbiz.com and map custom merchant domains with automatic Cloudflare TLS certificates.',
  },
];

const TEMPLATES = [
  {
    name: 'Atelier Minimal',
    category: 'Fashion & Apparel',
    accent: 'from-slate-200 via-slate-100 to-white',
    tag: 'Popular',
  },
  {
    name: 'Volt Electronics',
    category: 'Tech & Gadgets',
    accent: 'from-indigo-100 via-slate-50 to-white',
    tag: 'High-SKU',
  },
  {
    name: 'Botanica Skin',
    category: 'Beauty & Wellness',
    accent: 'from-emerald-100 via-teal-50 to-white',
    tag: 'Editorial',
  },
  {
    name: 'Roast & Co.',
    category: 'Food & D2C',
    accent: 'from-amber-100 via-stone-50 to-white',
    tag: 'Fast Checkout',
  },
];

const COMPARISON_ROWS: Array<{
  feature: string;
  billionbiz: string;
  shopify: string;
  highlight?: boolean;
}> = [
  {
    feature: 'Storefront engine',
    billionbiz: 'React Server Components (Next.js)',
    shopify: 'Legacy Liquid templates',
    highlight: true,
  },
  {
    feature: 'Extra fee on third-party gateways',
    billionbiz: '0% (bring your own Razorpay / Stripe)',
    shopify: '0.5% – 2.0% transaction penalty',
    highlight: true,
  },
  {
    feature: 'India-first Razorpay & Shiprocket',
    billionbiz: 'Native encrypted per-store vault',
    shopify: 'Requires paid apps / plugins',
  },
  {
    feature: 'Database & tenant isolation',
    billionbiz: 'PostgreSQL 17 + Row-Level Security',
    shopify: 'Opaque closed platform',
  },
  {
    feature: 'Admin dashboard speed',
    billionbiz: 'Vite + TanStack Router SPA (instant)',
    shopify: 'Heavy web app',
  },
  {
    feature: 'Visual storefront editor',
    billionbiz: 'JSON blocks + atomic release snapshots',
    shopify: 'Section customizer',
  },
];

export default function HomePage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-slate-100 pb-20 pt-16 sm:pb-28 sm:pt-24">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[520px] bg-[radial-gradient(ellipse_at_top,_rgba(5,150,105,0.08),_transparent_65%)]"
          />
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <Badge tone="emerald" className="mb-5">
                <ShieldCheck className="h-3.5 w-3.5" /> Multi-tenant commerce built on React 19
                &amp; Postgres 17
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight text-slate-950 sm:text-6xl sm:leading-[1.08]">
                Build your e-commerce store{' '}
                <span className="text-emerald-600">faster than Shopify</span>
              </h1>
              <p className="mx-auto mt-6 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Launch a lightning-fast online store with a visual block editor, your own encrypted
                Razorpay &amp; Shiprocket plugins, instant Resend OTP onboarding, and rock-solid
                multi-tenant isolation.
              </p>

              <div className="mt-9 space-y-3">
                <QuickStartEmailForm />
                <div className="flex justify-center">
                  <a
                    href="#preview"
                    className="text-xs font-semibold text-slate-600 underline-offset-4 hover:text-slate-900 hover:underline"
                  >
                    Explore interactive preview →
                  </a>
                </div>
              </div>

              <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs font-medium text-slate-500 sm:text-sm">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600" /> No credit card required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600" /> Sub-150ms storefront renders
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600" /> 0% extra payment fee
                </span>
              </div>
            </div>

            <div id="preview" className="scroll-mt-24">
              <InteractiveShowcase />
            </div>
          </div>
        </section>

        {/* Features Bento Grid */}
        <section id="features" className="scroll-mt-20 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge tone="neutral">Architecture &amp; Capabilities</Badge>
              <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Everything a modern merchant needs, engineered properly
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Built as a focused modular platform: fast API, isolated background workers, instant
                admin SPA, and edge-cached storefronts.
              </p>
            </div>

            <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="group rounded-2xl border border-slate-200 bg-white p-6 transition-all hover:border-slate-300 hover:shadow-sm"
                  >
                    <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-900 transition-colors group-hover:border-emerald-200 group-hover:bg-emerald-50 group-hover:text-emerald-700">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-base font-semibold text-slate-900">{feat.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-600">
                      {feat.description}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Templates Showcase */}
        <section
          id="templates"
          className="scroll-mt-20 border-t border-slate-200 bg-slate-50/50 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-xl">
                <Badge tone="indigo">Starter Themes</Badge>
                <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                  Launch beautifully in minutes
                </h2>
                <p className="mt-2 text-base text-slate-600">
                  Every template is stored as clean JSON blocks you can reorder, style, and publish
                  without touching code.
                </p>
              </div>
              <a href={REGISTER_URL}>
                <Button variant="secondary" size="md">
                  Browse in Studio <ArrowRight className="h-4 w-4" />
                </Button>
              </a>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {TEMPLATES.map((tpl) => (
                <div
                  key={tpl.name}
                  className="overflow-hidden rounded-2xl border border-slate-200 bg-white transition-all hover:-translate-y-0.5 hover:shadow-md"
                >
                  <div className={`relative h-44 bg-gradient-to-br ${tpl.accent} p-4`}>
                    <span className="inline-flex rounded-full border border-slate-200/80 bg-white/90 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                      {tpl.tag}
                    </span>
                    <div className="mt-6 space-y-2 rounded-lg border border-white/80 bg-white/75 p-3 backdrop-blur-xs">
                      <div className="h-2.5 w-2/3 rounded bg-slate-900/80" />
                      <div className="h-2 w-1/2 rounded bg-slate-300" />
                      <div className="mt-2 grid grid-cols-3 gap-1.5 pt-1">
                        <div className="h-10 rounded bg-slate-200/80" />
                        <div className="h-10 rounded bg-slate-200/60" />
                        <div className="h-10 rounded bg-slate-200/40" />
                      </div>
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="text-sm font-semibold text-slate-900">{tpl.name}</div>
                    <div className="text-xs text-slate-500">{tpl.category}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* BillionBiz vs Shopify Comparison */}
        <section id="comparison" className="scroll-mt-20 border-t border-slate-200 py-20 sm:py-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <Badge tone="neutral">Why BillionBiz</Badge>
              <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
                Built from scratch for modern speed
              </h2>
              <p className="mt-3 text-base text-slate-600">
                Compare BillionBiz&apos;s modern multi-tenant foundation directly against legacy
                commerce stacks.
              </p>
            </div>

            <div className="mt-12 overflow-x-auto rounded-2xl border border-slate-200 bg-white">
              <table className="w-full min-w-[600px] text-left text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-6 py-4">Capability</th>
                    <th className="px-6 py-4 text-emerald-700">BillionBiz</th>
                    <th className="px-6 py-4">Shopify</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-slate-50/50">
                      <td className="px-6 py-4 font-medium text-slate-900">{row.feature}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-2 font-medium text-slate-900">
                          <Check className="h-4 w-4 shrink-0 text-emerald-600" />
                          {row.billionbiz}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-500">
                        <span className="inline-flex items-center gap-2">
                          <Minus className="h-4 w-4 shrink-0 text-slate-400" />
                          {row.shopify}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <PricingSection />

        {/* Final CTA */}
        <section className="border-t border-slate-200 bg-slate-950 py-20 text-white">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">
              Ready to launch your BillionBiz store?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base text-slate-400">
              Create your merchant account with instant email verification and start customizing
              your storefront in under two minutes.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a href={REGISTER_URL}>
                <Button variant="accent" size="lg">
                  Start Free <ArrowRight className="h-4 w-4" />
                </Button>
              </a>
              <a href={LOGIN_URL}>
                <Button
                  variant="secondary"
                  size="lg"
                  className="border-slate-700 bg-transparent text-white hover:bg-slate-800 hover:text-white"
                >
                  Login to Admin
                </Button>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-12">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-8 px-4 sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <div className="space-y-2">
            <img
              src="/brand/logo-light-bg.png"
              alt="BillionBiz"
              className="h-7 w-auto object-contain"
            />
            <p className="text-xs text-slate-500">
              © {new Date().getFullYear()} BillionBiz. Multi-tenant commerce engineered for speed.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-sm text-slate-600">
            <a href="#features" className="hover:text-slate-900">
              Features
            </a>
            <a href="#templates" className="hover:text-slate-900">
              Templates
            </a>
            <a href="#pricing" className="hover:text-slate-900">
              Pricing
            </a>
            <a href={LOGIN_URL} className="hover:text-slate-900">
              Login
            </a>
            <a href={REGISTER_URL} className="font-medium text-emerald-700 hover:text-emerald-800">
              Start Free
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
