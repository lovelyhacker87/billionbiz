import { InteractiveShowcase } from '@/components/InteractiveShowcase';
import { Navbar } from '@/components/Navbar';
import { PricingSection } from '@/components/PricingSection';
import { QuickStartEmailForm } from '@/components/QuickStartEmailForm';
import { SiteFooter } from '@/components/SiteFooter';
import { LOGIN_URL, REGISTER_URL } from '@/lib/links';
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
    title: 'Sub-second React Server storefronts',
    description:
      'Ditch legacy Liquid templates. Every store renders modern Next.js React Server Components with edge caching and on-demand ISR invalidation.',
  },
  {
    icon: Layers,
    title: 'Visual block editor',
    description:
      'Design every page with drag-and-drop sections, header/footer trees, instant theme presets, responsive previews, and atomic release publishing.',
  },
  {
    icon: Lock,
    title: 'Encrypted per-store plugin vault',
    description:
      'Every merchant connects their own Razorpay, Shiprocket, or Stripe keys encrypted with AES-256-GCM + tenant-bound AAD — never in .env files.',
  },
  {
    icon: Database,
    title: 'Strict ACID inventory locking',
    description:
      'PostgreSQL 17 transactions with Row-Level Security guarantee zero overselling during flash sales and strict tenant data isolation.',
  },
  {
    icon: Search,
    title: 'Fast workers & instant search',
    description:
      'BullMQ + Valkey offload emails, webhooks, and invoices so checkouts stay under 100ms. Full-text search stays strictly isolated per store.',
  },
  {
    icon: Globe,
    title: 'Custom domains & free SSL',
    description:
      'Launch immediately on your own BillionBiz subdomain and map custom merchant domains with automatic TLS certificates.',
  },
];

const TEMPLATES = [
  {
    name: 'Atelier Minimal',
    category: 'Fashion & apparel',
    swatch: 'bg-[#eeebe2]',
    tag: 'Popular',
  },
  {
    name: 'Volt Electronics',
    category: 'Tech & gadgets',
    swatch: 'bg-[#e6eff0]',
    tag: 'High-SKU',
  },
  {
    name: 'Botanica Skin',
    category: 'Beauty & wellness',
    swatch: 'bg-[#e4f0d6]',
    tag: 'Editorial',
  },
  {
    name: 'Roast & Co.',
    category: 'Food & D2C',
    swatch: 'bg-[#f6e3b8]',
    tag: 'Fast checkout',
  },
];

