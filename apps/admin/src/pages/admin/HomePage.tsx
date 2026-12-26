import { Badge } from '@billionbiz/ui';
import { Link } from '@tanstack/react-router';
import {
  ArrowRight,
  ArrowUpRight,
  Blocks,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Package,
  Paintbrush,
  ShoppingBag,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ActiveStoreInfo } from '../../App';
import { AdminEmptyState } from '../../components/admin/AdminPrimitives';
import { type V1Order, adminV1Api, formatAdminMoney } from '../../lib/adminV1Api';

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function HomePage({ store }: { store: ActiveStoreInfo }) {
  const storeId = store.id ?? '';
  const [kpis, setKpis] = useState({
    grossSalesMinor: 0,
    totalOrders: 0,
    activeProducts: 0,
    totalCustomers: 0,
    lowStockCount: 0,
  });
  const [recentOrders, setRecentOrders] = useState<V1Order[]>([]);
  const [liveUrl, setLiveUrl] = useState(store.domain);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!storeId) return;
    adminV1Api
      .getOverview(storeId)
      .then((res) => {
        setKpis(res.kpis);
        setRecentOrders(res.recentOrders);
        setLiveUrl(res.store.liveUrl);
      })
      .catch(() => {});
  }, [storeId]);

  const handleCopyUrl = () => {
    void navigator.clipboard?.writeText(liveUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const metrics = [
    {
      label: 'Gross sales',
      value: formatAdminMoney(kpis.grossSalesMinor),
      meta: 'All-time revenue',
      to: '/analytics' as const,
    },
    {
      label: 'Orders',
      value: String(kpis.totalOrders),
      meta: kpis.totalOrders === 1 ? '1 order placed' : `${kpis.totalOrders} orders placed`,
      to: '/orders' as const,
    },
    {
      label: 'Active products',
      value: String(kpis.activeProducts),
      meta: kpis.lowStockCount > 0 ? `${kpis.lowStockCount} low stock` : 'All healthy',
      to: '/products' as const,
    },
    {
      label: 'Customers',
      value: String(kpis.totalCustomers),
      meta: 'Store buyers',
      to: '/customers' as const,
    },
  ];

  const checklist = [
    {
      title: 'Add your first product',
      desc: 'Upload photos, pricing, and variants to your catalog.',
      done: kpis.activeProducts > 0,
      to: '/products' as const,
      icon: Package,
    },
    {
      title: 'Connect a payment plugin',
      desc: 'Enable Razorpay, Stripe, or Cash on Delivery in Plugins.',
      done: false,
      to: '/plugins' as const,
      icon: Blocks,
    },
    {
      title: 'Customize your storefront',
      desc: 'Edit pages, sections, and brand tokens visually.',
      done: false,
      to: '/editor/$tab' as const,
      params: { tab: 'pages' },
      icon: Paintbrush,
    },
    {
      title: 'Attach a custom domain',
      desc: 'Verify DNS and automatic SSL inside Settings.',
      done: false,
      to: '/settings' as const,
      icon: Globe,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Open Editorial Greeting — calm canvas, zero competing dark box */}
      <header className="flex flex-col gap-5 border-b border-[#DEDBD0]/80 pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#DEDBD0] bg-white px-2.5 py-1 text-[11.5px] font-medium text-[#4D4F4A]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#5A9A20]" aria-hidden />
            <span className="font-semibold text-[#1B1D1A]">Live</span>
            <span aria-hidden className="text-[#C4C1B6]">
              ·
            </span>
            <span className="font-mono text-[11px] text-[#646660]">{store.domain}</span>
          </div>

          <h1 className="font-display text-[32px] leading-[1.1] tracking-[-0.02em] text-[#1B1D1A] sm:text-[38px]">
            {getGreeting()}, {store.name}
          </h1>
          <p className="text-[14px] text-[#646660]">
            Here is what is happening across your storefront today.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={liveUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-[40px] items-center gap-1.5 rounded-[10px] border border-[#DEDBD0] bg-white px-4 text-[13px] font-semibold text-[#1B1D1A] transition-colors hover:border-[#B9B6AA] hover:bg-[#FAF8F3]"
          >
            View store <ExternalLink className="h-3.5 w-3.5 text-[#646660]" />
          </a>
          <Link
            to="/editor/$tab"
            params={{ tab: 'pages' }}
            className="inline-flex h-[40px] items-center gap-1.5 rounded-[10px] bg-[#064652] px-4 text-[13px] font-semibold text-white transition-colors hover:bg-[#053B45]"
          >
            <Paintbrush className="h-3.5 w-3.5" /> Open Editor
          </Link>
        </div>
      </header>

      {/* Unified Editorial Metrics Ledger (single crisp sheet divided by hairlines) */}
      <section
        aria-label="Store metrics"
        className="grid grid-cols-1 divide-y divide-[#EAE8DF] overflow-hidden rounded-[16px] border border-[#DEDBD0] bg-white sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4"
      >
        {metrics.map((item, idx) => (
          <Link
            key={item.label}
            to={item.to}
            className={[
              'group flex flex-col justify-between p-5 transition-colors hover:bg-[#FAF8F3] sm:p-6',
              idx % 2 === 1 ? 'sm:border-l sm:border-[#EAE8DF]' : '',
              idx >= 2 ? 'sm:border-t sm:border-[#EAE8DF] lg:border-t-0' : '',
              idx > 0 ? 'lg:border-l lg:border-[#EAE8DF]' : '',
            ].join(' ')}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#646660]">{item.label}</span>
              <ArrowUpRight className="h-3.5 w-3.5 text-[#9B9D96] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#064652]" />
            </div>
            <div className="mt-3 font-display text-[34px] font-medium leading-none tracking-[-0.025em] text-[#1B1D1A] tabular-nums">
              {item.value}
            </div>
            <p className="mt-2.5 text-[12px] text-[#646660]">{item.meta}</p>
          </Link>
        ))}
      </section>

      {/* Asymmetric Two-Column Operational Workspace */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
        {/* Recent Orders Sheet */}
        <section className="flex flex-col overflow-hidden rounded-[16px] border border-[#DEDBD0] bg-white">
          <div className="flex items-center justify-between border-b border-[#EAE8DF] px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-[15px] font-semibold text-[#1B1D1A]">Recent orders</h2>
              <p className="text-[12px] text-[#646660]">Latest storefront checkouts</p>
            </div>
            <Link
              to="/orders"
              className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-[#064652] hover:underline"
            >
              All orders <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentOrders.length === 0 ? (
            <AdminEmptyState
              icon={ShoppingBag}
              title="No orders yet"
              description="Share your storefront link or place a test order to see live revenue and fulfillment tracking here."
              action={
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#DEDBD0] bg-[#FAF8F3] px-3.5 text-[12.5px] font-semibold text-[#1B1D1A] transition-colors hover:border-[#064652] hover:text-[#064652]"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#5A9A20]" /> Store link copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy storefront link
                    </>
                  )}
                </button>
              }
            />
          ) : (
            <ul className="divide-y divide-[#EAE8DF]">
              {recentOrders.map((ord) => (
                <li
                  key={ord.id}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8F3] sm:px-6"
                >
                  <div className="min-w-0">
                    <div className="font-mono text-[13px] font-semibold text-[#1B1D1A]">
                      {ord.orderNumber}
                    </div>
                    <div className="truncate text-[12px] text-[#646660]">{ord.customerEmail}</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <Badge tone={ord.status === 'FULFILLED' ? 'success' : 'warning'}>
                      {ord.status}
                    </Badge>
                    <span className="min-w-[72px] text-right text-[13.5px] font-semibold text-[#1B1D1A] tabular-nums">
                      {formatAdminMoney(ord.totalMinor, ord.currency)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Right Rail: Setup Checklist + Storefront Link Card */}
        <div className="space-y-4">
          <section className="overflow-hidden rounded-[16px] border border-[#DEDBD0] bg-white">
            <div className="border-b border-[#EAE8DF] px-5 py-4">
              <h2 className="text-[15px] font-semibold text-[#1B1D1A]">Launch checklist</h2>
              <p className="text-[12px] text-[#646660]">Get your store ready for customers</p>
            </div>
            <ul className="divide-y divide-[#EAE8DF]">
              {checklist.map((step) => {
                const Icon = step.icon;
                const inner = (
                  <>
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-[#F6F4EE] text-[#064652] transition-colors group-hover:bg-[#E6EFF0]">
                      {step.done ? (
                        <CheckCircle2 className="h-4 w-4 text-[#5A9A20]" />
                      ) : (
                        <Icon className="h-4 w-4" strokeWidth={1.75} />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-[13.5px] font-semibold text-[#1B1D1A]">{step.title}</div>
                      <p className="mt-0.5 text-[12px] leading-snug text-[#646660]">{step.desc}</p>
                    </div>
                    <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[#9B9D96] transition-transform group-hover:translate-x-0.5 group-hover:text-[#064652]" />
                  </>
                );

                return (
                  <li key={step.title}>
                    {step.params ? (
                      <Link
                        to={step.to}
                        params={step.params}
                        className="group flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8F3]"
                      >
                        {inner}
                      </Link>
                    ) : (
                      <Link
                        to={step.to}
                        className="group flex items-start gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8F3]"
                      >
                        {inner}
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </section>

          <section className="rounded-[16px] border border-[#DEDBD0] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.04em] text-[#646660]">
                Storefront URL
              </span>
              <span className="rounded-full bg-[#E6EFF0] px-2 py-0.5 text-[10.5px] font-semibold text-[#064652]">
                {store.planCode}
              </span>
            </div>
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-[10px] border border-[#EAE8DF] bg-[#FAF8F3] px-3 py-2">
              <span className="truncate font-mono text-[12px] text-[#1B1D1A]">{liveUrl}</span>
              <button
                type="button"
                onClick={handleCopyUrl}
                aria-label="Copy storefront URL"
                className="shrink-0 cursor-pointer rounded-[6px] p-1 text-[#646660] transition-colors hover:bg-white hover:text-[#064652]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#5A9A20]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
