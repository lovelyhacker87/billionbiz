import { Card } from '@billionbiz/ui';
import { useQuery } from '@tanstack/react-query';
import { BarChart3 } from 'lucide-react';
import { adminApi, formatAdminMoney } from '../../lib/adminApi';

export function AnalyticsPage() {
  const { data } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: adminApi.getOverview,
    retry: false,
  });
  const m = data?.metrics ?? {
    totalRevenueMinor: 0,
    ordersCount: 0,
    avgOrderMinor: 0,
    customersCount: 0,
    activeProductsCount: 0,
  };
  const currency = data?.store.currency ?? 'INR';

  const cards = [
    { label: 'Gross Sales', value: formatAdminMoney(m.totalRevenueMinor, currency) },
    { label: 'Total Orders', value: String(m.ordersCount) },
    { label: 'Average Order Value', value: formatAdminMoney(m.avgOrderMinor, currency) },
    { label: 'Active Catalog', value: `${m.activeProductsCount} products` },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
          Analytics
        </h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Real-time revenue, order velocity, and customer metrics scoped strictly to your store.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <Card key={c.label}>
            <div className="text-[13px] font-medium text-[var(--bb-text-secondary)]">{c.label}</div>
            <div className="mt-2.5 text-[26px] font-semibold tracking-tight text-[var(--bb-text-primary)]">
              {c.value}
            </div>
          </Card>
        ))}
      </div>

      <Card className="border-dashed py-16 text-center">
        <BarChart3
          className="mx-auto mb-2.5 h-8 w-8 text-[var(--bb-text-tertiary)]"
          strokeWidth={1.8}
        />
        <p className="text-[15px] font-semibold text-[var(--bb-text-primary)]">
          Time-series revenue chart
        </p>
        <p className="mt-1 text-[13px] text-[var(--bb-text-secondary)]">
          Populate orders to unlock daily sales, funnel conversion, and cohort analytics.
        </p>
      </Card>
    </div>
  );
}
