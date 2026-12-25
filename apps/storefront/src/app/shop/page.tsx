'use client';

import { ProductCard, StoreHeading } from '@/lib/legacy-theme-blocks';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useStorefront } from '../../components/StorefrontProvider';
import { buildStoreHref } from '../../lib/storefront-shared';

export default function ShopPage() {
  const { data, addToCart } = useStorefront();
  const [sort, setSort] = useState<'newest' | 'price_asc' | 'price_desc'>('newest');
  const href = (path: string) => buildStoreHref(path, data.store.slug, data.previewMode);

  const sortedProducts = useMemo(() => {
    const list = [...data.products];
    if (sort === 'price_asc') {
      list.sort((a, b) => (a.variants[0]?.priceMinor ?? 0) - (b.variants[0]?.priceMinor ?? 0));
    } else if (sort === 'price_desc') {
      list.sort((a, b) => (b.variants[0]?.priceMinor ?? 0) - (a.variants[0]?.priceMinor ?? 0));
    }
    return list;
  }, [data.products, sort]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--bb-border,#e2e8f0)] pb-5">
        <div>
          <StoreHeading level="h1">Shop All</StoreHeading>
          <p className="mt-1 text-sm text-[var(--bb-muted,#64748b)]">
            {sortedProducts.length} {sortedProducts.length === 1 ? 'product' : 'products'}
          </p>
        </div>

        <select
          aria-label="Sort products"
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700"
        >
          <option value="newest">Sort: Featured</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
      </div>

      {sortedProducts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-20 text-center">
          <p className="text-base font-semibold text-slate-900">No products published yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Add active products from your BillionBiz Admin Portal and they will appear here
            instantly.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {sortedProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              currency={data.store.currency}
              href={href(`/products/${product.handle}`)}
              showVendor
              onAddToCart={(p, variantId) => addToCart(p, variantId, 1)}
              renderLink={({ href: target, className, children }) => (
                <Link href={target} className={className}>
                  {children}
                </Link>
              )}
            />
          ))}
        </div>
      )}
    </div>
  );
}
