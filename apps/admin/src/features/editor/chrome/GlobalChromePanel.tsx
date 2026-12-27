import {
  DEFAULT_GLOBAL_CHROME,
  HEADER_PRESETS,
  type PaymentBadgeId,
  type StoreProjectManifest,
  type ToasterVariant,
  runChromeAudit,
} from '@billionbiz/theme-sdk';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Info,
  LayoutTemplate,
  PanelBottom,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';

interface GlobalChromePanelProps {
  manifest: StoreProjectManifest;
  onCommit: (updater: (curr: StoreProjectManifest) => StoreProjectManifest) => void;
  onTestToast: (variant: ToasterVariant, message?: string) => void;
}

type ChromeSubTab = 'header' | 'footer' | 'toaster' | 'consent' | 'audit';

const PAYMENT_OPTIONS: Array<{ id: PaymentBadgeId; label: string }> = [
  { id: 'upi', label: 'UPI' },
  { id: 'visa', label: 'Visa' },
  { id: 'mastercard', label: 'Mastercard' },
  { id: 'rupay', label: 'RuPay' },
  { id: 'razorpay', label: 'Razorpay' },
  { id: 'stripe', label: 'Stripe' },
  { id: 'cod', label: 'COD' },
  { id: 'netbanking', label: 'NetBanking' },
];

