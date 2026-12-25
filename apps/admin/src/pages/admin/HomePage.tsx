import { Badge, Button, Card, FeatureBanner } from '@billionbiz/ui';
import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import {
  ArrowRight,
  ArrowUpRight,
  Blocks,
  CheckCircle2,
  Circle,
  ExternalLink,
  Inbox,
  Package,
  Plus,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import { adminApi, formatAdminMoney } from '../../lib/adminApi';

export function HomePage({ storeSlug, storeName }: { storeSlug: string; storeName: string }) {
  const { data } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: adminApi.getOverview,
    retry: false,
  });

  const m = data?.metrics ?? {
    totalRevenueMinor: 0,
    ordersCount: 0,
    activeOrdersCount: 0,
    productsCount: 0,
    activeProductsCount: 0,
    customersCount: 0,
    avgOrderMinor: 0,
    connectedPluginsCount: 0,
  };
  const currency = data?.store.currency ?? 'INR';
  const liveStoreUrl = `http://localhost:3001/?store=${encodeURIComponent(storeSlug)}`;

  const todayLabel = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  const kpis = [
    {
      label: 'Total sales',
      value: formatAdminMoney(m.totalRevenueMinor, currency),
      meta:
        m.ordersCount > 0 ? `Avg ${formatAdminMoney(m.avgOrderMinor, currency)}` : 'No sales yet',
      icon: TrendingUp,
    },
    {
      label: 'Orders',
      value: String(m.ordersCount),
      meta: `${m.activeOrdersCount} awaiting fulfillment`,
      icon: Inbox,
    },
    {
      label: 'Active products',
      value: String(m.activeProductsCount),
      meta: `${m.productsCount} total in catalog`,
      icon: Package,
    },
    {
      label: 'Customers',
      value: String(m.customersCount),
      meta: `${m.connectedPluginsCount} active plugins`,
      icon: Users,
    },
  ];

  const setupSteps = [
    {
      title: 'Add your first product',
      desc: 'Upload title, pricing, stock qty, and images.',
      done: m.productsCount > 0,
      cta: 'Add product',
      to: '/products',
    },
    {
      title: 'Connect Razorpay & Shiprocket',
      desc: 'Stored per store with AES-256-GCM encryption.',
      done: m.connectedPluginsCount > 0,
      cta: 'Configure vault',
      to: '/plugins',
    },
    {
      title: 'Customize your header, footer & theme',
      desc: 'Live preview against your real storefront project.',
      done: false,
      cta: 'Open /editor',
      to: '/editor/pages',
    },
  ];

  const completedCount = setupSteps.filter((s) => s.done).length;
  const pct = Math.round((completedCount / setupSteps.length) * 100);

  return (
    <div className="space-y-6">
      {/* Editorial Greeting Bar */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--bb-border-subtle)] pb-5">
        <div>
          <p className="text-[12px] font-medium text-[var(--bb-text-secondary)]">{todayLabel}</p>
          <h1 className="font-display mt-0.5 text-[32px] leading-[1.15] text-[var(--bb-text-primary)] sm:text-[38px]">
            Welcome back, {storeName}
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <a href={liveStoreUrl} target="_blank" rel="noreferrer">
            <Button variant="secondary" size="sm">
              View store <ExternalLink className="h-3.5 w-3.5" strokeWidth={1.8} />
            </Button>
          </a>
          <Link to="/products">
            <Button variant="primary" size="sm">
              <Plus className="h-4 w-4" strokeWidth={2} /> Add product
            </Button>
          </Link>
        </div>
      </div>

      {/* Balanced 4-Column KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = kpi.icon;
          return (
            <Card key={kpi.label} className="p-5 hover:border-[var(--bb-border-strong)]">
              <div className="flex items-center justify-between">
                <span className="text-[13px] font-medium text-[var(--bb-text-secondary)]">
                  {kpi.label}
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-[9px] bg-[var(--bb-surface-muted)] text-[var(--bb-primary)]">
                  <Icon className="h-4 w-4" strokeWidth={1.8} />
                </span>
              </div>
              <div className="mt-3 text-[26px] font-semibold tracking-tight tabular-nums text-[var(--bb-text-primary)]">
                {kpi.value}
              </div>
              <div className="mt-1 text-[12px] text-[var(--bb-text-tertiary)]">{kpi.meta}</div>
            </Card>
          );
        })}
      </div>

      {/* Main 12-Col Workspace Split */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Left: Shopify-grade Setup Guide + Recent Orders */}
        <div className="space-y-5 lg:col-span-7">
          <Card className="p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-[16px] font-semibold text-[var(--bb-text-primary)]">
                  Setup guide
                </h2>
                <p className="mt-0.5 text-[13px] text-[var(--bb-text-secondary)]">
                  Complete these steps to start accepting real orders.
                </p>
              </div>
              <Badge tone="success">
                {completedCount} of {setupSteps.length} complete
              </Badge>
            </div>

            <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--bb-surface-muted)]">
              <div
                className="h-full rounded-full bg-[var(--bb-olive)] transition-all duration-300"
                style={{ width: `${Math.max(pct, 8)}%` }}
              />
            </div>

            <ul className="mt-5 divide-y divide-[var(--bb-border-subtle)]">
              {setupSteps.map((step) => (
                <li
                  key={step.title}
                  className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-start gap-3">
                    {step.done ? (
                      <CheckCircle2
                        className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[var(--bb-success)]"
                        strokeWidth={2}
                      />
                    ) : (
                      <Circle
                        className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[var(--bb-border-strong)]"
                        strokeWidth={1.8}
                      />
                    )}
                    <div>
                      <div className="text-[14px] font-semibold text-[var(--bb-text-primary)]">
                        {step.title}
                      </div>
                      <div className="text-[12.5px] text-[var(--bb-text-secondary)]">
                        {step.desc}
                      </div>
                    </div>
                  </div>
                  <Link to={step.to}>
                    <Button variant={step.done ? 'tertiary' : 'secondary'} size="sm">
                      {step.cta}
                    </Button>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-[var(--bb-border-subtle)] px-6 py-4">
              <h2 className="text-[16px] font-semibold text-[var(--bb-text-primary)]">
                Recent orders
              </h2>
              <Link
                to="/orders"
                className="inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--bb-text-link)] hover:underline"
              >
                View all <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.8} />
              </Link>
            </div>

            {!data?.recentOrders.length ? (
              <div className="px-6 py-12 text-center">
                <Inbox
                  className="mx-auto mb-2 h-6 w-6 text-[var(--bb-text-tertiary)]"
                  strokeWidth={1.8}
                />
                <p className="text-[14px] font-medium text-[var(--bb-text-primary)]">
                  Your orders will appear here
                </p>
                <p className="mt-1 text-[13px] text-[var(--bb-text-secondary)]">
                  Share your storefront link once your first product is live.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-[13.5px]">
                  <thead className="border-b border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] text-[12px] font-semibold text-[var(--bb-text-secondary)]">
                    <tr>
                      <th className="px-5 py-3">Order</th>
                      <th className="px-5 py-3">Customer</th>
                      <th className="px-5 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--bb-border-subtle)]">
                    {data.recentOrders.map((o) => (
                      <tr key={o.id} className="transition-colors hover:bg-[var(--bb-bg)]">
                        <td className="px-5 py-3 font-mono text-[12.5px] font-semibold text-[var(--bb-text-primary)]">
                          {o.orderNumber}
                        </td>
                        <td className="px-5 py-3 text-[var(--bb-text-secondary)]">
                          {o.customerEmail}
                        </td>
                        <td className="px-5 py-3">
                          <Badge
                            tone={
                              o.status === 'FULFILLED' || o.status === 'CONFIRMED'
                                ? 'success'
                                : 'warning'
                            }
                          >
                            {o.status}
                          </Badge>
                        </td>
                        <td className="px-5 py-3 text-right font-semibold tabular-nums text-[var(--bb-text-primary)]">
                          {formatAdminMoney(o.totalMinor, o.currency)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        {/* Right: Signature Dark Teal Studio Card + Plugin Vault Health */}
        <div className="space-y-5 lg:col-span-5">
          <FeatureBanner className="space-y-4 p-6">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-[var(--bb-accent)]">
              <Sparkles className="h-3 w-3" strokeWidth={1.8} /> Live Store Studio
            </span>
            <h2 className="font-display text-[28px] leading-[1.18] text-white">
              Craft your storefront in real time
            </h2>
            <p className="text-[13.5px] leading-[1.55] text-white/75">
              Edit your header, footer, product detail layout, brand identity, and design tokens —
              previewing your live storefront project directly inside{' '}
              <code className="font-mono text-[12px]">/editor</code>.
            </p>
            <Link to="/editor/$tab" params={{ tab: 'pages' }} className="inline-block pt-1">
              <Button variant="primary" size="md">
                Open /editor <ArrowRight className="h-4 w-4" strokeWidth={1.8} />
              </Button>
            </Link>
          </FeatureBanner>

          <Card className="p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--bb-primary-soft)] text-[var(--bb-primary)]">
                  <Blocks className="h-5 w-5" strokeWidth={1.8} />
                </span>
                <div>
                  <h3 className="text-[15px] font-semibold text-[var(--bb-text-primary)]">
                    Encrypted plugin vault
                  </h3>
                  <p className="text-[12px] text-[var(--bb-text-secondary)]">
                    Isolated per store · AES-256-GCM
                  </p>
                </div>
              </div>
              <Badge tone={m.connectedPluginsCount > 0 ? 'success' : 'info'}>
                {m.connectedPluginsCount} active
              </Badge>
            </div>
            <p className="text-[13px] leading-[1.5] text-[var(--bb-text-secondary)]">
              Connect your own Razorpay, Shiprocket, Stripe, Meta Pixel &amp; GA4 credentials
              securely. Nothing is shared across stores or placed in `.env`.
            </p>
            <Link to="/plugins" className="block">
              <Button variant="secondary" size="sm" className="w-full">
                Manage plugins &amp; keys
              </Button>
            </Link>
          </Card>
        </div>
      </div>
    </div>
  );
}
