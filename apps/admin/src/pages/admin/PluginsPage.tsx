import { Badge, Button, Card } from '@billionbiz/ui';
import { Lock, ShieldCheck } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { adminV1Api } from '../../lib/adminV1Api';

interface ProviderRow {
  id: string;
  providerKey: string;
  environment: string;
  status: string;
  accountIdentifier: string;
}

export function PluginsPage() {
  const { store } = useActiveStore();
  const storeId = store?.id ?? '';
  const [providers, setProviders] = useState<ProviderRow[]>([]);
  const [providerKey, setProviderKey] = useState<'razorpay' | 'stripe' | 'shiprocket'>('razorpay');
  const [environment, setEnvironment] = useState<'TEST' | 'LIVE'>('TEST');
  const [field1, setField1] = useState('');
  const [field2, setField2] = useState('');
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!storeId) return;
    const res = await adminV1Api.listPlugins(storeId);
    setProviders(res.providers);
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    if (!storeId || !field1 || !field2) return;
    const credentials: Record<string, string> =
      providerKey === 'razorpay'
        ? { keyId: field1, keySecret: field2 }
        : providerKey === 'stripe'
          ? { publishableKey: field1, secretKey: field2 }
          : { email: field1, password: field2 };

    await adminV1Api.savePlugin(storeId, { providerKey, environment, credentials });
    setField1('');
    setField2('');
    setSavedMsg(`${providerKey} (${environment}) encrypted with AES-256-GCM & saved.`);
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2]">
          Store Payments &amp; Shipping Plugins
        </h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Connect <strong>this store&apos;s own</strong> Razorpay, Stripe, or Shiprocket keys.
          Encrypted with AES-256-GCM bound to this store&apos;s tenant ID — strictly separate from
          BillionBiz platform billing and never stored in <code>.env</code>.
        </p>
      </div>

      {savedMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <ShieldCheck className="h-4 w-4" /> {savedMsg}
        </div>
      )}

      <Card className="p-6">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <select
              value={providerKey}
              onChange={(e) =>
                setProviderKey(e.target.value as 'razorpay' | 'stripe' | 'shiprocket')
              }
              className="h-11 rounded-[10px] border border-[var(--bb-border-default)] bg-white px-3 text-sm"
            >
              <option value="razorpay">Merchant Razorpay</option>
              <option value="stripe">Merchant Stripe</option>
              <option value="shiprocket">Shiprocket Shipping</option>
            </select>
            <select
              value={environment}
              onChange={(e) => setEnvironment(e.target.value as 'TEST' | 'LIVE')}
              className="h-11 rounded-[10px] border border-[var(--bb-border-default)] bg-white px-3 text-sm"
            >
              <option value="TEST">TEST mode</option>
              <option value="LIVE">LIVE mode</option>
            </select>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <input
              required
              value={field1}
              onChange={(e) => setField1(e.target.value)}
              placeholder={
                providerKey === 'razorpay'
                  ? 'Merchant Key ID (rzp_...)'
                  : providerKey === 'stripe'
                    ? 'Publishable Key (pk_...)'
                    : 'Shiprocket API Email'
              }
              className="h-11 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
            />
            <input
              required
              type="password"
              value={field2}
              onChange={(e) => setField2(e.target.value)}
              placeholder={
                providerKey === 'razorpay'
                  ? 'Merchant Key Secret'
                  : providerKey === 'stripe'
                    ? 'Secret Key (sk_...)'
                    : 'Shiprocket API Password'
              }
              className="h-11 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
            />
          </div>
          <Button type="submit">
            <Lock className="h-4 w-4" /> Encrypt &amp; save credentials
          </Button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        <div className="border-b border-[var(--bb-border-subtle)] bg-[var(--bb-surface-muted)] px-5 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--bb-text-secondary)]">
          Connected Providers (Masked Identifiers Only)
        </div>
        {providers.length === 0 ? (
          <div className="p-6 text-sm text-[var(--bb-text-secondary)]">
            No custom payment/shipping providers saved yet. Cash on Delivery (COD) is active by
            default.
          </div>
        ) : (
          <ul className="divide-y divide-[var(--bb-border-subtle)]">
            {providers.map((p) => (
              <li key={p.id} className="flex items-center justify-between px-5 py-4">
                <div>
                  <div className="font-semibold capitalize">{p.providerKey}</div>
                  <div className="font-mono text-xs text-[var(--bb-text-tertiary)]">
                    {p.accountIdentifier}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone="info">{p.environment}</Badge>
                  <Badge tone="success">{p.status}</Badge>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