export function GlobalChromePanel({ manifest, onCommit, onTestToast }: GlobalChromePanelProps) {
  const [subTab, setSubTab] = useState<ChromeSubTab>('header');
  const gc = manifest.globalChrome ?? DEFAULT_GLOBAL_CHROME;
  const audit = useMemo(() => runChromeAudit(manifest), [manifest]);

  const updateGlobalChrome = (updater: (curr: typeof gc) => typeof gc) => {
    onCommit((curr) => ({
      ...curr,
      globalChrome: updater(curr.globalChrome ?? DEFAULT_GLOBAL_CHROME),
    }));
  };

  const togglePaymentBadge = (id: PaymentBadgeId) => {
    onCommit((curr) => {
      const existing = curr.footer.paymentBadges ?? [];
      const next = existing.includes(id) ? existing.filter((x) => x !== id) : [...existing, id];
      return { ...curr, footer: { ...curr.footer, paymentBadges: next } };
    });
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden bg-[#FAFAFA] text-xs text-[#111827]">
      <div className="grid grid-cols-5 border-b border-[#E5E8EA] bg-white px-1 py-1 text-[10px] font-semibold">
        {(
          [
            { id: 'header', label: 'Header', Icon: LayoutTemplate },
            { id: 'footer', label: 'Footer', Icon: PanelBottom },
            { id: 'toaster', label: 'Toasts', Icon: Bell },
            { id: 'consent', label: 'Privacy', Icon: ShieldCheck },
            { id: 'audit', label: 'Audit', Icon: Sparkles },
          ] as const
        ).map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setSubTab(id)}
            className={`flex flex-col items-center gap-0.5 rounded-md py-1.5 transition-colors ${
              subTab === id
                ? 'bg-[#EDF4F5] text-[#03313A]'
                : 'text-[#6B7280] hover:bg-[#FAFAFA] hover:text-[#111827]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
            <span>{label}</span>
          </button>
        ))}
      </div>

      <div className="bb-scroll flex-1 space-y-4 overflow-y-auto p-3.5">
        {subTab === 'header' && (
          <>
            <section className="space-y-2">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                Header Architecture Presets (8)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {HEADER_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    title={preset.description}
                    onClick={() =>
                      onCommit((curr) => ({
                        ...curr,
                        header: {
                          ...curr.header,
                          showAnnouncement: preset.patch.showAnnouncement,
                          announcementMode: preset.patch.announcementMode,
                          sticky: preset.patch.stickyMode !== 'static',
                          stickyMode: preset.patch.stickyMode,
                          layoutPreset: preset.patch.layoutPreset,
                          searchMode: preset.patch.searchMode,
                          showSearch: preset.patch.showSearch,
                          utilityBar: {
                            enabled: preset.patch.utilityBarEnabled,
                            leftText:
                              curr.header.utilityBar?.leftText ??
                              'Free shipping across India on prepaid orders',
                            supportPhone: curr.header.utilityBar?.supportPhone,
                            supportEmail: curr.header.utilityBar?.supportEmail,
                            showTrackOrder: curr.header.utilityBar?.showTrackOrder ?? true,
                            showHelpLink: curr.header.utilityBar?.showHelpLink ?? true,
                          },
                          secondaryNav: {
                            enabled: preset.patch.secondaryNavEnabled,
                            links: curr.header.secondaryNav?.links ?? [],
                          },
                        },
                      }))
                    }
                    className="rounded-lg border border-[#E5E8EA] bg-white px-2 py-1.5 text-left text-[10.5px] font-medium text-[#111827] hover:border-[#064653] hover:bg-[#EDF4F5]/40"
                  >
                    {preset.name}
                  </button>
                ))}
              </div>
            </section>

            <section className="space-y-2.5 border-t border-[#E5E8EA] pt-3">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                Row 1 · Announcement Bar
              </div>
              <label className="flex items-center justify-between">
                <span className="font-medium">Show announcement</span>
                <input
                  type="checkbox"
                  checked={manifest.header.showAnnouncement}
                  onChange={(e) =>
                    onCommit((curr) => ({
                      ...curr,
                      header: { ...curr.header, showAnnouncement: e.target.checked },
                    }))
                  }
                  className="h-4 w-4 accent-[#03313A]"
                />
              </label>

              {manifest.header.showAnnouncement && (
                <>
                  <label className="block space-y-1">
                    <span className="font-medium">Mode</span>
                    <select
                      value={manifest.header.announcementMode ?? 'single'}
                      onChange={(e) =>
                        onCommit((curr) => ({
                          ...curr,
                          header: {
                            ...curr.header,
                            announcementMode: e.target.value as
                              | 'single'
                              | 'single_cta'
                              | 'countdown'
                              | 'marquee'
                              | 'slider',
                          },
                        }))
                      }
                      className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2 text-xs"
                    >
                      <option value="single">Single Line</option>
                      <option value="single_cta">Single + Pill CTA</option>
                      <option value="countdown">Countdown Timer</option>
                      <option value="marquee">Marquee Ticker</option>
                      <option value="slider">Rotating Slider</option>
                    </select>
                  </label>

                  <label className="block space-y-1">
                    <span className="font-medium">Message</span>
                    <input
                      type="text"
                      value={manifest.header.announcementText}
                      onChange={(e) =>
                        onCommit((curr) => ({
                          ...curr,
                          header: { ...curr.header, announcementText: e.target.value },
                        }))
                      }
                      className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2.5 text-xs"
                    />
                  </label>

                  {manifest.header.announcementMode === 'single_cta' && (
                    <label className="block space-y-1">
                      <span className="font-medium">Pill CTA Label</span>
                      <input
                        type="text"
                        value={manifest.header.announcementCtaLabel ?? 'Shop Now'}
                        onChange={(e) =>
                          onCommit((curr) => ({
                            ...curr,
                            header: { ...curr.header, announcementCtaLabel: e.target.value },
                          }))
                        }
                        className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2.5 text-xs"
                      />
                    </label>
                  )}

                  {manifest.header.announcementMode === 'countdown' && (
                    <label className="block space-y-1">
                      <span className="font-medium">Countdown Ends At (ISO)</span>
                      <input
                        type="datetime-local"
                        value={
                          manifest.header.announcementEndsAt
                            ? manifest.header.announcementEndsAt.slice(0, 16)
                            : ''
                        }
                        onChange={(e) =>
                          onCommit((curr) => ({
                            ...curr,
                            header: {
                              ...curr.header,
                              announcementEndsAt: e.target.value
                                ? new Date(e.target.value).toISOString()
                                : undefined,
                            },
                          }))
                        }
                        className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2.5 text-xs"
                      />
                    </label>
                  )}

                  <label className="flex items-center justify-between">
                    <span className="font-medium">Dismissible (× button)</span>
                    <input
                      type="checkbox"
                      checked={Boolean(manifest.header.announcementDismissible)}
                      onChange={(e) =>
                        onCommit((curr) => ({
                          ...curr,
                          header: { ...curr.header, announcementDismissible: e.target.checked },
                        }))
                      }
                      className="h-4 w-4 accent-[#03313A]"
                    />
                  </label>
                </>
              )}
            </section>

            <section className="space-y-2.5 border-t border-[#E5E8EA] pt-3">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                Row 2 · Utility Bar & Row 4 · Category Strip
              </div>
              <label className="flex items-center justify-between">
                <span className="font-medium">Enable Utility Bar</span>
                <input
                  type="checkbox"
                  checked={Boolean(manifest.header.utilityBar?.enabled)}
                  onChange={(e) =>
                    onCommit((curr) => ({
                      ...curr,
                      header: {
                        ...curr.header,
                        utilityBar: {
                          enabled: e.target.checked,
                          leftText:
                            curr.header.utilityBar?.leftText ??
                            'Free shipping across India on prepaid orders',
                          supportPhone: curr.header.utilityBar?.supportPhone,
                          supportEmail: curr.header.utilityBar?.supportEmail,
                          showTrackOrder: curr.header.utilityBar?.showTrackOrder ?? true,
                          showHelpLink: curr.header.utilityBar?.showHelpLink ?? true,
                        },
                      },
                    }))
                  }
                  className="h-4 w-4 accent-[#03313A]"
                />
              </label>

              <label className="flex items-center justify-between">
                <span className="font-medium">Enable Secondary Nav</span>
                <input
                  type="checkbox"
                  checked={Boolean(manifest.header.secondaryNav?.enabled)}
                  onChange={(e) =>
                    onCommit((curr) => ({
                      ...curr,
                      header: {
                        ...curr.header,
                        secondaryNav: {
                          enabled: e.target.checked,
                          links: curr.header.secondaryNav?.links ?? [],
                        },
                      },
                    }))
                  }
                  className="h-4 w-4 accent-[#03313A]"
                />
              </label>
            </section>

            <section className="space-y-2.5 border-t border-[#E5E8EA] pt-3">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                Row 3 · Primary Header Behavior
              </div>
              <label className="block space-y-1">
                <span className="font-medium">Sticky Mode</span>
                <select
                  value={
                    manifest.header.stickyMode ?? (manifest.header.sticky ? 'sticky' : 'static')
                  }
                  onChange={(e) => {
                    const stickyMode = e.target.value as
                      | 'static'
                      | 'sticky'
                      | 'sticky-on-scroll-up'
                      | 'transparent-overlay';
                    onCommit((curr) => ({
                      ...curr,
                      header: { ...curr.header, stickyMode, sticky: stickyMode !== 'static' },
                    }));
                  }}
                  className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2 text-xs"
                >
                  <option value="static">Static</option>
                  <option value="sticky">Always Sticky</option>
                  <option value="sticky-on-scroll-up">Sticky on Scroll Up</option>
                  <option value="transparent-overlay">Transparent Hero Overlay</option>
                </select>
              </label>

              <div className="block space-y-1">
                <span className="font-medium">Chrome Density</span>
                <div className="grid grid-cols-3 gap-1">
                  {(['compact', 'balanced', 'airy'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => updateGlobalChrome((curr) => ({ ...curr, density: d }))}
                      className={`rounded-md border px-2 py-1 text-[11px] font-medium capitalize ${
                        gc.density === d
                          ? 'border-[#03313A] bg-[#03313A] text-white'
                          : 'border-[#E5E8EA] bg-white text-[#6B7280]'
                      }`}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </section>
          </>
        )}

        {subTab === 'footer' && (
          <div className="space-y-3">
            <label className="flex items-center justify-between">
              <span className="font-medium">Pre-Footer Trust Strip</span>
              <input
                type="checkbox"
                checked={Boolean(manifest.footer.showTrustStrip)}
                onChange={(e) =>
                  onCommit((curr) => ({
                    ...curr,
                    footer: { ...curr.footer, showTrustStrip: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#03313A]"
              />
            </label>

            <label className="flex items-center justify-between">
              <span className="font-medium">Collapse menus on mobile</span>
              <input
                type="checkbox"
                checked={manifest.footer.collapseColumnsOnMobile ?? true}
                onChange={(e) =>
                  onCommit((curr) => ({
                    ...curr,
                    footer: { ...curr.footer, collapseColumnsOnMobile: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#03313A]"
              />
            </label>

            <label className="flex items-center justify-between">
              <span className="font-medium">Show &ldquo;Powered by BillionBiz&rdquo;</span>
              <input
                type="checkbox"
                checked={manifest.footer.showPoweredBy ?? true}
                onChange={(e) =>
                  onCommit((curr) => ({
                    ...curr,
                    footer: { ...curr.footer, showPoweredBy: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#03313A]"
              />
            </label>

            <div className="space-y-1.5 border-t border-[#E5E8EA] pt-3">
              <span className="font-medium">Payment Badges</span>
              <div className="flex flex-wrap gap-1.5">
                {PAYMENT_OPTIONS.map((opt) => {
                  const active = (manifest.footer.paymentBadges ?? []).includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => togglePaymentBadge(opt.id)}
                      className={`rounded-md border px-2 py-1 text-[10.5px] font-semibold ${
                        active
                          ? 'border-[#03313A] bg-[#03313A] text-white'
                          : 'border-[#E5E8EA] bg-white text-[#6B7280]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <label className="block space-y-1 border-t border-[#E5E8EA] pt-3">
              <span className="font-medium">Expandable SEO Summary</span>
              <textarea
                rows={3}
                value={manifest.footer.seoSummary ?? ''}
                onChange={(e) =>
                  onCommit((curr) => ({
                    ...curr,
                    footer: { ...curr.footer, seoSummary: e.target.value },
                  }))
                }
                placeholder="Optional SEO brand description shown inside an expandable footer card..."
                className="w-full rounded-lg border border-[#E5E8EA] bg-white p-2 text-xs"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-medium">Support Phone</span>
              <input
                type="text"
                value={manifest.footer.contactPhone ?? ''}
                onChange={(e) =>
                  onCommit((curr) => ({
                    ...curr,
                    footer: { ...curr.footer, contactPhone: e.target.value },
                  }))
                }
                placeholder="+91 98765 43210"
                className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2.5 text-xs"
              />
            </label>
          </div>
        )}

        {subTab === 'toaster' && (
          <div className="space-y-3">
            <label className="flex items-center justify-between">
              <span className="font-medium">Enable storefront toasts</span>
              <input
                type="checkbox"
                checked={gc.toaster.enabled}
                onChange={(e) =>
                  updateGlobalChrome((curr) => ({
                    ...curr,
                    toaster: { ...curr.toaster, enabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#03313A]"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-medium">Position</span>
              <select
                value={gc.toaster.position}
                onChange={(e) =>
                  updateGlobalChrome((curr) => ({
                    ...curr,
                    toaster: {
                      ...curr.toaster,
                      position: e.target.value as
                        | 'top-right'
                        | 'top-center'
                        | 'bottom-right'
                        | 'bottom-center',
                    },
                  }))
                }
                className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2 text-xs"
              >
                <option value="bottom-right">Bottom Right</option>
                <option value="bottom-center">Bottom Center</option>
                <option value="top-right">Top Right</option>
                <option value="top-center">Top Center</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-medium">Duration ({gc.toaster.durationMs}ms)</span>
              <input
                type="range"
                min={1500}
                max={10000}
                step={500}
                value={gc.toaster.durationMs}
                onChange={(e) =>
                  updateGlobalChrome((curr) => ({
                    ...curr,
                    toaster: { ...curr.toaster, durationMs: Number(e.target.value) },
                  }))
                }
                className="w-full accent-[#03313A]"
              />
            </label>

            <div className="space-y-2 border-t border-[#E5E8EA] pt-3">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                Live Preview Triggers
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: 'cart_added', label: 'Cart Added' },
                    { id: 'wishlist', label: 'Wishlist' },
                    { id: 'success', label: 'Success' },
                    { id: 'error', label: 'Error' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onTestToast(item.id)}
                    className="rounded-lg border border-[#E5E8EA] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#03313A] hover:bg-[#EDF4F5]"
                  >
                    Test {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {subTab === 'consent' && (
          <div className="space-y-3">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
              Cookie Consent (DPDP / GDPR)
            </div>
            <label className="flex items-center justify-between">
              <span className="font-medium">Require consent before pixels</span>
              <input
                type="checkbox"
                checked={gc.cookieConsent.enabled}
                onChange={(e) =>
                  updateGlobalChrome((curr) => ({
                    ...curr,
                    cookieConsent: { ...curr.cookieConsent, enabled: e.target.checked },
                  }))
                }
                className="h-4 w-4 accent-[#03313A]"
              />
            </label>

            <label className="block space-y-1">
              <span className="font-medium">Regulation Mode</span>
              <select
                value={gc.cookieConsent.mode}
                onChange={(e) =>
                  updateGlobalChrome((curr) => ({
                    ...curr,
                    cookieConsent: {
                      ...curr.cookieConsent,
                      mode: e.target.value as 'dpdp-india' | 'gdpr-eu' | 'both',
                    },
                  }))
                }
                className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2 text-xs"
              >
                <option value="dpdp-india">India DPDP Act</option>
                <option value="gdpr-eu">EU GDPR</option>
                <option value="both">Both (DPDP + GDPR)</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-medium">Layout</span>
              <select
                value={gc.cookieConsent.layout}
                onChange={(e) =>
                  updateGlobalChrome((curr) => ({
                    ...curr,
                    cookieConsent: {
                      ...curr.cookieConsent,
                      layout: e.target.value as
                        | 'bottom-bar'
                        | 'bottom-left-card'
                        | 'bottom-right-card',
                    },
                  }))
                }
                className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2 text-xs"
              >
                <option value="bottom-bar">Full-width Bottom Bar</option>
                <option value="bottom-left-card">Bottom-left Card</option>
                <option value="bottom-right-card">Bottom-right Card</option>
              </select>
            </label>

            <label className="block space-y-1">
              <span className="font-medium">Privacy Policy URL</span>
              <input
                type="text"
                value={gc.cookieConsent.privacyHref}
                onChange={(e) =>
                  updateGlobalChrome((curr) => ({
                    ...curr,
                    cookieConsent: { ...curr.cookieConsent, privacyHref: e.target.value },
                  }))
                }
                className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2.5 text-xs"
              />
            </label>

            <div className="space-y-2.5 border-t border-[#E5E8EA] pt-3">
              <div className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
                Floating Collision Guard
              </div>
              <div className="rounded-lg border border-[#BFD6DA] bg-[#EDF4F5]/70 px-2.5 py-2 text-[10.5px] text-[#03313A]">
                Auto-stacked with 12px clearance — zero overlap guaranteed across Mobile &amp;
                Desktop.
              </div>
              <label className="flex items-center justify-between">
                <span className="font-medium">Mobile Bottom Nav Bar</span>
                <input
                  type="checkbox"
                  checked={gc.floatingWidgets.mobileBottomBarEnabled}
                  onChange={(e) =>
                    updateGlobalChrome((curr) => ({
                      ...curr,
                      floatingWidgets: {
                        ...curr.floatingWidgets,
                        mobileBottomBarEnabled: e.target.checked,
                      },
                    }))
                  }
                  className="h-4 w-4 accent-[#03313A]"
                />
              </label>
              <label className="flex items-center justify-between">
                <span className="font-medium">Back-to-Top Button</span>
                <input
                  type="checkbox"
                  checked={gc.floatingWidgets.backToTopEnabled}
                  onChange={(e) =>
                    updateGlobalChrome((curr) => ({
                      ...curr,
                      floatingWidgets: {
                        ...curr.floatingWidgets,
                        backToTopEnabled: e.target.checked,
                      },
                    }))
                  }
                  className="h-4 w-4 accent-[#03313A]"
                />
              </label>
              <label className="flex items-center justify-between">
                <span className="font-medium">WhatsApp Chat Widget</span>
                <input
                  type="checkbox"
                  checked={gc.floatingWidgets.whatsappEnabled}
                  onChange={(e) =>
                    updateGlobalChrome((curr) => ({
                      ...curr,
                      floatingWidgets: {
                        ...curr.floatingWidgets,
                        whatsappEnabled: e.target.checked,
                      },
                    }))
                  }
                  className="h-4 w-4 accent-[#03313A]"
                />
              </label>
              {gc.floatingWidgets.whatsappEnabled && (
                <input
                  type="text"
                  value={gc.floatingWidgets.whatsappNumber}
                  onChange={(e) =>
                    updateGlobalChrome((curr) => ({
                      ...curr,
                      floatingWidgets: {
                        ...curr.floatingWidgets,
                        whatsappNumber: e.target.value,
                      },
                    }))
                  }
                  placeholder="+91 98765 43210"
                  className="h-8 w-full rounded-lg border border-[#E5E8EA] bg-white px-2.5 text-xs"
                />
              )}
            </div>
          </div>
        )}

        {subTab === 'audit' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl border border-[#E5E8EA] bg-white p-3">
              <div>
                <div className="text-[11px] font-medium text-[#6B7280]">Global Chrome Score</div>
                <div className="bb-tabular text-2xl font-bold text-[#03313A]">
                  {audit.score}/100
                </div>
              </div>
              <div className="text-right text-[10.5px] text-[#6B7280]">
                <div>Mobile Header</div>
                <div className="bb-tabular font-semibold text-[#111827]">
                  ~{audit.mobileHeaderHeightPx}px
                </div>
              </div>
            </div>

            {audit.issues.length === 0 ? (
              <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>All Global Chrome checks pass!</span>
              </div>
            ) : (
              <ul className="space-y-2">
                {audit.issues.map((issue) => (
                  <li
                    key={issue.id}
                    className="flex items-start gap-2 rounded-lg border border-[#E5E8EA] bg-white p-2.5"
                  >
                    {issue.severity === 'error' || issue.severity === 'warning' ? (
                      <AlertTriangle
                        className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                          issue.severity === 'error' ? 'text-[#B91C1C]' : 'text-[#D97706]'
                        }`}
                      />
                    ) : (
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#064653]" />
                    )}
                    <div className="flex-1 space-y-1">
                      <p className="text-[11px] leading-snug text-[#111827]">{issue.message}</p>
                      <button
                        type="button"
                        onClick={() => setSubTab(issue.targetTab)}
                        className="text-[10.5px] font-semibold text-[#064653] hover:underline"
                      >
                        Fix in {issue.targetTab} →
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
