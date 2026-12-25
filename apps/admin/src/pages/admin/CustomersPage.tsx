import { Card } from '@billionbiz/ui';
import { Loader2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { adminV1Api, formatAdminMoney } from '../../lib/adminV1Api';

interface CustomerRow {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  orderCount: number;
  totalSpentMinor: number;
  createdAt: string;
}

export function CustomersPage() {
  const { store } = useActiveStore();
  const storeId = store?.id ?? '';
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!storeId) return;
    adminV1Api
      .listCustomers(storeId)
      .then((res) => setCustomers(res.customers))
      .finally(() => setLoading(false));
  }, [storeId]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2]">Customers</h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Buyers strictly scoped to this store with order count and lifetime spend.
        </p>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 p-6 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading customers…
          </div>
        ) : customers.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--bb-text-secondary)]">
            No customers yet. Shoppers appear automatically after checkout.
          </div>
        ) : (
          <table className="w-full text-left text-[14px]">
            <thead className="bg-[var(--bb-surface-muted)] text-[12px] font-semibold text-[var(--bb-text-secondary)]">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Orders</th>
                <th className="px-4 py-3 text-right">Total Spent</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--bb-border-subtle)]">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="px-4 py-3 font-medium">{c.fullName || 'Guest Buyer'}</td>
                  <td className="px-4 py-3 text-[13px] text-[var(--bb-text-secondary)]">
                    {c.email}
                  </td>
                  <td className="px-4 py-3">{c.orderCount}</td>
                  <td className="px-4 py-3 text-right font-semibold">
                    {formatAdminMoney(c.totalSpentMinor)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Card>
    </div>
  );
}
