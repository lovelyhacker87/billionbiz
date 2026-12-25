import { Badge, Button, Card } from '@billionbiz/ui';
import { Link } from '@tanstack/react-router';
import {
  Banknote,
  BarChart3,
  CreditCard,
  Loader2,
  Lock,
  MessageSquare,
  Search,
  Settings2,
  ShieldCheck,
  Truck,
  Webhook,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useActiveStore } from '../../App';
import { adminV1Api } from '../../lib/adminV1Api';

export type PluginCategory = 'all' | 'payments' | 'shipping' | 'messaging' | 'marketing';

export interface PluginCatalogItem {
  key: 'razorpay' | 'stripe' | 'cod' | 'shiprocket' | 'whatsapp' | 'webhooks' | 'pixels';
  name: string;
  tagline: string;
  description: string;
  category: Exclude<PluginCategory, 'all'>;
  icon: typeof CreditCard;
  accentBg: string;
  accentText: string;
}

export const PLUGIN_CATALOG: PluginCatalogItem[] = [
  {
    key: 'razorpay',
    name: 'Razorpay',
    tagline: 'UPI, Cards, Netbanking & Wallets',
    description:
      'Accept instant online payments directly into your own Razorpay account with automated webhooks and refunds.',
    category: 'payments',
    icon: CreditCard,
    accentBg: 'bg-[#e8f1ff]',
    accentText: 'text-[#1d4ed8]',
  },
  {
    key: 'stripe',
    name: 'Stripe',
    tagline: 'Global Cards & Digital Wallets',
    description:
      'Sell internationally in 135+ currencies using your store’s own Stripe Checkout credentials and webhooks.',
    category: 'payments',
    icon: ShieldCheck,
    accentBg: 'bg-[#ede9fe]',
    accentText: 'text-[#5b21b6]',
  },
  {
    key: 'cod',
    name: 'Cash on Delivery (COD)',
    tagline: 'Pay on Delivery + RTO Shield',
    description:
      'Offer COD checkout with optional 6-digit OTP verification and automatic repeat-cancellation flagging.',
    category: 'payments',
    icon: Banknote,
    accentBg: 'bg-[#eaf3e9]',
    accentText: 'text-[#2f7d45]',
  },
  {
    key: 'shiprocket',
    name: 'Shiprocket',
    tagline: 'Courier Rates, AWB & Live Tracking',
    description:
      'Connect your own Shiprocket account for live pincode ETA checks, 1-click shipment creation, and tracking sync.',
    category: 'shipping',
    icon: Truck,
    accentBg: 'bg-[#fff5da]',
    accentText: 'text-[#a36c08]',
  },
  {
    key: 'whatsapp',
    name: 'WhatsApp Cloud API',
    tagline: 'Order & Cart Alerts on WhatsApp',
    description:
      'Send order confirmations, shipping updates, and abandoned-cart reminders through Meta’s WhatsApp Cloud API.',
    category: 'messaging',
    icon: MessageSquare,
    accentBg: 'bg-[#e7f8ee]',
    accentText: 'text-[#15803d]',
  },
  {
    key: 'webhooks',
    name: 'Custom Webhooks',
    tagline: 'Real-Time Signed Event Streams',
    description:
      'Deliver HMAC-signed order and fulfillment events to your ERP, CRM, Zapier, or custom backend.',
    category: 'messaging',
    icon: Webhook,
    accentBg: 'bg-[#e8f1f1]',
    accentText: 'text-[#064653]',
  },
  {
    key: 'pixels',
    name: 'Marketing Pixels',
    tagline: 'Meta Pixel, GA4 & Google Tag Manager',
    description:
      'Automatically inject sanitized tracking scripts across your live storefront to measure conversions and ROAS.',
    category: 'marketing',
    icon: BarChart3,
    accentBg: 'bg-[#fbecea]',
    accentText: 'text-[#c7473d]',
  },
];

const CATEGORIES: Array<{ id: PluginCategory; label: string }> = [
  { id: 'all', label: 'All Plugins' },
  { id: 'payments', label: 'Payments' },
  { id: 'shipping', label: 'Shipping' },
  { id: 'messaging', label: 'Messaging' },
  { id: 'marketing', label: 'Marketing' },
];

