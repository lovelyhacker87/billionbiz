'use client';

import { ProductCard, StoreHeading } from '@/lib/legacy-theme-blocks';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useStorefront } from '../../../components/StorefrontProvider';
import { buildStoreHref } from '../../../lib/storefront-shared';

export default function CollectionPage() {
  const { slug } = useParams<{ slug: string }>();
  const { data, addToCart } = useStorefront();
  const href = (path: string) => buildStoreHref(path, data.store.slug, data.previewMode);

  const label = (slug || 'all')
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');

  const matching =
    slug === 'all'
      ? data.products
      : data.products.filter(
          (p) =>
            p.productType?.toLowerCase() === slug?.toLowerCase() ||
            p.tags.some((t) => t.toLowerCase() === slug?.toLowerCase()),
        );

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 border-b border-[var(--bb-border,#e2e8f0)] pb-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Collection</p>
        <StoreHeading level="h1" className="mt-1">
          {label}
        </StoreHeading>
      </div>

      {matching.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-16 text-center text-sm text-slate-500">
          No products in this collection yet.{' '}
          <Link href={href('/shop')} className="font-semibold text-slate-900 underline">
            Browse all products
          </Link>
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {matching.map((product) => (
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
