import { Card } from '@billionbiz/ui';
import { useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { adminApi, formatAdminMoney } from '../../lib/adminApi';

export function CustomersPage() {
  const { data } = useQuery({
    queryKey: ['admin-customers'],
    queryFn: adminApi.getCustomers,
    retry: false,
  });
  const customers = data?.customers ?? [];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
          Customers
        </h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          View buyer profiles, order counts, and lifetime spend for your store.
        </p>
      </div>

      <Card className="overflow-hidden p-0">
        {customers.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Users
              className="mx-auto mb-2.5 h-7 w-7 text-[var(--bb-text-tertiary)]"
              strokeWidth={1.8}
            />
            <p className="text-[14px] font-medium text-[var(--bb-text-primary)]">
              No customers yet
            </p>
          </div>
        ) : (
          <table className="w-full text-left text-[14px]">
            <thead className="border-b border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] text-[12px] font-semibold text-[var(--bb-text-secondary)]">
              <tr>
                <th className="px-4 py-3.5">Name</th>
                <th className="px-4 py-3.5">Email</th>
                <th className="px-4 py-3.5 text-right">Orders</th>
                <th className="px-4 py-3.5 text-right">Lifetime Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--bb-border-subtle)]">
              {customers.map((c) => (
                <tr key={c.email} className="h-[54px] transition-colors hover:bg-[var(--bb-bg)]">
                  <td className="px-4 py-3.5 font-medium text-[var(--bb-text-primary)]">
                    {c.name || 'Guest'}
                  </td>
                  <td className="px-4 py-3.5 text-[14px] text-[var(--bb-text-secondary)]">
                    {c.email}
                  </td>
                  <td className="px-4 py-3.5 text-right text-[var(--bb-text-secondary)]">
                    {c.ordersCount}
                  </td>
                  <td className="px-4 py-3.5 text-right font-semibold text-[var(--bb-text-primary)]">
                    {formatAdminMoney(c.spentMinor)}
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
