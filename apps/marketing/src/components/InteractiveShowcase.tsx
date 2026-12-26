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
  { key: 'storefront', label: 'Live storefront', icon: Globe },
  { key: 'editor', label: 'Visual editor', icon: Layers },
  { key: 'plugins', label: 'Store plugins vault', icon: ShieldCheck },
];

export function InteractiveShowcase() {
  const [activeTab, setActiveTab] = useState<TabKey>('storefront');
  const [device, setDevice] = useState<'desktop' | 'mobile'>('desktop');

  return (
    <div className="mx-auto mt-12 max-w-6xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 rounded-[10px] border border-[#dedbd0] bg-[#eeebe2] p-1"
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
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-all',
                  active
                    ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                    : 'text-[#4d4f4a] hover:text-[#1b1d1a]',
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'storefront' && (
          <div className="inline-flex items-center gap-1 rounded-[10px] border border-[#dedbd0] bg-[#eeebe2] p-1">
            <button
              type="button"
              onClick={() => setDevice('desktop')}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 rounded-[8px] px-2.5 py-1 text-[12px] font-medium transition-colors',
                device === 'desktop'
                  ? 'bg-[#064652] text-white'
                  : 'text-[#4d4f4a] hover:text-[#1b1d1a]',
              )}
              aria-label="Desktop preview"
            >
              <Monitor className="h-3.5 w-3.5" /> Desktop
            </button>
            <button
              type="button"
              onClick={() => setDevice('mobile')}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1 rounded-[8px] px-2.5 py-1 text-[12px] font-medium transition-colors',
                device === 'mobile'
                  ? 'bg-[#064652] text-white'
                  : 'text-[#4d4f4a] hover:text-[#1b1d1a]',
              )}
              aria-label="Mobile preview"
            >
              <Smartphone className="h-3.5 w-3.5" /> Mobile
            </button>
          </div>
        )}
      </div>

      {/* Browser Chrome */}
      <div className="overflow-hidden rounded-[16px] border border-[#dedbd0] bg-white shadow-[0_40px_80px_-40px_rgba(6,70,82,0.32),0_2px_6px_-2px_rgba(6,70,82,0.10)]">
        <div className="flex items-center justify-between border-b border-[#eae8df] bg-[#faf8f3] px-4 py-2.5">
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#dedbd0]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#dedbd0]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#dedbd0]" />
          </div>
          <div className="flex items-center gap-1.5 rounded-[8px] border border-[#dedbd0] bg-white px-3 py-1 text-[12px] text-[#4d4f4a]">
            <Lock className="h-3 w-3 text-[#5a9a20]" />
            <span className="font-mono-num">
              {activeTab === 'storefront'
                ? 'atelier.yourstore.com'
                : activeTab === 'editor'
                  ? 'BillionBiz Admin · /editor/pages'
                  : 'BillionBiz Admin · /plugins'}
            </span>
          </div>
          <div className="hidden items-center gap-1 text-[12px] font-medium text-[#3d6b14] sm:flex">
            <Zap className="h-3 w-3" /> 142ms TTFB
          </div>
        </div>

        {/* Storefront View */}
        {activeTab === 'storefront' && (
          <div className="bg-[#f6f4ee] p-4 sm:p-6">
            <div
              className={cn(
                'mx-auto overflow-hidden rounded-[12px] border border-[#dedbd0] bg-white transition-all',
                device === 'mobile' ? 'max-w-[360px]' : 'w-full',
              )}
            >
              <div className="bg-[#064652] px-4 py-1.5 text-center text-[12px] font-medium text-[#e4edee]">
                Free express shipping on orders above ₹1,499 — powered by Shiprocket
              </div>
              <div className="flex items-center justify-between border-b border-[#eae8df] px-5 py-3">
                <span className="font-editorial text-[16px] font-semibold tracking-tight text-[#1b1d1a]">
                  ATELIER
                </span>
                {device === 'desktop' && (
                  <div className="flex gap-5 text-[13px] font-medium text-[#4d4f4a]">
                    <span>New arrivals</span>
                    <span>Apparel</span>
                    <span>Accessories</span>
                    <span>Journal</span>
                  </div>
                )}
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[#dedbd0] px-3 py-1 text-[12px] font-medium text-[#1b1d1a]">
                  <ShoppingBag className="h-3.5 w-3.5" /> Bag (2)
                </div>
              </div>
              <div
                className={cn(
                  'grid gap-6 p-6',
                  device === 'desktop' ? 'md:grid-cols-12 md:items-center' : 'grid-cols-1',
                )}
              >
                <div className={device === 'desktop' ? 'space-y-3 md:col-span-6' : 'space-y-2.5'}>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#ffecb3] px-2.5 py-0.5 text-[12px] font-medium text-[#5d4a10]">
                    <Sparkles className="h-3 w-3" /> Autumn drop 2026
                  </span>
                  <h3 className="font-editorial text-[28px] font-medium leading-[1.15] tracking-[-0.01em] text-[#1b1d1a] sm:text-[32px]">
                    Minimal essentials crafted for everyday wear.
                  </h3>
                  <p className="text-[13px] leading-relaxed text-[#646660] sm:text-[14px]">
                    Rendered natively as React Server Components — zero Liquid overhead, instant
                    page transitions, and native UPI checkout.
                  </p>
                  <div className="flex gap-2 pt-1">
                    <span className="rounded-[8px] bg-[#064652] px-4 py-2 text-[13px] font-medium text-white">
                      Shop collection
                    </span>
                    <span className="rounded-[8px] border border-[#dedbd0] bg-white px-4 py-2 text-[13px] font-medium text-[#1b1d1a]">
                      Lookbook
                    </span>
                  </div>
                </div>
                <div
                  className={cn(
                    'grid gap-3',
                    device === 'desktop' ? 'grid-cols-2 md:col-span-6' : 'grid-cols-2',
                  )}
                >
                  {[
                    { name: 'Heavyweight Tee', price: '₹1,299', tone: 'bg-[#eeebe2]' },
                    { name: 'Structured Tote', price: '₹2,499', tone: 'bg-[#e6eff0]' },
                    { name: 'Relaxed Linen Shirt', price: '₹2,899', tone: 'bg-[#f6e3b8]/60' },
                    { name: 'Merino Cap', price: '₹899', tone: 'bg-[#e4f0d6]/70' },
                  ].map((item) => (
                    <div
                      key={item.name}
                      className="rounded-[12px] border border-[#eae8df] bg-white p-2.5"
                    >
                      <div className={cn('mb-2 h-20 rounded-[8px]', item.tone)} />
                      <div className="truncate text-[13px] font-medium text-[#1b1d1a]">
                        {item.name}
                      </div>
                      <div className="font-mono-num text-[12px] font-medium text-[#646660]">
                        {item.price}
                      </div>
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
            <aside className="border-b border-[#dedbd0] bg-[#eeebe2] p-4 md:col-span-3 md:border-b-0 md:border-r">
              <div className="mb-3 text-[12px] font-medium text-[#4d4f4a]">Page sections</div>
              <ul className="space-y-1.5 text-[13px]">
                {[
                  { name: 'Announcement bar', active: false },
                  { name: 'Header navbar', active: false },
                  { name: 'Hero banner', active: true },
                  { name: 'Featured collection', active: false },
                  { name: 'Testimonials', active: false },
                  { name: 'Footer tree', active: false },
                ].map((sec) => (
                  <li
                    key={sec.name}
                    className={cn(
                      'flex items-center justify-between rounded-[8px] border px-3 py-2 font-medium',
                      sec.active
                        ? 'border-[#064652]/30 bg-[#e6eff0] text-[#064652]'
                        : 'border-[#dedbd0] bg-white text-[#2a2c28]',
                    )}
                  >
                    <span>{sec.name}</span>
                    {sec.active && <span className="h-1.5 w-1.5 rounded-full bg-[#ffbc11]" />}
                  </li>
                ))}
              </ul>
            </aside>
            <div className="bg-[#f6f4ee] p-5 md:col-span-6">
              <div className="flex h-full flex-col items-center justify-center rounded-[12px] border-2 border-dashed border-[#064652]/35 bg-white p-6 text-center">
                <span className="mb-2 rounded-full bg-[#ffbc11] px-2.5 py-0.5 text-[11px] font-semibold text-[#3a2a00]">
                  Selected: Hero banner
                </span>
                <p className="font-editorial text-[24px] font-medium tracking-[-0.01em] text-[#1b1d1a]">
                  Real live storefront iframe
                </p>
                <p className="mt-1.5 max-w-sm text-[13px] text-[#646660]">
                  Every drag, color tweak, and block edit updates the live multi-tenant preview
                  instantly and saves atomically to your release snapshots.
                </p>
              </div>
            </div>
            <aside className="border-t border-[#dedbd0] bg-white p-4 md:col-span-3 md:border-l md:border-t-0">
              <div className="mb-3 text-[12px] font-medium text-[#4d4f4a]">Hero settings</div>
              <div className="space-y-3 text-[13px]">
                <div>
                  <div className="mb-1 text-[#4d4f4a]">Layout mode</div>
                  <div className="rounded-[8px] border border-[#dedbd0] bg-[#faf8f3] px-2.5 py-1.5 text-[#1b1d1a]">
                    Split right (50/50)
                  </div>
                </div>
                <div>
                  <div className="mb-1 text-[#4d4f4a]">Primary brand</div>
                  <div className="flex items-center gap-2 rounded-[8px] border border-[#dedbd0] px-2.5 py-1.5">
                    <span className="h-3.5 w-3.5 rounded-[4px] bg-[#064652]" />
                    <span className="font-mono-num text-[#1b1d1a]">#064652</span>
                  </div>
                </div>
                <div className="flex items-center justify-between pt-2">
                  <span className="font-medium text-[#3d6b14]">Saved</span>
                  <span className="rounded-[8px] bg-[#ffbc11] px-2.5 py-1 text-[12px] font-semibold text-[#3a2a00]">
                    Publish v4
                  </span>
                </div>
              </div>
            </aside>
          </div>
        )}

        {/* Per-Store Plugins Vault View */}
        {activeTab === 'plugins' && (
          <div className="grid min-h-[340px] gap-4 bg-[#f6f4ee] p-6 md:grid-cols-3">
            {[
              {
                name: 'Razorpay',
                role: 'Payments & UPI',
                icon: CheckCircle2,
                status: 'Encrypted & verified',
                detail:
                  'Per-store Key ID, Secret & Webhook secret stored with AES-256-GCM + tenant AAD.',
              },
              {
                name: 'Shiprocket',
                role: 'Shipping & AWB',
                icon: Truck,
                status: 'Ready to connect',
                detail:
                  'Isolated merchant courier account per store. Automatic label & tracking sync.',
              },
              {
                name: 'Stripe Connect',
                role: 'Global cards',
                icon: Package,
                status: 'Optional plugin',
                detail: 'Accept 135+ currencies alongside Razorpay with zero platform key mixing.',
              },
            ].map((plugin) => {
              const Icon = plugin.icon;
              return (
                <div
                  key={plugin.name}
                  className="flex flex-col justify-between rounded-[12px] border border-[#dedbd0] bg-white p-5"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex h-9 w-9 items-center justify-center rounded-[8px] bg-[#e6eff0] text-[#064652]">
                        <Icon className="h-4 w-4" />
                      </div>
                      <span className="rounded-full bg-[#e4f0d6] px-2.5 py-0.5 text-[11px] font-medium text-[#3d6b14]">
                        {plugin.status}
                      </span>
                    </div>
                    <h4 className="text-[15px] font-semibold text-[#1b1d1a]">{plugin.name}</h4>
                    <p className="text-[13px] text-[#646660]">{plugin.role}</p>
                    <p className="mt-3 text-[13px] leading-relaxed text-[#4d4f4a]">
                      {plugin.detail}
                    </p>
                  </div>
                  <div className="mt-4 flex items-center gap-1.5 border-t border-[#eae8df] pt-3 text-[12px] font-medium text-[#646660]">
                    <Lock className="h-3 w-3 text-[#5a9a20]" /> Never stored in .env files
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
