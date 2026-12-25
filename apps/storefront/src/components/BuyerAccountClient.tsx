'use client';

import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import { FileDown, Loader2, RotateCcw, ShieldCheck } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { formatMoney, getPublicApiBase } from '../lib/store-project-loader';
import { StoreChrome } from './StoreChrome';

interface BuyerOrderRow {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  trackingNumber?: string | null;
  trackingCarrier?: string | null;
  totalMinor: number;
  currency: string;
  createdAt: string;
}

export function BuyerAccountClient({
  manifest,
  tenantId,
}: {
  manifest: StoreProjectManifest;
  tenantId: string;
}) {
  const apiBase = getPublicApiBase();
  const [step, setStep] = useState<'email' | 'otp' | 'orders'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [orders, setOrders] = useState<BuyerOrderRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [returnOrderNo, setReturnOrderNo] = useState<string | null>(null);
  const [returnReason, setReturnReason] = useState('');
  const [returnBusy, setReturnBusy] = useState(false);

  const handleSendOtp = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`${apiBase}/v1/storefront/${tenantId}/account/otp/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      if (!res.ok) throw new Error('Could not send login code. Please try again.');
      setStep('otp');
      setNotice(`We sent a 6-digit sign-in code to ${email}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to send OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${apiBase}/v1/storefront/${tenantId}/account/otp/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase(), code: code.trim() }),
      });
      const data = (await res.json()) as { orders?: BuyerOrderRow[]; error?: string };
      if (!res.ok) {
        throw new Error(
          data.error === 'INVALID_OTP' ? 'Invalid or expired code.' : 'Login failed.',
        );
      }
      setOrders(data.orders ?? []);
      setStep('orders');
      setNotice(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmitReturn = async (e: FormEvent) => {
    e.preventDefault();
    if (!returnOrderNo || returnReason.trim().length < 5) return;
    setReturnBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `${apiBase}/v1/storefront/${tenantId}/orders/${encodeURIComponent(returnOrderNo)}/returns`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            customerEmail: email.trim().toLowerCase(),
            reason: returnReason.trim(),
          }),
        },
      );
      if (!res.ok) throw new Error('Could not submit return request.');
      setNotice(`Return request submitted for order ${returnOrderNo}.`);
      setReturnOrderNo(null);
      setReturnReason('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Return request failed.');
    } finally {
      setReturnBusy(false);
    }
  };

  return (
    <StoreChrome manifest={manifest}>
      <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto max-w-2xl px-6 py-12">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5" style={{ color: 'var(--bb-primary)' }} />
          <h1 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-3xl font-bold">
            Your Account — {manifest.store.name}
          </h1>
        </div>
        <p style={{ color: 'var(--bb-muted)' }} className="mt-2 text-sm">
          Sign in securely with a one-time 6-digit email code to view orders, track shipments,
          download GST invoices, or request returns.
        </p>

        {error && (
          <div className="mt-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {notice}
          </div>
        )}

        {step === 'email' && (
          <form onSubmit={handleSendOtp} className="mt-6 flex gap-3">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
              className="flex-1 bg-white px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              disabled={loading}
              style={{
                backgroundColor: 'var(--bb-primary)',
                color: 'var(--bb-primary-fg)',
                borderRadius: 'var(--bb-radius)',
              }}
              className="px-6 text-sm font-semibold"
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Send Login Code'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyOtp} className="mt-6 space-y-3">
            <div className="flex gap-3">
              <input
                type="text"
                required
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="6-digit code"
                style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                className="flex-1 bg-white px-4 py-2.5 text-sm tracking-widest"
              />
              <button
                type="submit"
                disabled={loading || code.length !== 6}
                style={{
                  backgroundColor: 'var(--bb-primary)',
                  color: 'var(--bb-primary-fg)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="px-6 text-sm font-semibold disabled:opacity-50"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify & Sign In'}
              </button>
            </div>
            <button
              type="button"
              onClick={() => {
                setStep('email');
                setCode('');
                setNotice(null);
              }}
              className="text-xs underline opacity-75"
            >
              Use a different email address
            </button>
          </form>
        )}

        {step === 'orders' && (
          <div className="mt-8 space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: 'var(--bb-muted)' }}>
                Signed in as <strong>{email}</strong>
              </span>
              <button
                type="button"
                onClick={() => {
                  setStep('email');
                  setOrders([]);
                  setCode('');
                }}
                className="underline"
              >
                Sign out
              </button>
            </div>

            {returnOrderNo && (
              <form
                onSubmit={handleSubmitReturn}
                style={{
                  border: '1px solid var(--bb-border)',
                  borderRadius: 'var(--bb-radius)',
                  backgroundColor: 'var(--bb-surface)',
                }}
                className="space-y-3 p-4"
              >
                <div className="text-sm font-semibold">Request Return — {returnOrderNo}</div>
                <textarea
                  required
                  minLength={5}
                  rows={2}
                  value={returnReason}
                  onChange={(e) => setReturnReason(e.target.value)}
                  placeholder="Describe the issue or reason for return..."
                  style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                  className="w-full bg-white p-3 text-xs"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={returnBusy}
                    style={{
                      backgroundColor: 'var(--bb-primary)',
                      color: 'var(--bb-primary-fg)',
                      borderRadius: 'var(--bb-radius)',
                    }}
                    className="h-9 px-4 text-xs font-semibold"
                  >
                    {returnBusy ? 'Submitting…' : 'Submit Return Request'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setReturnOrderNo(null);
                      setReturnReason('');
                    }}
                    className="h-9 px-3 text-xs underline"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            )}

            {orders.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--bb-muted)' }}>
                No orders found for {email} on {manifest.store.name}.
              </p>
            ) : (
              orders.map((ord) => (
                <div
                  key={ord.orderNumber}
                  style={{
                    backgroundColor: 'var(--bb-surface)',
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="space-y-3 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <a
                        href={`/orders/${encodeURIComponent(ord.orderNumber)}`}
                        className="text-sm font-bold hover:underline"
                      >
                        {ord.orderNumber}
                      </a>
                      <div style={{ color: 'var(--bb-muted)' }} className="text-xs">
                        {new Date(ord.createdAt).toLocaleDateString()} · {ord.fulfillmentStatus}
                        {ord.trackingNumber
                          ? ` · ${ord.trackingCarrier ?? 'Carrier'}: ${ord.trackingNumber}`
                          : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-bold">
                        {formatMoney(ord.totalMinor, ord.currency, manifest.store.locale)}
                      </div>
                      <div className="text-xs uppercase opacity-70">{ord.status}</div>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-3 border-t border-black/5 pt-2.5 text-xs font-semibold">
                    <a
                      href={`${apiBase}/v1/storefront/${tenantId}/orders/${encodeURIComponent(ord.orderNumber)}/invoice.pdf`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 hover:underline"
                    >
                      <FileDown className="h-3.5 w-3.5" /> GST Invoice (PDF)
                    </a>
                    {ord.status !== 'CANCELLED' && (
                      <button
                        type="button"
                        onClick={() => {
                          setReturnOrderNo(ord.orderNumber);
                          setReturnReason('');
                        }}
                        className="inline-flex items-center gap-1 hover:underline"
                      >
                        <RotateCcw className="h-3.5 w-3.5" /> Request Return
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </StoreChrome>
  );
}
