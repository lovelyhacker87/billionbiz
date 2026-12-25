import { Badge, Button, Card } from '@billionbiz/ui';
import { Download, FileSpreadsheet, Loader2, Plus, Trash2, Upload } from 'lucide-react';
import { type ChangeEvent, type FormEvent, useCallback, useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { type V1Product, adminV1Api, formatAdminMoney } from '../../lib/adminV1Api';

export function ProductsPage() {
  const { store } = useActiveStore();
  const storeId = store?.id ?? '';
  const [products, setProducts] = useState<V1Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [priceRupees, setPriceRupees] = useState('999');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [variants, setVariants] = useState([
    { uid: 'v-0', title: 'Standard', sku: '', priceRupees: '999', inventoryQty: '20' },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showImport, setShowImport] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState<{
    imported: number;
    total: number;
    errors: Array<{ row: number; error: string }>;
  } | null>(null);

  const load = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const res = await adminV1Api.listProducts(storeId);
      setProducts(res.products);
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleR2Upload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !storeId) return;
    setUploading(true);
    setError(null);
    try {
      const { uploadUrl, publicUrl } = await adminV1Api.getUploadUrl(
        storeId,
        file.name,
        file.type || 'image/png',
      );
      const putRes = await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'image/png' },
        body: file,
      });
      if (!putRes.ok) throw new Error('R2 upload failed');
      setImageUrl(publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image upload unavailable.');
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!storeId) return;
    setSaving(true);
    setError(null);
    try {
      await adminV1Api.createProduct(storeId, {
        title: title.trim(),
        priceMinor: Math.round(Number(priceRupees || 0) * 100),
        featuredImageUrl: imageUrl.trim() || undefined,
        status: 'ACTIVE',
        variants: variants.map((v) => ({
          title: v.title.trim() || 'Default',
          sku: v.sku.trim() || undefined,
          priceMinor: Math.round(Number(v.priceRupees || priceRupees || 0) * 100),
          inventoryQty: Number(v.inventoryQty || 0),
          trackInventory: true,
        })),
      });
      setTitle('');
      setImageUrl('');
      setVariants([
        {
          uid: `v-${Date.now()}`,
          title: 'Standard',
          sku: '',
          priceRupees: '999',
          inventoryQty: '20',
        },
      ]);
      setShowForm(false);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-[32px] leading-[1.2] text-[var(--bb-text-primary)]">
            Products
          </h1>
          <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
            Manage your catalog, option variants matrix, and Cloudflare R2 product media.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={async () => {
              setError(null);
              try {
                await adminV1Api.downloadProductsCsv(storeId);
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Export failed.');
              }
            }}
          >
            <Download className="h-4 w-4" /> Export CSV
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setShowImport((v) => !v)}>
            <FileSpreadsheet className="h-4 w-4" /> Import CSV
          </Button>
          <Button onClick={() => setShowForm((v) => !v)}>
            <Plus className="h-4 w-4" /> Add product
          </Button>
        </div>
      </div>

      {showImport && (
        <Card className="space-y-3 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold">Bulk Import Products (CSV)</h2>
              <p className="text-xs text-[var(--bb-text-secondary)]">
                Columns: <code>Title,Handle,Status,HSN,TaxRate,Variant,SKU,Price,Stock</code>
              </p>
            </div>
            <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] px-3 text-xs font-semibold hover:bg-[var(--bb-primary-soft)]">
              <Upload className="h-3.5 w-3.5" /> Choose .csv file
              <input
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setCsvText(await file.text());
                }}
              />
            </label>
          </div>
          <textarea
            rows={5}
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder={
              'Title,Handle,Status,HSN,TaxRate,Variant,SKU,Price,Stock\nCotton Tee,cotton-tee,ACTIVE,6109,5,Medium,TEE-M,599,50'
            }
            className="w-full rounded-[10px] border border-[var(--bb-border-default)] p-3 font-mono text-xs"
          />
          <div className="flex justify-end gap-2">
            <Button variant="secondary" size="sm" onClick={() => setShowImport(false)}>
              Close
            </Button>
            <Button
              size="sm"
              disabled={importing || !csvText.trim()}
              onClick={async () => {
                setImporting(true);
                setError(null);
                try {
                  const res = await adminV1Api.importProductsCsv(storeId, csvText);
                  setImportResult(res);
                  await load();
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Import failed.');
                } finally {
                  setImporting(false);
                }
              }}
            >
              {importing ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Run Import'}
            </Button>
          </div>
          {importResult && (
            <div className="rounded-lg border border-[var(--bb-border-subtle)] bg-[var(--bb-surface-muted)] p-3 text-xs">
              <p className="font-semibold">
                Imported {importResult.imported} of {importResult.total} row(s).
              </p>
              {importResult.errors.length > 0 && (
                <ul className="mt-2 list-disc pl-4 text-[var(--bb-danger)]">
                  {importResult.errors.map((e) => (
                    <li key={`${e.row}-${e.error}`}>
                      Row {e.row}: {e.error}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </Card>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </div>
      )}

      {showForm && (
        <Card className="p-6">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <label className="space-y-1 text-sm md:col-span-2">
                <span className="font-medium">Product title</span>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Linen Overshirt"
                  className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3"
                />
              </label>
              <label className="space-y-1 text-sm">
                <span className="font-medium">Base price</span>
                <input
                  required
                  type="number"
                  min={0}
                  value={priceRupees}
                  onChange={(e) => setPriceRupees(e.target.value)}
                  className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-end gap-3">
              <label className="flex-1 space-y-1 text-sm">
                <span className="font-medium">Image URL (or upload directly to R2)</span>
                <input
                  type="url"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  placeholder="https://..."
                  className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3"
                />
              </label>
              <label className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] px-4 text-xs font-semibold hover:bg-[var(--bb-primary-soft)]">
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                <span>{uploading ? 'Uploading…' : 'Upload to R2'}</span>
                <input type="file" accept="image/*" className="hidden" onChange={handleR2Upload} />
              </label>
            </div>

            <div className="space-y-2 border-t border-[var(--bb-border-subtle)] pt-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--bb-text-secondary)]">
                  Variants Matrix
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setVariants((prev) => [
                      ...prev,
                      {
                        uid: `v-${Date.now()}-${prev.length}`,
                        title: '',
                        sku: '',
                        priceRupees,
                        inventoryQty: '10',
                      },
                    ])
                  }
                  className="text-xs font-semibold text-[var(--bb-primary)] hover:underline"
                >
                  + Add variant
                </button>
              </div>
              {variants.map((v, idx) => (
                <div key={v.uid} className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  <input
                    placeholder="Option (e.g. M / Navy)"
                    value={v.title}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, title: e.target.value } : row)),
                      )
                    }
                    className="h-10 rounded-lg border border-[var(--bb-border-default)] px-3 text-xs"
                  />
                  <input
                    placeholder="SKU"
                    value={v.sku}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) => (i === idx ? { ...row, sku: e.target.value } : row)),
                      )
                    }
                    className="h-10 rounded-lg border border-[var(--bb-border-default)] px-3 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Price"
                    value={v.priceRupees}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, priceRupees: e.target.value } : row,
                        ),
                      )
                    }
                    className="h-10 rounded-lg border border-[var(--bb-border-default)] px-3 text-xs"
                  />
                  <input
                    type="number"
                    placeholder="Stock"
                    value={v.inventoryQty}
                    onChange={(e) =>
                      setVariants((prev) =>
                        prev.map((row, i) =>
                          i === idx ? { ...row, inventoryQty: e.target.value } : row,
                        ),
                      )
                    }
                    className="h-10 rounded-lg border border-[var(--bb-border-default)] px-3 text-xs"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setShowForm(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={saving}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save product'}
              </Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 p-8 text-sm text-[var(--bb-text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading products…
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px]">
              <thead className="bg-[var(--bb-surface-muted)] text-[12px] font-semibold text-[var(--bb-text-secondary)]">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Price</th>
                  <th className="px-4 py-3">Variants / Stock</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bb-border-subtle)]">
                {products.map((p) => {
                  const totalStock = p.variants.reduce((s, v) => s + v.inventoryQty, 0);
                  return (
                    <tr key={p.id} className="hover:bg-[var(--bb-bg)]/60">
                      <td className="flex items-center gap-3 px-4 py-3.5">
                        <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                          {p.featuredImageUrl && (
                            <img
                              src={p.featuredImageUrl}
                              alt={p.title}
                              className="h-full w-full object-cover"
                            />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold">{p.title}</div>
                          <div className="text-[12px] text-[var(--bb-text-tertiary)]">
                            /{p.handle}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <Badge tone={p.status === 'ACTIVE' ? 'success' : 'neutral'}>
                          {p.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3.5 font-medium">{formatAdminMoney(p.priceMinor)}</td>
                      <td className="px-4 py-3.5 text-[13px] text-[var(--bb-text-secondary)]">
                        {p.variants.length} variant{p.variants.length === 1 ? '' : 's'} ·{' '}
                        {totalStock} in stock
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await adminV1Api.deleteProduct(storeId, p.id);
                            await load();
                          }}
                          className="rounded-md p-1.5 text-[var(--bb-danger)] hover:bg-[var(--bb-danger-bg)]"
                        >
                          <Trash2 className="h-4 w-4" />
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
    </div>
  );
}
