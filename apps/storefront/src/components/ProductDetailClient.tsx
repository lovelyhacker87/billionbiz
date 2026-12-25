'use client';

import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import {
  CheckCircle2,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import {
  type ResolvedStoreProduct,
  formatMoney,
  getPublicApiBase,
  stripHtmlToText,
} from '../lib/store-project-loader';
import { useStoreCart } from './CartContext';
import { StoreChrome } from './StoreChrome';

export function ProductDetailClient({
  manifest,
  tenantId,
  product,
  relatedProducts,
}: {
  manifest: StoreProjectManifest;
  tenantId: string;
  product: ResolvedStoreProduct;
  relatedProducts: ResolvedStoreProduct[];
}) {
  const { addItem } = useStoreCart();
  const router = useRouter();
  const [selectedVariantId, setSelectedVariantId] = useState(product.variants[0]?.id ?? '');
  const [qty, setQty] = useState(1);

  const [pincode, setPincode] = useState('');
  const [pinInfo, setPinInfo] = useState<{
    serviceable: boolean;
    codAvailable: boolean;
    etd: string;
  } | null>(null);
  const [reviewsData, setReviewsData] = useState<{
    averageRating: number;
    totalReviews: number;
    reviews: Array<{
      id: string;
      buyerName: string;
      rating: number;
      title: string;
      body: string;
      verifiedPurchase: boolean;
    }>;
  }>({ averageRating: 0, totalReviews: 0, reviews: [] });
  const [revEmail, setRevEmail] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revBody, setRevBody] = useState('');
  const [revMsg, setRevMsg] = useState<string | null>(null);

  useEffect(() => {
    const api = getPublicApiBase();
    fetch(`${api}/v1/storefront/${tenantId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'view_product' }),
    }).catch(() => {});
    fetch(`${api}/v1/storefront/${tenantId}/products/${encodeURIComponent(product.handle)}/reviews`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setReviewsData(d);
      })
      .catch(() => {});
  }, [tenantId, product.handle]);

  const checkPincode = async (e: FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pincode)) return;
    const res = await fetch(`${getPublicApiBase()}/v1/storefront/${tenantId}/pincode/${pincode}`);
    if (res.ok) setPinInfo(await res.json());
  };

  const submitReview = async (e: FormEvent) => {
    e.preventDefault();
    const res = await fetch(
      `${getPublicApiBase()}/v1/storefront/${tenantId}/products/${encodeURIComponent(product.handle)}/reviews`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ buyerEmail: revEmail, rating: revRating, body: revBody }),
      },
    );
    if (res.ok) {
      setRevBody('');
      setRevMsg('Review submitted for moderation. Thank you!');
    }
  };

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ?? product.variants[0];
  const priceMinor = selectedVariant?.priceMinor ?? product.priceMinor;
  const inStock =
    !selectedVariant || !selectedVariant.trackInventory || selectedVariant.inventoryQty > 0;
  const maxStock = selectedVariant?.trackInventory ? selectedVariant.inventoryQty : 50;

  const handleAdd = (redirectCheckout = false) => {
    if (!selectedVariant || !inStock) return;
    addItem({
      productId: product.id,
      variantId: selectedVariant.id,
      handle: product.handle,
      title: product.title,
      variantTitle: selectedVariant.title,
      imageUrl: product.featuredImageUrl,
      unitPriceMinor: selectedVariant.priceMinor,
      quantity: qty,
    });
    if (redirectCheckout) {
      router.push('/checkout');
    }
    fetch(`${getPublicApiBase()}/v1/storefront/${tenantId}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'add_to_cart' }),
    }).catch(() => {});
  };

  const descriptionText = stripHtmlToText(product.descriptionHtml);

  return (
    <StoreChrome manifest={manifest}>
      <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto px-6 py-10">
        <nav className="mb-6 text-xs" style={{ color: 'var(--bb-muted)' }}>
          <a href="/" className="hover:underline">
            Home
          </a>{' '}
          /{' '}
          <a href="/collections/all" className="hover:underline">
            Products
          </a>{' '}
          / <span>{product.title}</span>
        </nav>

        <div className="grid grid-cols-1 gap-10 md:grid-cols-2">
          {/* Product Gallery */}
          <div
            style={{
              backgroundColor: 'var(--bb-surface)',
              border: '1px solid var(--bb-border)',
              borderRadius: 'var(--bb-radius)',
            }}
            className="aspect-square overflow-hidden"
          >
            {product.featuredImageUrl ? (
              <img
                src={product.featuredImageUrl}
                alt={product.title}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-sm opacity-50">
                No product image
              </div>
            )}
          </div>

          {/* Product Info & Purchase Box */}
          <div>
            <h1
              style={{ fontFamily: 'var(--bb-font-heading)' }}
              className="text-3xl font-bold tracking-tight"
            >
              {product.title}
            </h1>

            <div className="mt-3 flex items-baseline gap-3">
              <span className="text-2xl font-bold">
                {formatMoney(priceMinor, manifest.store.currency, manifest.store.locale)}
              </span>
              {product.compareAtMinor && product.compareAtMinor > priceMinor && (
                <span style={{ color: 'var(--bb-muted)' }} className="text-sm line-through">
                  {formatMoney(
                    product.compareAtMinor,
                    manifest.store.currency,
                    manifest.store.locale,
                  )}
                </span>
              )}
            </div>

            {/* Live Stock Indicator */}
            <div className="mt-3 flex items-center gap-1.5 text-xs font-medium">
              <CheckCircle2
                className={`h-3.5 w-3.5 ${inStock ? 'text-emerald-600' : 'text-red-500'}`}
              />
              <span className={inStock ? 'text-emerald-700' : 'text-red-600'}>
                {inStock
                  ? selectedVariant?.trackInventory
                    ? `In stock (${selectedVariant.inventoryQty} left)`
                    : 'In stock'
                  : 'Currently out of stock'}
              </span>
            </div>

            {/* Variant Selector Pills */}
            {product.variants.length > 1 && (
              <div className="mt-6 space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wide opacity-75">
                  Options
                </div>
                <div className="flex flex-wrap gap-2">
                  {product.variants.map((variant) => {
                    const active = variant.id === selectedVariant?.id;
                    const soldOut = variant.trackInventory && variant.inventoryQty <= 0;
                    return (
                      <button
                        key={variant.id}
                        type="button"
                        onClick={() => {
                          setSelectedVariantId(variant.id);
                          setQty(1);
                        }}
                        style={{
                          borderRadius: 'var(--bb-radius)',
                          border: active
                            ? '2px solid var(--bb-primary)'
                            : '1px solid var(--bb-border)',
                          backgroundColor: active ? 'var(--bb-surface)' : 'transparent',
                        }}
                        className={`px-4 py-2 text-xs font-semibold transition-all ${
                          soldOut ? 'opacity-45 line-through' : ''
                        }`}
                      >
                        {variant.title}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity + Actions */}
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <div
                style={{
                  border: '1px solid var(--bb-border)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="inline-flex h-11 items-center"
              >
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((n) => Math.max(1, n - 1))}
                  className="px-3 py-2 hover:bg-black/5"
                >
                  <Minus className="h-3.5 w-3.5" />
                </button>
                <span className="w-8 text-center text-sm font-semibold">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQty((n) => Math.min(Math.max(1, maxStock), n + 1))}
                  className="px-3 py-2 hover:bg-black/5"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!inStock}
                onClick={() => handleAdd(false)}
                style={{
                  backgroundColor: 'var(--bb-primary)',
                  color: 'var(--bb-primary-fg)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="inline-flex h-11 flex-1 items-center justify-center gap-2 px-6 text-sm font-semibold transition-opacity hover:opacity-90 disabled:opacity-45"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{inStock ? 'Add to Cart' : 'Sold Out'}</span>
              </button>
            </div>

            <button
              type="button"
              disabled={!inStock}
              onClick={() => handleAdd(true)}
              style={{
                border: '1px solid var(--bb-primary)',
                color: 'var(--bb-primary)',
                borderRadius: 'var(--bb-radius)',
              }}
              className="mt-3 h-11 w-full text-sm font-semibold transition-colors hover:bg-black/5 disabled:opacity-45"
            >
              Buy Now
            </button>

            {/* Live Pincode Delivery Estimator */}
            <form onSubmit={checkPincode} className="mt-6 flex gap-2">
              <div className="relative flex-1">
                <MapPin className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                <input
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="Enter 6-digit pincode"
                  style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                  className="h-10 w-full bg-white pl-8 pr-3 text-xs"
                />
              </div>
              <button
                type="submit"
                style={{
                  border: '1px solid var(--bb-border)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="h-10 px-4 text-xs font-semibold hover:bg-black/5"
              >
                Check ETA
              </button>
            </form>
            {pinInfo && (
              <p className="mt-2 text-xs font-medium text-emerald-700">
                {pinInfo.serviceable
                  ? `Estimated delivery: ${pinInfo.etd} · ${pinInfo.codAvailable ? 'COD Available' : 'Prepaid Only'}`
                  : 'Sorry, this pincode is currently not serviceable.'}
              </p>
            )}

            {/* Guarantees */}
            <div
              style={{ borderColor: 'var(--bb-border)', color: 'var(--bb-muted)' }}
              className="mt-6 space-y-2 border-t border-b py-4 text-xs"
            >
              <div className="flex items-center gap-2">
                <Truck className="h-4 w-4" /> Fast tracked shipping on every order
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" /> Secure checkout & verified order confirmation
              </div>
            </div>

            {/* Description (XSS-safe plain text paragraphs) */}
            {descriptionText && (
              <div
                className="mt-6 space-y-3 text-sm leading-relaxed"
                style={{ color: 'var(--bb-muted)' }}
              >
                <h2
                  className="text-xs font-semibold uppercase tracking-wide"
                  style={{ color: 'var(--bb-text)' }}
                >
                  Description
                </h2>
                {descriptionText.split(/\n{2,}/).map((para) => (
                  <p key={para.slice(0, 24)}>{para}</p>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Verified-Buyer Reviews */}
        <section className="mt-16 border-t pt-12" style={{ borderColor: 'var(--bb-border)' }}>
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
                Customer Reviews
              </h2>
              <p className="mt-1 text-xs" style={{ color: 'var(--bb-muted)' }}>
                {reviewsData.totalReviews > 0
                  ? `${reviewsData.averageRating} / 5 from ${reviewsData.totalReviews} verified review${reviewsData.totalReviews === 1 ? '' : 's'}`
                  : 'No reviews yet. Be the first to review this product.'}
              </p>
            </div>
          </div>

          {reviewsData.reviews.length > 0 && (
            <div className="mt-6 grid gap-4 md:grid-cols-2">
              {reviewsData.reviews.map((r) => (
                <div
                  key={r.id}
                  style={{
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                    backgroundColor: 'var(--bb-surface)',
                  }}
                  className="p-4 text-sm"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{r.buyerName}</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-500">
                      <Star className="h-3.5 w-3.5 fill-current" /> {r.rating}
                    </span>
                  </div>
                  {r.verifiedPurchase && (
                    <span className="text-[11px] font-medium text-emerald-700">Verified Buyer</span>
                  )}
                  <p className="mt-2 text-xs leading-relaxed" style={{ color: 'var(--bb-muted)' }}>
                    {r.body}
                  </p>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={submitReview} className="mt-6 max-w-lg space-y-2.5">
            <div className="flex gap-2">
              <input
                type="email"
                required
                value={revEmail}
                onChange={(e) => setRevEmail(e.target.value)}
                placeholder="Your order email"
                style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                className="h-10 flex-1 bg-white px-3 text-xs"
              />
              <select
                value={revRating}
                onChange={(e) => setRevRating(Number(e.target.value))}
                style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                className="h-10 bg-white px-3 text-xs"
              >
                {[5, 4, 3, 2, 1].map((n) => (
                  <option key={n} value={n}>
                    {n} Stars
                  </option>
                ))}
              </select>
            </div>
            <textarea
              required
              rows={2}
              value={revBody}
              onChange={(e) => setRevBody(e.target.value)}
              placeholder="Share your experience..."
              style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
              className="w-full bg-white p-3 text-xs"
            />
            <button
              type="submit"
              style={{
                backgroundColor: 'var(--bb-primary)',
                color: 'var(--bb-primary-fg)',
                borderRadius: 'var(--bb-radius)',
              }}
              className="h-9 px-4 text-xs font-semibold"
            >
              Submit Review
            </button>
            {revMsg && <p className="text-xs text-emerald-700">{revMsg}</p>}
          </form>
        </section>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <section className="mt-20">
            <h2 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
              You may also like
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {relatedProducts.slice(0, 4).map((p) => (
                <a
                  key={p.id}
                  href={`/products/${p.handle}`}
                  style={{
                    backgroundColor: 'var(--bb-surface)',
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="overflow-hidden"
                >
                  <div className="aspect-square bg-slate-100">
                    {p.featuredImageUrl && (
                      <img
                        src={p.featuredImageUrl}
                        alt={p.title}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="p-4">
                    <div className="text-sm font-semibold">{p.title}</div>
                    <div className="mt-1 text-sm font-bold">
                      {formatMoney(p.priceMinor, manifest.store.currency, manifest.store.locale)}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </section>
        )}
      </div>
    </StoreChrome>
  );
}
