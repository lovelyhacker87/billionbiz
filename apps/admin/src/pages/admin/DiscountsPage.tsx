import { Badge, Button, Card } from '@billionbiz/ui';
import { Loader2, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { adminV1Api, formatAdminMoney } from '../../lib/adminV1Api';

interface DiscountRow {
  id: string;
  code: string;
  type: 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING';
  value: number;
  minSubtotalMinor: number;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
}

export function DiscountsPage() {
  const { store } = useActiveStore();
  const storeId = store?.id ?? '';
  const [discounts, setDiscounts] = useState<DiscountRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [code, setCode] = useState('');
  const [type, setType] = useState<'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING'>('PERCENTAGE');
  const [value, setValue] = useState('10');

  const load = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const res = await adminV1Api.listDiscounts(storeId);
      setDiscounts(res.discounts);
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!storeId || !code.trim()) return;
    await adminV1Api.createDiscount(storeId, {
      code: code.trim().toUpperCase(),
      type,
      value: type === 'FIXED' ? Math.round(Number(value || 0) * 100) : Number(value || 0),
    });
    setCode('');
    await load();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2]">Discounts</h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Promo codes validated atomically at storefront cart & checkout.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleCreate} className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <input
            required
            placeholder="Code (e.g. SAVE10)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="h-11 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm uppercase"
          />
          <select
            value={type}
            onChange={(e) => setType(e.target.value as 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING')}
            className="h-11 rounded-[10px] border border-[var(--bb-border-default)] bg-white px-3 text-sm"
          >
            <option value="PERCENTAGE">Percentage (%)</option>
            <option value="FIXED">Fixed Amount</option>
            <option value="FREE_SHIPPING">Free Shipping</option>
          </select>
          <input
            type="number"
            min={0}
            disabled={type === 'FREE_SHIPPING'}
            value={type === 'FREE_SHIPPING' ? '0' : value}
            onChange={(e) => setValue(e.target.value)}
            placeholder="Value"
            className="h-11 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
          />
          <Button type="submit">
            <Plus className="h-4 w-4" /> Create code
          </Button>
        </form>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 p-6 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading discounts…
          </div>
        ) : (
          <ul className="divide-y divide-[var(--bb-border-subtle)]">
            {discounts.map((d) => (
              <li key={d.id} className="flex items-center justify-between px-5 py-4">
                <div className="flex items-center gap-3">
                  <span className="font-mono text-sm font-bold">{d.code}</span>
                  <Badge tone={d.isActive ? 'success' : 'neutral'}>
                    {d.type === 'PERCENTAGE'
                      ? `${d.value}% off`
                      : d.type === 'FIXED'
                        ? `${formatAdminMoney(d.value)} off`
                        : 'Free shipping'}
                  </Badge>
                  <span className="text-xs text-[var(--bb-text-tertiary)]">
                    Used {d.usedCount} time{d.usedCount === 1 ? '' : 's'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={async () => {
                    await adminV1Api.deleteDiscount(storeId, d.id);
                    await load();
                  }}
                  className="rounded-md p-1.5 text-[var(--bb-danger)] hover:bg-[var(--bb-danger-bg)]"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
