'use client';

import {
  StoreButton,
  StoreDivider,
  StoreHeading,
  formatThemeMoney,
} from '@/lib/legacy-theme-blocks';
import { CheckCircle2, Lock, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { useStorefront } from '../../components/StorefrontProvider';
import { API_BASE_URL, buildStoreHref } from '../../lib/storefront-shared';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpay(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export default function CheckoutPage() {
  const { data, cart, cartSubtotalMinor, clearCart } = useStorefront();
  const href = (path: string) => buildStoreHref(path, data.store.slug, data.previewMode);

  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'RAZORPAY'>(
    data.paymentMethods.razorpay ? 'RAZORPAY' : 'COD',
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{ orderNumber: string; totalMinor: number } | null>(
    null,
  );

  const shippingMinor = cartSubtotalMinor >= 149900 ? 0 : 9900;
  const estTaxMinor = Math.round(cartSubtotalMinor * 0.18);
  const estTotalMinor = cartSubtotalMinor + shippingMinor + estTaxMinor;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setBusy(true);
    setError(null);

    try {
      const res = await fetch(
        `${API_BASE_URL}/api/v1/storefront/${encodeURIComponent(data.store.slug)}/checkout`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerEmail: email,
            paymentMethod,
            shippingAddress: { fullName, phone, line1, city, state, postalCode, country: 'India' },
            items: cart.map((item) => ({
              productId: item.productId,
              variantId: item.variantId,
              quantity: item.quantity,
            })),
          }),
        },
      );
      const body = await res.json();
      if (!res.ok) throw new Error(body.message || 'Checkout failed.');

      if (body.paymentMethod === 'COD') {
        clearCart();
        setConfirmed({ orderNumber: body.orderNumber, totalMinor: body.totalMinor });
        return;
      }

      const loaded = await loadRazorpay();
      if (!loaded || !window.Razorpay) {
        throw new Error('Could not open Razorpay payment dialog.');
      }

      const rzp = new window.Razorpay({
        key: body.razorpayKeyId,
        amount: body.totalMinor,
        currency: body.currency,
        order_id: body.razorpayOrderId,
        name: data.store.name,
        description: `Order ${body.orderNumber}`,
        prefill: { email, name: fullName, contact: phone },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch(
            `${API_BASE_URL}/api/v1/storefront/${encodeURIComponent(data.store.slug)}/checkout/verify`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                orderId: body.orderId,
                razorpayOrderId: response.razorpay_order_id,
                razorpayPaymentId: response.razorpay_payment_id,
                razorpaySignature: response.razorpay_signature,
              }),
            },
          );
          if (!verifyRes.ok) {
            setError('Payment verification failed. Contact support with your payment ID.');
            setBusy(false);
            return;
          }
          clearCart();
          setConfirmed({ orderNumber: body.orderNumber, totalMinor: body.totalMinor });
          setBusy(false);
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
      setBusy(false);
    }
  };

  if (confirmed) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
          <CheckCircle2 className="h-6 w-6" />
        </span>
        <StoreHeading level="h1">Order Confirmed!</StoreHeading>
        <p className="mt-2 text-sm text-slate-600">
          Thank you for shopping at <strong>{data.store.name}</strong>. Your order number is{' '}
          <strong className="font-mono">{confirmed.orderNumber}</strong> (
          {formatThemeMoney(confirmed.totalMinor, data.store.currency)}).
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href={href('/account')}>
            <StoreButton variant="outline">Track Order</StoreButton>
          </Link>
          <Link href={href('/shop')}>
            <StoreButton variant="primary">Continue Shopping</StoreButton>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="mb-8 flex items-center justify-between border-b border-slate-200 pb-4">
        <StoreHeading level="h1" className="text-2xl">
          Checkout
        </StoreHeading>
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700">
          <Lock className="h-3.5 w-3.5" /> Server-verified ACID checkout
        </span>
      </div>

      {cart.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 p-16 text-center">
          <p className="text-sm text-slate-600">Your cart is empty.</p>
          <Link href={href('/shop')} className="mt-4 inline-block">
            <StoreButton variant="primary">Browse Products</StoreButton>
          </Link>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            {error && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                {error}
              </div>
            )}

            <section className="space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Contact</h2>
              <input
                type="email"
                required
                placeholder="Email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm"
              />
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Shipping Address</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  required
                  placeholder="Full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm"
                />
                <input
                  required
                  placeholder="Phone number"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm"
                />
              </div>
              <input
                required
                placeholder="Street address, apartment, landmark"
                value={line1}
                onChange={(e) => setLine1(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm"
              />
              <div className="grid gap-3 sm:grid-cols-3">
                <input
                  required
                  placeholder="City"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm"
                />
                <input
                  required
                  placeholder="State"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm"
                />
                <input
                  required
                  placeholder="PIN code"
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="h-11 rounded-xl border border-slate-200 bg-white px-4 text-sm"
                />
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Payment Method</h2>
              <div className="space-y-2.5">
                {data.paymentMethods.razorpay && (
                  <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
                    <span className="flex items-center gap-3 text-sm font-medium text-slate-900">
                      <input
                        type="radio"
                        name="payment"
                        checked={paymentMethod === 'RAZORPAY'}
                        onChange={() => setPaymentMethod('RAZORPAY')}
                      />
                      UPI / Cards / Netbanking (Razorpay)
                    </span>
                    <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  </label>
                )}
                <label className="flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 bg-white p-4">
                  <span className="flex items-center gap-3 text-sm font-medium text-slate-900">
                    <input
                      type="radio"
                      name="payment"
                      checked={paymentMethod === 'COD'}
                      onChange={() => setPaymentMethod('COD')}
                    />
                    Cash on Delivery (COD)
                  </span>
                </label>
              </div>
            </section>

            <StoreButton type="submit" size="lg" fullWidth disabled={busy}>
              {busy
                ? 'Placing order...'
                : paymentMethod === 'RAZORPAY'
                  ? `Pay ${formatThemeMoney(estTotalMinor, data.store.currency)}`
                  : `Place Order (${formatThemeMoney(estTotalMinor, data.store.currency)})`}
            </StoreButton>
          </div>

          <aside className="h-fit space-y-4 rounded-2xl border border-slate-200 bg-slate-50 p-6 lg:col-span-5">
            <h2 className="text-sm font-bold text-slate-900">Order Summary</h2>
            <ul className="space-y-3">
              {cart.map((item) => (
                <li key={item.variantId} className="flex justify-between gap-3 text-sm">
                  <span className="text-slate-700">
                    {item.title} × {item.quantity}
                  </span>
                  <span className="font-medium text-slate-900">
                    {formatThemeMoney(item.unitPriceMinor * item.quantity, data.store.currency)}
                  </span>
                </li>
              ))}
            </ul>
            <StoreDivider />
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-slate-600">
                <span>Subtotal</span>
                <span>{formatThemeMoney(cartSubtotalMinor, data.store.currency)}</span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Shipping</span>
                <span>
                  {shippingMinor === 0
                    ? 'Free'
                    : formatThemeMoney(shippingMinor, data.store.currency)}
                </span>
              </div>
              <div className="flex justify-between text-slate-600">
                <span>Est. GST (18%)</span>
                <span>{formatThemeMoney(estTaxMinor, data.store.currency)}</span>
              </div>
            </div>
            <StoreDivider />
            <div className="flex justify-between text-base font-bold text-slate-900">
              <span>Total</span>
              <span>{formatThemeMoney(estTotalMinor, data.store.currency)}</span>
            </div>
          </aside>
        </form>
      )}
    </div>
  );
}
