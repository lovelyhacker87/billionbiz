import { Badge, Button, Card } from '@billionbiz/ui';
import { Loader2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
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
      <div>
        <h1 className="font-display text-[32px] leading-[1.2]">Inventory</h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Inline stock adjustments persisted to PostgreSQL with automatic audit trail.
        </p>
      </div>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 p-6 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading inventory…
          </div>
        ) : (
          <table className="w-full text-left text-[14px]">
            <thead className="bg-[var(--bb-surface-muted)] text-[12px] font-semibold text-[var(--bb-text-secondary)]">
              <tr>
                <th className="px-4 py-3">Product / Variant</th>
                <th className="px-4 py-3">SKU</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Quantity</th>
                <th className="px-4 py-3 text-right">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--bb-border-subtle)]">
              {items.map((item) => (
                <tr key={item.id}>
                  <td className="px-4 py-3 font-medium">
                    {item.productTitle}{' '}
                    <span className="text-[var(--bb-text-tertiary)]">({item.title})</span>
                  </td>
                  <td className="px-4 py-3 font-mono text-xs">{item.sku || '—'}</td>
                  <td className="px-4 py-3">
                    <Badge tone={item.inventoryQty <= 5 ? 'warning' : 'success'}>
                      {item.inventoryQty <= 5 ? 'Low stock' : 'In stock'}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <input
                      type="number"
                      min={0}
                      value={edits[item.id] ?? String(item.inventoryQty)}
                      onChange={(e) => setEdits((p) => ({ ...p, [item.id]: e.target.value }))}
                      className="h-9 w-24 rounded-lg border border-[var(--bb-border-default)] px-2 text-sm"
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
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
        )}
      </Card>
    </div>
  );
}
