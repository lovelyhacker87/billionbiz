'use client';

import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import { Loader2 } from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { formatMoney, getPublicApiBase } from '../lib/store-project-loader';
import { StoreChrome } from './StoreChrome';

interface BuyerOrderRow {
  orderNumber: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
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
  const [email, setEmail] = useState('');
  const [orders, setOrders] = useState<BuyerOrderRow[] | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch(
        `${getPublicApiBase()}/v1/storefront/${tenantId}/account/orders?email=${encodeURIComponent(email)}`,
      );
      const data = (await res.json()) as { orders?: BuyerOrderRow[] };
      setOrders(data.orders ?? []);
    } catch {
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <StoreChrome manifest={manifest}>
      <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto max-w-2xl px-6 py-12">
        <h1 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-3xl font-bold">
          Your Orders — {manifest.store.name}
        </h1>
        <p style={{ color: 'var(--bb-muted)' }} className="mt-2 text-sm">
          Enter the email address you used at checkout to look up your orders strictly on this
          store.
        </p>

        <form onSubmit={handleLookup} className="mt-6 flex gap-3">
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
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : 'View Orders'}
          </button>
        </form>

        {orders !== null && (
          <div className="mt-8 space-y-3">
            {orders.length === 0 ? (
              <p className="text-sm" style={{ color: 'var(--bb-muted)' }}>
                No orders found for {email} on {manifest.store.name}.
              </p>
            ) : (
              orders.map((ord) => (
                <a
                  key={ord.orderNumber}
                  href={`/orders/${encodeURIComponent(ord.orderNumber)}`}
                  style={{
                    backgroundColor: 'var(--bb-surface)',
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="flex items-center justify-between p-4 hover:shadow-sm"
                >
                  <div>
                    <div className="text-sm font-bold">{ord.orderNumber}</div>
                    <div style={{ color: 'var(--bb-muted)' }} className="text-xs">
                      {new Date(ord.createdAt).toLocaleDateString()} · {ord.fulfillmentStatus}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold">
                      {formatMoney(ord.totalMinor, ord.currency, manifest.store.locale)}
                    </div>
                    <div className="text-xs uppercase opacity-70">{ord.status}</div>
                  </div>
                </a>
              ))
            )}
          </div>
        )}
      </div>
    </StoreChrome>
  );
}
