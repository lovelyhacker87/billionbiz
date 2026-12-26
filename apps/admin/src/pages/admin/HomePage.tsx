import { Badge, Card } from '@billionbiz/ui';
import { Link } from '@tanstack/react-router';
import {
  ArrowUpRight,
  Blocks,
  ExternalLink,
  Inbox,
  IndianRupee,
  Package,
  Paintbrush,
  Plus,
  ShoppingBag,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ActiveStoreInfo } from '../../App';
import { BubuMascot3D } from '../../components/brand/BubuMascot3D';
import { type V1Order, adminV1Api, formatAdminMoney } from '../../lib/adminV1Api';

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

  const kpiCards = [
    {
      label: 'Gross sales',
      value: formatAdminMoney(kpis.grossSalesMinor),
      icon: IndianRupee,
      to: '/analytics' as const,
      hint: 'Lifetime revenue',
    },
    {
      label: 'Orders',
      value: String(kpis.totalOrders),
      icon: ShoppingBag,
      to: '/orders' as const,
      hint: 'All storefront orders',
    },
    {
      label: 'Active products',
      value: String(kpis.activeProducts),
      icon: Package,
      to: '/products' as const,
      hint: kpis.lowStockCount > 0 ? `${kpis.lowStockCount} low stock` : 'Healthy stock',
    },
    {
      label: 'Customers',
      value: String(kpis.totalCustomers),
      icon: Users,
      to: '/customers' as const,
      hint: 'Unique buyers',
    },
  ];

  const quickActions = [
    { label: 'Add product', desc: 'Upload media & pricing', to: '/products' as const, icon: Plus },
    {
      label: 'Manage orders',
      desc: 'Fulfill or issue refunds',
      to: '/orders' as const,
      icon: Inbox,
    },
    {
      label: 'Install plugins',
      desc: 'Razorpay, Shiprocket & more',
      to: '/plugins' as const,
      icon: Blocks,
    },
    {
      label: 'Edit storefront',
      desc: 'Customize pages & theme',
      to: '/editor/$tab' as const,
      params: { tab: 'pages' },
      icon: Paintbrush,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Editorial Deep-Teal Welcome Hero */}
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-[22px] bg-[linear-gradient(125deg,#053b45_0%,#033139_52%,#03282e_100%)] px-6 py-6 text-white shadow-[0_22px_42px_-18px_rgba(3,40,46,0.46),inset_0_1px_0_rgba(255,255,255,0.1)] sm:px-8 sm:py-7">
        <div className="flex items-center gap-5">
          <BubuMascot3D
            interactive={false}
            className="hidden h-24 w-24 shrink-0 sm:block"
            alt="BillionBiz mascot Bubu"
          />
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#FFBC11]">
              <span className="h-1.5 w-1.5 rounded-full bg-[#7ED321]" aria-hidden />
              Live storefront
            </div>
            <h1 className="font-display text-[30px] leading-[1.12] text-white sm:text-[36px]">
              Welcome back, {store.name}
            </h1>
            <p className="text-[13.5px] text-[#C8DCDE]">
              Serving live at{' '}
              <a
                href={liveUrl}
                target="_blank"
                rel="noreferrer"
                className="font-mono text-[12.5px] text-white underline decoration-white/35 underline-offset-4 hover:decoration-[#FFBC11]"
              >
                {liveUrl}
              </a>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <a
            href={liveUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-[42px] items-center gap-2 rounded-[10px] border border-white/22 bg-white/10 px-4 text-[13.5px] font-semibold text-white transition-colors hover:bg-white/18"
          >
            View store <ExternalLink className="h-4 w-4" />
          </a>
          <Link
            to="/editor/$tab"
            params={{ tab: 'pages' }}
            className="inline-flex h-[42px] items-center gap-2 rounded-[10px] bg-[#FFBC11] px-4 text-[13.5px] font-semibold text-[#3A2A00] shadow-[0_6px_18px_-6px_rgba(255,188,17,0.5)] transition-colors hover:bg-[#FFC938]"
          >
            <Paintbrush className="h-4 w-4" /> Open Editor
          </Link>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpiCards.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              to={item.to}
              className="group block rounded-[16px] border border-[#DEDBD0] bg-white p-5 transition-all hover:border-[#B9B6AA] hover:shadow-[0_10px_24px_-14px_rgba(3,40,46,0.16)]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[#646660]">{item.label}</span>
                <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[#E6EFF0] text-[#064652] transition-colors group-hover:bg-[#064652] group-hover:text-white">
                  <Icon className="h-4 w-4" />
                </span>
              </div>
              <div className="mt-3 font-display text-[34px] font-medium leading-none tracking-[-0.02em] text-[#1B1D1A] tabular-nums">
                {item.value}
              </div>
              <p className="mt-2 flex items-center justify-between text-[12px] text-[#646660]">
                <span>{item.hint}</span>
                <ArrowUpRight className="h-3.5 w-3.5 opacity-0 transition-opacity group-hover:opacity-100" />
              </p>
            </Link>
          );
        })}
      </div>

      {/* Quick Actions Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {quickActions.map((action) => {
          const Icon = action.icon;
          if (action.params) {
            return (
              <Link
                key={action.label}
                to={action.to}
                params={action.params}
                className="flex items-center gap-3 rounded-[14px] border border-[#DEDBD0] bg-white px-4 py-3.5 transition-all hover:border-[#064652]/40 hover:bg-[#FAF8F3]"
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F6F4EE] text-[#064652]">
                  <Icon className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[13.5px] font-semibold text-[#1B1D1A]">
                    {action.label}
                  </div>
                  <div className="truncate text-[12px] text-[#646660]">{action.desc}</div>
                </div>
              </Link>
            );
          }

          return (
            <Link
              key={action.label}
              to={action.to}
              className="flex items-center gap-3 rounded-[14px] border border-[#DEDBD0] bg-white px-4 py-3.5 transition-all hover:border-[#064652]/40 hover:bg-[#FAF8F3]"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#F6F4EE] text-[#064652]">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="truncate text-[13.5px] font-semibold text-[#1B1D1A]">
                  {action.label}
                </div>
                <div className="truncate text-[12px] text-[#646660]">{action.desc}</div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Recent Orders */}
      <Card className="overflow-hidden rounded-[16px] border-[#DEDBD0] bg-white shadow-none">
        <div className="flex items-center justify-between border-b border-[#EAE8DF] px-6 py-4">
          <h2 className="text-[15.5px] font-semibold text-[#1B1D1A]">Recent orders</h2>
          <Link to="/orders" className="text-[12.5px] font-semibold text-[#064652] hover:underline">
            View all →
          </Link>
        </div>
        {recentOrders.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-[#F6F4EE] text-[#646660]">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <p className="mt-3 text-[14px] font-medium text-[#1B1D1A]">No orders yet</p>
            <p className="mt-1 text-[13px] text-[#646660]">
              Share your storefront link to receive your first order.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[#EAE8DF]">
            {recentOrders.map((ord) => (
              <li
                key={ord.id}
                className="flex flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-sm transition-colors hover:bg-[#FAF8F3]"
              >
                <div className="min-w-0">
                  <span className="font-mono text-[13px] font-semibold text-[#1B1D1A]">
                    {ord.orderNumber}
                  </span>
                  <span className="ml-2.5 text-[12.5px] text-[#646660]">{ord.customerEmail}</span>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={ord.status === 'FULFILLED' ? 'success' : 'warning'}>
                    {ord.status}
                  </Badge>
                  <span className="font-semibold text-[#1B1D1A] tabular-nums">
                    {formatAdminMoney(ord.totalMinor, ord.currency)}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
