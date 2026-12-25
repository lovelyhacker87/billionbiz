import { Badge, Button, Card } from '@billionbiz/ui';
import { Link } from '@tanstack/react-router';
import {
  ArrowLeft,
  Check,
  Copy,
  Loader2,
  Lock,
  PauseCircle,
  PlayCircle,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { useActiveStore } from '../../App';
import { adminV1Api } from '../../lib/adminV1Api';
import { API_BASE_URL } from '../../lib/authClient';
import { PLUGIN_CATALOG } from './PluginsPage';

export function PluginDetailPage({ pluginKey }: { pluginKey: string }) {
  const { store } = useActiveStore();
  const storeId = store?.id ?? '';
  const meta = PLUGIN_CATALOG.find((p) => p.key === pluginKey);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copiedWebhook, setCopiedWebhook] = useState(false);

  // Payment / Shipping provider state
  const [environment, setEnvironment] = useState<'TEST' | 'LIVE'>('TEST');
  const [existingRows, setExistingRows] = useState<
    Array<{
      id: string;
      providerKey: string;
      environment: string;
      status: string;
      accountIdentifier: string;
    }>
  >([]);
  const [keyId, setKeyId] = useState('');
  const [keySecret, setKeySecret] = useState('');
  const [webhookSecret, setWebhookSecret] = useState('');
  const [srEmail, setSrEmail] = useState('');
  const [srPassword, setSrPassword] = useState('');
  const [srPickupPincode, setSrPickupPincode] = useState('');

  // COD & Pixels config
  const [codEnabled, setCodEnabled] = useState(true);
  const [codOtpEnabled, setCodOtpEnabled] = useState(false);
  const [codOtpThreshold, setCodOtpThreshold] = useState('2000');
  const [highRiskAutoFlag, setHighRiskAutoFlag] = useState(true);
  const [metaPixelId, setMetaPixelId] = useState('');
  const [ga4MeasurementId, setGa4MeasurementId] = useState('');
  const [gtmContainerId, setGtmContainerId] = useState('');

  // Notification channels (WhatsApp / Custom Webhook)
  const [channelRow, setChannelRow] = useState<{
    enabled: boolean;
    accountLabel: string;
    eventsJson: string[];
  } | null>(null);
  const [chanEnabled, setChanEnabled] = useState(true);
  const [chanPhoneId, setChanPhoneId] = useState('');
  const [chanWebhookUrl, setChanWebhookUrl] = useState('');
  const [chanSecret, setChanSecret] = useState('');
  const [chanEvents, setChanEvents] = useState<
    Array<'order.confirmed' | 'order.shipped' | 'checkout.abandoned'>
  >(['order.confirmed', 'order.shipped']);

  const load = useCallback(async () => {
    if (!storeId || !meta) return;
    setLoading(true);
    try {
      if (
        meta.key === 'razorpay' ||
        meta.key === 'stripe' ||
        meta.key === 'shiprocket' ||
        meta.key === 'cod'
      ) {
        const res = await adminV1Api.listPlugins(storeId);
        setExistingRows(res.providers.filter((p) => p.providerKey === meta.key));
        if (meta.key === 'cod') {
          const cfg = await adminV1Api.getStoreConfig(storeId);
          setCodOtpEnabled(cfg.checkoutSettingsJson.codOtpEnabled);
          setCodOtpThreshold(
            String((cfg.checkoutSettingsJson.codOtpThresholdMinor ?? 200000) / 100),
          );
          setHighRiskAutoFlag(cfg.checkoutSettingsJson.highRiskAutoFlag);
          const codRow = res.providers.find((p) => p.providerKey === 'cod');
          setCodEnabled(!codRow || codRow.status === 'ACTIVE');
        }
      } else if (meta.key === 'whatsapp' || meta.key === 'webhooks') {
        const res = await adminV1Api.listNotificationChannels(storeId);
        const chName = meta.key === 'whatsapp' ? 'whatsapp_cloud' : 'custom_webhook';
        const found = res.channels.find((c) => c.channel === chName) ?? null;
        setChannelRow(found);
        if (found) {
          setChanEnabled(found.enabled);
          setChanEvents(
            found.eventsJson.filter(
              (e): e is 'order.confirmed' | 'order.shipped' | 'checkout.abandoned' =>
                ['order.confirmed', 'order.shipped', 'checkout.abandoned'].includes(e),
            ),
          );
        }
      } else if (meta.key === 'pixels') {
        const cfg = await adminV1Api.getStoreConfig(storeId);
        setMetaPixelId(cfg.trackingPixelsJson.metaPixelId ?? '');
        setGa4MeasurementId(cfg.trackingPixelsJson.ga4MeasurementId ?? '');
        setGtmContainerId(cfg.trackingPixelsJson.gtmContainerId ?? '');
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Failed to load plugin configuration.');
    } finally {
      setLoading(false);
    }
  }, [storeId, meta]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!meta) {
    return (
      <Card className="space-y-4 p-8">
        <p className="text-sm">Plugin not found.</p>
        <Link to="/plugins">
          <Button variant="secondary" size="sm">
            <ArrowLeft className="h-4 w-4" /> Back to Plugins
          </Button>
        </Link>
      </Card>
    );
  }

  const Icon = meta.icon;
  const webhookUrl =
    meta.key === 'razorpay'
      ? `${API_BASE_URL}/v1/webhooks/merchant/${storeId}/razorpay`
      : meta.key === 'stripe'
        ? `${API_BASE_URL}/v1/webhooks/merchant/${storeId}/stripe`
        : '';

  const copyWebhook = async () => {
    if (!webhookUrl) return;
    await navigator.clipboard.writeText(webhookUrl);
    setCopiedWebhook(true);
    setTimeout(() => setCopiedWebhook(false), 2500);
  };

  const flashSuccess = (text: string) => {
    setErr(null);
    setMsg(text);
    setTimeout(() => setMsg(null), 4000);
  };

  const handleSaveProvider = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      if (meta.key === 'razorpay') {
        await adminV1Api.savePlugin(storeId, {
          providerKey: 'razorpay',
          environment,
          credentials: {
            keyId: keyId.trim(),
            keySecret: keySecret.trim(),
            ...(webhookSecret.trim() ? { webhookSecret: webhookSecret.trim() } : {}),
          },
        });
        setKeySecret('');
        setWebhookSecret('');
      } else if (meta.key === 'stripe') {
        await adminV1Api.savePlugin(storeId, {
          providerKey: 'stripe',
          environment,
          credentials: {
            publishableKey: keyId.trim(),
            secretKey: keySecret.trim(),
            ...(webhookSecret.trim() ? { webhookSecret: webhookSecret.trim() } : {}),
          },
        });
        setKeySecret('');
        setWebhookSecret('');
      } else if (meta.key === 'shiprocket') {
        await adminV1Api.savePlugin(storeId, {
          providerKey: 'shiprocket',
          environment: 'LIVE',
          credentials: {
            email: srEmail.trim(),
            password: srPassword.trim(),
            ...(srPickupPincode.trim() ? { pickupPincode: srPickupPincode.trim() } : {}),
          },
        });
        setSrPassword('');
      }
      flashSuccess(`${meta.name} encrypted with AES-256-GCM and saved for this store.`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save plugin.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCod = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await adminV1Api.savePlugin(storeId, {
        providerKey: 'cod',
        environment: 'LIVE',
        credentials: { enabled: codEnabled ? 'true' : 'false' },
      });
      if (!codEnabled) {
        await adminV1Api.togglePlugin(storeId, 'cod', 'DISABLED', 'LIVE');
      }
      await adminV1Api.updateStoreConfig(storeId, {
        checkoutSettingsJson: {
          codOtpEnabled,
          codOtpThresholdMinor: Math.max(0, Math.round(Number(codOtpThreshold || 0) * 100)),
          highRiskAutoFlag,
        },
      });
      flashSuccess('Cash on Delivery & RTO Shield settings saved.');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save COD settings.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveChannel = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      const channel = meta.key === 'whatsapp' ? 'whatsapp_cloud' : 'custom_webhook';
      const config: Record<string, string> =
        meta.key === 'whatsapp'
          ? { phoneNumberId: chanPhoneId.trim(), accessToken: chanSecret.trim() }
          : { webhookUrl: chanWebhookUrl.trim(), secret: chanSecret.trim() };
      await adminV1Api.saveNotificationChannel(storeId, {
        channel,
        enabled: chanEnabled,
        events: chanEvents,
        config,
      });
      setChanSecret('');
      flashSuccess(`${meta.name} encrypted and saved.`);
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save channel.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePixels = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErr(null);
    try {
      await adminV1Api.updateStoreConfig(storeId, {
        trackingPixelsJson: {
          metaPixelId: metaPixelId.trim(),
          ga4MeasurementId: ga4MeasurementId.trim(),
          gtmContainerId: gtmContainerId.trim(),
        },
      });
      flashSuccess('Tracking pixels updated and live on your storefront.');
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Could not save pixels.');
    } finally {
      setSaving(false);
    }
  };

  const toggleEvent = (ev: 'order.confirmed' | 'order.shipped' | 'checkout.abandoned') => {
    setChanEvents((prev) => (prev.includes(ev) ? prev.filter((x) => x !== ev) : [...prev, ev]));
  };

  return (
    <div className="space-y-6">
      {/* Breadcrumb & Header */}
      <div className="space-y-3">
        <Link
          to="/plugins"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--bb-text-secondary)] hover:text-[var(--bb-primary)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Plugins Marketplace
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span
              className={`flex h-12 w-12 items-center justify-center rounded-[14px] ${meta.accentBg} ${meta.accentText}`}
            >
              <Icon className="h-6 w-6" strokeWidth={1.8} />
            </span>
            <div>
              <h1 className="font-display text-[28px] leading-[1.2]">{meta.name}</h1>
              <p className="text-[13.5px] text-[var(--bb-text-secondary)]">{meta.description}</p>
            </div>
          </div>
          <Badge tone="info">
            <Lock className="mr-1 inline h-3 w-3" /> Isolated Store Vault
          </Badge>
        </div>
      </div>

      {err && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {err}
        </div>
      )}
      {msg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <ShieldCheck className="h-4 w-4" /> {msg}
        </div>
      )}

      {loading ? (
        <Card className="flex items-center gap-2 p-8 text-sm text-[var(--bb-text-secondary)]">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading configuration…
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Main Config Card */}
          <div className="space-y-6 lg:col-span-8">
            {(meta.key === 'razorpay' || meta.key === 'stripe' || meta.key === 'shiprocket') && (
              <Card className="p-6">
                <form onSubmit={handleSaveProvider} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[17px] font-semibold">Credentials Configuration</h2>
                    {meta.key !== 'shiprocket' && (
                      <div className="flex gap-1.5 rounded-[10px] border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] p-1">
                        {(['TEST', 'LIVE'] as const).map((m) => (
                          <button
                            key={m}
                            type="button"
                            onClick={() => setEnvironment(m)}
                            className={`rounded-[7px] px-3 py-1 text-xs font-semibold cursor-pointer ${
                              environment === m
                                ? 'bg-[var(--bb-primary)] text-white'
                                : 'text-[var(--bb-text-secondary)]'
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {meta.key === 'razorpay' && (
                    <div className="space-y-3">
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Razorpay Key ID</span>
                        <input
                          required
                          value={keyId}
                          onChange={(e) => setKeyId(e.target.value)}
                          placeholder={environment === 'TEST' ? 'rzp_test_...' : 'rzp_live_...'}
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 font-mono text-xs"
                        />
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Razorpay Key Secret</span>
                        <input
                          required
                          type="password"
                          value={keySecret}
                          onChange={(e) => setKeySecret(e.target.value)}
                          placeholder="Enter your merchant Key Secret"
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                        />
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">
                          Webhook Secret{' '}
                          <span className="font-normal text-[var(--bb-text-tertiary)]">
                            (recommended for async payment capture &amp; refunds)
                          </span>
                        </span>
                        <input
                          type="password"
                          value={webhookSecret}
                          onChange={(e) => setWebhookSecret(e.target.value)}
                          placeholder="Paste your Razorpay webhook secret"
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                        />
                      </label>
                    </div>
                  )}

                  {meta.key === 'stripe' && (
                    <div className="space-y-3">
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Publishable Key</span>
                        <input
                          required
                          value={keyId}
                          onChange={(e) => setKeyId(e.target.value)}
                          placeholder={environment === 'TEST' ? 'pk_test_...' : 'pk_live_...'}
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 font-mono text-xs"
                        />
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Secret Key</span>
                        <input
                          required
                          type="password"
                          value={keySecret}
                          onChange={(e) => setKeySecret(e.target.value)}
                          placeholder={environment === 'TEST' ? 'sk_test_...' : 'sk_live_...'}
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                        />
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Webhook Signing Secret</span>
                        <input
                          type="password"
                          value={webhookSecret}
                          onChange={(e) => setWebhookSecret(e.target.value)}
                          placeholder="whsec_..."
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                        />
                      </label>
                    </div>
                  )}

                  {meta.key === 'shiprocket' && (
                    <div className="space-y-3">
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Shiprocket API User Email</span>
                        <input
                          required
                          type="email"
                          value={srEmail}
                          onChange={(e) => setSrEmail(e.target.value)}
                          placeholder="api-user@yourbrand.com"
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                        />
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Shiprocket API Password</span>
                        <input
                          required
                          type="password"
                          value={srPassword}
                          onChange={(e) => setSrPassword(e.target.value)}
                          placeholder="Enter API password"
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                        />
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Default Pickup Pincode (Optional)</span>
                        <input
                          maxLength={6}
                          value={srPickupPincode}
                          onChange={(e) =>
                            setSrPickupPincode(e.target.value.replace(/\D/g, '').slice(0, 6))
                          }
                          placeholder="560001"
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                        />
                      </label>
                    </div>
                  )}

                  <Button type="submit" disabled={saving}>
                    {saving ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                    {existingRows.length > 0
                      ? 'Update Encrypted Credentials'
                      : `Install & Connect ${meta.name}`}
                  </Button>
                </form>
              </Card>
            )}

            {meta.key === 'cod' && (
              <Card className="p-6">
                <form onSubmit={handleSaveCod} className="space-y-4">
                  <h2 className="text-[17px] font-semibold">Cash on Delivery &amp; RTO Shield</h2>
                  <label className="flex items-center gap-2.5 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={codEnabled}
                      onChange={(e) => setCodEnabled(e.target.checked)}
                    />
                    Enable Cash on Delivery at checkout
                  </label>
                  <label className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={codOtpEnabled}
                      onChange={(e) => setCodOtpEnabled(e.target.checked)}
                    />
                    Require 6-digit OTP verification on high-value COD orders
                  </label>
                  <label className="block max-w-xs space-y-1 text-sm">
                    <span className="font-medium">OTP Threshold (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={codOtpThreshold}
                      onChange={(e) => setCodOtpThreshold(e.target.value)}
                      className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3"
                    />
                  </label>
                  <label className="flex items-center gap-2.5 text-sm">
                    <input
                      type="checkbox"
                      checked={highRiskAutoFlag}
                      onChange={(e) => setHighRiskAutoFlag(e.target.checked)}
                    />
                    Auto-flag repeat canceled COD buyers as High RTO Risk
                  </label>
                  <Button type="submit" disabled={saving}>
                    Save COD Settings
                  </Button>
                </form>
              </Card>
            )}

            {(meta.key === 'whatsapp' || meta.key === 'webhooks') && (
              <Card className="p-6">
                <form onSubmit={handleSaveChannel} className="space-y-4">
                  <h2 className="text-[17px] font-semibold">{meta.name} Settings</h2>
                  <label className="flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={chanEnabled}
                      onChange={(e) => setChanEnabled(e.target.checked)}
                    />
                    Active on this store
                  </label>

                  {meta.key === 'whatsapp' ? (
                    <>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Meta Phone Number ID</span>
                        <input
                          required
                          value={chanPhoneId}
                          onChange={(e) => setChanPhoneId(e.target.value)}
                          placeholder="e.g. 109283746501928"
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 font-mono text-xs"
                        />
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Permanent Access Token</span>
                        <input
                          required
                          type="password"
                          value={chanSecret}
                          onChange={(e) => setChanSecret(e.target.value)}
                          placeholder="EAAG..."
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                        />
                      </label>
                    </>
                  ) : (
                    <>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">Webhook Endpoint URL</span>
                        <input
                          required
                          type="url"
                          value={chanWebhookUrl}
                          onChange={(e) => setChanWebhookUrl(e.target.value)}
                          placeholder="https://hooks.yourbrand.com/orders"
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 font-mono text-xs"
                        />
                      </label>
                      <label className="block space-y-1 text-sm">
                        <span className="font-medium">HMAC Signing Secret</span>
                        <input
                          required
                          type="password"
                          value={chanSecret}
                          onChange={(e) => setChanSecret(e.target.value)}
                          placeholder="Enter signing secret"
                          className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 text-sm"
                        />
                      </label>
                    </>
                  )}

                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold uppercase tracking-wide text-[var(--bb-text-secondary)]">
                      Subscribed Events
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm">
                      {(['order.confirmed', 'order.shipped', 'checkout.abandoned'] as const).map(
                        (ev) => (
                          <label key={ev} className="flex items-center gap-1.5">
                            <input
                              type="checkbox"
                              checked={chanEvents.includes(ev)}
                              onChange={() => toggleEvent(ev)}
                            />
                            <code>{ev}</code>
                          </label>
                        ),
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={saving}>
                      <Lock className="h-4 w-4" /> Save {meta.name}
                    </Button>
                    {channelRow && (
                      <Button
                        type="button"
                        variant="danger"
                        onClick={async () => {
                          const chName =
                            meta.key === 'whatsapp' ? 'whatsapp_cloud' : 'custom_webhook';
                          await adminV1Api.deleteNotificationChannel(storeId, chName);
                          flashSuccess(`${meta.name} uninstalled.`);
                          await load();
                        }}
                      >
                        <Trash2 className="h-4 w-4" /> Uninstall
                      </Button>
                    )}
                  </div>
                </form>
              </Card>
            )}

            {meta.key === 'pixels' && (
              <Card className="p-6">
                <form onSubmit={handleSavePixels} className="space-y-4">
                  <h2 className="text-[17px] font-semibold">Storefront Tracking IDs</h2>
                  <p className="text-xs text-[var(--bb-text-secondary)]">
                    Each ID is strictly validated before injection into your live storefront pages.
                  </p>
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium">Meta Pixel ID</span>
                    <input
                      value={metaPixelId}
                      onChange={(e) => setMetaPixelId(e.target.value)}
                      placeholder="123456789012345"
                      className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 font-mono text-xs"
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium">GA4 Measurement ID</span>
                    <input
                      value={ga4MeasurementId}
                      onChange={(e) => setGa4MeasurementId(e.target.value)}
                      placeholder="G-XXXXXXXXXX"
                      className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 font-mono text-xs"
                    />
                  </label>
                  <label className="block space-y-1 text-sm">
                    <span className="font-medium">Google Tag Manager Container ID</span>
                    <input
                      value={gtmContainerId}
                      onChange={(e) => setGtmContainerId(e.target.value)}
                      placeholder="GTM-XXXXXXX"
                      className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] px-3 font-mono text-xs"
                    />
                  </label>
                  <Button type="submit" disabled={saving}>
                    Save Tracking Pixels
                  </Button>
                </form>
              </Card>
            )}

            {/* Webhook Setup Instructions for Razorpay & Stripe */}
            {webhookUrl && (
              <Card className="space-y-3 p-6">
                <h2 className="text-[16px] font-semibold">Per-Store Webhook Endpoint</h2>
                <p className="text-xs text-[var(--bb-text-secondary)]">
                  Add this exact URL inside your own {meta.name} dashboard so captured payments and
                  refunds sync automatically even if a buyer closes their browser.
                </p>
                <div className="flex items-center gap-2 rounded-[10px] border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] p-2.5">
                  <code className="flex-1 truncate text-xs">{webhookUrl}</code>
                  <Button type="button" size="sm" variant="secondary" onClick={copyWebhook}>
                    {copiedWebhook ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedWebhook ? 'Copied' : 'Copy'}
                  </Button>
                </div>
                <p className="text-xs text-[var(--bb-text-tertiary)]">
                  Events to subscribe:{' '}
                  {meta.key === 'razorpay' ? (
                    <code>payment.captured, payment.failed, refund.processed</code>
                  ) : (
                    <code>checkout.session.completed, charge.refunded</code>
                  )}
                </p>
              </Card>
            )}
          </div>

          {/* Right Status Sidebar */}
          <div className="space-y-4 lg:col-span-4">
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold">Installation Status</h3>
              {(meta.key === 'razorpay' || meta.key === 'stripe' || meta.key === 'shiprocket') &&
                (existingRows.length === 0 ? (
                  <p className="text-xs text-[var(--bb-text-secondary)]">
                    Not installed yet. Enter your credentials on the left to activate {meta.name}{' '}
                    for this store.
                  </p>
                ) : (
                  <ul className="space-y-2.5">
                    {existingRows.map((row) => (
                      <li
                        key={row.id}
                        className="space-y-2 rounded-xl border border-[var(--bb-border-subtle)] bg-[var(--bb-surface-muted)] p-3 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <Badge tone="info">{row.environment}</Badge>
                          <Badge tone={row.status === 'ACTIVE' ? 'success' : 'warning'}>
                            {row.status}
                          </Badge>
                        </div>
                        <div className="truncate font-mono text-[11px] text-[var(--bb-text-secondary)]">
                          {row.accountIdentifier}
                        </div>
                        <div className="flex gap-1.5 pt-1">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={async () => {
                              await adminV1Api.togglePlugin(
                                storeId,
                                meta.key as 'razorpay' | 'stripe' | 'shiprocket',
                                row.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
                                row.environment as 'TEST' | 'LIVE',
                              );
                              await load();
                            }}
                          >
                            {row.status === 'ACTIVE' ? (
                              <>
                                <PauseCircle className="h-3.5 w-3.5" /> Pause
                              </>
                            ) : (
                              <>
                                <PlayCircle className="h-3.5 w-3.5" /> Resume
                              </>
                            )}
                          </Button>
                          <Button
                            size="sm"
                            variant="danger"
                            onClick={async () => {
                              await adminV1Api.deletePlugin(
                                storeId,
                                meta.key as 'razorpay' | 'stripe' | 'shiprocket',
                                row.environment as 'TEST' | 'LIVE',
                              );
                              flashSuccess(`${meta.name} (${row.environment}) disconnected.`);
                              await load();
                            }}
                          >
                            <Trash2 className="h-3.5 w-3.5" /> Uninstall
                          </Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                ))}

              {(meta.key === 'whatsapp' || meta.key === 'webhooks') &&
                (channelRow ? (
                  <div className="space-y-1.5 text-xs">
                    <Badge tone={channelRow.enabled ? 'success' : 'warning'}>
                      {channelRow.enabled ? 'ACTIVE' : 'PAUSED'}
                    </Badge>
                    <p className="font-mono text-[11px] text-[var(--bb-text-secondary)]">
                      {channelRow.accountLabel}
                    </p>
                  </div>
                ) : (
                  <p className="text-xs text-[var(--bb-text-secondary)]">Not installed yet.</p>
                ))}

              {meta.key === 'cod' && (
                <Badge tone={codEnabled ? 'success' : 'warning'}>
                  {codEnabled ? 'Enabled' : 'Disabled'}
                </Badge>
              )}

              {meta.key === 'pixels' && (
                <p className="text-xs text-[var(--bb-text-secondary)]">
                  Configured:{' '}
                  <strong>
                    {[metaPixelId, ga4MeasurementId, gtmContainerId].filter((v) => v.trim()).length}
                  </strong>{' '}
                  / 3 pixels
                </p>
              )}
            </Card>

            <Card className="space-y-2 p-5 text-xs text-[var(--bb-text-secondary)]">
              <div className="flex items-center gap-1.5 font-semibold text-[var(--bb-text-primary)]">
                <ShieldCheck className="h-4 w-4 text-[var(--bb-primary)]" /> Tenant Vault Security
              </div>
              <p>
                Credentials saved here are encrypted with <strong>AES-256-GCM</strong> and bound to
                this store&apos;s unique ID as Additional Authenticated Data (AAD). They are never
                shared across stores or placed in <code>.env</code> files.
              </p>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}
