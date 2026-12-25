import React, { useEffect, useRef } from 'react';
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  MessageCircle,
  ArrowRight,
  Globe,
  ShieldCheck,
} from 'lucide-react';
import { useLandingEditorStore } from '../../../store/landingEditorStore';
import { useSiteStore } from '../../../store/siteStore';
import {
  RailActionButton,
  RailPanelHeader,
  RailSectionLabel,
} from '../ui/EditorRailPrimitives';
import styles from '../../../pages/editor/EditorLayout.module.css';

export const BrandRightPanel: React.FC = () => {
  const { brandSection, storeBrandSection, closeRightSidebar, setActivePanel, setBrandSection } = useLandingEditorStore();
  const { settings, theme, pages } = useSiteStore();

  const section = brandSection || storeBrandSection || 'store-profile';
  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  }, [section]);
  const storeName = settings.storeName || settings.siteName || 'Your Store';
  const supportEmail = settings.supportEmail || settings.contactEmail || '';
  const hasAddress = Boolean(settings.addressLine1 || settings.address);

  const profileChecks = [
    { label: 'Store Name', done: Boolean(settings.storeName || settings.siteName) },
    { label: 'Brand Tagline', done: Boolean(settings.tagline) },
    { label: 'Support Email', done: Boolean(supportEmail) },
    { label: 'Brand Description', done: Boolean(settings.brandDescription || settings.siteDescription) },
  ];
  const profilePct = Math.round((profileChecks.filter((c) => c.done).length / profileChecks.length) * 100);

  const seoCoveredCount = pages.filter((p) => p.seoTitle && p.seoDescription).length;
  const seoTitle = settings.siteTitle || storeName;
  const seoDesc =
    settings.siteDescription ||
    settings.brandDescription ||
    'Add a meta description to preview how your store appears in search results.';
  const seoUrl = settings.canonicalUrl || 'https://yourstore.billionbiz.store';

  const panelTitleMap: Record<string, string> = {
    'store-profile': 'Brand Preview',
    general: 'Brand Preview',
    'logo-favicon': 'Logo Preview',
    branding: 'Logo Preview',
    'business-details': 'Compliance Check',
    'social-profiles': 'Channel Preview',
    socials: 'Channel Preview',
    whatsapp: 'Widget Preview',
    'domain-urls': 'Domain Health',
    'global-seo': 'Search Preview',
    seo: 'Search Preview',
    'social-sharing': 'OG Card Preview',
    indexing: 'Indexing Status',
    'structured-data': 'Schema Status',
    'page-seo': 'SEO Coverage',
  };

  return (
    <aside className={styles.rightPanel}>
      <RailPanelHeader title={panelTitleMap[section] || 'Brand Preview'} onClose={closeRightSidebar} />

      <div
        ref={scrollRef}
        className={styles.propContent}
        style={{ padding: '20px 18px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '18px' }}
      >
        {(section === 'store-profile' || section === 'general') && (
          <>
            <RailSectionLabel title="Brand Completeness" right={<span style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb' }}>{profilePct}%</span>} />
            <div style={{ height: '7px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden', marginTop: '-10px' }}>
              <div style={{ width: `${profilePct}%`, height: '100%', background: '#2563eb', borderRadius: '999px', transition: 'width 0.25s ease' }} />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '9px' }}>
              {profileChecks.map((item) => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: item.done ? '#0f172a' : '#64748b' }}>
                  {item.done ? <CheckCircle2 size={15} color="#16a34a" /> : <Circle size={15} color="#cbd5e1" />}
                  <span style={{ fontWeight: item.done ? 600 : 400 }}>{item.label}</span>
                </div>
              ))}
            </div>

            <RailSectionLabel title="Quick Card Preview" />
            <div style={{ padding: '14px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>{storeName}</div>
              <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>
                {settings.tagline || 'Your store tagline appears here'}
              </div>
              {supportEmail && (
                <div style={{ fontSize: '11.5px', color: '#2563eb', marginTop: '8px', fontWeight: 500 }}>{supportEmail}</div>
              )}
            </div>

            <RailActionButton
              label="Upload Logo & Favicon"
              icon={<ArrowRight size={14} />}
              variant="primary"
              onClick={() => setBrandSection('logo-favicon')}
            />
          </>
        )}

        {(section === 'logo-favicon' || section === 'branding') && (
          <>
            <RailSectionLabel title="Header Surface Contrast" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ padding: '14px', borderRadius: '8px', background: '#ffffff', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                {settings.mainLogo ? (
                  <img src={settings.mainLogo} alt="Light header logo" style={{ maxHeight: '28px', maxWidth: '160px', objectFit: 'contain' }} />
                ) : (
                  <span style={{ fontSize: '14px', fontWeight: 800, color: '#0f172a' }}>{storeName}</span>
                )}
                <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#64748b' }}>Light Header</span>
              </div>
              <div style={{ padding: '14px', borderRadius: '8px', background: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                {settings.mainLogo ? (
                  <img src={settings.mainLogo} alt="Dark header logo" style={{ maxHeight: '28px', maxWidth: '160px', objectFit: 'contain' }} />
                ) : (
                  <span style={{ fontSize: '14px', fontWeight: 800, color: '#ffffff' }}>{storeName}</span>
                )}
                <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#94a3b8' }}>Dark Footer</span>
              </div>
            </div>

            <RailSectionLabel title="Active Theme Palette" />
            <div style={{ display: 'flex', gap: '6px' }}>
              {[theme.palette?.brand?.primary, theme.palette?.brand?.secondary, theme.palette?.brand?.accent, theme.palette?.background?.background].map((hex, i) => (
                <div key={i} title={hex} style={{ flex: 1, height: '28px', borderRadius: '6px', background: hex || '#e2e8f0', border: '1px solid rgba(15,23,42,0.1)' }} />
              ))}
            </div>

            <RailActionButton
              label="Open Theme Kit"
              icon={<ArrowRight size={14} />}
              variant="secondary"
              onClick={() => setActivePanel('design')}
            />
          </>
        )}

        {section === 'business-details' && (
          <>
            <RailSectionLabel title="Invoice Readiness" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {[
                { label: 'Legal Entity Name', done: Boolean(settings.legalName) },
                { label: 'Physical Business Address', done: hasAddress },
                { label: 'Tax / VAT / GST ID', done: Boolean(settings.taxId) },
              ].map((item) => (
                <div key={item.label} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: item.done ? '#0f172a' : '#64748b' }}>
                  {item.done ? <CheckCircle2 size={15} color="#16a34a" /> : <Circle size={15} color="#cbd5e1" />}
                  <span style={{ fontWeight: item.done ? 600 : 400 }}>{item.label}</span>
                </div>
              ))}
            </div>
            <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: 1.55 }}>
              Registered business details sync automatically to order invoices, footer contact blocks, and legal policy pages.
            </p>
          </>
        )}

        {(section === 'social-profiles' || section === 'socials') && (
          <>
            <RailSectionLabel title="Connected Channels" />
            <p style={{ margin: 0, fontSize: '12.5px', color: '#475569', lineHeight: 1.55 }}>
              Social profiles auto-sync to your Header Utility Bar, Footer social strip, and Structured Data organization schema.
            </p>
            <RailActionButton
              label="Configure WhatsApp Widget"
              icon={<MessageCircle size={14} />}
              variant="primary"
              onClick={() => setBrandSection('whatsapp')}
            />
          </>
        )}

        {section === 'whatsapp' && (
          <>
            <RailSectionLabel title="Live Bubble Preview" />
            <div style={{ padding: '24px 16px', borderRadius: '10px', background: '#f8fafc', border: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px' }}>
              <div style={{ padding: '8px 12px', borderRadius: '10px 10px 2px 10px', background: '#ffffff', border: '1px solid #e2e8f0', fontSize: '12px', color: '#334155', maxWidth: '220px' }}>
                {settings.whatsappGreeting || 'Hi! How can we help with your order?'}
              </div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px', padding: '10px 16px', borderRadius: '999px', background: '#25D366', color: '#ffffff', fontSize: '12.5px', fontWeight: 700, boxShadow: '0 6px 16px rgba(37,211,102,0.35)' }}>
                <MessageCircle size={16} />
                <span>{settings.whatsappPillText || 'Chat with us'}</span>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: 1.5 }}>
              Include your full international country code with a leading <code>+</code> so mobile shoppers launch chat seamlessly.
            </p>
          </>
        )}

        {section === 'domain-urls' && (
          <>
            <RailSectionLabel title="SSL & Routing Health" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>
                <ShieldCheck size={16} color="#16a34a" />
                <span>Automatic TLS/SSL Active</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', color: '#475569' }}>
                <Globe size={16} color="#2563eb" />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{seoUrl}</span>
              </div>
            </div>
            <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: 1.5 }}>
              Custom domains propagate globally in 15–60 minutes after DNS A/CNAME records are verified.
            </p>
          </>
        )}

        {(section === 'global-seo' || section === 'seo' || section === 'social-sharing' || section === 'indexing' || section === 'structured-data') && (
          <>
            <RailSectionLabel title="Live Google Snippet" />
            <div style={{ padding: '14px', borderRadius: '10px', background: '#ffffff', border: '1px solid #e2e8f0' }}>
              <div style={{ fontSize: '11px', color: '#475569', marginBottom: '3px', display: 'flex', alignItems: 'center', gap: '5px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                <ExternalLink size={11} color="#64748b" /> {seoUrl}
              </div>
              <div style={{ fontSize: '14.5px', color: '#1a0dab', fontWeight: 500, marginBottom: '4px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {seoTitle}
              </div>
              <div style={{ fontSize: '12px', color: '#475569', lineHeight: 1.45 }}>
                {seoDesc.slice(0, 155)}
              </div>
            </div>

            <RailSectionLabel title="Length Guide" />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12.5px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#334155' }}>
                <span>Title length</span>
                <strong style={{ color: seoTitle.length >= 30 && seoTitle.length <= 65 ? '#16a34a' : '#b45309' }}>
                  {seoTitle.length} / 60 chars
                </strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#334155' }}>
                <span>Meta description</span>
                <strong style={{ color: seoDesc.length >= 70 && seoDesc.length <= 160 ? '#16a34a' : '#b45309' }}>
                  {seoDesc.length} / 160 chars
                </strong>
              </div>
            </div>
          </>
        )}

        {section === 'page-seo' && (
          <>
            <RailSectionLabel title="Page SEO Coverage" right={<span style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb' }}>{Math.round((seoCoveredCount / Math.max(1, pages.length)) * 100)}%</span>} />
            <div style={{ height: '7px', borderRadius: '999px', background: '#e2e8f0', overflow: 'hidden', marginTop: '-10px' }}>
              <div style={{ width: `${Math.round((seoCoveredCount / Math.max(1, pages.length)) * 100)}%`, height: '100%', background: '#2563eb', borderRadius: '999px' }} />
            </div>
            <p style={{ margin: 0, fontSize: '12.5px', color: '#475569', lineHeight: 1.55 }}>
              <strong>{seoCoveredCount}</strong> of <strong>{pages.length}</strong> storefront pages have unique meta titles &amp; descriptions configured.
            </p>
          </>
        )}
      </div>
    </aside>
  );
};
