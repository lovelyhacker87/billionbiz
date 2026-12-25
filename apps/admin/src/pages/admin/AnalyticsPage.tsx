import { Card } from '@billionbiz/ui';
import { BarChart3 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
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
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
            Analytics
          </h1>
          <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
            Revenue, conversion funnel, AOV, and refund metrics scoped strictly to your store.
          </p>
        </div>
        <select
          value={days}
          onChange={(e) => setDays(Number(e.target.value))}
          className="h-10 rounded-[10px] border border-[var(--bb-border-default)] bg-white px-3 text-sm"
        >
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
          <option value={90}>Last 90 days</option>
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cards.map((c) => (
          <Card key={c.label} className="p-5">
            <div className="text-[12px] font-medium text-[var(--bb-text-secondary)]">{c.label}</div>
            <div className="mt-2 text-[22px] font-semibold tracking-tight text-[var(--bb-text-primary)]">
              {c.value}
            </div>
          </Card>
        ))}
      </div>

      <Card className="space-y-4 p-6">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[var(--bb-primary)]" />
          <h2 className="text-[16px] font-semibold">Conversion Funnel</h2>
        </div>
        <div className="space-y-3">
          {funnelSteps.map((step) => (
            <div key={step.label} className="space-y-1">
              <div className="flex justify-between text-xs font-medium">
                <span>{step.label}</span>
                <span>{step.count.toLocaleString()}</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-[var(--bb-surface-muted)]">
                <div
                  className="h-full rounded-full bg-[var(--bb-primary)] transition-all"
                  style={{ width: `${Math.round((step.count / maxFunnel) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
