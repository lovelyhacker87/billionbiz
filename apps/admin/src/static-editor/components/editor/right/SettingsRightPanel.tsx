import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  Circle,
  Download,
  Copy,
  Check,
  ShieldCheck,
  Truck,
  Bell,
} from 'lucide-react';
import { useLandingEditorStore } from '../../../store/landingEditorStore';
import { useSiteStore } from '../../../store/siteStore';
import {
  RailActionButton,
  RailPanelHeader,
  RailSectionLabel,
  RailToggleRow,
} from '../ui/EditorRailPrimitives';
import styles from '../../../pages/editor/EditorLayout.module.css';

export const SettingsRightPanel: React.FC = () => {
  const { settingsSection, closeRightSidebar } = useLandingEditorStore();
  const { settings, updateSettings, theme, pages } = useSiteStore();
  const [exported, setExported] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  const section = settingsSection || 'launch-checklist';
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [section]);
  const currencyCode = String(settings.currency || 'USD').split(' ')[0];
  const freeShipping = settings.freeShippingThreshold || '$50';

  const readinessChecks = [
    { label: 'Store Name & Email', done: Boolean((settings.storeName || settings.siteName) && (settings.supportEmail || settings.contactEmail)) },
    { label: 'Logo or Favicon', done: Boolean(settings.mainLogo || settings.favicon) },
    { label: 'Theme Kit Active', done: Boolean(theme?.presetName && theme?.palette?.brand?.primary) },
    { label: 'Currency Configured', done: Boolean(settings.currency) },
    { label: 'Policies Drafted', done: Boolean(settings.refundPolicyText && settings.privacyPolicyText) },
    { label: 'Global SEO Ready', done: Boolean(settings.siteTitle && settings.siteDescription) },
  ];
  const pct = Math.round((readinessChecks.filter((c) => c.done).length / readinessChecks.length) * 100);

  const handleExportStoreConfig = () => {
    const payload = JSON.stringify({ exportedAt: new Date().toISOString(), settings, theme, pageCount: pages.length }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${(settings.storeName || 'billionbiz-store').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-config.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExported(true);
    setTimeout(() => setExported(false), 2200);
  };

  const titleMap: Record<string, string> = {
    'launch-checklist': 'Launch Readiness',
    setup: 'Launch Readiness',
    'checkout-orders': 'Checkout Preview',
    'language-region': 'Format Preview',
    language: 'Format Preview',
    notifications: 'Alert Preview',
    'refund-policy': 'Policy Checklist',
    'privacy-policy': 'Policy Checklist',
    'terms-of-service': 'Policy Checklist',
    'shipping-policy': 'Policy Checklist',
    policies: 'Policy Checklist',
    integrations: 'Security Tips',
    'custom-code': 'Security Tips',
    'api-webhooks': 'API Quick Actions',
  };

  return (
    <aside className={styles.rightPanel}>
      <RailPanelHeader title={titleMap[section] || 'Settings Summary'} onClose={closeRightSidebar} />

      <div
        ref={scrollRef}
        className={styles.propContent}
        style={{ padding: '20px 18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}
      >
        {(section === 'launch-checklist' || section === 'setup') && (
          <>
            <RailSectionLabel title="Store Readiness" right={<span style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb' }}>{pct}%</span>} />
            <div style={{ height: '7px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden', marginTop: '-10px' }}>
              <div style={{ width: `${pct}%`, height: '100%', background: pct === 100 ? '#16a34a' : '#2563eb', borderRadius: '999px', transition: 'width 0.25s ease' }} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {readinessChecks.map((item) => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: item.done ? '#0f172a' : '#64748b' }}>
                  {item.done ? <CheckCircle2 size={15} color="#16a34a" /> : <Circle size={15} color="#cbd5e1" />}
                  <span style={{ fontWeight: item.done ? 600 : 400 }}>{item.label}</span>
                </div>
              ))}
            </div>

            <RailSectionLabel title="Storefront Status" />
            <RailToggleRow
              label="Maintenance Mode"
              description="Temporarily hide storefront from shoppers"
              checked={Boolean(settings.maintenanceMode)}
              onChange={(val) => updateSettings({ maintenanceMode: val })}
            />

            <RailActionButton
              label={exported ? 'Config Exported!' : 'Export Store Config JSON'}
              icon={exported ? <Check size={14} /> : <Download size={14} />}
              variant="secondary"
              onClick={handleExportStoreConfig}
            />
          </>
        )}

        {section === 'checkout-orders' && (
          <>
            <RailSectionLabel title="Free Shipping Bar Preview" />
            <div style={{ padding: '12px 14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontSize: '12px', fontWeight: 600, color: '#0f172a' }}>
                <Truck size={15} color="#2563eb" />
                <span>Free shipping on orders over {freeShipping}</span>
              </div>
              <div style={{ height: '6px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden' }}>
                <div style={{ width: '72%', height: '100%', background: '#2563eb', borderRadius: '999px' }} />
              </div>
            </div>
            <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: 1.55 }}>
              Guest checkout keeps abandonment low. Pair with a clear free-shipping threshold to raise average order value.
            </p>
          </>
        )}

        {section === 'notifications' && (
          <>
            <RailSectionLabel title="Live Announcement Preview" />
            <div style={{ padding: '9px 12px', borderRadius: '6px', background: theme?.palette?.brand?.primary || '#0f172a', color: theme?.palette?.text?.inverse || '#ffffff', fontSize: '12px', fontWeight: 600, textAlign: 'center', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px' }}>
              <Bell size={13} />
              <span>{settings.announcementText || 'Free shipping on orders over $50!'}</span>
            </div>
            <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: 1.5 }}>
              Keep announcements concise (under 65 characters) so they fit cleanly on single-line mobile headers.
            </p>
          </>
        )}

        {(section === 'refund-policy' || section === 'privacy-policy' || section === 'terms-of-service' || section === 'shipping-policy' || section === 'policies') && (
          <>
            <RailSectionLabel title="Compliance Checklist" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px', fontSize: '13px', color: '#334155' }}>
              {[
                'Eligibility window & item condition',
                'Return shipping cost responsibility',
                'Refund processing timeline',
                'Direct customer support email',
              ].map((item) => (
                <div key={item} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShieldCheck size={15} color="#2563eb" style={{ flexShrink: 0 }} />
                  <span>{item}</span>
                </div>
              ))}
            </div>
            <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: 1.55 }}>
              Use <strong>Insert Template</strong> to auto-fill clauses with your store name and email, then <strong>Sync to Page</strong> to publish to your storefront legal page.
            </p>
          </>
        )}

        {(section === 'language-region' || section === 'language') && (
          <>
            <RailSectionLabel title="Storefront Price Preview" />
            <div style={{ padding: '14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              <div style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Sample Product Card</div>
              <div style={{ fontSize: '18px', fontWeight: 800, color: '#0f172a' }}>{currencyCode} 49.00</div>
              <div style={{ fontSize: '11.5px', color: '#64748b' }}>Active currency synced across PDP, cart &amp; checkout</div>
            </div>
          </>
        )}

        {(section === 'integrations' || section === 'custom-code' || section === 'api-webhooks') && (
          <>
            <RailSectionLabel title="Developer Safety" />
            <p style={{ margin: 0, fontSize: '12.5px', color: '#475569', lineHeight: 1.55 }}>
              Never expose secret server keys inside client-side scripts. Public storefront tokens are safe for browser reads only.
            </p>
            {settings.storefrontPublicKey && (
              <RailActionButton
                label={copiedKey ? 'Public Key Copied!' : 'Copy Public Storefront Key'}
                icon={copiedKey ? <Check size={14} /> : <Copy size={14} />}
                variant="secondary"
                onClick={() => {
                  navigator.clipboard?.writeText(settings.storefrontPublicKey);
                  setCopiedKey(true);
                  setTimeout(() => setCopiedKey(false), 1800);
                }}
              />
            )}
          </>
        )}
      </div>
    </aside>
  );
};
