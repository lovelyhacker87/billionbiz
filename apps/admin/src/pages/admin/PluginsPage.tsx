import { Badge, Button, Card, Input, cn } from '@billionbiz/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BarChart, CheckCircle2, CreditCard, Lock, ShieldCheck, Truck, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { adminApi } from '../../lib/adminApi';

interface PluginDef {
  key: string;
  name: string;
  category: string;
  description: string;
  icon: typeof CreditCard;
  fields: Array<{ name: string; label: string; placeholder: string; secret?: boolean }>;
}

const PLUGIN_CATALOG: PluginDef[] = [
  {
    key: 'razorpay',
    name: 'Razorpay',
    category: 'Payments & UPI',
    description: 'Accept UPI, cards, netbanking & wallets directly into your own Razorpay account.',
    icon: CreditCard,
    fields: [
      { name: 'keyId', label: 'Key ID', placeholder: 'rzp_test_...' },
      { name: 'keySecret', label: 'Key Secret', placeholder: '••••••••', secret: true },
      {
        name: 'webhookSecret',
        label: 'Webhook Secret (optional)',
        placeholder: 'whsec_...',
        secret: true,
      },
    ],
  },
  {
    key: 'shiprocket',
    name: 'Shiprocket',
    category: 'Shipping & AWB',
    description: 'Connect your merchant Shiprocket account for automated shipping & tracking.',
    icon: Truck,
    fields: [
      { name: 'email', label: 'API User Email', placeholder: 'shipping@yourstore.com' },
      { name: 'password', label: 'API User Password', placeholder: '••••••••', secret: true },
    ],
  },
  {
    key: 'stripe',
    name: 'Stripe',
    category: 'Global Payments',
    description: 'Accept international cards in 135+ currencies using your own Stripe keys.',
    icon: CreditCard,
    fields: [
      { name: 'publishableKey', label: 'Publishable Key', placeholder: 'pk_test_...' },
      { name: 'secretKey', label: 'Secret Key', placeholder: 'sk_test_...', secret: true },
    ],
  },
  {
    key: 'meta_pixel',
    name: 'Meta Pixel',
    category: 'Marketing',
    description: 'Track storefront views, add-to-cart, and purchase conversions.',
    icon: BarChart,
    fields: [{ name: 'pixelId', label: 'Pixel ID', placeholder: '123456789012345' }],
  },
  {
    key: 'google_analytics',
    name: 'Google Analytics 4',
    category: 'Analytics',
    description: 'Stream real-time storefront e-commerce events to your GA4 property.',
    icon: BarChart,
    fields: [{ name: 'measurementId', label: 'Measurement ID', placeholder: 'G-XXXXXXXXXX' }],
  },
];

