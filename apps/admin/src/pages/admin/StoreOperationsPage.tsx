import { Badge, Button, Card } from '@billionbiz/ui';
import { Bell, Loader2, Plus, RotateCcw, ShieldCheck, Star, Trash2, Truck } from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { adminV1Api, formatAdminMoney } from '../../lib/adminV1Api';

type TabKey = 'shipping' | 'config' | 'notifications' | 'returns' | 'reviews';

const TABS: Array<{ key: TabKey; label: string; icon: typeof Truck }> = [
  { key: 'shipping', label: 'Shipping Zones', icon: Truck },
  { key: 'config', label: 'GST, Pixels & COD', icon: ShieldCheck },
  { key: 'notifications', label: 'Notifications', icon: Bell },
  { key: 'returns', label: 'Returns / RMA', icon: RotateCcw },
  { key: 'reviews', label: 'Reviews', icon: Star },
];

export function StoreOperationsPage() {
  const { store } = useActiveStore();
  const storeId = store?.id ?? '';
  const [tab, setTab] = useState<TabKey>('shipping');
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  // Shipping
  const [zones, setZones] = useState<
    Awaited<ReturnType<typeof adminV1Api.listShippingZones>>['zones']
  >([]);
  const [zoneName, setZoneName] = useState('');
  const [zoneCountries, setZoneCountries] = useState('IN');
  const [zoneStates, setZoneStates] = useState('');
  const [rateZoneId, setRateZoneId] = useState('');
  const [rateName, setRateName] = useState('Standard Shipping');
  const [rateType, setRateType] = useState<'FLAT' | 'FREE_ABOVE' | 'WEIGHT'>('FLAT');
  const [rateAmount, setRateAmount] = useState('49');
  const [rateFreeAbove, setRateFreeAbove] = useState('999');
  const [rateEta, setRateEta] = useState('3-5 business days');

  // Store Config (GST / Pixels / COD Shield)
  const [taxInclusive, setTaxInclusive] = useState(true);
  const [gstin, setGstin] = useState('');
  const [originState, setOriginState] = useState('');
  const [defaultTaxRate, setDefaultTaxRate] = useState('18');
  const [metaPixelId, setMetaPixelId] = useState('');
  const [ga4MeasurementId, setGa4MeasurementId] = useState('');
  const [gtmContainerId, setGtmContainerId] = useState('');
  const [codOtpEnabled, setCodOtpEnabled] = useState(false);
  const [codOtpThreshold, setCodOtpThreshold] = useState('2000');
  const [highRiskAutoFlag, setHighRiskAutoFlag] = useState(true);

  // Notifications
  const [channels, setChannels] = useState<
    Awaited<ReturnType<typeof adminV1Api.listNotificationChannels>>['channels']
  >([]);
  const [chanType, setChanType] = useState<'whatsapp_cloud' | 'custom_webhook'>('whatsapp_cloud');
  const [chanEnabled, setChanEnabled] = useState(true);
  const [chanToken, setChanToken] = useState('');
  const [chanPhoneId, setChanPhoneId] = useState('');
  const [chanWebhookUrl, setChanWebhookUrl] = useState('');

  // Returns & Reviews
  const [returns, setReturns] = useState<
    Awaited<ReturnType<typeof adminV1Api.listReturns>>['returns']
  >([]);
  const [reviews, setReviews] = useState<
    Awaited<ReturnType<typeof adminV1Api.listReviews>>['reviews']
  >([]);

  const loadAll = useCallback(async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const [zRes, cRes, nRes, retRes, revRes] = await Promise.all([
        adminV1Api.listShippingZones(storeId),
        adminV1Api.getStoreConfig(storeId),
        adminV1Api.listNotificationChannels(storeId),
        adminV1Api.listReturns(storeId),
        adminV1Api.listReviews(storeId),
      ]);
      setZones(zRes.zones);
      if (!rateZoneId && zRes.zones[0]) setRateZoneId(zRes.zones[0].id);

      setTaxInclusive(cRes.taxConfigJson.taxInclusive);
      setGstin(cRes.taxConfigJson.gstin ?? '');
      setOriginState(cRes.taxConfigJson.originState ?? '');
      setDefaultTaxRate(String(cRes.taxConfigJson.defaultTaxRate ?? 18));
      setMetaPixelId(cRes.trackingPixelsJson.metaPixelId ?? '');
      setGa4MeasurementId(cRes.trackingPixelsJson.ga4MeasurementId ?? '');
      setGtmContainerId(cRes.trackingPixelsJson.gtmContainerId ?? '');
      setCodOtpEnabled(cRes.checkoutSettingsJson.codOtpEnabled);
      setCodOtpThreshold(String((cRes.checkoutSettingsJson.codOtpThresholdMinor ?? 200000) / 100));
      setHighRiskAutoFlag(cRes.checkoutSettingsJson.highRiskAutoFlag);

      setChannels(nRes.channels);
      setReturns(retRes.returns);
      setReviews(revRes.reviews);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load store operations.');
    } finally {
      setLoading(false);
    }
  }, [storeId, rateZoneId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const flash = (message: string) => {
    setErr(null);
    setMsg(message);
    setTimeout(() => setMsg(null), 3500);
  };

  const handleSaveConfig = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      await adminV1Api.updateStoreConfig(storeId, {
        taxConfigJson: {
          taxInclusive,
          gstin: gstin.trim(),
          originState: originState.trim(),
          defaultTaxRate: Number.parseInt(defaultTaxRate, 10) || 18,
        },
        trackingPixelsJson: {
          metaPixelId: metaPixelId.trim(),
          ga4MeasurementId: ga4MeasurementId.trim(),
          gtmContainerId: gtmContainerId.trim(),
        },
        checkoutSettingsJson: {
          codOtpEnabled,
          codOtpThresholdMinor: Math.max(0, Math.round(Number(codOtpThreshold || 0) * 100)),
          highRiskAutoFlag,
        },
      });
      flash('Saved GST, tracking pixels, and COD RTO Shield settings.');
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save settings.');
    }
  };

  const handleSaveChannel = async (e: FormEvent) => {
    e.preventDefault();
    setErr(null);
    try {
      const config: Record<string, string> =
        chanType === 'whatsapp_cloud'
          ? { phoneNumberId: chanPhoneId.trim(), accessToken: chanToken.trim() }
          : { webhookUrl: chanWebhookUrl.trim(), secret: chanToken.trim() };
      await adminV1Api.saveNotificationChannel(storeId, {
        channel: chanType,
        enabled: chanEnabled,
        events: ['order.confirmed', 'order.shipped', 'checkout.abandoned'],
        config,
      });
      setChanToken('');
      flash('Notification channel encrypted & saved.');
      await loadAll();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save channel.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] leading-[1.2]">Operations &amp; Growth</h1>
        <p className="mt-1 text-[14px] text-[var(--bb-text-secondary)]">
          Configure shipping zones, GST invoices, tracking pixels, COD RTO protection, returns, and
          verified reviews.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2">
        {TABS.map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`inline-flex h-10 items-center gap-2 rounded-[10px] border px-4 text-[13px] font-semibold transition-colors cursor-pointer ${
                active
                  ? 'border-[var(--bb-primary)] bg-[var(--bb-primary)] text-white'
                  : 'border-[var(--bb-border-default)] bg-white text-[var(--bb-text-primary)] hover:bg-[var(--bb-surface-muted)]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
              {t.key === 'returns' &&
                returns.filter((r) => r.status === 'REQUESTED').length > 0 && (
                  <Badge tone="warning">
                    {returns.filter((r) => r.status === 'REQUESTED').length}
                  </Badge>
                )}
              {t.key === 'reviews' && reviews.filter((r) => r.status === 'PENDING').length > 0 && (
                <Badge tone="warning">{reviews.filter((r) => r.status === 'PENDING').length}</Badge>
              )}
            </button>
          );
        })}
      </div>

      {err && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {err}
        </div>
      )}
      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {msg}
        </div>
      )}

      {loading ? (
        <Card className="flex items-center gap-2 p-8 text-sm text-[var(--bb-text-secondary)]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading operations…
        </Card>
      ) : (
        <>
          {/* 1. SHIPPING ZONES & RATES */}
          {tab === 'shipping' && (
            <div className="space-y-6">
              <Card className="space-y-4 p-6">
                <h2 className="text-[18px] font-semibold">Add Shipping Zone</h2>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!zoneName.trim()) return;
                    await adminV1Api.createShippingZone(storeId, {
                      name: zoneName.trim(),
                      countries: zoneCountries
                        .split(',')
                        .map((s) => s.trim().toUpperCase())
                        .filter((s) => s.length === 2),
                      states: zoneStates
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    });
                    setZoneName('');
                    setZoneStates('');
                    flash('Shipping zone created.');
                    await loadAll();
                  }}
                  className="grid grid-cols-1 gap-3 md:grid-cols-4"
                >
                  <input
                    required
                    value={zoneName}
                    onChange={(e) => setZoneName(e.target.value)}
                    placeholder="Zone name (e.g. South India)"
                    className="h-10 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                  />
                  <input
                    value={zoneCountries}
                    onChange={(e) => setZoneCountries(e.target.value)}
                    placeholder="Countries (IN, US)"
                    className="h-10 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                  />
                  <input
                    value={zoneStates}
                    onChange={(e) => setZoneStates(e.target.value)}
                    placeholder="States (optional, comma-sep)"
                    className="h-10 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                  />
                  <Button type="submit">
                    <Plus className="h-4 w-4" /> Create zone
                  </Button>
                </form>
              </Card>

              {zones.length > 0 && (
                <Card className="space-y-4 p-6">
                  <h2 className="text-[18px] font-semibold">Add Shipping Rate</h2>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!rateZoneId) return;
                      await adminV1Api.createShippingRate(storeId, {
                        zoneId: rateZoneId,
                        name: rateName.trim(),
                        type: rateType,
                        amountMinor: Math.round(Number(rateAmount || 0) * 100),
                        freeAboveMinor:
                          rateType === 'FREE_ABOVE'
                            ? Math.round(Number(rateFreeAbove || 0) * 100)
                            : null,
                        estimatedDays: rateEta.trim() || '3-5 business days',
                      });
                      flash('Shipping rate added.');
                      await loadAll();
                    }}
                    className="grid grid-cols-1 gap-3 md:grid-cols-6"
                  >
                    <select
                      value={rateZoneId}
                      onChange={(e) => setRateZoneId(e.target.value)}
                      className="h-10 rounded-[10px] border border-[var(--bb-border-default)] bg-white px-3 text-sm"
                    >
                      {zones.map((z) => (
                        <option key={z.id} value={z.id}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                    <input
                      required
                      value={rateName}
                      onChange={(e) => setRateName(e.target.value)}
                      placeholder="Rate name"
                      className="h-10 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                    />
                    <select
                      value={rateType}
                      onChange={(e) =>
                        setRateType(e.target.value as 'FLAT' | 'FREE_ABOVE' | 'WEIGHT')
                      }
                      className="h-10 rounded-[10px] border border-[var(--bb-border-default)] bg-white px-3 text-sm"
                    >
                      <option value="FLAT">Flat Rate</option>
                      <option value="FREE_ABOVE">Free Above Threshold</option>
                      <option value="WEIGHT">Weight Based</option>
                    </select>
                    <input
                      type="number"
                      min={0}
                      value={rateAmount}
                      onChange={(e) => setRateAmount(e.target.value)}
                      placeholder="Cost (₹)"
                      className="h-10 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                    />
                    {rateType === 'FREE_ABOVE' ? (
                      <input
                        type="number"
                        min={0}
                        value={rateFreeAbove}
                        onChange={(e) => setRateFreeAbove(e.target.value)}
                        placeholder="Free above (₹)"
                        className="h-10 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                      />
                    ) : (
                      <input
                        value={rateEta}
                        onChange={(e) => setRateEta(e.target.value)}
                        placeholder="ETA (3-5 days)"
                        className="h-10 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                      />
                    )}
                    <Button type="submit">Add rate</Button>
                  </form>
                </Card>
              )}

              <div className="grid gap-4 md:grid-cols-2">
                {zones.length === 0 ? (
                  <Card className="p-8 text-sm text-[var(--bb-text-secondary)] md:col-span-2">
                    No shipping zones yet. Create your first zone above — Shiprocket live pincode
                    rates will also appear automatically when connected in Plugins &amp; Vault.
                  </Card>
                ) : (
                  zones.map((z) => (
                    <Card key={z.id} className="space-y-3 p-5">
                      <div className="flex items-start justify-between">
                        <div>
                          <h3 className="font-semibold">{z.name}</h3>
                          <p className="text-xs text-[var(--bb-text-secondary)]">
                            {z.countriesJson.join(', ')}
                            {z.statesJson.length > 0 ? ` · ${z.statesJson.join(', ')}` : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await adminV1Api.deleteShippingZone(storeId, z.id);
                            await loadAll();
                          }}
                          className="rounded p-1 text-[var(--bb-danger)] hover:bg-[var(--bb-danger-bg)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                      <ul className="divide-y divide-[var(--bb-border-subtle)] text-xs">
                        {z.rates.length === 0 && (
                          <li className="py-2 text-[var(--bb-text-tertiary)]">No rates added.</li>
                        )}
                        {z.rates.map((r) => (
                          <li key={r.id} className="flex items-center justify-between py-2">
                            <div>
                              <span className="font-medium">{r.name}</span>{' '}
                              <span className="text-[var(--bb-text-tertiary)]">
                                ({r.estimatedDays})
                              </span>
                            </div>
                            <span className="font-semibold">
                              {r.type === 'FREE_ABOVE' && r.freeAboveMinor
                                ? `${formatAdminMoney(r.amountMinor)} (free ≥ ${formatAdminMoney(r.freeAboveMinor)})`
                                : formatAdminMoney(r.amountMinor)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 2. GST / TAX, TRACKING PIXELS & COD RTO SHIELD */}
          {tab === 'config' && (
            <form onSubmit={handleSaveConfig} className="space-y-6">
              <Card className="space-y-4 p-6">
                <h2 className="text-[18px] font-semibold">GST &amp; Tax Settings</h2>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <label className="space-y-1 text-sm">
                    <span className="font-medium">GSTIN</span>
                    <input
                      value={gstin}
                      onChange={(e) => setGstin(e.target.value.toUpperCase())}
                      placeholder="29ABCDE1234F1Z5"
                      className="h-10 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3"
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span className="font-medium">Origin State (for CGST/SGST vs IGST)</span>
                    <input
                      value={originState}
                      onChange={(e) => setOriginState(e.target.value)}
                      placeholder="Karnataka"
                      className="h-10 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3"
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span className="font-medium">Default GST Rate (%)</span>
                    <input
                      type="number"
                      min={0}
                      max={28}
                      value={defaultTaxRate}
                      onChange={(e) => setDefaultTaxRate(e.target.value)}
                      className="h-10 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3"
                    />
                  </label>
                </div>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={taxInclusive}
                    onChange={(e) => setTaxInclusive(e.target.checked)}
                  />
                  Product prices include tax (tax-inclusive pricing)
                </label>
              </Card>

              <Card className="space-y-4 p-6">
                <h2 className="text-[18px] font-semibold">Marketing &amp; Tracking Pixels</h2>
                <p className="text-xs text-[var(--bb-text-secondary)]">
                  Injected automatically into your live storefront with sanitized IDs.
                </p>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <label className="space-y-1 text-sm">
                    <span className="font-medium">Meta Pixel ID</span>
                    <input
                      value={metaPixelId}
                      onChange={(e) => setMetaPixelId(e.target.value)}
                      placeholder="123456789012345"
                      className="h-10 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 font-mono text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span className="font-medium">GA4 Measurement ID</span>
                    <input
                      value={ga4MeasurementId}
                      onChange={(e) => setGa4MeasurementId(e.target.value)}
                      placeholder="G-XXXXXXXXXX"
                      className="h-10 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 font-mono text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-sm">
                    <span className="font-medium">GTM Container ID</span>
                    <input
                      value={gtmContainerId}
                      onChange={(e) => setGtmContainerId(e.target.value)}
                      placeholder="GTM-XXXXXXX"
                      className="h-10 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 font-mono text-xs"
                    />
                  </label>
                </div>
              </Card>

              <Card className="space-y-4 p-6">
                <h2 className="text-[18px] font-semibold">COD RTO Shield (India D2C)</h2>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={codOtpEnabled}
                    onChange={(e) => setCodOtpEnabled(e.target.checked)}
                  />
                  Require 6-digit OTP confirmation before accepting high-value COD orders
                </label>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <label className="space-y-1 text-sm">
                    <span className="font-medium">COD OTP Threshold (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={codOtpThreshold}
                      onChange={(e) => setCodOtpThreshold(e.target.value)}
                      className="h-10 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3"
                    />
                  </label>
                  <label className="mt-6 flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={highRiskAutoFlag}
                      onChange={(e) => setHighRiskAutoFlag(e.target.checked)}
                    />
                    Auto-flag repeat cancelled COD buyers
                  </label>
                </div>
              </Card>

              <div className="flex justify-end">
                <Button type="submit">Save configuration</Button>
              </div>
            </form>
          )}

          {/* 3. NOTIFICATION CHANNELS */}
          {tab === 'notifications' && (
            <div className="space-y-6">
              <Card className="space-y-4 p-6">
                <h2 className="text-[18px] font-semibold">
                  WhatsApp Cloud API &amp; Custom Webhooks
                </h2>
                <p className="text-xs text-[var(--bb-text-secondary)]">
                  Credentials are encrypted at rest with AES-256-GCM inside your store&apos;s
                  isolated vault.
                </p>
                <form onSubmit={handleSaveChannel} className="space-y-3">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                    <select
                      value={chanType}
                      onChange={(e) =>
                        setChanType(e.target.value as 'whatsapp_cloud' | 'custom_webhook')
                      }
                      className="h-10 rounded-[10px] border border-[var(--bb-border-default)] bg-white px-3 text-sm"
                    >
                      <option value="whatsapp_cloud">WhatsApp Cloud API</option>
                      <option value="custom_webhook">Custom Webhook</option>
                    </select>
                    {chanType === 'whatsapp_cloud' ? (
                      <input
                        required
                        value={chanPhoneId}
                        onChange={(e) => setChanPhoneId(e.target.value)}
                        placeholder="Phone Number ID"
                        className="h-10 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                      />
                    ) : (
                      <input
                        required
                        type="url"
                        value={chanWebhookUrl}
                        onChange={(e) => setChanWebhookUrl(e.target.value)}
                        placeholder="https://hooks.example.com/billionbiz"
                        className="h-10 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                      />
                    )}
                    <input
                      required
                      type="password"
                      value={chanToken}
                      onChange={(e) => setChanToken(e.target.value)}
                      placeholder={
                        chanType === 'whatsapp_cloud' ? 'Permanent Access Token' : 'Signing Secret'
                      }
                      className="h-10 rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                    />
                  </div>
                  <div className="flex items-center justify-between">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={chanEnabled}
                        onChange={(e) => setChanEnabled(e.target.checked)}
                      />
                      Enable for order confirmations, shipments &amp; abandoned carts
                    </label>
                    <Button type="submit">Save channel</Button>
                  </div>
                </form>
              </Card>

              <Card className="p-5">
                <h3 className="mb-3 text-sm font-semibold">Connected Channels</h3>
                {channels.length === 0 ? (
                  <p className="text-xs text-[var(--bb-text-secondary)]">
                    No notification channels configured yet. Email via Resend is always active.
                  </p>
                ) : (
                  <ul className="divide-y divide-[var(--bb-border-subtle)] text-sm">
                    {channels.map((c) => (
                      <li key={c.id} className="flex items-center justify-between py-3">
                        <div>
                          <div className="font-medium capitalize">
                            {c.channel.replace('_', ' ')}
                          </div>
                          <div className="text-xs text-[var(--bb-text-tertiary)]">
                            {c.accountLabel} · {c.eventsJson.join(', ')}
                          </div>
                        </div>
                        <Badge tone={c.enabled ? 'success' : 'neutral'}>
                          {c.enabled ? 'ACTIVE' : 'DISABLED'}
                        </Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          )}

          {/* 4. RETURNS / RMA MODERATION */}
          {tab === 'returns' && (
            <Card className="overflow-hidden">
              {returns.length === 0 ? (
                <div className="p-10 text-center text-sm text-[var(--bb-text-secondary)]">
                  No return requests submitted yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[var(--bb-surface-muted)] text-[12px] font-semibold text-[var(--bb-text-secondary)]">
                      <tr>
                        <th className="px-4 py-3">Order</th>
                        <th className="px-4 py-3">Buyer</th>
                        <th className="px-4 py-3">Reason</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--bb-border-subtle)]">
                      {returns.map((r) => (
                        <tr key={r.id}>
                          <td className="px-4 py-3 font-semibold">{r.orderNumber}</td>
                          <td className="px-4 py-3 text-xs">{r.customerEmail}</td>
                          <td className="px-4 py-3 text-xs">{r.reason}</td>
                          <td className="px-4 py-3">
                            <Badge
                              tone={
                                r.status === 'APPROVED' || r.status === 'REFUNDED'
                                  ? 'success'
                                  : r.status === 'REJECTED'
                                    ? 'danger'
                                    : 'warning'
                              }
                            >
                              {r.status}
                            </Badge>
                          </td>
                          <td className="space-x-1.5 px-4 py-3 text-right">
                            {r.status === 'REQUESTED' && (
                              <>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  onClick={async () => {
                                    await adminV1Api.updateReturn(storeId, r.id, {
                                      status: 'APPROVED',
                                    });
                                    flash(`Approved return for ${r.orderNumber}.`);
                                    await loadAll();
                                  }}
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={async () => {
                                    await adminV1Api.updateReturn(storeId, r.id, {
                                      status: 'REJECTED',
                                    });
                                    await loadAll();
                                  }}
                                >
                                  Reject
                                </Button>
                              </>
                            )}
                            {r.status === 'APPROVED' && (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={async () => {
                                  await adminV1Api.updateReturn(storeId, r.id, {
                                    status: 'REFUNDED',
                                  });
                                  await loadAll();
                                }}
                              >
                                Mark Refunded
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          )}

          {/* 5. VERIFIED-BUYER REVIEWS MODERATION */}
          {tab === 'reviews' && (
            <Card className="overflow-hidden">
              {reviews.length === 0 ? (
                <div className="p-10 text-center text-sm text-[var(--bb-text-secondary)]">
                  No customer reviews submitted yet.
                </div>
              ) : (
                <div className="divide-y divide-[var(--bb-border-subtle)]">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="flex flex-wrap items-start justify-between gap-4 p-5"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="font-semibold">{rev.buyerName}</span>
                          <span className="text-amber-600">
                            {'★'.repeat(rev.rating)}
                            {'☆'.repeat(Math.max(0, 5 - rev.rating))}
                          </span>
                          {rev.verifiedPurchase && <Badge tone="success">Verified Buyer</Badge>}
                          <Badge
                            tone={
                              rev.status === 'APPROVED'
                                ? 'success'
                                : rev.status === 'REJECTED'
                                  ? 'danger'
                                  : 'warning'
                            }
                          >
                            {rev.status}
                          </Badge>
                        </div>
                        <p className="text-sm text-[var(--bb-text-secondary)]">{rev.body}</p>
                        <p className="text-xs text-[var(--bb-text-tertiary)]">{rev.buyerEmail}</p>
                      </div>
                      <div className="flex gap-2">
                        {rev.status !== 'APPROVED' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={async () => {
                              await adminV1Api.updateReview(storeId, rev.id, 'APPROVED');
                              flash('Review approved and published.');
                              await loadAll();
                            }}
                          >
                            Approve
                          </Button>
                        )}
                        {rev.status !== 'REJECTED' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={async () => {
                              await adminV1Api.updateReview(storeId, rev.id, 'REJECTED');
                              await loadAll();
                            }}
                          >
                            Reject
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}
        </>
      )}
    </div>
  );
}
