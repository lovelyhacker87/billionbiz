import { ChevronDown, FolderKanban, Package, ReceiptText } from 'lucide-react';
import { useEffect, useState } from 'react';

interface ContextProduct {
  id: string;
  handle: string;
  title: string;
  status?: string;
}

interface ContextCollection {
  id: string;
  handle: string;
  title: string;
}

interface ContextOrder {
  id: string;
  orderNumber?: string;
  status?: string;
}

interface ContextSwitcherPillProps {
  storeId: string;
  apiBaseUrl: string;
  previewHost: string;
  previewToken: string;
  onNavigateUrl: (url: string, label: string) => void;
}

export function ContextSwitcherPill({
  storeId,
  apiBaseUrl,
  previewHost,
  previewToken,
  onNavigateUrl,
}: ContextSwitcherPillProps) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<'products' | 'collections' | 'orders'>('products');
  const [products, setProducts] = useState<ContextProduct[]>([]);
  const [collections, setCollections] = useState<ContextCollection[]>([]);
  const [orders, setOrders] = useState<ContextOrder[]>([]);
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [activeLabel, setActiveLabel] = useState('Home Context');

  const protocol =
    previewHost.includes('lvh.me') || previewHost.includes('localhost') ? 'http' : 'https';

  useEffect(() => {
    if (!open || loaded) return;
    let cancelled = false;
    setLoading(true);
    Promise.all([
      fetch(`${apiBaseUrl}/v1/stores/${storeId}/products`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : { products: [] }))
        .catch(() => ({ products: [] })),
      fetch(`${apiBaseUrl}/v1/stores/${storeId}/collections`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : { collections: [] }))
        .catch(() => ({ collections: [] })),
      fetch(`${apiBaseUrl}/v1/stores/${storeId}/orders`, { credentials: 'include' })
        .then((r) => (r.ok ? r.json() : { orders: [] }))
        .catch(() => ({ orders: [] })),
    ])
      .then(([pData, cData, oData]) => {
        if (cancelled) return;
        setProducts((pData as { products?: ContextProduct[] }).products ?? []);
        setCollections((cData as { collections?: ContextCollection[] }).collections ?? []);
        setOrders((oData as { orders?: ContextOrder[] }).orders ?? []);
        setLoaded(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, loaded, apiBaseUrl, storeId]);

  const buildUrl = (path: string) =>
    `${protocol}://${previewHost}${path}?preview=draft&token=${encodeURIComponent(previewToken)}`;

  return (
    <div className="relative hidden lg:block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/15"
      >
        <Package className="h-3.5 w-3.5" />
        <span className="max-w-[120px] truncate">{activeLabel}</span>
        <ChevronDown className="h-3 w-3 opacity-80" />
      </button>

      {open && (
        <div className="absolute left-0 top-9 z-40 w-72 overflow-hidden rounded-xl border border-[#E5E8EA] bg-white text-[#111827] shadow-xl">
          <div className="grid grid-cols-3 border-b border-[#E5E8EA] bg-[#FAFAFA] p-1 text-[10.5px] font-semibold">
            {(
              [
                { id: 'products', label: 'Products', Icon: Package },
                { id: 'collections', label: 'Collections', Icon: FolderKanban },
                { id: 'orders', label: 'Orders', Icon: ReceiptText },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTab(id)}
                className={`flex items-center justify-center gap-1 rounded-md py-1.5 ${
                  tab === id ? 'bg-white text-[#03313A] shadow-xs' : 'text-[#6B7280]'
                }`}
              >
                <Icon className="h-3 w-3" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <div className="bb-scroll max-h-60 overflow-y-auto p-1.5 text-xs">
            <button
              type="button"
              onClick={() => {
                setActiveLabel('Home Context');
                onNavigateUrl(buildUrl('/'), 'Home Context');
                setOpen(false);
              }}
              className="block w-full rounded-md px-2.5 py-1.5 text-left font-medium text-[#064653] hover:bg-[#EDF4F5]"
            >
              ↺ Back to Home (/)
            </button>

            {loading ? (
              <div className="px-3 py-6 text-center text-[#6B7280]">Loading live store data…</div>
            ) : tab === 'products' ? (
              products.length === 0 ? (
                <div className="px-3 py-6 text-center text-[#6B7280]">No products yet.</div>
              ) : (
                products.slice(0, 20).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      const label = `PDP: ${p.title}`;
                      setActiveLabel(label);
                      onNavigateUrl(buildUrl(`/products/${p.handle}`), label);
                      setOpen(false);
                    }}
                    className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left hover:bg-[#FAFAFA]"
                  >
                    <span className="truncate font-medium">{p.title}</span>
                    <span className="ml-2 shrink-0 text-[10px] uppercase text-[#9CA3AF]">
                      {p.status ?? 'active'}
                    </span>
                  </button>
                ))
              )
            ) : tab === 'collections' ? (
              collections.length === 0 ? (
                <div className="px-3 py-6 text-center text-[#6B7280]">No collections yet.</div>
              ) : (
                collections.slice(0, 20).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      const label = `Col: ${c.title}`;
                      setActiveLabel(label);
                      onNavigateUrl(buildUrl(`/collections/${c.handle}`), label);
                      setOpen(false);
                    }}
                    className="block w-full truncate rounded-md px-2.5 py-1.5 text-left font-medium hover:bg-[#FAFAFA]"
                  >
                    {c.title}
                  </button>
                ))
              )
            ) : orders.length === 0 ? (
              <div className="px-3 py-6 text-center text-[#6B7280]">
                No orders yet — preview buyer account.
              </div>
            ) : (
              orders.slice(0, 15).map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    const label = `Order ${o.orderNumber ?? o.id.slice(0, 6)}`;
                    setActiveLabel(label);
                    onNavigateUrl(buildUrl('/account'), label);
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-left hover:bg-[#FAFAFA]"
                >
                  <span className="font-medium">#{o.orderNumber ?? o.id.slice(0, 8)}</span>
                  <span className="text-[10px] uppercase text-[#6B7280]">{o.status ?? 'paid'}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
