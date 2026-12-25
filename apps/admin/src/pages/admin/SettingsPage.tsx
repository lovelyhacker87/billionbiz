import { Badge, Button, Card, Input, Select } from '@billionbiz/ui';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, Globe } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { adminApi } from '../../lib/adminApi';

export function SettingsPage({
  store,
}: {
  store: { name: string; slug: string; domain: string; planCode: string };
}) {
  const [name, setName] = useState(store.name);
  const [currency, setCurrency] = useState('INR');
  const [saved, setSaved] = useState(false);

  const mutation = useMutation({
    mutationFn: adminApi.updateSettings,
    onSuccess: () => {
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    mutation.mutate({ name: name.trim(), currency });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
          Settings
        </h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Store details, domain status, and billing plan.
        </p>
      </div>

      <Card className="max-w-2xl">
        <form onSubmit={handleSubmit} className="space-y-4">
          <h2 className="text-[18px] font-semibold text-[var(--bb-text-primary)]">Store Profile</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-store-name"
                className="text-[13px] font-medium text-[var(--bb-text-primary)]"
              >
                Store name
              </label>
              <Input
                id="settings-store-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="settings-currency"
                className="text-[13px] font-medium text-[var(--bb-text-primary)]"
              >
                Default currency
              </label>
              <Select
                id="settings-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <Button type="submit" variant="primary" size="md" disabled={mutation.isPending}>
              Save Changes
            </Button>
            {saved && (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--bb-success)]">
                <CheckCircle2 className="h-4 w-4" strokeWidth={1.8} /> Saved
              </span>
            )}
          </div>
        </form>
      </Card>

      <Card className="max-w-2xl space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="inline-flex items-center gap-2 text-[18px] font-semibold text-[var(--bb-text-primary)]">
            <Globe className="h-4 w-4 text-[var(--bb-primary)]" strokeWidth={1.8} /> Domain &amp;
            SSL
          </h2>
          <Badge tone="success">Active</Badge>
        </div>
        <div className="rounded-[10px] border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] px-3.5 py-2.5 font-mono text-[13px] text-[var(--bb-text-primary)]">
          {store.domain}
        </div>
        <p className="text-[13px] text-[var(--bb-text-secondary)]">
          Current BillionBiz plan: <strong>{store.planCode}</strong>. Custom domains with Cloudflare
          for SaaS TLS attach directly to this store ID.
        </p>
      </Card>
    </div>
  );
}
