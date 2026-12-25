import React, { useMemo, useState } from 'react';
import {
  Building2, Globe, ChevronDown, Shield, FileText,
  Compass, Bell, ArrowRight, MessageCircle, Sparkles,
  Check, Mail, Clock, Plug, Code, Key, Copy, ShoppingBag, RefreshCw, Wand2
} from 'lucide-react';
import { useLandingEditorStore } from '../../store/landingEditorStore';
import { useSiteStore } from '../../store/siteStore';
import styles from '../../pages/editor/EditorLayout.module.css';
import type { SettingsSection } from '../../store/landingEditorStore';
import { CardHeader } from './ui/CardHeader';

const POLICY_PAGE_MAP: Record<'refund-policy' | 'privacy-policy' | 'terms-of-service' | 'shipping-policy', { pageId: string; title: string; settingKey: string }> = {
  'refund-policy': { pageId: 'return-policy-page', title: 'Refund & Returns Policy', settingKey: 'refundPolicyText' },
  'privacy-policy': { pageId: 'privacy-policy-page', title: 'Privacy Policy', settingKey: 'privacyPolicyText' },
  'terms-of-service': { pageId: 'terms-conditions-page', title: 'Terms of Service', settingKey: 'termsOfServiceText' },
  'shipping-policy': { pageId: 'shipping-policy-page', title: 'Shipping & Delivery Policy', settingKey: 'shippingPolicyText' },
};

