import { Navbar } from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteFooter';
import { REGISTER_URL } from '@/lib/links';
import { ArrowRight, Database, Globe, Layers, Lock, Search, Zap } from 'lucide-react';

const CAPABILITIES = [
  {
    icon: Layers,
    title: '60fps live visual editor',
    body: 'Edit your actual running storefront inside a live preview iframe with instant postMessage sync, 50-step Undo/Redo, 800ms autosave, atomic vN releases, and 1-click Rollback.',
  },
  {
    icon: Globe,
    title: 'Instant subdomains & custom domains',
    body: 'Every signup provisions an isolated store on your own BillionBiz subdomain in seconds. Connect custom domains anytime with automated DNS guidance and SSL.',
  },
  {
    icon: Database,
    title: 'Zero-oversell ACID checkout',
    body: 'PostgreSQL 17 row-level locking guarantees that flash sales never oversell the last item in stock.',
  },
  {
    icon: Lock,
    title: 'Encrypted per-store plugin vault',
    body: 'Each merchant stores their own Razorpay, Stripe, and Shiprocket keys encrypted with AES-256-GCM bound to their tenant ID — never in shared .env files.',
  },
  {
    icon: Search,
    title: 'Tenant-scoped full-text search',
    body: 'Fast ranked storefront search powered by PostgreSQL GIN indexes, strictly isolated per tenant so buyers never see another store’s catalog.',
  },
  {
    icon: Zap,
    title: 'Fast BullMQ workers & emails',
    body: 'Store provisioning, verification emails, order confirmations, and search indexing run asynchronously so checkout and browsing stay instantaneous.',
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-[#f6f4ee] text-[#1b1d1a]">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full bg-[#e6eff0] px-3 py-1 text-[12px] font-medium text-[#064652]">
            Platform capabilities
          </span>
          <h1 className="font-editorial mt-4 text-[38px] font-medium leading-[1.12] tracking-[-0.015em] text-[#1b1d1a] sm:text-[46px]">
            Engineered for speed, isolation, and conversion
          </h1>
          <p className="mt-3 text-[15px] text-[#646660]">
            Everything serious e-commerce brands need without plugin sprawl or extra gateway fees.
          </p>
        </div>

        <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-[12px] border border-[#dedbd0] bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#e6eff0] text-[#064652]">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-[16px] font-semibold text-[#1b1d1a]">{title}</h2>
              <p className="mt-2 text-[14px] leading-relaxed text-[#646660]">{body}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 text-center">
          <a
            href={REGISTER_URL}
            className="inline-flex h-11 items-center gap-2 rounded-[8px] bg-[#ffbc11] px-6 text-[14px] font-semibold text-[#3a2a00] transition-colors hover:bg-[#e6a800]"
          >
            Start free <ArrowRight className="h-4 w-4" />
          </a>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
