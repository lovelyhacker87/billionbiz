import { Button, Card, Input } from '@billionbiz/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes } from 'lucide-react';
import { useState } from 'react';
import { adminApi } from '../../lib/adminApi';

export function InventoryPage() {
  const qc = useQueryClient();
  const [draftQty, setDraftQty] = useState<Record<string, string>>({});

  const { data } = useQuery({
    queryKey: ['admin-products'],
    queryFn: adminApi.getProducts,
    retry: false,
  });

  const adjustMutation = useMutation({
    mutationFn: ({ variantId, qty }: { variantId: string; qty: number }) =>
      adminApi.updateInventory(variantId, { inventoryQuantity: qty }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-products'] }),
  });

  const rows = (data?.products ?? []).flatMap((p) =>
    p.variants.map((v) => ({ productTitle: p.title, variant: v })),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
          Inventory
        </h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Live stock counts locked atomically during flash-sale checkouts via PostgreSQL.
        </p>
      </div>

      <Card className="overflow-hidden p-0">
        {rows.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Boxes
              className="mx-auto mb-2.5 h-7 w-7 text-[var(--bb-text-tertiary)]"
              strokeWidth={1.8}
            />
            <p className="text-[14px] font-medium text-[var(--bb-text-primary)]">
              No tracked variants yet
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-[14px]">
              <thead className="border-b border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] text-[12px] font-semibold text-[var(--bb-text-secondary)]">
                <tr>
                  <th className="px-4 py-3.5">Product / Variant</th>
                  <th className="px-4 py-3.5">SKU</th>
                  <th className="px-4 py-3.5">Reserved</th>
                  <th className="px-4 py-3.5">Available</th>
                  <th className="px-4 py-3.5 text-right">Set Stock</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bb-border-subtle)]">
                {rows.map(({ productTitle, variant }) => (
                  <tr
                    key={variant.id}
                    className="h-[54px] transition-colors hover:bg-[var(--bb-bg)]"
                  >
                    <td className="px-4 py-3.5 font-medium text-[var(--bb-text-primary)]">
                      {productTitle}
                      {variant.title !== 'Default' && (
                        <span className="ml-2 text-[12px] text-[var(--bb-text-tertiary)]">
                          ({variant.title})
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-[13px] text-[var(--bb-text-secondary)]">
                      {variant.sku || '—'}
                    </td>
                    <td className="px-4 py-3.5 text-[13px] text-[var(--bb-text-secondary)]">
                      {variant.reservedQuantity}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-[var(--bb-text-primary)]">
                      {variant.inventoryQuantity - variant.reservedQuantity}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <Input
                          type="number"
                          min="0"
                          value={draftQty[variant.id] ?? String(variant.inventoryQuantity)}
                          onChange={(e) =>
                            setDraftQty((prev) => ({ ...prev, [variant.id]: e.target.value }))
                          }
                          className="h-9 w-24 text-[13px]"
                        />
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() =>
                            adjustMutation.mutate({
                              variantId: variant.id,
                              qty: Math.max(
                                0,
                                Number.parseInt(
                                  draftQty[variant.id] ?? String(variant.inventoryQuantity),
                                  10,
                                ),
                              ),
                            })
                          }
                        >
                          Save
                        </Button>
                      </div>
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
