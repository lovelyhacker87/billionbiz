import React, { useState } from 'react';
import {
  Paintbrush, Type, MousePointerClick, LayoutGrid,
  Loader2, Sparkles, Code2, Smartphone, ChevronsUp, Globe,
  PanelLeftClose, PanelLeftOpen, ChevronRight, FileJson,
} from 'lucide-react';
import { useLandingEditorStore } from '../../../store/landingEditorStore';
import type { ThemeCategoryType } from '../../../store/landingEditorStore';
import { useSiteStore } from '../../../store/siteStore';
import { DesignJsonModal } from '../theme/ui/DesignJsonModal';
import styles from '../../../pages/editor/EditorLayout.module.css';

const THEME_SYSTEM_ITEMS: Array<{
  id: ThemeCategoryType;
  label: string;
  icon: React.FC<{ size?: number }>;
}> = [
  { id: 'colors', label: 'Colors & Schemes', icon: Paintbrush },
  { id: 'typography', label: 'Typography', icon: Type },
  { id: 'buttons', label: 'Buttons & Inputs', icon: MousePointerClick },
  { id: 'layout', label: 'Layout & Spacing', icon: LayoutGrid },
  { id: 'effects', label: 'Effects & Motion', icon: Sparkles },
  { id: 'custom-css', label: 'Custom CSS', icon: Code2 },
];

