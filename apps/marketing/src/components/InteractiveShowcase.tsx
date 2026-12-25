'use client';

import { cn } from '@billionbiz/ui';
import {
  CheckCircle2,
  Globe,
  Layers,
  Lock,
  Monitor,
  Package,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Truck,
  Zap,
} from 'lucide-react';
import { useState } from 'react';

type TabKey = 'storefront' | 'editor' | 'plugins';

const TABS: Array<{ key: TabKey; label: string; icon: typeof Globe }> = [
  { key: 'storefront', label: 'Live Storefront', icon: Globe },
  { key: 'editor', label: 'Visual /editor', icon: Layers },
  { key: 'plugins', label: 'Store Plugins Vault', icon: ShieldCheck },
];

export function InteractiveShowcase() {
  const [activeTab, setActiveTab] = useState<TabKey>('storefront');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');

  return (
    <div className="mx-auto mt-12 max-w-6xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1"
          role="tablist"
          aria-label="Platform preview modes"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.key)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all cursor-pointer sm:text-sm',
                  active
                    ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                    : 'text-slate-600 hover:text-slate-900 border border-transparent',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'storefront' && (
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer',
                device === 'desktop'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900',
              )}
              aria-label="Desktop preview"
            >
              <Monitor className="h-3.5 w-3.5" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              className={cn(
                'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer',
                device === 'mobile'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900',
              )}
              aria-label="Mobile preview"
            >
              <Smartphone className="h-3.5 w-3.5" /> Mobile
            </button>
          </div>
        )}
      </div>

      {/* Browser Chrome */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl shadow-slate-900/5">
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
            <span className="h-2.5 w-2.5 rounded-full bg-slate-300" />
          </div>
          <div className="flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1 text-xs text-slate-600">
            <Lock className="h-3 w-3 text-emerald-600" />
            <span className="font-mono">
              {activeTab === 'storefront'
                ? 'atelier.billionbiz.com'
                : activeTab === 'editor'
                  ? 'admin.billionbiz.com/editor/pages'
                  : 'admin.billionbiz.com/settings/plugins'}
            </span>
          </div>
          <div className="hidden items-center gap-1 text-[11px] font-medium text-emerald-700 sm:flex">
            <Zap className="h-3 w-3" /> 142ms TTFB
          </div>
        </div>

        {/* Storefront View */}
        {activeTab === 'storefront' && (
          <div className="bg-slate-100/60 p-4 sm:p-6">
            <div
              className={cn(
                'mx-auto overflow-hidden rounded-xl border border-slate-200 bg-white transition-all',
                device === 'mobile' ? 'max-w-[360px]' : 'w-full',
              )}
            >
              <div className="bg-slate-900 px-4 py-1.5 text-center text-[11px] font-medium text-white">
                Free Express Shipping on orders above ₹1,499 — Powered by Shiprocket
              </div>
              <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3">
                <span className="text-sm font-bold tracking-tight text-slate-900">ATELIER</span>
                {device === 'desktop' && (
                  <div className="flex gap-5 text-xs font-medium text-slate-600">
                    <span>New Arrivals</span>
                    <span>Apparel</span>
                    <span>Accessories</span>
                    <span>Journal</span>
                  </div>
                )}
                <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700">
                  <ShoppingBag className="h-3.5 w-3.5" /> Bag (2)
                </div>
              </div>
              <div
                className={cn(
                  'grid gap-6 p-6',
                  device === 'desktop' ? 'md:grid-cols-12 md:items-center' : 'grid-cols-1',
                )}
              >
                <div className={device === 'desktop' ? 'md:col-span-6 space-y-3' : 'space-y-2.5'}>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                    <Sparkles className="h-3 w-3" /> Autumn Drop 2026
                  </span>
                  <h3 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                    Minimal essentials crafted for everyday wear.
                  </h3>
                  <p className="text-xs leading-relaxed text-slate-600 sm:text-sm">
                    Rendered natively as React Server Components — zero Liquid overhead, instant
                    page transitions, and native UPI checkout.
                  </p>
                  <div className="flex gap-2 pt-1">
                    <span className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white">
                      Shop Collection
                    </span>
                    <span className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-700">
                      Lookbook
                    </span>
                  </div>
                </div>
                <div
                  className={cn(
                    'grid gap-3',
                    device === 'desktop' ? 'md:col-span-6 grid-cols-2' : 'grid-cols-2',
                  )}
                >
                  {[
                    {
                      name: 'Heavyweight Tee',
                      price: '₹1,299',
                      tone: 'from-slate-200 to-slate-100',
                    },
                    {
                      name: 'Structured Tote',
                      price: '₹2,499',
                      tone: 'from-emerald-100 to-slate-100',
                    },
                    {
                      name: 'Relaxed Linen Shirt',
                      price: '₹2,899',
                      tone: 'from-indigo-100 to-slate-100',
                    },
                    { name: 'Merino Cap', price: '₹899', tone: 'from-zinc-200 to-slate-100' },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="rounded-xl border border-slate-200/80 bg-white p-2.5"
                    >
                      <div className={cn('mb-2 h-20 rounded-lg bg-gradient-to-br', item.tone)} />
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {item.name}
                      </div>
                      <div className="text-[11px] font-medium text-slate-500">{item.price}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Visual Editor View */}
        {activeTab === 'editor' && (
          <div className="grid min-h-[340px] grid-cols-1 md:grid-cols-12">
            <aside className="border-b border-slate-200 bg-slate-50 p-4 md:col-span-3 md:border-b-0 md:border-r">
              <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Page Sections
              </div>
              <ul className="space-y-1.5 text-xs">
                {[
                  { name: 'Announcement Bar', active: false },
                  { name: 'Header Navbar', active: false },
                  { name: 'Hero Banner', active: true },
                  { name: 'Featured Collection', active: false },
                  { name: 'Testimonials', active: false },
                  { name: 'Footer Tree', active: false },
                ].map((sec) => (
                  <li
                    key={sec.name}
                    className={cn(
                      'flex items-center justify-between rounded-lg border px-3 py-2 font-medium',
                      sec.active
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                        : 'border-slate-200 bg-white text-slate-700',
                    )}
                  >
                    <span>{sec.name}</span>
                    {sec.active && <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />}
                  </li>
                ))}
              </ul>
            </aside>
            <div className="bg-slate-100/70 p-5 md:col-span-6">
              <div className="flex h-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-emerald-400/70 bg-white p-6 text-center">
                <span className="mb-2 rounded bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold uppercase text-white">
                  Selected: Hero Banner
                </span>
                <p className="text-xl font-bold tracking-tight text-slate-900">
                  Real Live Storefront Iframe
                </p>
                <p className="mt-1.5 max-w-sm text-xs text-slate-600">
                  Every drag, color tweak, and block edit updates the live multi-tenant preview
                  instantly and saves atomically to your release snapshots.
                </p>
              </div>
            </div>
            <aside className="border-t border-slate-200 bg-white p-4 md:col-span-3 md:border-l md:border-t-0">
              <div className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                Hero Settings
              </div>
              <div className="space-y-3 text-xs">
                <div>
                  <div className="mb-1 font-medium text-slate-700">Layout Mode</div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-slate-800">
                    Split Right (50/50)
                  </div>
                </div>
                <div>
                  <div className="mb-1 font-medium text-slate-700">Primary Accent</div>
                  <div className="flex items-center gap-2 rounded-lg border border-slate-200 px-2.5 py-1.5">
                    <span className="h-3.5 w-3.5 rounded-sm bg-emerald-600" />
                    <span className="font-mono text-slate-700">#059669</span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="font-medium text-emerald-700">Saved automatically</span>
                  <span className="rounded-md bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white">
                    Publish v4
                  </span>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Per-Store Plugins Vault View */}
        {activeTab === 'plugins' && (
          <div className="grid min-h-[340px] gap-4 bg-slate-50/70 p-6 md:grid-cols-3">
            {[
              {
                name: 'Razorpay',
                role: 'Payments & UPI',
                icon: CheckCircle2,
                status: 'Encrypted & Verified',
                detail:
                  'Per-store Key ID, Secret & Webhook secret stored with AES-256-GCM + tenant AAD.',
              },
              {
                name: 'Shiprocket',
                role: 'Shipping & AWB',
                icon: Truck,
                status: 'Ready to Connect',
                detail:
                  'Isolated merchant courier account per store. Automatic label & tracking sync.',
              },
              {
                name: 'Stripe Connect',
                role: 'Global Cards',
                icon: Package,
                status: 'Optional Plugin',
                detail: 'Accept 135+ currencies alongside Razorpay with zero platform key mixing.',
              },
            ].map((plugin) => {
              const Icon = plugin.icon;
              return (
                <div
                  key={plugin.name}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-900">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-medium text-emerald-700">
                        {plugin.status}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-slate-900">{plugin.name}</h4>
                    <p className="text-xs font-medium text-slate-500">{plugin.role}</p>
                    <p className="mt-3 text-xs leading-relaxed text-slate-600">{plugin.detail}</p>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 border-t border-slate-100 pt-3 text-[11px] font-medium text-slate-500">
                    <Lock className="h-3 w-3 text-emerald-600" /> Never stored in .env files
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
