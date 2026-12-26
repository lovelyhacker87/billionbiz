import { Badge, Button, Card } from '@billionbiz/ui';
import { Loader2, PackageCheck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { AdminEmptyState, AdminPageHeader } from '../../components/admin/AdminPrimitives';
import { adminV1Api } from '../../lib/adminV1Api';

interface InventoryRow {
  id: string;
  productTitle: string;
  title: string;
  sku: string | null;
  inventoryQty: number;
}

export function InventoryPage() {
  const { store } = useActiveStore();
  const storeId = store?.id ?? '';
  const [items, setItems] = useState<InventoryRow[]>([]);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const res = await adminV1Api.listInventory(storeId);
      setItems(res.items);
      const map: Record<string, string> = {};
      for (const i of res.items) map[i.id] = String(i.inventoryQty);
      setEdits(map);
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Inventory"
        description="Inline stock adjustments persisted to PostgreSQL with automatic audit trail."
      />

      <Card className="overflow-hidden rounded-[16px] border-[#DEDBD0] bg-white shadow-none">
        {loading ? (
          <div className="flex items-center gap-2 p-8 text-[13.5px] text-[#646660]">
            <Loader2 className="h-4 w-4 animate-spin text-[#064652]" /> Loading inventory…
          </div>
        ) : items.length === 0 ? (
          <AdminEmptyState
            icon={PackageCheck}
            title="No tracked variants yet"
            description="Add products with variants to start managing stock quantities here."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13.5px]">
              <thead>
                <tr>
                  <th className="px-5 py-3">Product / Variant</th>
                  <th className="px-5 py-3">SKU</th>
                  <th className="px-5 py-3">Status</th>
                  <th className="px-5 py-3">Quantity</th>
                  <th className="px-5 py-3 text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EAE8DF]">
                {items.map((item) => (
                  <tr key={item.id}>
                    <td className="px-5 py-3.5 font-medium text-[#1B1D1A]">
                      {item.productTitle}{' '}
                      <span className="text-[12.5px] text-[#646660]">({item.title})</span>
                    </td>
                    <td className="px-5 py-3.5 font-mono text-[12px] text-[#646660]">
                      {item.sku || '—'}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge tone={item.inventoryQty <= 5 ? 'warning' : 'success'}>
                        {item.inventoryQty <= 5 ? 'Low stock' : 'In stock'}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5">
                      <input
                        type="number"
                        min={0}
                        value={edits[item.id] ?? String(item.inventoryQty)}
                        onChange={(e) => setEdits((p) => ({ ...p, [item.id]: e.target.value }))}
                        className="h-9 w-24 rounded-[8px] border border-[#DEDBD0] px-2.5 text-[13px] tabular-nums"
                      />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={async () => {
                          await adminV1Api.adjustInventory(
                            storeId,
                            item.id,
                            Number(edits[item.id] ?? item.inventoryQty),
                            'correction',
                          );
                          await load();
                        }}
                      >
                        Save
                      </Button>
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