export function PluginsPage() {
  const { store } = useActiveStore();
  const storeId = store?.id ?? '';
  const [category, setCategory] = useState<PluginCategory>('all');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);

  const [providers, setProviders] = useState<
    Array<{
      providerKey: string;
      environment: string;
      status: string;
      accountIdentifier: string;
    }>
  >([]);
  const [channels, setChannels] = useState<
    Array<{ channel: string; enabled: boolean; accountLabel: string }>
  >([]);
  const [pixels, setPixels] = useState<{
    metaPixelId: string;
    ga4MeasurementId: string;
    gtmContainerId: string;
  }>({ metaPixelId: '', ga4MeasurementId: '', gtmContainerId: '' });

  const load = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const [pRes, cRes, cfgRes] = await Promise.all([
        adminV1Api.listPlugins(storeId),
        adminV1Api.listNotificationChannels(storeId),
        adminV1Api.getStoreConfig(storeId),
      ]);
      setProviders(pRes.providers);
      setChannels(cRes.channels);
      setPixels(cfgRes.trackingPixelsJson);
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const getStatus = (key: PluginCatalogItem['key']) => {
    if (key === 'razorpay' || key === 'stripe' || key === 'shiprocket' || key === 'cod') {
      const matches = providers.filter((p) => p.providerKey === key);
      if (matches.length === 0) {
        if (key === 'cod') {
          return {
            installed: true,
            label: 'Enabled (Default)',
            tone: 'success' as const,
            meta: 'Active on checkout',
          };
        }
        return { installed: false, label: 'Not Installed', tone: 'neutral' as const, meta: '' };
      }
      const active = matches.find((m) => m.status === 'ACTIVE') ?? matches[0]!;
      return {
        installed: true,
        label: active.status === 'ACTIVE' ? `Installed · ${active.environment}` : 'Paused',
        tone: active.status === 'ACTIVE' ? ('success' as const) : ('warning' as const),
        meta: active.accountIdentifier,
      };
    }
    if (key === 'whatsapp' || key === 'webhooks') {
      const chName = key === 'whatsapp' ? 'whatsapp_cloud' : 'custom_webhook';
      const found = channels.find((c) => c.channel === chName);
      if (!found) {
        return { installed: false, label: 'Not Installed', tone: 'neutral' as const, meta: '' };
      }
      return {
        installed: true,
        label: found.enabled ? 'Installed · Active' : 'Paused',
        tone: found.enabled ? ('success' as const) : ('warning' as const),
        meta: found.accountLabel,
      };
    }
    const configuredCount = [
      pixels.metaPixelId,
      pixels.ga4MeasurementId,
      pixels.gtmContainerId,
    ].filter((v) => v?.trim()).length;
    return configuredCount > 0
      ? {
          installed: true,
          label: `${configuredCount} Pixel${configuredCount === 1 ? '' : 's'} Active`,
          tone: 'success' as const,
          meta: [
            pixels.metaPixelId && 'Meta',
            pixels.ga4MeasurementId && 'GA4',
            pixels.gtmContainerId && 'GTM',
          ]
            .filter(Boolean)
            .join(', '),
        }
      : { installed: false, label: 'Not Configured', tone: 'neutral' as const, meta: '' };
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PLUGIN_CATALOG.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.tagline.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  const installedCount = PLUGIN_CATALOG.filter((item) => getStatus(item.key).installed).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] leading-[1.2]">Plugins &amp; Integrations</h1>
          <p className="mt-1 max-w-2xl text-[14px] text-[var(--bb-text-secondary)]">
            Install and configure <strong>your store&apos;s own</strong> payment gateways, courier
            accounts, messaging apps, and pixels. Every credential is encrypted in an isolated
            AES-256-GCM vault bound to this store — never stored in platform <code>.env</code>{' '}
            files.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[var(--bb-border-default)] bg-white px-3.5 py-1.5 text-xs font-semibold text-[var(--bb-primary)]">
          <Lock className="h-3.5 w-3.5" />
          {installedCount} of {PLUGIN_CATALOG.length} active on this store
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`h-9 rounded-[10px] border px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-[var(--bb-primary)] bg-[var(--bb-primary)] text-white'
                    : 'border-[var(--bb-border-default)] bg-white text-[var(--bb-text-primary)] hover:bg-[var(--bb-surface-muted)]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bb-text-tertiary)]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search plugins…"
            className="h-9 w-full rounded-[10px] border border-[var(--bb-border-default)] bg-white pl-9 pr-3 text-xs"
          />
        </div>
      </div>

      {/* Plugin Cards Grid */}
      {loading ? (
        <Card className="flex items-center gap-2 p-8 text-sm text-[var(--bb-text-secondary)]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading store plugins…
        </Card>
      ) : filtered.length === 0 ? (
        <Card className="p-10 text-center text-sm text-[var(--bb-text-secondary)]">
          No plugins match “{query}”.
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((item) => {
            const Icon = item.icon;
            const st = getStatus(item.key);
            return (
              <Card
                key={item.key}
                className="flex flex-col justify-between gap-5 p-6 transition-shadow hover:shadow-[var(--bb-shadow-md)]"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span
                      className={`flex h-11 w-11 items-center justify-center rounded-[12px] ${item.accentBg} ${item.accentText}`}
                    >
                      <Icon className="h-5 w-5" strokeWidth={1.8} />
                    </span>
                    <Badge tone={st.tone}>{st.label}</Badge>
                  </div>
                  <div>
                    <h2 className="text-[17px] font-semibold text-[var(--bb-text-primary)]">
                      {item.name}
                    </h2>
                    <p className="text-xs font-medium text-[var(--bb-text-tertiary)]">
                      {item.tagline}
                    </p>
                  </div>
                  <p className="text-[13px] leading-relaxed text-[var(--bb-text-secondary)]">
                    {item.description}
                  </p>
                  {st.meta && (
                    <div className="truncate rounded-lg border border-[var(--bb-border-subtle)] bg-[var(--bb-surface-muted)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--bb-text-secondary)]">
                      {st.meta}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between border-t border-[var(--bb-border-subtle)] pt-4">
                  <span className="text-[11px] font-semibold uppercase tracking-wide text-[var(--bb-text-tertiary)]">
                    {item.category}
                  </span>
                  <Link to="/plugins/$pluginKey" params={{ pluginKey: item.key }}>
                    <Button size="sm" variant={st.installed ? 'secondary' : 'primary'}>
                      <Settings2 className="h-3.5 w-3.5" />
                      {st.installed ? 'Configure' : 'Install & Configure'}
                    </Button>
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
