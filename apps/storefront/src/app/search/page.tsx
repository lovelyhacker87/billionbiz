'use client';

import { ProductCard, StoreHeading } from '@/lib/legacy-theme-blocks';
import { Search } from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import { useStorefront } from '../../components/StorefrontProvider';
import { buildStoreHref } from '../../lib/storefront-shared';

export default function SearchPage() {
  const { data, addToCart } = useStorefront();
  const [query, setQuery] = useState('');
  const href = (path: string) => buildStoreHref(path, data.store.slug, data.previewMode);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return data.products;
    return data.products.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        (p.vendor?.toLowerCase().includes(q) ?? false),
    );
  }, [data.products, query]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <StoreHeading level="h1" className="mb-6">
        Search Store
      </StoreHeading>
      <div className="relative mb-8 max-w-xl">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          placeholder="Search products, brands, or keywords..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm focus:border-slate-900 focus:outline-none"
        />
      </div>

      {results.length === 0 ? (
        <p className="text-sm text-slate-500">No products matched &ldquo;{query}&rdquo;.</p>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {results.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              currency={data.store.currency}
              href={href(`/products/${product.handle}`)}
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
