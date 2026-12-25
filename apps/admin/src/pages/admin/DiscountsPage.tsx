import { Badge, Button, Card, Input, Select } from '@billionbiz/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Percent, Plus, Trash2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { type AdminDiscount, adminApi, formatAdminMoney } from '../../lib/adminApi';

export function DiscountsPage() {
  const qc = useQueryClient();
  const [code, setCode] = useState('');
  const [type, setType] = useState<AdminDiscount['type']>('PERCENTAGE');
  const [value, setValue] = useState('10');

  const { data } = useQuery({
    queryKey: ['admin-discounts'],
    queryFn: adminApi.getDiscounts,
    retry: false,
  });

  const createMutation = useMutation({
    mutationFn: adminApi.createDiscount,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-discounts'] });
      setCode('');
    },
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteDiscount,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-discounts'] }),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      code: code.trim().toUpperCase(),
      type,
      value: type === 'FIXED' ? Number(value) * 100 : type === 'FREE_SHIPPING' ? 0 : Number(value),
      minSubtotalMinor: 0,
      isActive: true,
    });
  };

  const discounts = data?.discounts ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
          Discounts
        </h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Create promo codes and free shipping rules.
        </p>
      </div>

      <Card className="p-5">
        <form onSubmit={handleSubmit} className="grid gap-3 sm:grid-cols-12">
          <Input
            required
            placeholder="CODE (e.g. WELCOME10)"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            className="font-mono uppercase sm:col-span-4"
          />
          <Select
            value={type}
            onChange={(e) => setType(e.target.value as AdminDiscount['type'])}
            className="sm:col-span-3"
          >
            <option value="PERCENTAGE">Percentage off</option>
            <option value="FIXED">Fixed amount (₹)</option>
            <option value="FREE_SHIPPING">Free shipping</option>
          </Select>
          <Input
            type="number"
            min="0"
            disabled={type === 'FREE_SHIPPING'}
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="sm:col-span-3"
          />
          <Button
            type="submit"
            className="h-[42px] sm:col-span-2"
            disabled={createMutation.isPending}
          >
            <Plus className="h-4 w-4" strokeWidth={1.8} /> Add
          </Button>
        </form>
      </Card>

      <Card className="overflow-hidden p-0">
        {discounts.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Percent
              className="mx-auto mb-2.5 h-7 w-7 text-[var(--bb-text-tertiary)]"
              strokeWidth={1.8}
            />
            <p className="text-[14px] font-medium text-[var(--bb-text-primary)]">
              No discount codes yet
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--bb-border-subtle)]">
            {discounts.map((d) => (
              <li
                key={d.id}
                className="flex items-center justify-between px-5 py-4 transition-colors hover:bg-[var(--bb-bg)]"
              >
                <div className="flex items-center gap-3">
                  <span className="rounded-[8px] border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] px-2.5 py-1 font-mono text-[13px] font-semibold text-[var(--bb-text-primary)]">
                    {d.code}
                  </span>
                  <span className="text-[13px] text-[var(--bb-text-secondary)]">
                    {d.type === 'PERCENTAGE'
                      ? `${d.value}% off`
                      : d.type === 'FIXED'
                        ? `${formatAdminMoney(d.value)} off`
                        : 'Free shipping'}
                  </span>
                  <Badge tone={d.isActive ? 'success' : 'neutral'}>
                    {d.isActive ? 'Active' : 'Paused'}
                  </Badge>
                </div>
                <button
                  type="button"
                  onClick={() => deleteMutation.mutate(d.id)}
                  className="rounded-[8px] p-1.5 text-[var(--bb-text-tertiary)] hover:bg-[var(--bb-danger-bg)] hover:text-[var(--bb-danger)] cursor-pointer"
                  aria-label="Delete discount"
                >
                  <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
