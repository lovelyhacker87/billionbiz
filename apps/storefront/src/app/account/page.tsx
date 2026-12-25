'use client';

import { StoreButton, StoreHeading, formatThemeMoney } from '@/lib/legacy-theme-blocks';
import { type FormEvent, useState } from 'react';
import { useStorefront } from '../../components/StorefrontProvider';
import { API_BASE_URL } from '../../lib/storefront-shared';

interface OrderSummary {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  currency: string;
  totalMinor: number;
  createdAt: string;
}

export default function AccountPage() {
  const { data } = useStorefront();
  const [email, setEmail] = useState('');
  const [orderNumber, setOrderNumber] = useState('');
  const [orders, setOrders] = useState<OrderSummary[] | null>(null);
  const [busy, setBusy] = useState(false);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const qs = new URLSearchParams({ email });
      if (orderNumber.trim()) qs.set('orderNumber', orderNumber.trim());
      const res = await fetch(
        `${API_BASE_URL}/api/v1/storefront/${encodeURIComponent(data.store.slug)}/orders/lookup?${qs}`,
      );
      const body = await res.json();
      setOrders(body.orders ?? []);
    } catch {
      setOrders([]);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-2xl px-4 py-14 sm:px-6">
      <StoreHeading level="h1">Track Your Orders</StoreHeading>
      <p className="mt-2 text-sm text-slate-600">
        Enter the email address used during checkout to view your orders at {data.store.name}.
      </p>

      <form
        onSubmit={handleLookup}
        className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-white p-6"
      >
        <input
          type="email"
          required
          placeholder="Email address"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm"
        />
        <input
          placeholder="Order number (optional)"
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          className="h-11 w-full rounded-xl border border-slate-200 px-4 text-sm"
        />
        <StoreButton type="submit" fullWidth disabled={busy}>
          {busy ? 'Searching...' : 'Look Up Orders'}
        </StoreButton>
      </form>

      {orders !== null && (
        <div className="mt-6 space-y-3">
          {orders.length === 0 ? (
            <p className="text-sm text-slate-500">No matching orders found.</p>
          ) : (
            orders.map((o) => (
              <div
                key={o.id}
                className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <div className="font-mono text-sm font-bold text-slate-900">{o.orderNumber}</div>
                  <div className="text-xs text-slate-500">
                    {o.status} · {o.paymentStatus}
                  </div>
                </div>
                <div className="text-sm font-bold text-slate-900">
                  {formatThemeMoney(o.totalMinor, o.currency)}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
}
