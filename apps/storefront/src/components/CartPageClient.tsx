'use client';

import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import { Minus, Plus, ShoppingBag, Tag, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { formatMoney, getPublicApiBase } from '../lib/store-project-loader';
import { useStoreCart } from './CartContext';
import { StoreChrome } from './StoreChrome';

export function CartPageClient({
  manifest,
  tenantId,
}: {
  manifest: StoreProjectManifest;
  tenantId: string;
}) {
  const { items, subtotalMinor, updateQty, removeItem } = useStoreCart();
  const [promoCode, setPromoCode] = useState('');
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [discountMinor, setDiscountMinor] = useState(0);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [checkingPromo, setCheckingPromo] = useState(false);

  const applyPromo = async () => {
    const clean = promoCode.trim().toUpperCase();
    if (!clean) return;
    setCheckingPromo(true);
    setPromoError(null);
    try {
      const res = await fetch(
        `${getPublicApiBase()}/v1/storefront/${tenantId}/discounts/validate`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: clean, subtotalMinor, shippingMinor: 0 }),
        },
      );
      const data = (await res.json()) as {
        valid: boolean;
        code?: string;
        discountMinor: number;
        error?: string;
      };
      if (!data.valid) {
        setAppliedCode(null);
        setDiscountMinor(0);
        setPromoError(data.error ?? 'Invalid discount code');
      } else {
        setAppliedCode(data.code ?? clean);
        setDiscountMinor(data.discountMinor);
      }
    } catch {
      setPromoError('Could not validate code right now.');
    } finally {
      setCheckingPromo(false);
    }
  };

  const finalTotal = Math.max(0, subtotalMinor - discountMinor);

  return (
    <StoreChrome manifest={manifest}>
      <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto px-6 py-12">
        <h1 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-3xl font-bold">
          Shopping Cart
        </h1>

        {items.length === 0 ? (
          <div
            style={{
              backgroundColor: 'var(--bb-surface)',
              border: '1px solid var(--bb-border)',
              borderRadius: 'var(--bb-radius)',
            }}
            className="mt-8 flex flex-col items-center justify-center p-16 text-center"
          >
            <ShoppingBag className="mb-4 h-12 w-12 opacity-40" />
            <p className="text-base font-medium">Your cart is currently empty.</p>
            <a
              href="/collections/all"
              style={{
                backgroundColor: 'var(--bb-primary)',
                color: 'var(--bb-primary-fg)',
                borderRadius: 'var(--bb-radius)',
              }}
              className="mt-6 px-6 py-2.5 text-sm font-semibold"
            >
              Continue Shopping
            </a>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 gap-8 lg:grid-cols-3">
            <div className="space-y-4 lg:col-span-2">
              {items.map((item) => (
                <div
                  key={item.variantId}
                  style={{
                    backgroundColor: 'var(--bb-surface)',
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="flex items-center gap-4 p-4"
                >
                  <div className="h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {item.imageUrl && (
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        className="h-full w-full object-cover"
                      />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <a
                      href={`/products/${item.handle}`}
                      className="text-sm font-semibold hover:underline"
                    >
                      {item.title}
                    </a>
                    <p style={{ color: 'var(--bb-muted)' }} className="text-xs">
                      {item.variantTitle}
                    </p>
                    <p className="mt-1 text-sm font-bold">
                      {formatMoney(
                        item.unitPriceMinor,
                        manifest.store.currency,
                        manifest.store.locale,
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="flex items-center rounded-md border border-black/15">
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        onClick={() => updateQty(item.variantId, item.quantity - 1)}
                        className="p-2 hover:bg-black/5"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="px-2.5 text-sm font-medium">{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        onClick={() => updateQty(item.variantId, item.quantity + 1)}
                        className="p-2 hover:bg-black/5"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label="Remove item"
                      onClick={() => removeItem(item.variantId)}
                      className="p-2 opacity-60 hover:opacity-100"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <aside
              style={{
                backgroundColor: 'var(--bb-surface)',
                border: '1px solid var(--bb-border)',
                borderRadius: 'var(--bb-radius)',
              }}
              className="h-fit space-y-5 p-6"
            >
              <h2 className="text-base font-bold">Order Summary</h2>

              <div className="space-y-2">
                <div className="flex gap-2">
                  <div className="relative flex-1">
                    <Tag className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                    <input
                      type="text"
                      value={promoCode}
                      onChange={(e) => setPromoCode(e.target.value)}
                      placeholder="Promo code"
                      style={{
                        border: '1px solid var(--bb-border)',
                        borderRadius: 'var(--bb-radius)',
                      }}
                      className="w-full bg-white py-2 pl-8 pr-3 text-xs uppercase"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={checkingPromo}
                    onClick={applyPromo}
                    style={{
                      border: '1px solid var(--bb-border)',
                      borderRadius: 'var(--bb-radius)',
                    }}
                    className="bg-white px-4 text-xs font-semibold hover:bg-black/5"
                  >
                    Apply
                  </button>
                </div>
                {promoError && <p className="text-xs text-red-600">{promoError}</p>}
                {appliedCode && (
                  <p className="text-xs font-medium text-emerald-700">
                    Code {appliedCode} applied!
                  </p>
                )}
              </div>

              <div
                style={{ borderColor: 'var(--bb-border)' }}
                className="space-y-2 border-t pt-4 text-sm"
              >
                <div className="flex justify-between">
                  <span style={{ color: 'var(--bb-muted)' }}>Subtotal</span>
                  <span>
                    {formatMoney(subtotalMinor, manifest.store.currency, manifest.store.locale)}
                  </span>
                </div>
                {discountMinor > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>
                      -{formatMoney(discountMinor, manifest.store.currency, manifest.store.locale)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span style={{ color: 'var(--bb-muted)' }}>Shipping</span>
                  <span>Free</span>
                </div>
                <div
                  style={{ borderColor: 'var(--bb-border)' }}
                  className="flex justify-between border-t pt-3 text-base font-bold"
                >
                  <span>Total</span>
                  <span>
                    {formatMoney(finalTotal, manifest.store.currency, manifest.store.locale)}
                  </span>
                </div>
              </div>

              <a
                href={
                  appliedCode ? `/checkout?code=${encodeURIComponent(appliedCode)}` : '/checkout'
                }
                style={{
                  backgroundColor: 'var(--bb-primary)',
                  color: 'var(--bb-primary-fg)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="block w-full py-3 text-center text-sm font-semibold hover:opacity-90"
              >
                Proceed to Checkout
              </a>
            </aside>
          </div>
        )}
      </div>
    </StoreChrome>
  );
}
