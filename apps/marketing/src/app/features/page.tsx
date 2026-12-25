import { Navbar } from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteFooter';
import { REGISTER_URL } from '@/lib/links';
import { Badge, Button } from '@billionbiz/ui';
import { ArrowRight, Database, Globe, Layers, Lock, Search, Zap } from 'lucide-react';

const CAPABILITIES = [
  {
    icon: Layers,
    title: '60fps Live Visual /editor',
    body: 'Edit your actual running storefront inside a live preview iframe with instant postMessage sync, 50-step Undo/Redo, 800ms autosave, atomic vN releases, and 1-click Rollback.',
  },
  {
    icon: Globe,
    title: 'Instant Subdomains & Custom Domains',
    body: 'Every signup provisions an isolated store on your own BillionBiz subdomain in seconds. Connect custom domains anytime with automated DNS guidance and SSL.',
  },
  {
    icon: Database,
    title: 'Zero-Oversell ACID Checkout',
    body: 'PostgreSQL 17 row-level locking (`SELECT ... FOR UPDATE`) guarantees that flash sales never oversell the last item in stock.',
  },
  {
    icon: Lock,
    title: 'Encrypted Per-Store Plugin Vault',
    body: 'Each merchant stores their own Razorpay, Stripe, and Shiprocket keys encrypted with AES-256-GCM bound to their tenant ID — never in shared .env files.',
  },
  {
    icon: Search,
    title: 'Tenant-Scoped Full-Text Search',
    body: 'Fast ranked storefront search powered by PostgreSQL GIN indexes, strictly isolated per tenant_id so buyers never see another store’s catalog.',
  },
  {
    icon: Zap,
    title: 'Fast BullMQ Workers & Resend Emails',
    body: 'Store provisioning, 6-digit OTP verification, order confirmations, and search indexing run asynchronously so checkout and browsing stay instantaneous.',
  },
];

export default function FeaturesPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge tone="emerald">Platform Capabilities</Badge>
          <h1 className="mt-4 text-4xl font-bold tracking-tight text-slate-950">
            Engineered for speed, isolation, and conversion
          </h1>
          <p className="mt-3 text-base text-slate-600">
            Everything serious e-commerce brands need without plugin sprawl or extra gateway fees.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {CAPABILITIES.map(({ icon: Icon, title, body }) => (
            <div key={title} className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-lg font-bold text-slate-900">{title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{body}</p>
            </div>
          ))}
        </div>

        <div className="mt-14 text-center">
          <a href={REGISTER_URL}>
            <Button size="lg">
              Start Free <ArrowRight className="h-4 w-4" />
            </Button>
          </a>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
