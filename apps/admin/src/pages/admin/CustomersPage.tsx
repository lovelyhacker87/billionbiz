import { Card } from '@billionbiz/ui';
import { Loader2, Users } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { AdminEmptyState, AdminPageHeader } from '../../components/admin/AdminPrimitives';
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
      <AdminPageHeader
        title="Customers"
        description="Buyers scoped strictly to this store with order count and lifetime spend."
      />

      <Card className="overflow-hidden rounded-[16px] border-[#DEDBD0] bg-white shadow-none">
        {loading ? (
          <div className="flex items-center gap-2 p-8 text-[13.5px] text-[#646660]">
            <Loader2 className="h-4 w-4 animate-spin text-[#064652]" /> Loading customers…
          </div>
        ) : customers.length === 0 ? (
          <AdminEmptyState
            icon={Users}
            title="No customers yet"
            description="Shoppers appear automatically after their first storefront checkout."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr>
                  <th className="px-5 py-3">Customer</th>
                  <th className="px-5 py-3">Email</th>
                  <th className="px-5 py-3">Orders</th>
                  <th className="px-5 py-3 text-right">Total spent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE8DF]">
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td className="px-5 py-3.5 font-medium text-[#1B1D1A]">
                      {c.fullName || 'Guest Buyer'}
                    </td>
                    <td className="px-5 py-3.5 text-[13px] text-[#646660]">{c.email}</td>
                    <td className="px-5 py-3.5 tabular-nums text-[#1B1D1A]">{c.orderCount}</td>
                    <td className="px-5 py-3.5 text-right font-semibold tabular-nums text-[#1B1D1A]">
                      {formatAdminMoney(c.totalSpentMinor)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
