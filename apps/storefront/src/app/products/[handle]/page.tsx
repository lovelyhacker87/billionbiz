'use client';

import {
  AddToCartButton,
  PriceDisplay,
  QuantityStepper,
  StoreButton,
  StoreDivider,
  StoreHeading,
} from '@/lib/legacy-theme-blocks';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { useStorefront } from '../../../components/StorefrontProvider';
import { buildStoreHref } from '../../../lib/storefront-shared';

export default function ProductDetailPage() {
  const { handle } = useParams<{ handle: string }>();
  const { data, addToCart } = useStorefront();
  const product = data.products.find((p) => p.handle === handle);

  const [selectedVariantId, setSelectedVariantId] = useState(product?.variants[0]?.id ?? '');
  const [quantity, setQuantity] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [added, setAdded] = useState(false);

  const href = (path: string) => buildStoreHref(path, data.store.slug, data.previewMode);

  if (!product) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-24 text-center">
        <StoreHeading level="h1">Product not found</StoreHeading>
        <p className="mt-2 text-sm text-slate-500">
          This product may have been removed or is not yet published.
        </p>
        <Link href={href('/shop')} className="mt-6 inline-block">
          <StoreButton variant="primary">Back to Shop</StoreButton>
        </Link>
      </div>
    );
  }

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const availableQty = activeVariant
    ? activeVariant.inventoryQuantity - activeVariant.reservedQuantity
    : 0;
  const inStock = activeVariant
    ? !activeVariant.trackInventory || activeVariant.allowBackorder || availableQty > 0
    : false;
  const activeMedia = product.media[activeImageIdx] ?? product.media[0];

  const handleAdd = () => {
    if (!activeVariant) return;
    addToCart(product, activeVariant.id, quantity);
    setAdded(true);
    setTimeout(() => setAdded(false), 1600);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12">
        {/* Media Gallery */}
        <div className="space-y-3 lg:col-span-6">
          <div className="aspect-square overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
            {activeMedia?.url ? (
              <img
                src={activeMedia.url}
                alt={activeMedia.alt || product.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="grid h-full w-full place-items-center text-sm text-slate-400">
                No product image
              </div>
            )}
          </div>
          {product.media.length > 1 && (
            <div className="grid grid-cols-5 gap-2">
              {product.media.map((img, i) => (
                <button
                  key={img.url}
                  type="button"
                  onClick={() => setActiveImageIdx(i)}
                  className={`aspect-square overflow-hidden rounded-lg border cursor-pointer ${
                    i === activeImageIdx
                      ? 'border-slate-900 ring-1 ring-slate-900'
                      : 'border-slate-200'
                  }`}
                >
                  <img
                    src={img.url}
                    alt={img.alt || product.title}
                    className="h-full w-full object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details & Canonical Reusable Commerce Blocks */}
        <div className="space-y-6 lg:col-span-6">
          <div className="space-y-2">
            {product.vendor && (
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                {product.vendor}
              </div>
            )}
            <StoreHeading level="h1">{product.title}</StoreHeading>
            {activeVariant && (
              <PriceDisplay
                priceMinor={activeVariant.priceMinor}
                compareAtMinor={activeVariant.compareAtMinor}
                currency={data.store.currency}
                size="lg"
                showDiscountBadge
              />
            )}
          </div>

          <StoreDivider />

          {product.variants.length > 1 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                Option
              </div>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVariantId(v.id)}
                    className={`rounded-lg border px-4 py-2 text-sm font-medium cursor-pointer ${
                      activeVariant?.id === v.id
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400'
                    }`}
                  >
                    {v.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3">
            <QuantityStepper value={quantity} onChange={setQuantity} />
            <div className="flex-1 min-w-[200px]">
              <AddToCartButton size="lg" inStock={inStock} added={added} onAdd={handleAdd} />
            </div>
          </div>

          {product.description && (
            <div className="space-y-2 pt-2">
              <h2 className="text-sm font-semibold text-slate-900">Description</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-slate-600">
                {product.description}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