export const SettingsRenderer: React.FC = () => {
  const { settingsSection, setSettingsSection, setActivePanel, setBrandSection } = useLandingEditorStore();
  const { settings, updateSettings, theme, pages, updatePageProps } = useSiteStore();
  const [copiedKey, setCopiedKey] = useState(false);
  const [syncedPolicy, setSyncedPolicy] = useState<string | null>(null);

  const currentSection: SettingsSection = settingsSection || 'launch-checklist';
  const storeName = settings.storeName || settings.siteName || 'Shoum Store';
  const supportEmail = settings.supportEmail || settings.contactEmail || 'support@yourstore.com';

  // Real-time computed launch readiness checklist
  const checklistItems = useMemo(() => [
    {
      id: 'identity',
      title: '1. Store Name & Support Email',
      subtitle: settings.storeName && supportEmail
        ? `"${storeName}" (${supportEmail})`
        : 'Add your store name and customer support email',
      done: Boolean((settings.storeName || settings.siteName) && (settings.supportEmail || settings.contactEmail)),
      actionLabel: 'Edit Brand',
      onAction: () => {
        setBrandSection('store-profile');
        setActivePanel('brand');
      },
    },
    {
      id: 'branding',
      title: '2. Brand Logo & Favicon',
      subtitle: settings.mainLogo || settings.favicon
        ? 'Visual brand assets uploaded'
        : 'Upload a logo or favicon for browser tabs & header',
      done: Boolean(settings.mainLogo || settings.favicon),
      actionLabel: 'Upload',
      onAction: () => {
        setBrandSection('logo-favicon');
        setActivePanel('brand');
      },
    },
    {
      id: 'design',
      title: '3. Theme Kit & Global Colors',
      subtitle: `Active kit: ${theme?.presetName || 'Custom'}`,
      done: Boolean(theme?.presetName && theme?.colors?.primary),
      actionLabel: 'Design',
      onAction: () => setActivePanel('design'),
    },
    {
      id: 'checkout',
      title: '4. Checkout & Fulfillment Rules',
      subtitle: `Currency: ${String(settings.currency || 'USD').split(' ')[0]} · Free shipping over ${settings.freeShippingThreshold || '$50'}`,
      done: Boolean(settings.currency),
      actionLabel: 'Configure',
      onAction: () => setSettingsSection('checkout-orders'),
    },
    {
      id: 'policies',
      title: '5. Store Legal & Refund Policies',
      subtitle: settings.refundPolicyText && settings.privacyPolicyText
        ? 'Refund and privacy policies drafted'
        : 'Review or generate standard refund and privacy policies',
      done: Boolean(settings.refundPolicyText && settings.privacyPolicyText),
      actionLabel: 'Review',
      onAction: () => setSettingsSection('refund-policy'),
    },
    {
      id: 'seo',
      title: '6. Global SEO Title & Meta Description',
      subtitle: settings.siteTitle && settings.siteDescription
        ? 'Search snippet metadata configured'
        : 'Add site title & meta description for search engines',
      done: Boolean(settings.siteTitle && settings.siteDescription),
      actionLabel: 'SEO Setup',
      onAction: () => {
        setBrandSection('global-seo');
        setActivePanel('brand');
      },
    },
  ], [settings, theme, storeName, supportEmail, setActivePanel, setBrandSection, setSettingsSection]);

  const completedCount = checklistItems.filter((item) => item.done).length;
  const readinessPct = Math.round((completedCount / checklistItems.length) * 100);

  const normalizedCurrency = String(settings.currency || 'USD').split(' ')[0];
  const normalizedLanguage = settings.storeLanguage || (settings.language === 'English' ? 'en' : settings.language) || 'en';
  const apiKey = settings.storefrontPublicKey || '';

  const handleGenerateApiKey = () => {
    const token = `bb_pub_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36).slice(-6)}`;
    updateSettings({ storefrontPublicKey: token });
  };

  const copyApiKey = () => {
    if (!apiKey) return;
    navigator.clipboard?.writeText(apiKey);
    setCopiedKey(true);
    setTimeout(() => setCopiedKey(false), 2000);
  };

  const insertPolicyTemplate = (policyType: keyof typeof POLICY_PAGE_MAP) => {
    const returnDays = settings.returnWindowDays || 30;
    const refundWindow = settings.refundProcessingTime || '5–7 Business Days';
    const shippingDays = settings.standardDeliveryDays || '3–5 Business Days';
    const freeThreshold = settings.freeShippingThreshold || '$50';

    const templates: Record<keyof typeof POLICY_PAGE_MAP, string> = {
      'refund-policy': `${storeName} accepts returns within ${returnDays} days of delivery. Items must be unused, in original packaging, and accompanied by proof of purchase.\n\nApproved refunds are issued to your original payment method within ${refundWindow}. To initiate a return, email ${supportEmail} with your order number.`,
      'privacy-policy': `${storeName} respects your privacy. We collect contact, shipping, and order details solely to fulfill purchases, provide customer support, and send requested updates.\n\nWe never sell your personal information to third parties. For data access or deletion requests under GDPR/CCPA, contact ${supportEmail}.`,
      'terms-of-service': `Welcome to ${storeName}. By accessing our storefront or placing an order, you agree to these Terms of Service. All product prices, promotions, and stock availability are subject to change without prior notice.\n\nQuestions regarding these terms may be sent to ${supportEmail}.`,
      'shipping-policy': `${storeName} processes orders Monday through Friday within 1–2 business days. Standard delivery typically arrives in ${shippingDays}. Orders above ${freeThreshold} qualify for complimentary standard shipping.\n\nTracking numbers are emailed automatically once your package leaves our warehouse.`,
    };

    const meta = POLICY_PAGE_MAP[policyType];
    updateSettings({ [meta.settingKey]: templates[policyType] });
  };

  const syncPolicyToPage = (policyType: keyof typeof POLICY_PAGE_MAP) => {
    const meta = POLICY_PAGE_MAP[policyType];
    const targetPage = pages.find((p) => p.id === meta.pageId);
    const bodyText = settings[meta.settingKey] || '';
    if (targetPage) {
      updatePageProps(targetPage.id, {
        seoTitle: targetPage.seoTitle || `${meta.title} | ${storeName}`,
        pageProps: {
          ...(targetPage.pageProps || {}),
          policyBody: bodyText,
          syncedAt: new Date().toISOString(),
        },
      });
    }
    setSyncedPolicy(policyType);
    setTimeout(() => setSyncedPolicy(null), 2400);
  };

  return (
    <div className={styles.settingsContentArea}>
      <div className={styles.settingsInner}>
        <div className={styles.scHeader}>
          <h2>
            {(currentSection === 'setup' || currentSection === 'launch-checklist') && 'Store Setup & Launch Guide'}
            {currentSection === 'checkout-orders' && 'Checkout, Shipping & Order Rules'}
            {currentSection === 'general' && 'Store Profile & Identity'}
            {currentSection === 'refund-policy' && 'Refund & Returns Policy'}
            {currentSection === 'privacy-policy' && 'Privacy Policy & GDPR Compliance'}
            {currentSection === 'terms-of-service' && 'Terms of Service & Agreements'}
            {currentSection === 'shipping-policy' && 'Shipping & Delivery Policy'}
            {currentSection === 'policies' && 'Store Policies & Legal Terms'}
            {(currentSection === 'language' || currentSection === 'language-region') && 'Language, Region & Currency'}
            {currentSection === 'notifications' && 'Storefront Alerts & Notifications'}
            {currentSection === 'integrations' && 'Third-Party Integrations & Marketing'}
            {currentSection === 'custom-code' && 'Custom Code & Script Injection'}
            {currentSection === 'api-webhooks' && 'API Keys & Developer Webhooks'}
          </h2>
          <p>
            {(currentSection === 'setup' || currentSection === 'launch-checklist') && 'Track real-time launch readiness, verify essential store configurations, and control store access.'}
            {currentSection === 'checkout-orders' && 'Configure guest checkout, phone requirements, order prefixes, free shipping thresholds, and tax display.'}
            {currentSection === 'general' && 'Store profile, contacts, and physical address are managed under Brand.'}
            {currentSection === 'refund-policy' && 'Manage customer return eligibility windows, refund processing rules, and sync with your legal page.'}
            {currentSection === 'privacy-policy' && 'Configure customer data privacy, GDPR compliance statements, and cookie consent.'}
            {currentSection === 'terms-of-service' && 'Establish binding legal terms, store ordering rules, and acceptable usage agreements.'}
            {currentSection === 'shipping-policy' && 'Specify order fulfillment timeframes, delivery destinations, and shipping terms.'}
            {currentSection === 'policies' && 'Manage your customer-facing refund policy, terms of service, privacy policy, and delivery guidelines.'}
            {(currentSection === 'language' || currentSection === 'language-region') && 'Configure storefront default display language, currency symbol placement, and measurement units.'}
            {currentSection === 'notifications' && 'Manage storefront top announcement banners and customer order email alerts.'}
            {currentSection === 'integrations' && 'Connect analytics tracking pixels, tag managers, and live support chat tools.'}
            {currentSection === 'custom-code' && 'Safely inject custom HTML, CSS, or JavaScript snippets into the storefront <head> and <body>.'}
            {currentSection === 'api-webhooks' && 'Manage storefront public API credentials and real-time order webhook triggers.'}
          </p>
        </div>

        {/* ── 1. STORE SETUP & LAUNCH GUIDE ── */}
        {(currentSection === 'setup' || currentSection === 'launch-checklist') && (
          <div className={styles.scGrid}>
            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Compass size={18} />}
                  iconBg="linear-gradient(135deg, #0284c7 0%, #0369a1 100%)"
                  title="Launch Readiness Checklist"
                  description="Computed live from your Brand, Design, and Store settings"
                  badgeText={`${readinessPct}% Ready`}
                  badgeType={readinessPct === 100 ? 'active' : 'pending'}
                />
                <div className={styles.cardBody}>
                  <div style={{ marginBottom: '20px', padding: '14px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>Setup Progress</span>
                      <span style={{ fontSize: '13px', fontWeight: 700, color: '#0284c7' }}>
                        {completedCount} of {checklistItems.length} steps completed
                      </span>
                    </div>
                    <div style={{ height: '8px', background: '#e2e8f0', borderRadius: '4px', overflow: 'hidden' }}>
                      <div style={{ width: `${readinessPct}%`, height: '100%', background: 'linear-gradient(90deg, #0284c7 0%, #06b6d4 100%)', borderRadius: '4px', transition: 'width 0.25s ease' }} />
                    </div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {checklistItems.map((item) => (
                      <div
                        key={item.id}
                        style={{
                          display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px',
                          padding: '12px 14px',
                          background: item.done ? '#f0fdf4' : '#ffffff',
                          border: `1px solid ${item.done ? '#bbf7d0' : '#e2e8f0'}`,
                          borderRadius: '8px',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                          <div style={{
                            width: '22px', height: '22px', borderRadius: '50%', flexShrink: 0,
                            background: item.done ? '#16a34a' : '#f1f5f9',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                            color: item.done ? '#ffffff' : '#64748b',
                          }}>
                            {item.done ? <Check size={14} /> : <Clock size={13} />}
                          </div>
                          <div>
                            <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>{item.title}</div>
                            <div style={{ fontSize: '11.5px', color: '#64748b' }}>{item.subtitle}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={item.onAction}
                          style={{
                            fontSize: '12px', padding: '5px 10px', flexShrink: 0,
                            background: item.done ? '#fff' : '#eff6ff',
                            border: `1px solid ${item.done ? '#cbd5e1' : '#bfdbfe'}`,
                            color: item.done ? '#334155' : '#1d4ed8',
                            borderRadius: '6px', cursor: 'pointer', fontWeight: 600,
                          }}
                        >
                          {item.actionLabel}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Sparkles size={18} />}
                  iconBg="linear-gradient(135deg, #8b5cf6 0%, #6366f1 100%)"
                  title="Storefront Publication Status"
                  description="Control public visibility or enable maintenance mode"
                  badgeText={settings.passwordProtection ? 'Protected' : 'Live'}
                  badgeType={settings.passwordProtection ? 'pending' : 'active'}
                />
                <div className={styles.cardBody}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
                    <div>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', display: 'block' }}>Storefront Password / Maintenance Mode</span>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>Lock public pages behind maintenance notice while building</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.passwordProtection || false}
                      onChange={(e) => updateSettings({ passwordProtection: e.target.checked })}
                      style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                    />
                  </div>

                  {settings.passwordProtection && (
                    <div className={styles.scFormGroup}>
                      <label>Visitor Access Passcode</label>
                      <input
                        type="text"
                        value={settings.storefrontPasscode || ''}
                        onChange={(e) => updateSettings({ storefrontPasscode: e.target.value })}
                        placeholder="e.g. VIP2026"
                      />
                    </div>
                  )}

                  <div className={styles.scFormGroup}>
                    <label>Maintenance Notice Message</label>
                    <textarea
                      rows={3}
                      value={settings.maintenanceMessage || 'Our storefront is currently undergoing scheduled updates. Please check back shortly!'}
                      onChange={(e) => updateSettings({ maintenanceMessage: e.target.value })}
                      placeholder="Maintenance notice..."
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 1B. CHECKOUT & ORDERS ── */}
        {currentSection === 'checkout-orders' && (
          <div className={styles.scGrid}>
            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<ShoppingBag size={18} />}
                  iconBg="linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)"
                  title="Checkout Flow &amp; Buyer Requirements"
                  description="Streamline conversion while capturing essential order info"
                  badgeText="Checkout"
                  badgeType="active"
                />
                <div className={styles.cardBody}>
                  {[
                    {
                      key: 'allowGuestCheckout',
                      title: 'Allow Guest Checkout',
                      desc: 'Customers can buy without creating a store account first',
                      defaultChecked: true,
                    },
                    {
                      key: 'expressCheckoutEnabled',
                      title: 'Express Checkout Buttons',
                      desc: 'Show quick wallet pay options in cart drawer & checkout',
                      defaultChecked: true,
                    },
                    {
                      key: 'requirePhoneAtCheckout',
                      title: 'Require Phone Number for Delivery Updates',
                      desc: 'Mandate buyer phone number at shipping step',
                      defaultChecked: false,
                    },
                  ].map((opt) => (
                    <div key={opt.key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '10px' }}>
                      <div>
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', display: 'block' }}>{opt.title}</span>
                        <span style={{ fontSize: '11.5px', color: '#64748b' }}>{opt.desc}</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings[opt.key] !== undefined ? Boolean(settings[opt.key]) : opt.defaultChecked}
                        onChange={(e) => updateSettings({ [opt.key]: e.target.checked })}
                        style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                      />
                    </div>
                  ))}

                  <div className={styles.formRowHalf} style={{ marginTop: '14px' }}>
                    <div className={styles.scFormGroup}>
                      <label>Order Number Prefix</label>
                      <input
                        type="text"
                        value={settings.orderPrefix || 'SHM-'}
                        onChange={(e) => updateSettings({ orderPrefix: e.target.value })}
                        placeholder="SHM-"
                      />
                    </div>
                    <div className={styles.scFormGroup}>
                      <label>Low-Stock Warning Threshold</label>
                      <input
                        type="number"
                        min={1}
                        max={100}
                        value={settings.lowStockThreshold ?? 5}
                        onChange={(e) => updateSettings({ lowStockThreshold: parseInt(e.target.value) || 5 })}
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Shield size={18} />}
                  iconBg="linear-gradient(135deg, #059669 0%, #10b981 100%)"
                  title="Shipping Incentives &amp; Taxes"
                  description="Free shipping progress threshold and storefront tax pricing"
                />
                <div className={styles.cardBody}>
                  <div className={styles.scFormGroup}>
                    <label>Free Shipping Minimum Cart Value</label>
                    <input
                      type="text"
                      value={settings.freeShippingThreshold || '$50'}
                      onChange={(e) => updateSettings({ freeShippingThreshold: e.target.value })}
                      placeholder="$50"
                    />
                    <span className={styles.scHint}>Used in cart progress bar &amp; Shipping Policy</span>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
                    <div>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', display: 'block' }}>All Product Prices Include Tax</span>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>Display VAT/GST-inclusive prices on storefront cards &amp; PDPs</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.taxInclusivePricing)}
                      onChange={(e) => updateSettings({ taxInclusivePricing: e.target.checked })}
                      style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                    />
                  </div>

                  <div className={styles.scFormGroup}>
                    <label>Default Store Tax Rate (%)</label>
                    <input
                      type="number"
                      min={0}
                      max={40}
                      step="0.1"
                      value={settings.defaultTaxRate ?? 0}
                      onChange={(e) => updateSettings({ defaultTaxRate: parseFloat(e.target.value) || 0 })}
                      placeholder="0"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 2. GENERAL (MOVED TO BRAND DEDUPLICATION NOTICE) ── */}
        {currentSection === 'general' && (
          <div className={styles.scGrid}>
            <div className={styles.scCol} style={{ gridColumn: '1 / -1' }}>
              <div className={styles.scCard} style={{ textAlign: 'center', padding: '48px 24px' }}>
                <Building2 size={42} color="#6366f1" style={{ margin: '0 auto 16px', opacity: 0.9 }} />
                <h3 style={{ fontSize: '18px', fontWeight: 600, color: '#0f172a', marginBottom: '8px' }}>
                  Store Profile &amp; Details have moved to Brand
                </h3>
                <p style={{ fontSize: '14px', color: '#64748b', maxWidth: '520px', margin: '0 auto 24px', lineHeight: 1.6 }}>
                  To eliminate duplicate settings across tabs, your store name, tagline, contacts, and official business address are centralized under <strong>Brand &gt; Store Profile</strong>.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setBrandSection('store-profile');
                    setActivePanel('brand');
                  }}
                  style={{
                    display: 'inline-flex', alignItems: 'center', gap: '8px',
                    padding: '10px 22px', borderRadius: '8px', backgroundColor: '#4f46e5',
                    color: '#ffffff', fontSize: '13px', fontWeight: 600, border: 'none', cursor: 'pointer',
                    boxShadow: '0 4px 14px rgba(79, 70, 229, 0.25)',
                  }}
                >
                  <span>Go to Brand &gt; Store Profile</span>
                  <ArrowRight size={15} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ── 3. REFUND & RETURN POLICY ── */}
        {(currentSection === 'refund-policy' || currentSection === 'policies') && (
          <div className={styles.scGrid} style={{ marginBottom: currentSection === 'policies' ? '20px' : '0' }}>
            <div className={styles.scCol} style={{ gridColumn: '1 / -1' }}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Shield size={18} />}
                  iconBg="linear-gradient(135deg, #10b981 0%, #059669 100%)"
                  title="Refund &amp; Return Policy"
                  description="Customer return eligibility, reimbursement terms & restocking rules"
                  badgeText={syncedPolicy === 'refund-policy' ? 'Synced to Page' : 'Legal'}
                  badgeType="active"
                />
                <div className={styles.cardBody}>
                  <div className={styles.formRowHalf}>
                    <div className={styles.scFormGroup}>
                      <label>Return Window (Days)</label>
                      <input
                        type="number"
                        value={settings.returnWindowDays ?? 30}
                        onChange={(e) => updateSettings({ returnWindowDays: parseInt(e.target.value) || 30 })}
                        min={0}
                        max={365}
                      />
                    </div>
                    <div className={styles.scFormGroup}>
                      <label>Refund Processing Time</label>
                      <input
                        type="text"
                        value={settings.refundProcessingTime || '5–7 Business Days'}
                        onChange={(e) => updateSettings({ refundProcessingTime: e.target.value })}
                        placeholder="5–7 Business Days"
                      />
                    </div>
                  </div>

                  <div className={styles.scFormGroup}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label style={{ margin: 0 }}>Full Refund Policy Text</label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button type="button" onClick={() => insertPolicyTemplate('refund-policy')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 600, color: '#0f172a', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 9px', cursor: 'pointer' }}>
                          <Wand2 size={12} /> Insert Template
                        </button>
                        <button type="button" onClick={() => syncPolicyToPage('refund-policy')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 600, color: '#1d4ed8', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', padding: '4px 9px', cursor: 'pointer' }}>
                          {syncedPolicy === 'refund-policy' ? <Check size={12} /> : <RefreshCw size={12} />}
                          {syncedPolicy === 'refund-policy' ? 'Synced!' : 'Sync to Return Policy Page'}
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={6}
                      value={settings.refundPolicyText || 'We accept returns within 30 days of receipt. Items must be in original condition with all tags attached. Refunds are processed within 5-7 business days to the original payment method.'}
                      onChange={(e) => updateSettings({ refundPolicyText: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 4. PRIVACY POLICY ── */}
        {(currentSection === 'privacy-policy' || currentSection === 'policies') && (
          <div className={styles.scGrid} style={{ marginBottom: currentSection === 'policies' ? '20px' : '0' }}>
            <div className={styles.scCol} style={{ gridColumn: '1 / -1' }}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<FileText size={18} />}
                  iconBg="linear-gradient(135deg, #0284c7 0%, #0369a1 100%)"
                  title="Privacy Policy &amp; GDPR Notice"
                  description="Customer data processing, cookies usage, and privacy disclosures"
                  badgeText={syncedPolicy === 'privacy-policy' ? 'Synced to Page' : 'GDPR'}
                  badgeType="active"
                />
                <div className={styles.cardBody}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0', marginBottom: '14px' }}>
                    <div>
                      <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', display: 'block' }}>Require Explicit Cookie Consent</span>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>Show GDPR/CCPA cookie banner to first-time visitors</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={settings.cookieConsentEnabled !== false}
                      onChange={(e) => updateSettings({ cookieConsentEnabled: e.target.checked })}
                      style={{ width: '18px', height: '18px', cursor: 'pointer' }}
                    />
                  </div>

                  <div className={styles.scFormGroup}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label style={{ margin: 0 }}>Privacy Policy Statement</label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button type="button" onClick={() => insertPolicyTemplate('privacy-policy')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 600, color: '#0f172a', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 9px', cursor: 'pointer' }}>
                          <Wand2 size={12} /> Insert Template
                        </button>
                        <button type="button" onClick={() => syncPolicyToPage('privacy-policy')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 600, color: '#1d4ed8', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', padding: '4px 9px', cursor: 'pointer' }}>
                          {syncedPolicy === 'privacy-policy' ? <Check size={12} /> : <RefreshCw size={12} />}
                          {syncedPolicy === 'privacy-policy' ? 'Synced!' : 'Sync to Privacy Page'}
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={6}
                      value={settings.privacyPolicyText || 'We value your privacy. We collect personal data solely to process orders, improve browsing experiences, and communicate order updates. We do not sell your personal information to third parties.'}
                      onChange={(e) => updateSettings({ privacyPolicyText: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 5. TERMS OF SERVICE ── */}
        {(currentSection === 'terms-of-service' || currentSection === 'policies') && (
          <div className={styles.scGrid} style={{ marginBottom: currentSection === 'policies' ? '20px' : '0' }}>
            <div className={styles.scCol} style={{ gridColumn: '1 / -1' }}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<FileText size={18} />}
                  iconBg="linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)"
                  title="Terms of Service"
                  description="Terms governing order placement, payment rules, and account usage"
                  badgeText={syncedPolicy === 'terms-of-service' ? 'Synced to Page' : 'Required'}
                  badgeType="active"
                />
                <div className={styles.cardBody}>
                  <div className={styles.scFormGroup}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label style={{ margin: 0 }}>Terms of Service Agreement</label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button type="button" onClick={() => insertPolicyTemplate('terms-of-service')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 600, color: '#0f172a', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 9px', cursor: 'pointer' }}>
                          <Wand2 size={12} /> Insert Template
                        </button>
                        <button type="button" onClick={() => syncPolicyToPage('terms-of-service')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 600, color: '#1d4ed8', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', padding: '4px 9px', cursor: 'pointer' }}>
                          {syncedPolicy === 'terms-of-service' ? <Check size={12} /> : <RefreshCw size={12} />}
                          {syncedPolicy === 'terms-of-service' ? 'Synced!' : 'Sync to Terms Page'}
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={6}
                      value={settings.termsOfServiceText || 'By placing an order on our store, you agree to these Terms of Service. Prices and availability are subject to change without notice. All intellectual property remains the property of the store owner.'}
                      onChange={(e) => updateSettings({ termsOfServiceText: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 6. SHIPPING POLICY ── */}
        {(currentSection === 'shipping-policy' || currentSection === 'policies') && (
          <div className={styles.scGrid}>
            <div className={styles.scCol} style={{ gridColumn: '1 / -1' }}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<FileText size={18} />}
                  iconBg="linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
                  title="Shipping &amp; Delivery Policy"
                  description="Shipping rates, estimated delivery timelines, and international orders"
                  badgeText={syncedPolicy === 'shipping-policy' ? 'Synced to Page' : undefined}
                  badgeType="active"
                />
                <div className={styles.cardBody}>
                  <div className={styles.formRowHalf}>
                    <div className={styles.scFormGroup}>
                      <label>Estimated Standard Delivery</label>
                      <input
                        type="text"
                        value={settings.standardDeliveryDays || '3–5 Business Days'}
                        onChange={(e) => updateSettings({ standardDeliveryDays: e.target.value })}
                        placeholder="3–5 Business Days"
                      />
                    </div>
                    <div className={styles.scFormGroup}>
                      <label>Free Shipping Minimum Cart Value</label>
                      <input
                        type="text"
                        value={settings.freeShippingThreshold || '$50'}
                        onChange={(e) => updateSettings({ freeShippingThreshold: e.target.value })}
                        placeholder="$50"
                      />
                    </div>
                  </div>

                  <div className={styles.scFormGroup}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <label style={{ margin: 0 }}>Shipping Guidelines &amp; Exceptions</label>
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button type="button" onClick={() => insertPolicyTemplate('shipping-policy')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 600, color: '#0f172a', background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '6px', padding: '4px 9px', cursor: 'pointer' }}>
                          <Wand2 size={12} /> Insert Template
                        </button>
                        <button type="button" onClick={() => syncPolicyToPage('shipping-policy')} style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11.5px', fontWeight: 600, color: '#1d4ed8', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', padding: '4px 9px', cursor: 'pointer' }}>
                          {syncedPolicy === 'shipping-policy' ? <Check size={12} /> : <RefreshCw size={12} />}
                          {syncedPolicy === 'shipping-policy' ? 'Synced!' : 'Sync to Shipping Page'}
                        </button>
                      </div>
                    </div>
                    <textarea
                      rows={5}
                      value={settings.shippingPolicyText || 'Orders are processed Monday through Friday. Standard shipping takes 3-5 business days. Tracking numbers are emailed upon order dispatch.'}
                      onChange={(e) => updateSettings({ shippingPolicyText: e.target.value })}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 7. LANGUAGE & CURRENCY ── */}
        {(currentSection === 'language' || currentSection === 'language-region') && (
          <div className={styles.scGrid}>
            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Globe size={18} />}
                  iconBg="linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)"
                  title="Storefront Display Language"
                  description="Default language displayed to incoming visitors"
                  badgeText="Locale"
                  badgeType="active"
                />
                <div className={styles.cardBody}>
                  <div className={styles.scFormGroup}>
                    <label>Default Store Language</label>
                    <div className={styles.selectBoxFull} style={{ position: 'relative' }}>
                      <select
                        value={normalizedLanguage}
                        onChange={(e) => updateSettings({ storeLanguage: e.target.value, language: e.target.value })}
                        style={{ width: '100%', border: 'none', background: 'transparent', outline: 'none', appearance: 'none', paddingRight: '20px' }}
                      >
                        <option value="en">English (United States / Global)</option>
                        <option value="es">Español (Spanish)</option>
                        <option value="fr">Français (French)</option>
                        <option value="de">Deutsch (German)</option>
                        <option value="hi">हिन्दी (Hindi)</option>
                        <option value="ar">العربية (Arabic)</option>
                        <option value="ja">日本語 (Japanese)</option>
                      </select>
                      <ChevronDown size={14} style={{ position: 'absolute', right: '12px', top: '12px', pointerEvents: 'none' }} />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<FileText size={18} />}
                  iconBg="linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%)"
                  title="Currency &amp; Formatting"
                  description="Display currency codes, symbol placement & weight units"
                  badgeText="Active"
                  badgeType="active"
                />
                <div className={styles.cardBody}>
                  <div className={styles.scFormGroup}>
                    <label>Storefront Display Currency</label>
                    <div className={styles.selectBoxFull} style={{ position: 'relative' }}>
                      <select
                        value={normalizedCurrency}
                        onChange={(e) => updateSettings({ currency: e.target.value })}
                        style={{ width: '100%', border: 'none', background: 'transparent', outline: 'none', appearance: 'none', paddingRight: '20px' }}
                      >
                        <option value="USD">USD — United States Dollar ($)</option>
                        <option value="INR">INR — Indian Rupee (₹)</option>
                        <option value="EUR">EUR — Euro (€)</option>
                        <option value="GBP">GBP — British Pound (£)</option>
                        <option value="CAD">CAD — Canadian Dollar ($)</option>
                        <option value="AUD">AUD — Australian Dollar ($)</option>
                        <option value="AED">AED — UAE Dirham (د.إ)</option>
                        <option value="SGD">SGD — Singapore Dollar ($)</option>
                        <option value="JPY">JPY — Japanese Yen (¥)</option>
                      </select>
                      <ChevronDown size={14} style={{ position: 'absolute', right: '12px', top: '12px', pointerEvents: 'none' }} />
                    </div>
                  </div>

                  <div className={styles.scFormGroup}>
                    <label>Currency Symbol Position</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {['before', 'after'].map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => updateSettings({ currencyPos: pos })}
                          style={{
                            flex: 1, padding: '7px', borderRadius: '6px',
                            border: `1px solid ${(settings.currencyPos || 'before') === pos ? '#2563eb' : '#cbd5e1'}`,
                            background: (settings.currencyPos || 'before') === pos ? '#eff6ff' : '#fff',
                            color: (settings.currencyPos || 'before') === pos ? '#1d4ed8' : '#475569',
                            fontSize: '12px', fontWeight: 600, cursor: 'pointer'
                          }}
                        >
                          {pos === 'before' ? '$99.00 (Before)' : '99.00$ (After)'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className={styles.scFormGroup}>
                    <label>Default Weight Unit</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {['kg', 'g', 'lb', 'oz'].map((unit) => (
                        <button
                          key={unit}
                          type="button"
                          onClick={() => updateSettings({ weightUnit: unit })}
                          style={{
                            flex: 1, padding: '7px', borderRadius: '6px',
                            border: `1px solid ${(settings.weightUnit || 'kg') === unit ? '#2563eb' : '#cbd5e1'}`,
                            background: (settings.weightUnit || 'kg') === unit ? '#eff6ff' : '#fff',
                            color: (settings.weightUnit || 'kg') === unit ? '#1d4ed8' : '#475569',
                            fontSize: '12px', fontWeight: 600, cursor: 'pointer'
                          }}
                        >
                          {unit}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 8. STOREFRONT ALERTS & NOTIFICATIONS ── */}
        {currentSection === 'notifications' && (
          <div className={styles.scGrid}>
            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Bell size={18} />}
                  iconBg="linear-gradient(135deg, #f59e0b 0%, #d97706 100%)"
                  title="Storefront Announcement Banner"
                  description="Global promo message synced with header announcement settings"
                  badgeText="Header"
                  badgeType="active"
                />
                <div className={styles.cardBody}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px', border: '1px solid #cbd5e1', borderRadius: '8px', marginBottom: '14px' }}>
                    <div>
                      <span style={{ fontSize: '13px', fontWeight: 600, display: 'block', color: '#0f172a' }}>Enable Announcement Bar</span>
                      <span style={{ fontSize: '11.5px', color: '#64748b' }}>Show promotional bar above the header</span>
                    </div>
                    <input
                      type="checkbox"
                      style={{ width: '18px', height: '18px' }}
                      checked={settings.announcementBarEnabled !== false}
                      onChange={(e) => updateSettings({ announcementBarEnabled: e.target.checked })}
                    />
                  </div>

                  <div className={styles.scFormGroup}>
                    <label>Announcement Headline Text</label>
                    <input
                      type="text"
                      value={settings.announcementText ?? settings.announcement ?? 'Free shipping on orders above $99'}
                      onChange={(e) => updateSettings({ announcementText: e.target.value, announcement: e.target.value })}
                      placeholder="Free shipping notice..."
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Mail size={18} />}
                  iconBg="linear-gradient(135deg, #3b82f6 0%, #2563eb 100%)"
                  title="Order &amp; Customer Email Alerts"
                  description="Automated merchant & customer email notifications"
                  badgeText="Alerts"
                  badgeType="active"
                />
                <div className={styles.cardBody}>
                  <div className={styles.scFormGroup}>
                    <label>Store Manager Notification Email</label>
                    <input
                      type="email"
                      value={settings.orderAlertEmail || settings.supportEmail || ''}
                      onChange={(e) => updateSettings({ orderAlertEmail: e.target.value })}
                      placeholder="orders@yourbrand.com"
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: '8px', marginBottom: '8px' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 500, color: '#0f172a' }}>Send order confirmation to customer</span>
                    <input
                      type="checkbox"
                      checked={settings.orderConfirmationEmails !== false}
                      onChange={(e) => updateSettings({ orderConfirmationEmails: e.target.checked })}
                      style={{ width: '16px', height: '16px' }}
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 500, color: '#0f172a' }}>Send tracking &amp; dispatch emails</span>
                    <input
                      type="checkbox"
                      checked={settings.shippingUpdateEmails !== false}
                      onChange={(e) => updateSettings({ shippingUpdateEmails: e.target.checked })}
                      style={{ width: '16px', height: '16px' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 9. ADVANCED: INTEGRATIONS ── */}
        {currentSection === 'integrations' && (
          <div className={styles.scGrid}>
            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Plug size={18} />}
                  iconBg="linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)"
                  title="Analytics &amp; Tracking Pixels"
                  description="Connect Google Analytics, Tag Manager, Meta Pixel, and TikTok Pixel"
                />
                <div className={styles.cardBody}>
                  <div className={styles.scFormGroup}>
                    <label>Google Analytics Measurement ID (GA4)</label>
                    <input
                      type="text"
                      value={settings.googleAnalyticsId || settings.gaId || ''}
                      onChange={(e) => updateSettings({ googleAnalyticsId: e.target.value, gaId: e.target.value })}
                      placeholder="G-XXXXXXXXXX"
                    />
                  </div>

                  <div className={styles.scFormGroup}>
                    <label>Google Tag Manager Container ID</label>
                    <input
                      type="text"
                      value={settings.gtmContainerId || ''}
                      onChange={(e) => updateSettings({ gtmContainerId: e.target.value })}
                      placeholder="GTM-XXXXXXX"
                    />
                  </div>

                  <div className={styles.scFormGroup}>
                    <label>Meta (Facebook) Pixel ID</label>
                    <input
                      type="text"
                      value={settings.metaPixelId || ''}
                      onChange={(e) => updateSettings({ metaPixelId: e.target.value })}
                      placeholder="e.g. 123456789012345"
                    />
                  </div>

                  <div className={styles.scFormGroup}>
                    <label>TikTok Pixel ID</label>
                    <input
                      type="text"
                      value={settings.tiktokPixelId || ''}
                      onChange={(e) => updateSettings({ tiktokPixelId: e.target.value })}
                      placeholder="e.g. CXXXXXXXXXXXXXXX"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<MessageCircle size={18} />}
                  iconBg="linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)"
                  title="Live Chat &amp; Support Integrations"
                  description="Connect external live support desk widgets"
                />
                <div className={styles.cardBody}>
                  <div className={styles.scFormGroup}>
                    <label>Intercom / Crisp / Zendesk App ID</label>
                    <input
                      type="text"
                      value={settings.chatAppId || ''}
                      onChange={(e) => updateSettings({ chatAppId: e.target.value })}
                      placeholder="e.g. abcd1234"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 10. ADVANCED: CUSTOM CODE ── */}
        {currentSection === 'custom-code' && (
          <div className={styles.scGrid}>
            <div className={styles.scCol} style={{ gridColumn: '1 / -1' }}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Code size={18} />}
                  iconBg="linear-gradient(135deg, #0f172a 0%, #334155 100%)"
                  title="Custom Script &amp; Code Injection"
                  description="Inject external tracking, fonts, or custom scripts into page header and body"
                />
                <div className={styles.cardBody}>
                  <div className={styles.scFormGroup}>
                    <label>Header Scripts (Appended inside &lt;head&gt;)</label>
                    <textarea
                      rows={5}
                      value={settings.customHeadScripts || ''}
                      onChange={(e) => updateSettings({ customHeadScripts: e.target.value })}
                      placeholder="<!-- Paste your custom tracking scripts here -->"
                      style={{ fontFamily: 'monospace', fontSize: '12px' }}
                    />
                  </div>

                  <div className={styles.scFormGroup}>
                    <label>Body Footer Scripts (Appended before &lt;/body&gt;)</label>
                    <textarea
                      rows={5}
                      value={settings.customBodyScripts || ''}
                      onChange={(e) => updateSettings({ customBodyScripts: e.target.value })}
                      placeholder="<!-- Paste your custom footer code here -->"
                      style={{ fontFamily: 'monospace', fontSize: '12px' }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── 11. ADVANCED: API & WEBHOOKS ── */}
        {currentSection === 'api-webhooks' && (
          <div className={styles.scGrid}>
            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Key size={18} />}
                  iconBg="linear-gradient(135deg, #d97706 0%, #b45309 100%)"
                  title="Storefront API Credentials"
                  description="Generate or rotate a public storefront API key for headless integrations"
                />
                <div className={styles.cardBody}>
                  <div className={styles.scFormGroup}>
                    <label>Public Storefront Token</label>
                    {apiKey ? (
                      <div style={{ display: 'flex', gap: '8px' }}>
                        <input
                          type="password"
                          readOnly
                          value={apiKey}
                          style={{ flex: 1, fontFamily: 'monospace', fontSize: '12px' }}
                        />
                        <button
                          type="button"
                          onClick={copyApiKey}
                          style={{ padding: '8px 12px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px' }}
                        >
                          {copiedKey ? <Check size={13} color="#10b981" /> : <Copy size={13} />}
                          <span>{copiedKey ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    ) : (
                      <p style={{ fontSize: '12px', color: '#64748b', margin: '0 0 10px' }}>
                        No storefront API token generated yet.
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={handleGenerateApiKey}
                      style={{ marginTop: '10px', padding: '8px 14px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                    >
                      <RefreshCw size={12} />
                      <span>{apiKey ? 'Rotate Token' : 'Generate Public API Token'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.scCol}>
              <div className={styles.scCard}>
                <CardHeader
                  icon={<Globe size={18} />}
                  iconBg="linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)"
                  title="Webhook Notifications"
                  description="Receive HTTP POST payloads when store orders or customer events occur"
                />
                <div className={styles.cardBody}>
                  <div className={styles.scFormGroup}>
                    <label>Order Created Webhook Endpoint URL</label>
                    <input
                      type="url"
                      value={settings.orderWebhookUrl || ''}
                      onChange={(e) => updateSettings({ orderWebhookUrl: e.target.value })}
                      placeholder="https://api.yourdomain.com/webhooks/orders"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
