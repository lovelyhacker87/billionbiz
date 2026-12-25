import React from 'react';
import {
  Building2, Paintbrush, FileText, Link2, MessageCircle, Globe,
  Search, Share2, ShieldCheck, Layers,
  PanelLeftClose, PanelLeftOpen, ChevronRight,
} from 'lucide-react';
import { useLandingEditorStore } from '../../../store/landingEditorStore';
import type { BrandSection } from '../../../store/landingEditorStore';
import styles from '../../../pages/editor/EditorLayout.module.css';

interface NavItemDef {
  id: BrandSection;
  label: string;
  icon: React.FC<{ size?: number; className?: string }>;
  tag?: string;
}

interface NavGroupDef {
  title: string;
  items: NavItemDef[];
}

const BRAND_GROUPS: NavGroupDef[] = [
  {
    title: 'Identity',
    items: [
      { id: 'store-profile', label: 'Store Profile', icon: Building2 },
      { id: 'logo-favicon', label: 'Logo & Favicon', icon: Paintbrush },
      { id: 'business-details', label: 'Business Details', icon: FileText },
    ]
  },
  {
    title: 'Online Presence',
    items: [
      { id: 'social-profiles', label: 'Social Profiles', icon: Link2 },
      { id: 'whatsapp', label: 'WhatsApp Widget', icon: MessageCircle },
      { id: 'domain-urls', label: 'Domain & URLs', icon: Globe },
    ]
  },
  {
    title: 'SEO & Discovery',
    items: [
      { id: 'global-seo', label: 'Global SEO', icon: Search },
      { id: 'social-sharing', label: 'Social Sharing (OG)', icon: Share2 },
      { id: 'indexing', label: 'Indexing & Sitemap', icon: ShieldCheck },
      { id: 'structured-data', label: 'Structured Data', icon: FileText },
      { id: 'page-seo', label: 'Per-Page SEO', icon: Layers },
    ]
  }
];

export const BrandPanel: React.FC = () => {
  const {
    brandSection, storeBrandSection, setBrandSection,
    isLeftSidebarCollapsed, setLeftSidebarCollapsed,
    setActivePanel,
  } = useLandingEditorStore();

  const currentSection = brandSection || storeBrandSection || 'store-profile';

  return (
    <div className={styles.contextPanelInner}>
      <div className={styles.contextPanelHeader}>
        <div>
          <h3 className={styles.contextPanelTitle}>Brand &amp; Identity</h3>
          <p className={styles.contextPanelDesc}>Identity, online presence &amp; SEO discovery</p>
        </div>
        <button
          onClick={() => setLeftSidebarCollapsed(!isLeftSidebarCollapsed)}
          className={styles.collapseBtn}
          title={isLeftSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isLeftSidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>

      <div className={styles.contextPanelScroll}>
        {BRAND_GROUPS.map((grp, idx) => (
          <div key={idx} className={styles.navGroup}>
            <div className={styles.navGroupTitle}>{grp.title}</div>
            {grp.items.map(item => {
              const isSelected = 
                currentSection === item.id ||
                (item.id === 'store-profile' && currentSection === 'general') ||
                (item.id === 'logo-favicon' && currentSection === 'branding') ||
                (item.id === 'social-profiles' && currentSection === 'socials') ||
                (item.id === 'global-seo' && currentSection === 'seo');
              const Icon = item.icon;
              return (
                <div
                  key={item.id}
                  className={`${styles.navItem} ${isSelected ? styles.navItemActive : ''}`}
                  onClick={() => {
                    setBrandSection(item.id);
                    setActivePanel('brand');
                  }}
                >
                  <div className={`${styles.navItemIcon} ${isSelected ? styles.navItemIconActive : ''}`}>
                    <Icon size={16} />
                  </div>
                  <div className={styles.navItemContent}>
                    <span className={`${styles.navItemLabel} ${isSelected ? styles.navItemLabelActive : ''}`}>{item.label}</span>
                  </div>
                  <ChevronRight size={14} className={styles.navItemChevron} />
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
};