export function PluginsPage() {
  const qc = useQueryClient();
  const [env, setEnv] = useState<'TEST' | 'LIVE'>('TEST');
  const [activePlugin, setActivePlugin] = useState<PluginDef | null>(null);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [feedback, setFeedback] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['admin-plugins'],
    queryFn: adminApi.getPlugins,
    retry: false,
  });

  const saveMutation = useMutation({
    mutationFn: ({ key, credentials }: { key: string; credentials: Record<string, string> }) =>
      adminApi.savePlugin(key, { environment: env, credentials }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-plugins'] });
      setFeedback('Saved securely with AES-256-GCM encryption. Click Verify to confirm.');
      setActivePlugin(null);
      setFormValues({});
    },
  });

  const testMutation = useMutation({
    mutationFn: (key: string) => adminApi.testPlugin(key, env),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-plugins'] });
      setFeedback('Connection verified and marked ACTIVE.');
    },
    onError: (err) => setFeedback(err instanceof Error ? err.message : 'Verification failed.'),
  });

  const disconnectMutation = useMutation({
    mutationFn: (key: string) => adminApi.disconnectPlugin(key, env),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-plugins'] });
      setFeedback('Credentials revoked and wiped from the vault.');
    },
  });

  const connections = data?.connections ?? [];

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!activePlugin) return;
    const cleaned: Record<string, string> = {};
    for (const f of activePlugin.fields) {
      if (formValues[f.name]?.trim()) cleaned[f.name] = formValues[f.name]!.trim();
    }
    saveMutation.mutate({ key: activePlugin.key, credentials: cleaned });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
            Plugins &amp; Encrypted Vault
          </h1>
          <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
            Every store keeps its own Razorpay, Shiprocket &amp; plugin keys encrypted with
            AES-256-GCM + tenant-bound AAD — never in{' '}
            <code className="font-mono text-[12px]">.env</code>.
          </p>
        </div>

        <div className="inline-flex rounded-[10px] border border-[var(--bb-border-default)] bg-[var(--bb-surface)] p-1">
          {(['TEST', 'LIVE'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setEnv(mode)}
              className={cn(
                'rounded-[8px] px-3.5 py-1.5 text-[13px] font-semibold transition-colors cursor-pointer',
                env === mode
                  ? 'bg-[var(--bb-primary)] text-white'
                  : 'text-[var(--bb-text-secondary)] hover:text-[var(--bb-text-primary)]',
              )}
            >
              {mode} Mode
            </button>
          ))}
        </div>
      </div>

      {feedback && (
        <div className="flex items-center justify-between rounded-[12px] border border-[var(--bb-success)]/25 bg-[var(--bb-success-bg)] px-4 py-3 text-[13px] font-medium text-[var(--bb-success)]">
          <span className="inline-flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" strokeWidth={1.8} /> {feedback}
          </span>
          <button type="button" onClick={() => setFeedback(null)} className="cursor-pointer">
            <X className="h-4 w-4" strokeWidth={1.8} />
          </button>
        </div>
      )}

      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {PLUGIN_CATALOG.map((plugin) => {
          const Icon = plugin.icon;
          const conn = connections.find(
            (c) => c.providerKey === plugin.key && c.environment === env,
          );
          const connected = conn && conn.status !== 'DISCONNECTED';

          return (
            <Card key={plugin.key} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="flex h-10 w-10 items-center justify-center rounded-[10px] bg-[var(--bb-primary-soft)] text-[var(--bb-primary)]">
                    <Icon className="h-5 w-5" strokeWidth={1.8} />
                  </span>
                  {conn?.status === 'ACTIVE' ? (
                    <Badge tone="success">
                      <CheckCircle2 className="h-3 w-3" strokeWidth={1.8} /> Active
                    </Badge>
                  ) : connected ? (
                    <Badge tone="warning">{conn.status}</Badge>
                  ) : (
                    <Badge tone="neutral">Not connected</Badge>
                  )}
                </div>

                <h3 className="mt-4 text-[16px] font-semibold text-[var(--bb-text-primary)]">
                  {plugin.name}
                </h3>
                <p className="text-[12px] font-medium text-[var(--bb-text-link)]">
                  {plugin.category}
                </p>
                <p className="mt-2 text-[13px] leading-[1.5] text-[var(--bb-text-secondary)]">
                  {plugin.description}
                </p>

                {connected && conn.accountIdentifier && (
                  <div className="mt-3 flex items-center gap-2 rounded-[10px] border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] px-3 py-2 font-mono text-[12px] text-[var(--bb-text-primary)]">
                    <Lock className="h-3.5 w-3.5 text-[var(--bb-success)]" strokeWidth={1.8} />
                    <span className="truncate">{conn.accountIdentifier}</span>
                  </div>
                )}
              </div>

              <div className="mt-5 flex flex-wrap gap-2 border-t border-[var(--bb-border-subtle)] pt-4">
                <Button
                  variant={connected ? 'secondary' : 'primary'}
                  size="sm"
                  onClick={() => {
                    setFormValues({});
                    setActivePlugin(plugin);
                  }}
                >
                  {connected ? 'Update Keys' : 'Connect'}
                </Button>
                {connected && (
                  <>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => testMutation.mutate(plugin.key)}
                    >
                      Verify
                    </Button>
                    <Button
                      variant="tertiary"
                      size="sm"
                      onClick={() => disconnectMutation.mutate(plugin.key)}
                      className="text-[var(--bb-danger)] hover:bg-[var(--bb-danger-bg)]"
                    >
                      Disconnect
                    </Button>
                  </>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      {activePlugin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03313a]/45 p-4">
          <form
            onSubmit={handleSave}
            className="w-full max-w-md space-y-4 rounded-[18px] border border-[var(--bb-border-default)] bg-[var(--bb-surface)] p-6 shadow-[var(--bb-shadow-lg)]"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-[22px] text-[var(--bb-text-primary)]">
                  Configure {activePlugin.name} ({env})
                </h2>
                <p className="text-[12px] text-[var(--bb-text-secondary)]">
                  Encrypted at rest using AES-256-GCM bound to your store ID.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActivePlugin(null)}
                className="rounded-[8px] p-1 text-[var(--bb-text-tertiary)] hover:bg-[var(--bb-surface-muted)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.8} />
              </button>
            </div>

            <div className="space-y-4">
              {activePlugin.fields.map((f) => (
                <div key={f.name} className="space-y-1.5">
                  <label
                    htmlFor={`plugin-field-${f.name}`}
                    className="text-[13px] font-medium text-[var(--bb-text-primary)]"
                  >
                    {f.label}
                  </label>
                  <Input
                    id={`plugin-field-${f.name}`}
                    required={!f.label.includes('optional')}
                    type={f.secret ? 'password' : 'text'}
                    placeholder={f.placeholder}
                    value={formValues[f.name] ?? ''}
                    onChange={(e) =>
                      setFormValues((prev) => ({ ...prev, [f.name]: e.target.value }))
                    }
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2.5 border-t border-[var(--bb-border-subtle)] pt-4">
              <Button variant="tertiary" onClick={() => setActivePlugin(null)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={saveMutation.isPending}>
                <Lock className="h-3.5 w-3.5" strokeWidth={1.8} /> Encrypt &amp; Save
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