export const DesignPanel: React.FC = () => {
  const {
    designSection, setDesignSection,
    selectedThemeCategory, setSelectedThemeCategory,
    isLeftSidebarCollapsed, setLeftSidebarCollapsed,
    isRightSidebarOpen, setRightSidebarOpen,
    setActivePanel,
  } = useLandingEditorStore();
  const theme = useSiteStore((s) => s.theme);
  const activeTemplateName = theme?.presetName || 'Custom';
  const [showFullJsonModal, setShowFullJsonModal] = useState(false);

  const activeCategory: ThemeCategoryType =
    !selectedThemeCategory || selectedThemeCategory === 'themes' ? 'colors' : selectedThemeCategory;
  const isThemeSection =
    !designSection ||
    designSection === 'themes' ||
    designSection === 'theme' ||
    designSection === 'colors' ||
    designSection === 'typography' ||
    designSection === 'buttons' ||
    designSection === 'effects' ||
    designSection === 'custom-css';

  const isThemeCategoryActive = (catId: ThemeCategoryType) =>
    isThemeSection && activeCategory === catId && isRightSidebarOpen;

  const isLoaderActive = designSection === 'loader' && isRightSidebarOpen;
  const isScrollActive = designSection === 'scroll-behavior' && isRightSidebarOpen;
  const isMobileNavActive = (designSection === 'mobile-nav' || designSection === 'mobile') && isRightSidebarOpen;
  const isMobilePwaActive = (designSection === 'mobile-pwa' || designSection === 'mobile-web') && isRightSidebarOpen;

  return (
    <div className={styles.contextPanelInner}>
      <div className={styles.contextPanelHeader}>
        <div style={{ minWidth: 0 }}>
          <h3 className={styles.contextPanelTitle}>Design System</h3>
          <p className={styles.contextPanelDesc}>Template: {activeTemplateName}</p>
        </div>
        <button
          type="button"
          onClick={() => setLeftSidebarCollapsed(!isLeftSidebarCollapsed)}
          className={styles.collapseBtn}
          title={isLeftSidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {isLeftSidebarCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
        </button>
      </div>

      {/* Full Design System JSON Export / Import */}
      <div style={{ padding: '10px 16px', borderBottom: '1px solid #f1f5f9', flexShrink: 0, position: 'relative', zIndex: 2 }}>
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setShowFullJsonModal(true);
          }}
          style={{
            width: '100%',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            padding: '8px 10px',
            borderRadius: '7px',
            border: '1px solid #bfdbfe',
            backgroundColor: '#eff6ff',
            color: '#1d4ed8',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
            transition: 'all 0.15s ease',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#dbeafe';
            e.currentTarget.style.borderColor = '#2563eb';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#eff6ff';
            e.currentTarget.style.borderColor = '#bfdbfe';
          }}
        >
          <FileJson size={14} />
          <span>Export / Import Full JSON</span>
        </button>
      </div>

      <div className={styles.contextPanelScroll}>
        {/* Group 1: Theme System (Compound Tokens) */}
        <div className={styles.navGroup}>
          <div className={styles.navGroupTitle}>Theme System</div>

          {THEME_SYSTEM_ITEMS.map((cat) => {
            const isSelected = isThemeCategoryActive(cat.id);
            const CatIcon = cat.icon;
            return (
              <div
                key={cat.id}
                className={`${styles.navItem} ${isSelected ? styles.navItemActive : ''}`}
                onClick={() => {
                  setDesignSection('themes');
                  setSelectedThemeCategory(cat.id);
                  setActivePanel('design');
                  setRightSidebarOpen(true);
                }}
              >
                <div className={`${styles.navItemIcon} ${isSelected ? styles.navItemIconActive : ''}`}>
                  <CatIcon size={16} />
                </div>
                <div className={styles.navItemContent}>
                  <span className={`${styles.navItemLabel} ${isSelected ? styles.navItemLabelActive : ''}`}>{cat.label}</span>
                </div>
                <ChevronRight size={14} className={styles.navItemChevron} />
              </div>
            );
          })}
        </div>

        {/* Group 2: Store Experience & Mobile */}
        <div className={styles.navGroup}>
          <div className={styles.navGroupTitle}>Experience &amp; Mobile</div>

          <div
            className={`${styles.navItem} ${isLoaderActive ? styles.navItemActive : ''}`}
            onClick={() => {
              setDesignSection('loader');
              setActivePanel('design');
              setRightSidebarOpen(true);
            }}
          >
            <div className={`${styles.navItemIcon} ${isLoaderActive ? styles.navItemIconActive : ''}`}>
              <Loader2 size={16} />
            </div>
            <div className={styles.navItemContent}>
              <span className={`${styles.navItemLabel} ${isLoaderActive ? styles.navItemLabelActive : ''}`}>Page Loader</span>
            </div>
            <ChevronRight size={14} className={styles.navItemChevron} />
          </div>

          <div
            className={`${styles.navItem} ${isScrollActive ? styles.navItemActive : ''}`}
            onClick={() => {
              setDesignSection('scroll-behavior');
              setActivePanel('design');
              setRightSidebarOpen(true);
            }}
          >
            <div className={`${styles.navItemIcon} ${isScrollActive ? styles.navItemIconActive : ''}`}>
              <ChevronsUp size={16} />
            </div>
            <div className={styles.navItemContent}>
              <span className={`${styles.navItemLabel} ${isScrollActive ? styles.navItemLabelActive : ''}`}>Scroll &amp; Progress</span>
            </div>
            <ChevronRight size={14} className={styles.navItemChevron} />
          </div>

          <div
            className={`${styles.navItem} ${isMobileNavActive ? styles.navItemActive : ''}`}
            onClick={() => {
              setDesignSection('mobile-nav');
              setActivePanel('design');
              setRightSidebarOpen(true);
            }}
          >
            <div className={`${styles.navItemIcon} ${isMobileNavActive ? styles.navItemIconActive : ''}`}>
              <Smartphone size={16} />
            </div>
            <div className={styles.navItemContent}>
              <span className={`${styles.navItemLabel} ${isMobileNavActive ? styles.navItemLabelActive : ''}`}>Mobile Bottom Bar</span>
            </div>
            <ChevronRight size={14} className={styles.navItemChevron} />
          </div>

          <div
            className={`${styles.navItem} ${isMobilePwaActive ? styles.navItemActive : ''}`}
            onClick={() => {
              setDesignSection('mobile-pwa');
              setActivePanel('design');
              setRightSidebarOpen(true);
            }}
          >
            <div className={`${styles.navItemIcon} ${isMobilePwaActive ? styles.navItemIconActive : ''}`}>
              <Globe size={16} />
            </div>
            <div className={styles.navItemContent}>
              <span className={`${styles.navItemLabel} ${isMobilePwaActive ? styles.navItemLabelActive : ''}`}>Web App (PWA)</span>
            </div>
            <ChevronRight size={14} className={styles.navItemChevron} />
          </div>
        </div>
      </div>

      {showFullJsonModal && (
        <DesignJsonModal
          initialScope="full"
          initialMode="export"
          onClose={() => setShowFullJsonModal(false)}
        />
      )}
    </div>
  );
};
