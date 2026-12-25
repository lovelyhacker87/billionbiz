import { Badge, Button, Card } from '@billionbiz/ui';
import { FileDown, Loader2, RotateCcw, Send, Truck } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { type V1Order, adminV1Api, formatAdminMoney } from '../../lib/adminV1Api';

export function OrdersPage() {
  const { store } = useActiveStore();
  const storeId = store?.id ?? '';
  const [orders, setOrders] = useState<V1Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionNote, setActionNote] = useState<string | null>(null);
  const [fulfillOrderId, setFulfillOrderId] = useState<string | null>(null);
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingCarrier, setTrackingCarrier] = useState('Shiprocket');
  const [refundOrder, setRefundOrder] = useState<V1Order | null>(null);
  const [refundAmountRupees, setRefundAmountRupees] = useState('');
  const [refundReason, setRefundReason] = useState('Customer requested refund');
  const [refundRestock, setRefundRestock] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const res = await adminV1Api.listOrders(storeId);
      setOrders(res.orders);
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2]">Orders</h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Real-time orders from your storefront with tracking fulfillment and atomic cancel/restock.
        </p>
      </div>

      {actionError && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {actionError}
        </div>
      )}
      {actionNote && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {actionNote}
        </div>
      )}

      {refundOrder && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Refund Order — {refundOrder.orderNumber}</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
            <input
              type="number"
              min={1}
              step="0.01"
              placeholder={`Amount (max ${(refundOrder.totalMinor / 100).toFixed(2)})`}
              value={refundAmountRupees}
              onChange={(e) => setRefundAmountRupees(e.target.value)}
              className="h-10 rounded-lg border border-[var(--bb-border-default)] px-3 text-sm"
            />
            <input
              placeholder="Reason"
              value={refundReason}
              onChange={(e) => setRefundReason(e.target.value)}
              className="h-10 rounded-lg border border-[var(--bb-border-default)] px-3 text-sm md:col-span-2"
            />
            <label className="flex items-center gap-2 text-xs font-medium">
              <input
                type="checkbox"
                checked={refundRestock}
                onChange={(e) => setRefundRestock(e.target.checked)}
              />
              Restock returned items
            </label>
          </div>
          <div className="mt-3 flex gap-2">
            <Button
              size="sm"
              disabled={busyId === refundOrder.id}
              onClick={async () => {
                setActionError(null);
                setActionNote(null);
                setBusyId(refundOrder.id);
                try {
                  const amountMinor = refundAmountRupees.trim()
                    ? Math.round(Number(refundAmountRupees) * 100)
                    : undefined;
                  await adminV1Api.refundOrder(storeId, refundOrder.id, {
                    amountMinor,
                    reason: refundReason,
                    restock: refundRestock,
                  });
                  setActionNote(`Refund initiated for ${refundOrder.orderNumber}.`);
                  setRefundOrder(null);
                  setRefundAmountRupees('');
                  await load();
                } catch (err) {
                  setActionError(err instanceof Error ? err.message : 'Refund failed.');
                } finally {
                  setBusyId(null);
                }
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Process Refund
            </Button>
            <Button size="sm" variant="secondary" onClick={() => setRefundOrder(null)}>
              Cancel
            </Button>
          </div>
        </Card>
      )}

      {fulfillOrderId && (
        <Card className="p-5">
          <h2 className="mb-3 text-sm font-semibold">Fulfill Order</h2>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            <input
              placeholder="Tracking number (e.g. SR123456)"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              className="h-10 rounded-lg border border-[var(--bb-border-default)] px-3 text-sm"
            />
            <input
              placeholder="Carrier"
              value={trackingCarrier}
              onChange={(e) => setTrackingCarrier(e.target.value)}
              className="h-10 rounded-lg border border-[var(--bb-border-default)] px-3 text-sm"
            />
            <div className="flex gap-2">
              <Button
                onClick={async () => {
                  if (!trackingNumber.trim()) return;
                  await adminV1Api.fulfillOrder(storeId, fulfillOrderId, {
                    trackingNumber: trackingNumber.trim(),
                    trackingCarrier,
                  });
                  setFulfillOrderId(null);
                  setTrackingNumber('');
                  await load();
                }}
              >
                <Truck className="h-4 w-4" /> Mark fulfilled
              </Button>
              <Button variant="secondary" onClick={() => setFulfillOrderId(null)}>
                Cancel
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card className="overflow-hidden">
        {loading ? (
          <div className="flex items-center gap-2 p-6 text-sm">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading orders…
          </div>
        ) : orders.length === 0 ? (
          <div className="p-10 text-center text-sm text-[var(--bb-text-secondary)]">
            No orders placed yet. Place a test order on your live storefront!
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[14px]">
              <thead className="bg-[var(--bb-surface-muted)] text-[12px] font-semibold text-[var(--bb-text-secondary)]">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Total</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--bb-border-subtle)]">
                {orders.map((ord) => (
                  <tr key={ord.id}>
                    <td className="px-4 py-3.5">
                      <div className="font-semibold">{ord.orderNumber}</div>
                      <div className="text-[11px] text-[var(--bb-text-tertiary)]">
                        {ord.items.length} item{ord.items.length === 1 ? '' : 's'}
                        {ord.trackingNumber
                          ? ` · ${ord.trackingCarrier}: ${ord.trackingNumber}`
                          : ''}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-[13px]">{ord.customerEmail}</td>
                    <td className="px-4 py-3.5">
                      <Badge
                        tone={
                          ord.status === 'FULFILLED'
                            ? 'success'
                            : ord.status === 'CANCELLED'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {ord.status}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 font-semibold">
                      {formatAdminMoney(ord.totalMinor, ord.currency)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Download GST Tax Invoice (PDF)"
                          onClick={async () => {
                            setActionError(null);
                            try {
                              await adminV1Api.downloadInvoicePdf(storeId, ord.id, ord.orderNumber);
                            } catch (err) {
                              setActionError(
                                err instanceof Error ? err.message : 'Invoice download failed.',
                              );
                            }
                          }}
                        >
                          <FileDown className="h-3.5 w-3.5" /> Invoice
                        </Button>
                        {ord.status !== 'FULFILLED' && ord.status !== 'CANCELLED' && (
                          <>
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={busyId === ord.id}
                              onClick={async () => {
                                setActionError(null);
                                setActionNote(null);
                                setBusyId(ord.id);
                                try {
                                  await adminV1Api.createShiprocketShipment(storeId, ord.id);
                                  setActionNote(
                                    `Shiprocket shipment created for ${ord.orderNumber}.`,
                                  );
                                  await load();
                                } catch (err) {
                                  setActionError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Shiprocket dispatch failed.',
                                  );
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                            >
                              <Send className="h-3.5 w-3.5" /> Shiprocket
                            </Button>
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => setFulfillOrderId(ord.id)}
                            >
                              Fulfill
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={async () => {
                                setActionError(null);
                                await adminV1Api.cancelOrder(storeId, ord.id);
                                await load();
                              }}
                            >
                              Cancel
                            </Button>
                          </>
                        )}
                        {ord.status !== 'CANCELLED' && ord.paymentStatus !== 'REFUNDED' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setRefundOrder(ord);
                              setRefundAmountRupees((ord.totalMinor / 100).toFixed(2));
                              setRefundRestock(false);
                            }}
                          >
                            <RotateCcw className="h-3.5 w-3.5" /> Refund
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
