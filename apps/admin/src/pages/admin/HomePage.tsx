import { Badge, Button, Card } from '@billionbiz/ui';
import { Link } from '@tanstack/react-router';
import { ExternalLink, Paintbrush, ShoppingBag, Users } from 'lucide-react';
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

  return (
    <div className="space-y-6">
      {/* Dark Teal Editorial Feature Banner */}
      <div className="flex flex-wrap items-center justify-between gap-6 rounded-[18px] bg-[var(--bb-surface-dark)] px-7 py-6 text-white">
        <div className="flex items-center gap-5">
          <BubuMascot3D
            interactive={false}
            className="hidden h-24 w-24 shrink-0 sm:block"
            alt="BillionBiz mascot Bubu"
          />
          <div className="space-y-1.5">
            <div className="text-[12px] font-semibold uppercase tracking-wider text-[var(--bb-accent)]">
              Live Storefront
            </div>
            <h1 className="font-display text-[34px] leading-[1.15] text-white">
              Welcome back, {store.name}
            </h1>
            <p className="text-[14px] text-white/75">
              Your isolated storefront is running at <span className="font-mono">{liveUrl}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3">
          <a
            href={liveUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center gap-2 rounded-[10px] border border-white/25 px-4 text-[14px] font-semibold text-white hover:bg-white/10"
          >
            View live store <ExternalLink className="h-4 w-4" />
          </a>
          <Link to="/editor">
            <Button>
              <Paintbrush className="h-4 w-4" /> Open Visual Editor
            </Button>
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="text-[12px] font-semibold uppercase text-[var(--bb-text-secondary)]">
            Gross Sales
          </div>
          <div className="mt-2 font-display text-[32px] leading-none">
            {formatAdminMoney(kpis.grossSalesMinor)}
          </div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-[12px] font-semibold uppercase text-[var(--bb-text-secondary)]">
            <span>Orders</span>
            <ShoppingBag className="h-4 w-4" />
          </div>
          <div className="mt-2 font-display text-[32px] leading-none">{kpis.totalOrders}</div>
        </Card>
        <Card className="p-5">
          <div className="text-[12px] font-semibold uppercase text-[var(--bb-text-secondary)]">
            Active Products
          </div>
          <div className="mt-2 font-display text-[32px] leading-none">{kpis.activeProducts}</div>
        </Card>
        <Card className="p-5">
          <div className="flex items-center justify-between text-[12px] font-semibold uppercase text-[var(--bb-text-secondary)]">
            <span>Customers</span>
            <Users className="h-4 w-4" />
          </div>
          <div className="mt-2 font-display text-[32px] leading-none">{kpis.totalCustomers}</div>
        </Card>
      </div>

      {/* Recent Orders */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between border-b border-[var(--bb-border-subtle)] px-6 py-4">
          <h2 className="text-[16px] font-semibold">Recent Orders</h2>
          <Link to="/orders" className="text-xs font-semibold text-[var(--bb-primary-muted)]">
            View all →
          </Link>
        </div>
        {recentOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--bb-text-secondary)]">
            No orders yet. Share your storefront link to receive your first order!
          </div>
        ) : (
          <ul className="divide-y divide-[var(--bb-border-subtle)]">
            {recentOrders.map((ord) => (
              <li key={ord.id} className="flex items-center justify-between px-6 py-3.5 text-sm">
                <div>
                  <span className="font-semibold">{ord.orderNumber}</span>
                  <span className="ml-2 text-xs text-[var(--bb-text-tertiary)]">
                    {ord.customerEmail}
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <Badge tone={ord.status === 'FULFILLED' ? 'success' : 'warning'}>
                    {ord.status}
                  </Badge>
                  <span className="font-semibold">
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
