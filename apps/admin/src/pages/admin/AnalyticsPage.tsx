import { Card } from '@billionbiz/ui';
import { BarChart3 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { AdminPageHeader, AdminStatCard } from '../../components/admin/AdminPrimitives';
import { API_BASE_URL } from '../../lib/authClient';

interface AnalyticsPayload {
  days: number;
  kpis: {
    revenueMinor: number;
    totalOrders: number;
    aovMinor: number;
    refundedMinor: number;
    refundRatePct: number;
    conversionRatePct: number;
  };
  funnel: {
    pageViews: number;
    viewProduct: number;
    addToCart: number;
    beginCheckout: number;
    ordersPaid: number;
  };
}

function fmtMoney(minor: number, currency = 'INR') {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

export function AnalyticsPage() {
  const { store } = useActiveStore();
  const [days, setDays] = useState(30);
  const [data, setData] = useState<AnalyticsPayload | null>(null);

  useEffect(() => {
    if (!store?.id) return;
    fetch(`${API_BASE_URL}/v1/stores/${store.id}/analytics?days=${days}`, {
      credentials: 'include',
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: AnalyticsPayload | null) => {
        if (d) setData(d);
      })
      .catch(() => {});
  }, [store?.id, days]);

  const k = data?.kpis ?? {
    revenueMinor: 0,
    totalOrders: 0,
    aovMinor: 0,
    refundedMinor: 0,
    refundRatePct: 0,
    conversionRatePct: 0,
  };
  const f = data?.funnel ?? {
    pageViews: 0,
    viewProduct: 0,
    addToCart: 0,
    beginCheckout: 0,
    ordersPaid: 0,
  };

  const cards = [
    { label: 'Revenue', value: fmtMoney(k.revenueMinor) },
    { label: 'Orders', value: String(k.totalOrders) },
    { label: 'Average Order Value', value: fmtMoney(k.aovMinor) },
    { label: 'Conversion Rate', value: `${k.conversionRatePct}%` },
    { label: 'Refund Rate', value: `${k.refundRatePct}%` },
  ];

  const funnelSteps = [
    { label: 'Page Views', count: f.pageViews },
    { label: 'Product Views', count: f.viewProduct },
    { label: 'Add to Cart', count: f.addToCart },
    { label: 'Begin Checkout', count: f.beginCheckout },
    { label: 'Orders Paid', count: f.ordersPaid },
  ];
  const maxFunnel = Math.max(1, ...funnelSteps.map((s) => s.count));

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Analytics"
        description="Revenue, conversion funnel, average order value, and refund metrics for your store."
        actions={
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            aria-label="Date range"
            className="h-10 rounded-[10px] border border-[#DEDBD0] bg-white px-3.5 text-[13px] font-medium text-[#1B1D1A]"
          >
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
            <option value={90}>Last 90 days</option>
          </select>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <AdminStatCard key={c.label} label={c.label} value={c.value} />
        ))}
      </div>

      <Card className="space-y-5 rounded-[16px] border-[#DEDBD0] bg-white p-6 shadow-none">
        <div className="flex items-center justify-between gap-2 border-b border-[#EAE8DF] pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[#E6EFF0] text-[#064652]">
              <BarChart3 className="h-4 w-4" />
            </span>
            <h2 className="text-[15px] font-semibold text-[#1B1D1A]">Conversion funnel</h2>
          </div>
          <span className="text-[12px] text-[#646660]">Last {days} days</span>
        </div>
        <div className="space-y-4">
          {funnelSteps.map((step) => {
            const pct = Math.round((step.count / maxFunnel) * 100);
            return (
              <div key={step.label} className="space-y-1.5">
                <div className="flex justify-between text-[13px]">
                  <span className="font-medium text-[#1B1D1A]">{step.label}</span>
                  <span className="font-mono text-[12.5px] text-[#646660] tabular-nums">
                    {step.count.toLocaleString()}
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-[#EAE8DF]">
                  <div
                    className="h-full rounded-full bg-[#064652] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>
    </div>
  );
}
