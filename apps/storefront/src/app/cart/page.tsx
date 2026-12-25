'use client';

import {
  QuantityStepper,
  StoreButton,
  StoreDivider,
  StoreHeading,
  formatThemeMoney,
} from '@/lib/legacy-theme-blocks';
import { Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useStorefront } from '../../components/StorefrontProvider';
import { buildStoreHref } from '../../lib/storefront-shared';

export default function CartPage() {
  const { data, cart, cartSubtotalMinor, updateCartQty, removeFromCart } = useStorefront();
  const href = (path: string) => buildStoreHref(path, data.store.slug, data.previewMode);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <StoreHeading level="h1" className="mb-8">
        Shopping Bag
      </StoreHeading>

      {cart.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-16 text-center">
          <p className="text-sm text-slate-600">Your bag is currently empty.</p>
          <Link href={href('/shop')} className="mt-5 inline-block">
            <StoreButton variant="primary">Continue Shopping</StoreButton>
          </Link>
        </div>
      ) : (
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            {cart.map((item) => (
              <div
                key={item.variantId}
                className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="grid h-full w-full place-items-center text-xs text-slate-400">
                      Item
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <Link
                    href={href(`/products/${item.handle}`)}
                    className="text-sm font-semibold text-slate-900 hover:underline"
                  >
                    {item.title}
                  </Link>
                  {item.variantTitle !== 'Default' && (
                    <div className="text-xs text-slate-500">{item.variantTitle}</div>
                  )}
                  <div className="mt-2 flex items-center gap-3">
                    <QuantityStepper
                      size="sm"
                      value={item.quantity}
                      onChange={(q) => updateCartQty(item.variantId, q)}
                    />
                    <button
                      type="button"
                      onClick={() => removeFromCart(item.variantId)}
                      className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {formatThemeMoney(item.unitPriceMinor * item.quantity, data.store.currency)}
                </div>
              </div>
            ))}
          </div>

          <aside className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-6 lg:col-span-4">
            <h2 className="text-base font-bold text-slate-900">Order Summary</h2>
            <div className="flex justify-between text-sm">
              <span className="text-slate-600">Subtotal</span>
              <span className="font-semibold text-slate-900">
                {formatThemeMoney(cartSubtotalMinor, data.store.currency)}
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Free shipping over ₹1,499. Tax and final totals are verified by the server at
              checkout.
            </p>
            <StoreDivider />
            <Link href={href('/checkout')} className="block">
              <StoreButton variant="primary" size="lg" fullWidth>
                Proceed to Checkout
              </StoreButton>
            </Link>
          </aside>
        </div>
      )}
    </div>
  );
}
