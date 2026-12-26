import { Badge } from '@billionbiz/ui';
import { Link } from '@tanstack/react-router';
import { Check, Copy, ExternalLink, Plus, ShoppingBag } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { ActiveStoreInfo } from '../../App';
import { useActiveStore } from '../../App';
import { type V1Order, adminV1Api, formatAdminMoney } from '../../lib/adminV1Api';

function getGreetingPrefix(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatNowEyebrow(): string {
  const now = new Date();
  const datePart = now
    .toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })
    .toLowerCase();
  const timePart = now
    .toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
    .toLowerCase();
  return `${datePart} · ${timePart}`;
}

export function HomePage({ store }: { store: ActiveStoreInfo }) {
  const { me } = useActiveStore();
  const storeId = store.id ?? '';
  const userEmail = me?.user.email ?? '';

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
  const [setupDismissed, setSetupDismissed] = useState(false);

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

  const firstName = useMemo(() => {
    if (userEmail) {
      const local = userEmail.split('@')[0]?.split(/[._-]/)[0] ?? '';
      if (local) return local.charAt(0).toUpperCase() + local.slice(1);
    }
    return store.name.split(' ')[0] || store.name;
  }, [userEmail, store.name]);

  const handleCopyUrl = () => {
    void navigator.clipboard?.writeText(liveUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  };

  const hasProduct = kpis.activeProducts > 0;
  const hasOrder = kpis.totalOrders > 0;
  const completedSteps = (hasProduct ? 1 : 0) + (copied ? 1 : 0) + (hasOrder ? 1 : 0);

  const planLimitOrders =
    store.planCode === 'SCALE' ? 10000 : store.planCode === 'GROWTH' ? 2000 : 350;
  const orderPct = Math.min(100, Math.round((kpis.totalOrders / planLimitOrders) * 100));

  const formatPlanLabel = (code: string) => code.charAt(0) + code.slice(1).toLowerCase();

  return (
    <div className="space-y-5">
      {/* Greeting Header — Exact BillionBiz Editorial Signature */}
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-[12px] font-semibold tracking-[0.01em] text-[#7A5D00]">
            {formatNowEyebrow()}
          </p>
          <h1 className="mt-1 font-display text-[32px] font-normal leading-[1.1] tracking-[-0.02em] text-[#1B1D1A] sm:text-[38px]">
            {getGreetingPrefix()}, <em className="italic">{firstName}.</em>
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/products"
            className="inline-flex h-[38px] items-center gap-1.5 rounded-[10px] border border-[#DEDBD0] bg-white px-4 text-[13px] font-semibold text-[#1B1D1A] shadow-[0_1px_2px_rgba(27,29,26,0.04)] transition-colors hover:border-[#C4C1B6] hover:bg-[#FAF8F3]"
          >
            <Plus className="h-3.5 w-3.5" /> Add product
          </Link>
          <Link
            to="/editor/$tab"
            params={{ tab: 'pages' }}
            className="inline-flex h-[38px] items-center gap-1.5 rounded-[10px] bg-[#FFBC11] px-4 text-[13px] font-semibold text-[#1B1D1A] shadow-[0_1px_2px_rgba(27,29,26,0.08)] transition-colors hover:bg-[#E6A800]"
          >
            Open editor
          </Link>
        </div>
      </header>

      {/* Main 2-Column Asymmetric Reference Layout */}
      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_316px]">
        {/* Left Main Workspace */}
        <div className="min-w-0 space-y-5">
          {/* Dark Teal Focal "Do this next" Banner */}
          <section className="flex flex-col items-start justify-between gap-5 rounded-[18px] bg-[#053B45] px-6 py-7 text-white sm:flex-row sm:items-center sm:px-8 sm:py-8">
            <div className="space-y-2.5">
              <span className="inline-flex items-center rounded-full bg-white/12 px-3 py-1 text-[11.5px] font-medium text-[#E6EFF0]">
                Do this next
              </span>
              <h2 className="font-display text-[30px] font-normal leading-[1.12] tracking-[-0.02em] text-white sm:text-[34px]">
                {hasProduct ? 'Share your store link' : 'Add your first product'}
              </h2>
              <p className="text-[13.5px] text-[#BDD6DA]">
                A quick step to get your store ready for customers.
              </p>
            </div>

            {hasProduct ? (
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex h-[40px] shrink-0 cursor-pointer items-center justify-center rounded-[10px] bg-[#FFBC11] px-5 text-[13.5px] font-semibold text-[#1B1D1A] transition-colors hover:bg-[#E6A800]"
              >
                {copied ? 'Copied!' : 'Start'}
              </button>
            ) : (
              <Link
                to="/products"
                className="inline-flex h-[40px] shrink-0 items-center justify-center rounded-[10px] bg-[#FFBC11] px-5 text-[13.5px] font-semibold text-[#1B1D1A] transition-colors hover:bg-[#E6A800]"
              >
                Start
              </Link>
            )}
          </section>

          {/* Horizontal "Set up your store" Checklist Strip */}
          {!setupDismissed && (
            <section className="rounded-[14px] border border-[#DEDBD0] bg-white p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-[14.5px] font-semibold text-[#1B1D1A]">Set up your store</h2>
                  <p className="mt-0.5 text-[12px] text-[#646660]">{completedSteps} of 3 steps</p>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={handleCopyUrl}
                    className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#DEDBD0] bg-white px-3 text-[12px] font-medium text-[#1B1D1A] transition-colors hover:bg-[#FAF8F3]"
                  >
                    {copied ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-[#5A9A20]" /> Copied
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5 text-[#4D4F4A]" /> Copy store link
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSetupDismissed(true)}
                    className="cursor-pointer text-[12px] font-medium text-[#064652] hover:underline"
                  >
                    Dismiss
                  </button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <Link
                  to="/products"
                  className={
                    hasProduct
                      ? 'inline-flex items-center gap-1.5 rounded-full bg-[#E3ECEA] px-3 py-1.5 text-[12px] font-medium text-[#064652]'
                      : 'inline-flex items-center gap-1.5 rounded-full bg-[#EAE8DF] px-3 py-1.5 text-[12px] font-medium text-[#3D3F3A] hover:bg-[#DEDBD0]'
                  }
                >
                  {hasProduct ? (
                    <Check className="h-3.5 w-3.5 text-[#064652]" />
                  ) : (
                    <span className="font-semibold text-[#646660]">1</span>
                  )}
                  Add your first product
                </Link>

                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className={
                    copied
                      ? 'inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#E3ECEA] px-3 py-1.5 text-[12px] font-medium text-[#064652]'
                      : 'inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-[#EAE8DF] px-3 py-1.5 text-[12px] font-medium text-[#3D3F3A] hover:bg-[#DEDBD0]'
                  }
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#064652]" />
                  ) : (
                    <span className="font-semibold text-[#646660]">2</span>
                  )}
                  Share your store link
                </button>

                <Link
                  to="/orders"
                  className={
                    hasOrder
                      ? 'inline-flex items-center gap-1.5 rounded-full bg-[#E3ECEA] px-3 py-1.5 text-[12px] font-medium text-[#064652]'
                      : 'inline-flex items-center gap-1.5 rounded-full bg-[#EAE8DF] px-3 py-1.5 text-[12px] font-medium text-[#3D3F3A] hover:bg-[#DEDBD0]'
                  }
                >
                  {hasOrder ? (
                    <Check className="h-3.5 w-3.5 text-[#064652]" />
                  ) : (
                    <span className="font-semibold text-[#646660]">3</span>
                  )}
                  Get your first order
                </Link>
              </div>
            </section>
          )}

          {/* 4 Individual Crisp White KPI Cards */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <Link
              to="/analytics"
              className="rounded-[14px] border border-[#DEDBD0] bg-white p-4 transition-colors hover:border-[#C4C1B6] sm:p-5"
            >
              <p className="text-[12px] font-medium text-[#646660]">Collected · total</p>
              <p className="mt-2.5 font-mono text-[26px] font-medium leading-none tracking-[-0.02em] text-[#1B1D1A] tabular-nums">
                {kpis.grossSalesMinor === 0 ? '—' : formatAdminMoney(kpis.grossSalesMinor)}
              </p>
              <p className="mt-2 text-[11.5px] text-[#646660]">
                {kpis.grossSalesMinor === 0 ? 'No sales yet' : 'Store revenue'}
              </p>
            </Link>

            <Link
              to="/orders"
              className="rounded-[14px] border border-[#DEDBD0] bg-white p-4 transition-colors hover:border-[#C4C1B6] sm:p-5"
            >
              <p className="text-[12px] font-medium text-[#646660]">Orders · total</p>
              <p className="mt-2.5 font-mono text-[26px] font-medium leading-none tracking-[-0.02em] text-[#1B1D1A] tabular-nums">
                {kpis.totalOrders}
              </p>
              <p className="mt-2 text-[11.5px] text-[#646660]">All checkouts</p>
            </Link>

            <Link
              to="/products"
              className="rounded-[14px] border border-[#DEDBD0] bg-white p-4 transition-colors hover:border-[#C4C1B6] sm:p-5"
            >
              <p className="text-[12px] font-medium text-[#646660]">Active products</p>
              <p className="mt-2.5 font-mono text-[26px] font-medium leading-none tracking-[-0.02em] text-[#1B1D1A] tabular-nums">
                {kpis.activeProducts}
              </p>
              <p className="mt-2 text-[11.5px] text-[#646660]">
                {kpis.lowStockCount > 0 ? `${kpis.lowStockCount} low stock` : 'Catalog live'}
              </p>
            </Link>

            <Link
              to="/customers"
              className="rounded-[14px] border border-[#DEDBD0] bg-white p-4 transition-colors hover:border-[#C4C1B6] sm:p-5"
            >
              <p className="text-[12px] font-medium text-[#646660]">Customers</p>
              <p className="mt-2.5 font-mono text-[26px] font-medium leading-none tracking-[-0.02em] text-[#1B1D1A] tabular-nums">
                {kpis.totalCustomers}
              </p>
              <p className="mt-2 text-[11.5px] text-[#646660]">Unique buyers</p>
            </Link>
          </div>

          {/* Recent Orders / Next Actions Card */}
          <section className="overflow-hidden rounded-[14px] border border-[#DEDBD0] bg-white">
            <div className="flex items-center justify-between border-b border-[#EAE8DF] px-5 py-3.5">
              <h2 className="text-[15px] font-semibold text-[#1B1D1A]">Recent orders</h2>
              <Link
                to="/orders"
                className="text-[12.5px] font-semibold text-[#064652] hover:underline"
              >
                View all
              </Link>
            </div>

            {recentOrders.length === 0 ? (
              <div className="flex items-center gap-3.5 px-5 py-7 text-[13px] text-[#646660]">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] bg-[#F6F4EE] text-[#646660]">
                  <ShoppingBag className="h-4 w-4" />
                </span>
                <div>
                  <p className="font-medium text-[#1B1D1A]">No orders yet</p>
                  <p className="text-[12px] text-[#646660]">
                    Orders placed on your storefront will appear here in real time.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="divide-y divide-[#EAE8DF]">
                {recentOrders.map((ord) => (
                  <li
                    key={ord.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAF8F3]"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-[13px] font-semibold text-[#1B1D1A]">
                        {ord.orderNumber}
                      </span>
                      <span className="ml-2.5 text-[12px] text-[#646660]">{ord.customerEmail}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge tone={ord.status === 'FULFILLED' ? 'success' : 'warning'}>
                        {ord.status}
                      </Badge>
                      <span className="text-[13.5px] font-semibold text-[#1B1D1A] tabular-nums">
                        {formatAdminMoney(ord.totalMinor, ord.currency)}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right Summary Rail (Exact Reference Cards) */}
        <div className="space-y-4">
          {/* Store Domain & Plan Usage Card */}
          <section className="rounded-[16px] border border-[#DEDBD0] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                className="flex min-w-0 items-center gap-1.5 text-[15px] font-semibold text-[#1B1D1A] hover:text-[#064652]"
              >
                <span className="truncate">{store.domain.replace(/^https?:\/\//, '')}</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#646660]" />
              </a>
              <span className="shrink-0 rounded-full bg-[#E3ECEA] px-2.5 py-0.5 text-[11px] font-semibold text-[#064652]">
                Active
              </span>
            </div>

            <div className="mt-5 flex items-center gap-4">
              <div className="relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[4px] border-[#EAE8DF]">
                <span
                  aria-hidden="true"
                  className="absolute inset-[-4px] rounded-full border-[4px] border-[#5A9A20] border-l-transparent border-b-transparent rotate-45"
                />
                <div className="text-center leading-none">
                  <div className="text-[14px] font-semibold text-[#1B1D1A] tabular-nums">100%</div>
                  <div className="mt-0.5 text-[9px] text-[#646660]">online</div>
                </div>
              </div>
              <div>
                <p className="text-[11.5px] text-[#646660]">Storefront status</p>
                <p className="text-[14.5px] font-semibold text-[#1B1D1A]">Published &amp; live</p>
              </div>
            </div>

            <div className="mt-5 space-y-3 border-t border-[#EAE8DF] pt-4 text-[12.5px]">
              <div className="flex items-center justify-between">
                <span className="text-[#646660]">Plan</span>
                <span className="font-semibold text-[#1B1D1A]">
                  {formatPlanLabel(store.planCode)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-[#646660]">SSL certificate</span>
                <span className="inline-flex items-center gap-1.5 font-medium text-[#2C4F0C]">
                  <span className="h-2 w-2 rounded-full bg-[#5A9A20]" /> Active
                </span>
              </div>

              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-[#646660]">Orders this month</span>
                  <span className="font-mono text-[12px] text-[#1B1D1A] tabular-nums">
                    {kpis.totalOrders} / {planLimitOrders}
                  </span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-[#EAE8DF]">
                  <div
                    className="h-full rounded-full bg-[#064652]"
                    style={{ width: `${Math.max(orderPct, kpis.totalOrders > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* Store Details Card */}
          <section className="rounded-[16px] border border-[#DEDBD0] bg-white p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[15.5px] font-semibold text-[#1B1D1A]">Store details</h2>
              <Link
                to="/settings"
                className="text-[12.5px] font-semibold text-[#064652] hover:underline"
              >
                Edit
              </Link>
            </div>

            <div className="mt-4 space-y-2.5 text-[12.5px]">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#646660]">Signed in as</span>
                <span className="truncate font-medium text-[#1B1D1A]">
                  {userEmail || store.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#646660]">Role</span>
                <span className="font-medium text-[#1B1D1A]">Store Owner</span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#646660]">Store</span>
                <span className="truncate font-medium text-[#1B1D1A]">{store.name}</span>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
