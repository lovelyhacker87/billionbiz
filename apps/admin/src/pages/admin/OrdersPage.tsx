import { Badge, Button, Card, cn } from '@billionbiz/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Inbox } from 'lucide-react';
import { useState } from 'react';
import { type AdminOrder, adminApi, formatAdminMoney } from '../../lib/adminApi';

const STATUS_TABS: Array<'ALL' | AdminOrder['status']> = [
  'ALL',
  'PENDING',
  'CONFIRMED',
  'FULFILLED',
  'CANCELLED',
];

function orderTone(status: AdminOrder['status']) {
  if (status === 'FULFILLED' || status === 'CONFIRMED') return 'success' as const;
  if (status === 'PENDING') return 'warning' as const;
  if (status === 'CANCELLED' || status === 'REFUNDED') return 'danger' as const;
  return 'info' as const;
}

export function OrdersPage() {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'ALL' | AdminOrder['status']>('ALL');
  const [selected, setSelected] = useState<AdminOrder | null>(null);

  const { data } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: adminApi.getOrders,
    retry: false,
  });

  const updateStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: AdminOrder['status'] }) =>
      adminApi.updateOrderStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-orders'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
      setSelected(null);
    },
  });

  const orders = (data?.orders ?? []).filter((o) => tab === 'ALL' || o.status === tab);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
          Orders
        </h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Track, confirm, fulfill, and manage customer orders across your store.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {STATUS_TABS.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTab(t)}
            className={cn(
              'h-9 rounded-[10px] border px-3.5 text-[13px] font-medium transition-colors duration-150 cursor-pointer',
              tab === t
                ? 'border-[var(--bb-primary)] bg-[var(--bb-primary)] text-white'
                : 'border-[var(--bb-border-default)] bg-[var(--bb-surface)] text-[var(--bb-text-secondary)] hover:bg-[var(--bb-surface-muted)] hover:text-[var(--bb-text-primary)]',
            )}
          >
            {t}
          </button>
        ))}
      </div>

      <Card className="overflow-hidden p-0">
        {orders.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Inbox
              className="mx-auto mb-2.5 h-7 w-7 text-[var(--bb-text-tertiary)]"
              strokeWidth={1.8}
            />
            <p className="text-[14px] font-semibold text-[var(--bb-text-primary)]">
              No orders in this view
            </p>
            <p className="mt-1 text-[13px] text-[var(--bb-text-secondary)]">
              Orders placed on your live storefront will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[14px]">
              <thead className="border-b border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] text-[12px] font-semibold text-[var(--bb-text-secondary)]">
                <tr>
                  <th className="px-4 py-3.5">Order</th>
                  <th className="px-4 py-3.5">Customer</th>
                  <th className="px-4 py-3.5">Payment</th>
                  <th className="px-4 py-3.5">Fulfillment</th>
                  <th className="px-4 py-3.5 text-right">Total</th>
                  <th className="px-4 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bb-border-subtle)]">
                {orders.map((o) => (
                  <tr key={o.id} className="h-[54px] transition-colors hover:bg-[var(--bb-bg)]">
                    <td className="px-4 py-3.5 font-mono text-[13px] font-semibold text-[var(--bb-text-primary)]">
                      {o.orderNumber}
                    </td>
                    <td className="px-4 py-3.5 text-[14px] text-[var(--bb-text-secondary)]">
                      {o.customerEmail}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={o.paymentStatus === 'PAID' ? 'success' : 'warning'}>
                        {o.paymentStatus}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={orderTone(o.status)}>{o.status}</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-right font-semibold text-[var(--bb-text-primary)]">
                      {formatAdminMoney(o.totalMinor, o.currency)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Button variant="secondary" size="sm" onClick={() => setSelected(o)}>
                        Manage
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {selected && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03313a]/45 p-4">
          <div className="w-full max-w-lg space-y-4 rounded-[18px] border border-[var(--bb-border-default)] bg-[var(--bb-surface)] p-6 shadow-[var(--bb-shadow-lg)]">
            <div className="flex items-center justify-between">
              <h2 className="font-mono text-[18px] font-semibold text-[var(--bb-text-primary)]">
                {selected.orderNumber}
              </h2>
              <Badge tone={orderTone(selected.status)}>{selected.status}</Badge>
            </div>
            <div className="space-y-1 text-[14px] text-[var(--bb-text-secondary)]">
              <div>Customer: {selected.customerEmail}</div>
              <div>Total: {formatAdminMoney(selected.totalMinor, selected.currency)}</div>
            </div>
            <div className="flex flex-wrap gap-2 border-t border-[var(--bb-border-subtle)] pt-4">
              {(['CONFIRMED', 'FULFILLED', 'CANCELLED', 'REFUNDED'] as const).map((status) => (
                <Button
                  key={status}
                  variant={
                    status === 'FULFILLED'
                      ? 'primary'
                      : status === 'CANCELLED'
                        ? 'danger'
                        : 'secondary'
                  }
                  size="sm"
                  onClick={() => updateStatus.mutate({ id: selected.id, status })}
                >
                  Mark {status}
                </Button>
              ))}
              <Button
                variant="tertiary"
                size="sm"
                onClick={() => setSelected(null)}
                className="ml-auto"
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
