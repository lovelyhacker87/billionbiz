'use client';

import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import { Loader2, Lock } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useState } from 'react';
import { formatMoney, getPublicApiBase } from '../lib/store-project-loader';
import { useStoreCart } from './CartContext';
import { StoreChrome } from './StoreChrome';

type PaymentMethod = 'cod' | 'razorpay' | 'stripe';

interface RazorpayWindow extends Window {
  Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined') return resolve(false);
    if ((window as RazorpayWindow).Razorpay) return resolve(true);
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

export function CheckoutPageClient({
  manifest,
  tenantId,
  initialDiscountCode,
  recoveryToken,
}: {
  manifest: StoreProjectManifest;
  tenantId: string;
  initialDiscountCode?: string;
  recoveryToken?: string;
}) {
  const { items, subtotalMinor, addItem, clearCart } = useStoreCart();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [discountCode, setDiscountCode] = useState(initialDiscountCode ?? '');
  const [availableMethods, setAvailableMethods] = useState<{
    cod: boolean;
    razorpay: boolean;
    stripe: boolean;
  }>({ cod: true, razorpay: false, stripe: false });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cod');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [recoveredNote, setRecoveredNote] = useState<string | null>(null);
  const [savedSessionForEmail, setSavedSessionForEmail] = useState<string | null>(null);
  const [checkoutCfg, setCheckoutCfg] = useState<{
    taxInclusive: boolean;
    originState: string;
    defaultTaxRate: number;
    codOtpEnabled: boolean;
    codOtpThresholdMinor: number;
  }>({
    taxInclusive: true,
    originState: '',
    defaultTaxRate: 18,
    codOtpEnabled: false,
    codOtpThresholdMinor: 200000,
  });
  const [shippingQuotes, setShippingQuotes] = useState<
    Array<{ id: string; name: string; amountMinor: number; estimatedDays: string }>
  >([]);
  const [selectedRateId, setSelectedRateId] = useState<string>('');
  const [codOtpCode, setCodOtpCode] = useState('');
  const [codOtpSent, setCodOtpSent] = useState(false);
  const [sendingCodOtp, setSendingCodOtp] = useState(false);

  useEffect(() => {
    fetch(`${getPublicApiBase()}/v1/storefront/${tenantId}/checkout-config`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) setCheckoutCfg(d);
      })
      .catch(() => {});
  }, [tenantId]);

  useEffect(() => {
    if (!state.trim() && postalCode.trim().length < 6) return;
    const t = setTimeout(() => {
      fetch(`${getPublicApiBase()}/v1/storefront/${tenantId}/shipping/quote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          country: manifest.store.locale.endsWith('IN') ? 'IN' : 'US',
          state: state.trim(),
          postalCode: postalCode.trim() || undefined,
          subtotalMinor,
          weightGrams: Math.max(500, items.reduce((s, i) => s + i.quantity, 0) * 400),
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then(
          (
            d: {
              quotes?: Array<{
                id: string;
                name: string;
                amountMinor: number;
                estimatedDays: string;
              }>;
            } | null,
          ) => {
            if (d?.quotes && d.quotes.length > 0) {
              setShippingQuotes(d.quotes);
              setSelectedRateId((prev) =>
                prev && d.quotes?.some((q) => q.id === prev) ? prev : d.quotes![0]!.id,
              );
            }
          },
        )
        .catch(() => {});
    }, 350);
    return () => clearTimeout(t);
  }, [tenantId, state, postalCode, subtotalMinor, items, manifest.store.locale]);

  const selectedShippingMinor =
    shippingQuotes.find((q) => q.id === selectedRateId)?.amountMinor ??
    (subtotalMinor >= 99900 ? 0 : 0);
  const estTaxMinor = checkoutCfg.taxInclusive
    ? Math.round(
        subtotalMinor - subtotalMinor / (1 + Math.max(0, checkoutCfg.defaultTaxRate) / 100),
      )
    : Math.round((subtotalMinor * Math.max(0, checkoutCfg.defaultTaxRate)) / 100);
  const isIntraState = Boolean(
    checkoutCfg.originState &&
      state.trim() &&
      checkoutCfg.originState.trim().toLowerCase() === state.trim().toLowerCase(),
  );
  const estTotalMinor =
    subtotalMinor + selectedShippingMinor + (checkoutCfg.taxInclusive ? 0 : estTaxMinor);
  const requiresCodOtp =
    paymentMethod === 'cod' &&
    checkoutCfg.codOtpEnabled &&
    estTotalMinor >= checkoutCfg.codOtpThresholdMinor;

  const handleSendCodOtp = async () => {
    if (!email.includes('@')) {
      setError('Enter your email address first to receive the COD verification code.');
      return;
    }
    setSendingCodOtp(true);
    setError(null);
    try {
      const res = await fetch(
        `${getPublicApiBase()}/v1/storefront/${tenantId}/checkout/cod-otp/send`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email }),
        },
      );
      if (!res.ok) throw new Error('Could not send OTP.');
      setCodOtpSent(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send COD OTP.');
    } finally {
      setSendingCodOtp(false);
    }
  };

  const captureCheckoutSession = (nextEmail: string) => {
    const clean = nextEmail.trim().toLowerCase();
    if (!clean.includes('@') || items.length === 0 || savedSessionForEmail === clean) return;
    setSavedSessionForEmail(clean);
    fetch(`${getPublicApiBase()}/v1/storefront/${tenantId}/checkout/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: clean,
        phone: phone || undefined,
        cartSnapshot: items.map((i) => ({
          variantId: i.variantId,
          quantity: i.quantity,
          title: i.title,
          priceMinor: i.unitPriceMinor,
        })),
        shippingAddress: line1 ? { name, line1, city, state, postalCode } : undefined,
      }),
    }).catch(() => {});
  };

  useEffect(() => {
    fetch(`${getPublicApiBase()}/v1/storefront/${tenantId}/payment-methods`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { cod?: boolean; razorpay?: boolean; stripe?: boolean } | null) => {
        if (!data) return;
        setAvailableMethods({
          cod: data.cod ?? true,
          razorpay: Boolean(data.razorpay),
          stripe: Boolean(data.stripe),
        });
      })
      .catch(() => {});
  }, [tenantId]);

  useEffect(() => {
    if (!recoveryToken) return;
    fetch(
      `${getPublicApiBase()}/v1/storefront/${tenantId}/checkout/recover/${encodeURIComponent(recoveryToken)}`,
    )
      .then((r) => (r.ok ? r.json() : null))
      .then(
        (
          data: {
            email?: string | null;
            phone?: string | null;
            shippingAddress?: Record<string, unknown> | null;
            cartSnapshot?: Array<{
              variantId: string;
              quantity: number;
              title?: string;
              priceMinor?: number;
            }>;
          } | null,
        ) => {
          if (!data) return;
          if (data.email) setEmail(data.email);
          if (data.phone) setPhone(data.phone);
          const addr = data.shippingAddress;
          if (addr) {
            if (typeof addr.name === 'string') setName(addr.name);
            if (typeof addr.line1 === 'string') setLine1(addr.line1);
            if (typeof addr.city === 'string') setCity(addr.city);
            if (typeof addr.state === 'string') setState(addr.state);
            if (typeof addr.postalCode === 'string') setPostalCode(addr.postalCode);
          }
          if (Array.isArray(data.cartSnapshot) && data.cartSnapshot.length > 0) {
            for (const snap of data.cartSnapshot) {
              if (!snap.variantId) continue;
              addItem({
                productId: snap.variantId,
                variantId: snap.variantId,
                handle: 'recovered-item',
                title: snap.title ?? 'Cart Item',
                variantTitle: 'Standard',
                imageUrl: null,
                unitPriceMinor: snap.priceMinor ?? 0,
                quantity: snap.quantity || 1,
              });
            }
          }
          setRecoveredNote('We restored your saved checkout details.');
        },
      )
      .catch(() => {});
  }, [tenantId, recoveryToken, addItem]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (items.length === 0) return;
    setSubmitting(true);
    setError(null);

    try {
      const apiBase = getPublicApiBase();
      const res = await fetch(`${apiBase}/v1/storefront/${tenantId}/checkout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerEmail: email,
          customerName: name,
          customerPhone: phone || undefined,
          discountCode: discountCode || undefined,
          shippingRateId: selectedRateId || undefined,
          codOtpCode: requiresCodOtp ? codOtpCode.trim() : undefined,
          recoveryToken: recoveryToken || undefined,
          paymentMethod,
          shippingAddress: {
            line1,
            city,
            state,
            postalCode,
            country: manifest.store.locale.endsWith('IN') ? 'IN' : 'US',
          },
          items: items.map((i) => ({ variantId: i.variantId, quantity: i.quantity })),
        }),
      });
      const data = (await res.json()) as {
        orderNumber?: string;
        stripeCheckoutUrl?: string;
        razorpay?: { keyId: string; orderId: string; amountMinor: number; currency: string };
        message?: string;
        error?: string;
      };
      if (!res.ok || !data.orderNumber) {
        throw new Error(data.message || data.error || 'Checkout failed.');
      }

      if (paymentMethod === 'stripe' && data.stripeCheckoutUrl) {
        clearCart();
        window.location.href = data.stripeCheckoutUrl;
        return;
      }

      if (paymentMethod === 'razorpay' && data.razorpay) {
        const loaded = await loadRazorpayScript();
        const Rzp = (window as RazorpayWindow).Razorpay;
        if (!loaded || !Rzp) {
          throw new Error('Could not load Razorpay Checkout. Please retry or select COD.');
        }

        const rzp = new Rzp({
          key: data.razorpay.keyId,
          amount: data.razorpay.amountMinor,
          currency: data.razorpay.currency,
          order_id: data.razorpay.orderId,
          name: manifest.store.name,
          description: `Order ${data.orderNumber}`,
          prefill: { name, email, contact: phone },
          handler: async (resp: {
            razorpay_order_id: string;
            razorpay_payment_id: string;
            razorpay_signature: string;
          }) => {
            try {
              const verifyRes = await fetch(
                `${apiBase}/v1/storefront/${tenantId}/checkout/verify-razorpay`,
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    orderNumber: data.orderNumber,
                    razorpayOrderId: resp.razorpay_order_id,
                    razorpayPaymentId: resp.razorpay_payment_id,
                    razorpaySignature: resp.razorpay_signature,
                  }),
                },
              );
              if (!verifyRes.ok) {
                setError('Payment verification failed. Contact support with your order number.');
                setSubmitting(false);
                return;
              }
              clearCart();
              router.push(`/orders/${encodeURIComponent(data.orderNumber ?? '')}`);
            } catch {
              setError('Network error while confirming payment.');
              setSubmitting(false);
            }
          },
          modal: {
            ondismiss: () => setSubmitting(false),
          },
        });
        rzp.open();
        return;
      }

      clearCart();
      router.push(`/orders/${encodeURIComponent(data.orderNumber)}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete checkout.');
      setSubmitting(false);
    }
  };

  return (
    <StoreChrome manifest={manifest}>
      <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto px-6 py-12">
        <div className="mb-6 flex items-center gap-2">
          <Lock className="h-4 w-4" style={{ color: 'var(--bb-primary)' }} />
          <h1 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-3xl font-bold">
            Secure Checkout
          </h1>
        </div>

        {items.length === 0 ? (
          <div className="rounded-xl border p-12 text-center">
            <p className="text-sm">Your cart is empty.</p>
            <a
              href="/collections/all"
              className="mt-4 inline-block text-sm font-semibold underline"
            >
              Return to catalog
            </a>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <form onSubmit={handleSubmit} className="space-y-6 lg:col-span-7">
              {recoveredNote && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  {recoveredNote}
                </div>
              )}
              {error && (
                <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
                  {error}
                </div>
              )}

              <div className="space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wide">Contact Information</h2>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => captureCheckoutSession(email)}
                  placeholder="Email address"
                  style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                  className="w-full bg-white px-4 py-2.5 text-sm"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Full name"
                    style={{
                      border: '1px solid var(--bb-border)',
                      borderRadius: 'var(--bb-radius)',
                    }}
                    className="w-full bg-white px-4 py-2.5 text-sm"
                  />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="Phone number (optional)"
                    style={{
                      border: '1px solid var(--bb-border)',
                      borderRadius: 'var(--bb-radius)',
                    }}
                    className="w-full bg-white px-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <h2 className="text-sm font-bold uppercase tracking-wide">Shipping Address</h2>
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="Street address, apartment, suite"
                  style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                  className="w-full bg-white px-4 py-2.5 text-sm"
                />
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    style={{
                      border: '1px solid var(--bb-border)',
                      borderRadius: 'var(--bb-radius)',
                    }}
                    className="w-full bg-white px-4 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    placeholder="State"
                    style={{
                      border: '1px solid var(--bb-border)',
                      borderRadius: 'var(--bb-radius)',
                    }}
                    className="w-full bg-white px-4 py-2.5 text-sm"
                  />
                  <input
                    type="text"
                    required
                    value={postalCode}
                    onChange={(e) => setPostalCode(e.target.value)}
                    placeholder="PIN / ZIP"
                    style={{
                      border: '1px solid var(--bb-border)',
                      borderRadius: 'var(--bb-radius)',
                    }}
                    className="w-full bg-white px-4 py-2.5 text-sm"
                  />
                </div>
              </div>

              {shippingQuotes.length > 0 && (
                <div className="space-y-2">
                  <h2 className="text-sm font-bold uppercase tracking-wide">Shipping Method</h2>
                  {shippingQuotes.map((q) => (
                    <label
                      key={q.id}
                      style={{
                        border: `1px solid ${selectedRateId === q.id ? 'var(--bb-primary)' : 'var(--bb-border)'}`,
                        backgroundColor: 'var(--bb-surface)',
                        borderRadius: 'var(--bb-radius)',
                      }}
                      className="flex cursor-pointer items-center justify-between gap-3 p-3.5 text-sm"
                    >
                      <div className="flex items-center gap-2.5">
                        <input
                          type="radio"
                          name="shippingRate"
                          checked={selectedRateId === q.id}
                          onChange={() => setSelectedRateId(q.id)}
                        />
                        <div>
                          <div className="font-medium">{q.name}</div>
                          <div style={{ color: 'var(--bb-muted)' }} className="text-xs">
                            ETA: {q.estimatedDays}
                          </div>
                        </div>
                      </div>
                      <span className="font-semibold">
                        {q.amountMinor === 0
                          ? 'Free'
                          : formatMoney(
                              q.amountMinor,
                              manifest.store.currency,
                              manifest.store.locale,
                            )}
                      </span>
                    </label>
                  ))}
                </div>
              )}

              <div className="space-y-2.5">
                <h2 className="text-sm font-bold uppercase tracking-wide">Payment Method</h2>
                {availableMethods.razorpay && (
                  <label
                    style={{
                      border: `1px solid ${paymentMethod === 'razorpay' ? 'var(--bb-primary)' : 'var(--bb-border)'}`,
                      backgroundColor: 'var(--bb-surface)',
                      borderRadius: 'var(--bb-radius)',
                    }}
                    className="flex cursor-pointer items-center gap-3 p-4 text-sm font-medium"
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'razorpay'}
                      onChange={() => setPaymentMethod('razorpay')}
                    />
                    <div>
                      Razorpay (UPI, Cards, Netbanking)
                      <p style={{ color: 'var(--bb-muted)' }} className="text-xs font-normal">
                        Pay securely directly to this store&apos;s Razorpay account.
                      </p>
                    </div>
                  </label>
                )}
                {availableMethods.stripe && (
                  <label
                    style={{
                      border: `1px solid ${paymentMethod === 'stripe' ? 'var(--bb-primary)' : 'var(--bb-border)'}`,
                      backgroundColor: 'var(--bb-surface)',
                      borderRadius: 'var(--bb-radius)',
                    }}
                    className="flex cursor-pointer items-center gap-3 p-4 text-sm font-medium"
                  >
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'stripe'}
                      onChange={() => setPaymentMethod('stripe')}
                    />
                    <div>
                      Stripe Checkout (Cards, Wallets)
                      <p style={{ color: 'var(--bb-muted)' }} className="text-xs font-normal">
                        Redirect securely to Stripe to complete your purchase.
                      </p>
                    </div>
                  </label>
                )}
                <label
                  style={{
                    border: `1px solid ${paymentMethod === 'cod' ? 'var(--bb-primary)' : 'var(--bb-border)'}`,
                    backgroundColor: 'var(--bb-surface)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="flex cursor-pointer items-center gap-3 p-4 text-sm font-medium"
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    checked={paymentMethod === 'cod'}
                    onChange={() => setPaymentMethod('cod')}
                  />
                  <div>
                    Cash on Delivery (COD) — Pay when your order arrives
                    {!availableMethods.razorpay && !availableMethods.stripe && (
                      <p style={{ color: 'var(--bb-muted)' }} className="text-xs font-normal">
                        Online payment gateways appear automatically once connected by this merchant
                        in Admin → Plugins.
                      </p>
                    )}
                  </div>
                </label>
              </div>

              {requiresCodOtp && (
                <div
                  style={{
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                    backgroundColor: 'var(--bb-surface)',
                  }}
                  className="space-y-2.5 p-4"
                >
                  <div className="text-xs font-semibold">
                    COD Verification Required (orders ≥{' '}
                    {formatMoney(
                      checkoutCfg.codOtpThresholdMinor,
                      manifest.store.currency,
                      manifest.store.locale,
                    )}
                    )
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      required
                      maxLength={6}
                      value={codOtpCode}
                      onChange={(e) => setCodOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="Enter 6-digit OTP"
                      style={{
                        border: '1px solid var(--bb-border)',
                        borderRadius: 'var(--bb-radius)',
                      }}
                      className="h-10 flex-1 bg-white px-3 text-sm tracking-widest"
                    />
                    <button
                      type="button"
                      disabled={sendingCodOtp}
                      onClick={handleSendCodOtp}
                      style={{
                        border: '1px solid var(--bb-primary)',
                        color: 'var(--bb-primary)',
                        borderRadius: 'var(--bb-radius)',
                      }}
                      className="h-10 px-4 text-xs font-semibold hover:bg-black/5"
                    >
                      {sendingCodOtp ? 'Sending…' : codOtpSent ? 'Resend OTP' : 'Send OTP'}
                    </button>
                  </div>
                  {codOtpSent && (
                    <p className="text-xs text-emerald-700">
                      6-digit verification code sent to {email}.
                    </p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <input
                  type="text"
                  value={discountCode}
                  onChange={(e) => setDiscountCode(e.target.value)}
                  placeholder="Discount code (optional)"
                  style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                  className="w-full bg-white px-4 py-2.5 text-xs uppercase"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                style={{
                  backgroundColor: 'var(--bb-primary)',
                  color: 'var(--bb-primary-fg)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="flex h-12 w-full items-center justify-center gap-2 text-sm font-semibold hover:opacity-90 disabled:opacity-50"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Processing order...
                  </>
                ) : paymentMethod === 'cod' ? (
                  `Place Order · ${formatMoney(estTotalMinor, manifest.store.currency, manifest.store.locale)}`
                ) : (
                  `Pay Now · ${formatMoney(estTotalMinor, manifest.store.currency, manifest.store.locale)}`
                )}
              </button>
            </form>

            <aside
              style={{
                backgroundColor: 'var(--bb-surface)',
                border: '1px solid var(--bb-border)',
                borderRadius: 'var(--bb-radius)',
              }}
              className="h-fit space-y-4 p-6 lg:col-span-5"
            >
              <h2 className="text-sm font-bold uppercase tracking-wide">
                Order Items ({items.length})
              </h2>
              <ul className="space-y-3">
                {items.map((item) => (
                  <li key={item.variantId} className="flex items-center gap-3 text-sm">
                    <div className="h-14 w-14 shrink-0 overflow-hidden rounded-md bg-slate-100">
                      {item.imageUrl && (
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{item.title}</p>
                      <p style={{ color: 'var(--bb-muted)' }} className="text-xs">
                        {item.variantTitle} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-semibold">
                      {formatMoney(
                        item.unitPriceMinor * item.quantity,
                        manifest.store.currency,
                        manifest.store.locale,
                      )}
                    </span>
                  </li>
                ))}
              </ul>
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
                <div className="flex justify-between">
                  <span style={{ color: 'var(--bb-muted)' }}>Shipping</span>
                  <span>
                    {selectedShippingMinor === 0
                      ? 'Free'
                      : formatMoney(
                          selectedShippingMinor,
                          manifest.store.currency,
                          manifest.store.locale,
                        )}
                  </span>
                </div>
                <div className="flex justify-between text-xs" style={{ color: 'var(--bb-muted)' }}>
                  <span>
                    {isIntraState ? 'CGST + SGST' : 'IGST'} ({checkoutCfg.defaultTaxRate}%{' '}
                    {checkoutCfg.taxInclusive ? 'incl.' : 'excl.'})
                  </span>
                  <span>
                    {formatMoney(estTaxMinor, manifest.store.currency, manifest.store.locale)}
                  </span>
                </div>
                <div
                  style={{ borderColor: 'var(--bb-border)' }}
                  className="flex justify-between border-t pt-2 text-base font-bold"
                >
                  <span>Total</span>
                  <span>
                    {formatMoney(estTotalMinor, manifest.store.currency, manifest.store.locale)}
                  </span>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>
    </StoreChrome>
  );
}
