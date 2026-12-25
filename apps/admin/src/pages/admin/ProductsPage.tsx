import { Badge, Button, Card, Input, Select, Textarea } from '@billionbiz/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Package, Plus, Trash2, X } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { adminApi, formatAdminMoney } from '../../lib/adminApi';

export function ProductsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [status, setStatus] = useState<'draft' | 'active'>('active');
  const [vendor, setVendor] = useState('');
  const [price, setPrice] = useState('999');
  const [compareAt, setCompareAt] = useState('');
  const [sku, setSku] = useState('');
  const [stock, setStock] = useState('25');
  const [imageUrl, setImageUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const { data } = useQuery({
    queryKey: ['admin-products'],
    queryFn: adminApi.getProducts,
    retry: false,
  });

  const createMutation = useMutation({
    mutationFn: adminApi.createProduct,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-products'] });
      qc.invalidateQueries({ queryKey: ['admin-overview'] });
      setOpen(false);
      setTitle('');
      setDescription('');
      setImageUrl('');
      setSku('');
      setCompareAt('');
      setError(null);
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Failed to create product.'),
  });

  const deleteMutation = useMutation({
    mutationFn: adminApi.deleteProduct,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['admin-products'] }),
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    createMutation.mutate({
      title,
      description,
      status,
      vendor: vendor || undefined,
      tags: [],
      media: imageUrl.trim() ? [{ url: imageUrl.trim(), alt: title }] : [],
      variants: [
        {
          title: 'Default',
          sku: sku || undefined,
          priceMinor: Math.round(Number(price || 0) * 100),
          compareAtMinor: compareAt ? Math.round(Number(compareAt) * 100) : null,
          inventoryQuantity: Math.max(0, Number.parseInt(stock || '0', 10)),
          trackInventory: true,
          allowBackorder: false,
        },
      ],
    });
  };

  const products = data?.products ?? [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
            Products
          </h1>
          <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
            Manage products, pricing, variants, SKU, and inventory policies.
          </p>
        </div>
        <Button variant="primary" size="md" onClick={() => setOpen(true)}>
          <Plus className="h-4 w-4" strokeWidth={1.8} /> Add Product
        </Button>
      </div>

      <Card className="overflow-hidden p-0">
        {products.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <Package
              className="mx-auto mb-2.5 h-7 w-7 text-[var(--bb-text-tertiary)]"
              strokeWidth={1.8}
            />
            <p className="text-[14px] font-semibold text-[var(--bb-text-primary)]">
              No products yet
            </p>
            <p className="mt-1 text-[13px] text-[var(--bb-text-secondary)]">
              Add your first product to make it live on your storefront catalog.
            </p>
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)} className="mt-4">
              <Plus className="h-3.5 w-3.5" strokeWidth={1.8} /> Add Product
            </Button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-[14px]">
              <thead className="border-b border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] text-[12px] font-semibold text-[var(--bb-text-secondary)]">
                <tr>
                  <th className="px-4 py-3.5">Product</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Price</th>
                  <th className="px-4 py-3.5">Inventory</th>
                  <th className="px-4 py-3.5">Vendor</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bb-border-subtle)]">
                {products.map((p) => {
                  const v = p.variants[0];
                  return (
                    <tr key={p.id} className="h-[56px] transition-colors hover:bg-[var(--bb-bg)]">
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="h-10 w-10 shrink-0 overflow-hidden rounded-[10px] border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)]">
                            {p.media[0]?.url && (
                              <img
                                src={p.media[0].url}
                                alt={p.title}
                                className="h-full w-full object-cover"
                              />
                            )}
                          </div>
                          <div>
                            <div className="font-semibold text-[var(--bb-text-primary)]">
                              {p.title}
                            </div>
                            <div className="text-[12px] font-mono text-[var(--bb-text-tertiary)]">
                              {v?.sku || p.handle}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={p.status === 'active' ? 'success' : 'neutral'}>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 font-semibold text-[var(--bb-text-primary)]">
                        {v ? formatAdminMoney(v.priceMinor) : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-[var(--bb-text-secondary)]">
                        {v ? `${v.inventoryQuantity - v.reservedQuantity} available` : '—'}
                      </td>
                      <td className="px-4 py-3.5 text-[13px] text-[var(--bb-text-secondary)]">
                        {p.vendor || '—'}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => deleteMutation.mutate(p.id)}
                          className="rounded-[8px] p-1.5 text-[var(--bb-text-tertiary)] transition-colors hover:bg-[var(--bb-danger-bg)] hover:text-[var(--bb-danger)] cursor-pointer"
                          aria-label="Delete product"
                        >
                          <Trash2 className="h-4 w-4" strokeWidth={1.8} />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#03313a]/45 p-4">
          <form
            onSubmit={handleSubmit}
            className="w-full max-w-xl space-y-4 rounded-[18px] border border-[var(--bb-border-default)] bg-[var(--bb-surface)] p-6 shadow-[var(--bb-shadow-lg)]"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[24px] text-[var(--bb-text-primary)]">
                Add Product
              </h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-[8px] p-1.5 text-[var(--bb-text-tertiary)] hover:bg-[var(--bb-surface-muted)] hover:text-[var(--bb-text-primary)] cursor-pointer"
              >
                <X className="h-4 w-4" strokeWidth={1.8} />
              </button>
            </div>
            {error && (
              <div className="rounded-[10px] bg-[var(--bb-danger-bg)] px-3.5 py-2.5 text-[13px] text-[var(--bb-danger)]">
                {error}
              </div>
            )}
            <div className="space-y-4">
              <Input
                required
                placeholder="Product title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Textarea
                placeholder="Description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
              <Input
                type="url"
                placeholder="Image URL (optional)"
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
              />
              <div className="grid grid-cols-3 gap-3">
                <Input
                  required
                  type="number"
                  min="0"
                  placeholder="Price (₹)"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
                <Input
                  type="number"
                  min="0"
                  placeholder="Compare-at (₹)"
                  value={compareAt}
                  onChange={(e) => setCompareAt(e.target.value)}
                />
                <Input
                  required
                  type="number"
                  min="0"
                  placeholder="Stock qty"
                  value={stock}
                  onChange={(e) => setStock(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <Input placeholder="SKU" value={sku} onChange={(e) => setSku(e.target.value)} />
                <Input
                  placeholder="Vendor"
                  value={vendor}
                  onChange={(e) => setVendor(e.target.value)}
                />
                <Select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as 'draft' | 'active')}
                >
                  <option value="active">Active</option>
                  <option value="draft">Draft</option>
                </Select>
              </div>
            </div>
            <div className="flex justify-end gap-2.5 border-t border-[var(--bb-border-subtle)] pt-4">
              <Button variant="tertiary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" disabled={createMutation.isPending}>
                {createMutation.isPending ? 'Saving...' : 'Save Product'}
              </Button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