const COMPARISON_ROWS: Array<{
  feature: string;
  billionbiz: string;
  shopify: string;
}> = [
  {
    feature: 'Storefront engine',
    billionbiz: 'React Server Components (Next.js)',
    shopify: 'Legacy Liquid templates',
  },
  {
    feature: 'Extra fee on third-party gateways',
    billionbiz: '0% (bring your own Razorpay / Stripe)',
    shopify: '0.5% – 2.0% transaction penalty',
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
    <div className="min-h-screen bg-[#f6f4ee] text-[#1b1d1a]">
      <Navbar />

      <main>
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-[#dedbd0] pb-20 pt-16 sm:pb-28 sm:pt-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-3xl text-center">
              <span className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-[#cddee2] bg-[#e6eff0] px-3 py-1 text-[12px] font-medium text-[#064652]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#5a9a20]" /> Multi-tenant commerce built
                on React 19 &amp; Postgres 17
              </span>
              <h1 className="font-editorial text-[44px] font-medium leading-[1.06] tracking-[-0.02em] text-[#1b1d1a] sm:text-[64px]">
                Build your e-commerce store{' '}
                <span className="italic text-[#064652]">faster than Shopify</span>
              </h1>
              <p className="mx-auto mt-6 max-w-2xl text-[16px] leading-relaxed text-[#4d4f4a] sm:text-[18px]">
                Launch a lightning-fast online store with a visual block editor, your own encrypted
                Razorpay &amp; Shiprocket plugins, instant onboarding, and rock-solid multi-tenant
                isolation.
              </p>

              <div className="mt-9 space-y-3">
                <QuickStartEmailForm />
                <div className="flex justify-center">
                  <a
                    href="#preview"
                    className="text-[13px] font-medium text-[#064652] underline-offset-4 hover:underline"
                  >
                    Explore interactive preview →
                  </a>
                </div>
              </div>

              <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-[13px] font-medium text-[#4d4f4a]">
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[#5a9a20]" /> No credit card required
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[#5a9a20]" /> Sub-150ms storefront renders
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-[#5a9a20]" /> 0% extra payment fee
                </span>
              </div>
            </div>

            <div id="preview" className="scroll-mt-24">
              <InteractiveShowcase />
            </div>
          </div>
        </section>

        {/* Features Grid */}
        <section id="features" className="scroll-mt-20 py-20 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center rounded-full border border-[#dedbd0] bg-[#eeebe2] px-3 py-1 text-[12px] font-medium text-[#4d4f4a]">
                Architecture &amp; capabilities
              </span>
              <h2 className="font-editorial mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.015em] text-[#1b1d1a] sm:text-[42px]">
                Everything a modern merchant needs, engineered properly
              </h2>
              <p className="mt-3 text-[15px] text-[#646660]">
                Built as a focused modular platform: fast API, isolated background workers, instant
                admin SPA, and edge-cached storefronts.
              </p>
            </div>

            <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <div
                    key={feat.title}
                    className="group rounded-[12px] border border-[#dedbd0] bg-white p-6 transition-colors hover:border-[#c4c1b6]"
                  >
                    <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#e6eff0] text-[#064652] transition-colors group-hover:bg-[#064652] group-hover:text-white">
                      <Icon className="h-5 w-5" />
                    </div>
                    <h3 className="text-[15px] font-semibold text-[#1b1d1a]">{feat.title}</h3>
                    <p className="mt-2 text-[14px] leading-relaxed text-[#646660]">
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
          className="scroll-mt-20 border-t border-[#dedbd0] bg-[#eeebe2]/55 py-20 sm:py-24"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-xl">
                <span className="inline-flex items-center rounded-full bg-[#e6eff0] px-3 py-1 text-[12px] font-medium text-[#064652]">
                  Starter themes
                </span>
                <h2 className="font-editorial mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.015em] text-[#1b1d1a] sm:text-[42px]">
                  Launch beautifully in minutes
                </h2>
                <p className="mt-2 text-[15px] text-[#646660]">
                  Every template is stored as clean JSON blocks you can reorder, style, and publish
                  without touching code.
                </p>
              </div>
              <a
                href={REGISTER_URL}
                className="inline-flex h-10 items-center gap-2 rounded-[8px] border border-[#dedbd0] bg-white px-4 text-[13px] font-medium text-[#1b1d1a] transition-colors hover:bg-[#eae8df]"
              >
                Browse in Studio <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {TEMPLATES.map((tpl) => (
                <div
                  key={tpl.name}
                  className="overflow-hidden rounded-[12px] border border-[#dedbd0] bg-white transition-colors hover:border-[#c4c1b6]"
                >
                  <div className={`relative h-44 ${tpl.swatch} p-4`}>
                    <span className="inline-flex rounded-full border border-[#dedbd0] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#3d3f3a]">
                      {tpl.tag}
                    </span>
                    <div className="mt-6 space-y-2 rounded-[8px] border border-[#dedbd0]/70 bg-white/85 p-3">
                      <div className="h-2.5 w-2/3 rounded bg-[#064652]" />
                      <div className="h-2 w-1/2 rounded bg-[#c4c1b6]" />
                      <div className="mt-2 grid grid-cols-3 gap-1.5 pt-1">
                        <div className="h-10 rounded bg-[#eae8df]" />
                        <div className="h-10 rounded bg-[#eeebe2]" />
                        <div className="h-10 rounded bg-[#f6f4ee]" />
                      </div>
                    </div>
                  </div>
                  <div className="p-4">
                    <div className="text-[14px] font-semibold text-[#1b1d1a]">{tpl.name}</div>
                    <div className="text-[13px] text-[#646660]">{tpl.category}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* BillionBiz vs Shopify Comparison */}
        <section id="comparison" className="scroll-mt-20 border-t border-[#dedbd0] py-20 sm:py-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-2xl text-center">
              <span className="inline-flex items-center rounded-full border border-[#dedbd0] bg-[#eeebe2] px-3 py-1 text-[12px] font-medium text-[#4d4f4a]">
                Why BillionBiz
              </span>
              <h2 className="font-editorial mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.015em] text-[#1b1d1a] sm:text-[42px]">
                Built from scratch for modern speed
              </h2>
              <p className="mt-3 text-[15px] text-[#646660]">
                Compare BillionBiz&apos;s modern multi-tenant foundation directly against legacy
                commerce stacks.
              </p>
            </div>

            <div className="mt-12 overflow-x-auto rounded-[12px] border border-[#dedbd0] bg-white">
              <table className="w-full min-w-[600px] text-left text-[14px]">
                <thead className="border-b border-[#dedbd0] bg-[#faf8f3] text-[12px] font-medium text-[#4d4f4a]">
                  <tr>
                    <th className="px-6 py-3.5">Capability</th>
                    <th className="px-6 py-3.5 text-[#064652]">BillionBiz</th>
                    <th className="px-6 py-3.5">Shopify</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#eae8df]">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.feature} className="hover:bg-[#faf8f3]/70">
                      <td className="px-6 py-4 font-medium text-[#1b1d1a]">{row.feature}</td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-2 font-medium text-[#1b1d1a]">
                          <Check className="h-4 w-4 shrink-0 text-[#5a9a20]" />
                          {row.billionbiz}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-[#646660]">
                        <span className="inline-flex items-center gap-2">
                          <Minus className="h-4 w-4 shrink-0 text-[#9b9d96]" />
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

        {/* Final Teal Masthead CTA */}
        <section className="border-t border-[#053b45] bg-[#064652] py-20 text-white">
          <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
            <h2 className="font-editorial text-[34px] font-medium leading-[1.12] tracking-[-0.015em] text-white sm:text-[44px]">
              Ready to launch your BillionBiz store?
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-[15px] text-[#b9cfd2] sm:text-[16px]">
              Create your merchant account in seconds and start customizing your storefront with a
              14-day free trial.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <a
                href={REGISTER_URL}
                className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[#ffbc11] px-6 text-[14px] font-semibold text-[#3a2a00] transition-colors hover:bg-[#e6a800]"
              >
                Start free <ArrowRight className="h-4 w-4" />
              </a>
              <a
                href={LOGIN_URL}
                className="inline-flex h-11 items-center gap-2 rounded-[8px] border border-white/30 bg-white/10 px-6 text-[14px] font-medium text-white transition-colors hover:bg-white/15"
              >
                Login to admin
              </a>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
