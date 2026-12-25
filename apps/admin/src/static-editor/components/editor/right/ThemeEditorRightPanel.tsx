import React, { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { useLandingEditorStore } from '../../../store/landingEditorStore';
import type { ThemeCategoryType } from '../../../store/landingEditorStore';
import { useSiteStore } from '../../../store/siteStore';
import { ColorPalettePanel } from '../theme/panels/ColorPalettePanel';
import {
  TypographyPanel,
  TypographyTabsBar,
  type TypographyTabId,
} from '../theme/panels/TypographyPanel';
import {
  ButtonsPanel,
  ButtonsTabsBar,
  type ButtonsTabId,
} from '../theme/panels/ButtonsPanel';
import { LayoutPanel } from '../theme/panels/LayoutPanel';
import {
  EffectsPanel,
  EffectsTabsBar,
  type EffectsTabId,
} from '../theme/panels/EffectsPanel';
import { CustomCssPanel } from '../theme/panels/CustomCssPanel';
import { DesignJsonModal } from '../theme/ui/DesignJsonModal';
import type { DesignJsonScope } from '../theme/designJsonEngine';
import {
  LoaderSidebarPanel,
  ScrollBehaviorSidebarPanel,
  MobileNavSidebarPanel,
  MobilePwaSidebarPanel,
  MobileAppSidebarPanel,
} from '../DesignRightPanels';
import { RailPanelHeader } from '../ui/EditorRailPrimitives';
import styles from '../../../pages/editor/EditorLayout.module.css';

interface ThemeEditorRightPanelProps {
  isHidden?: boolean;
}

const ThemeCategoryRightPanel: React.FC<{ isHidden?: boolean }> = ({ isHidden = false }) => {
  const { closeRightSidebar, selectedThemeCategory } = useLandingEditorStore();
  const uploadedFontCount = useSiteStore((s) => (s.theme.uploadedFonts || []).length);
  const [typographyTab, setTypographyTab] = useState<TypographyTabId>('families');
  const [buttonsTab, setButtonsTab] = useState<ButtonsTabId>('primary');
  const [effectsTab, setEffectsTab] = useState<EffectsTabId>('surfaces');
  const [jsonModalState, setJsonModalState] = useState<{ scope: DesignJsonScope; mode: 'export' | 'import' } | null>(null);

  const categoryTitles: Record<ThemeCategoryType, string> = {
    themes: 'Theme Kits',
    colors: 'Colors & Schemes',
    typography: 'Typography',
    buttons: 'Buttons & Inputs',
    layout: 'Layout & Spacing',
    effects: 'Effects & Motion',
    'custom-css': 'Custom CSS',
  };

  const activeCategory: ThemeCategoryType =
    !selectedThemeCategory || selectedThemeCategory === 'themes' ? 'colors' : selectedThemeCategory;
  const activeJsonScope: DesignJsonScope = activeCategory;
  const title = categoryTitles[activeCategory] || 'Design';
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = 0;
    }
  }, [activeCategory]);

  return (
    <>
      <aside className={`${styles.rightPanel} ${isHidden ? styles.rightPanelHidden : ''}`}>
        <RailPanelHeader
          title={title}
          onClose={() => closeRightSidebar()}
        />

        {/* Pinned edge-to-edge underline tabs directly under Typography / Buttons headers */}
        {activeCategory === 'typography' && (
          <TypographyTabsBar
            activeTab={typographyTab}
            packCount={uploadedFontCount}
            onChange={(tab) => {
              setTypographyTab(tab);
              if (scrollRef.current) {
                scrollRef.current.scrollTop = 0;
              }
            }}
          />
        )}
        {activeCategory === 'buttons' && (
          <ButtonsTabsBar
            activeTab={buttonsTab}
            onChange={(tab) => {
              setButtonsTab(tab);
              if (scrollRef.current) {
                scrollRef.current.scrollTop = 0;
              }
            }}
          />
        )}
        {activeCategory === 'effects' && (
          <EffectsTabsBar
            activeTab={effectsTab}
            onChange={(tab) => {
              setEffectsTab(tab);
              if (scrollRef.current) {
                scrollRef.current.scrollTop = 0;
              }
            }}
          />
        )}

        <div
          ref={scrollRef}
          className={styles.propContent}
          style={{
            padding: '18px',
            overflowY: 'auto',
            flex: 1,
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {activeCategory === 'colors' && <ColorPalettePanel />}
          {activeCategory === 'typography' && (
            <TypographyPanel
              activeTab={typographyTab}
              onTabChange={setTypographyTab}
              hideTabs
            />
          )}
          {activeCategory === 'buttons' && (
            <ButtonsPanel
              activeTab={buttonsTab}
              onTabChange={setButtonsTab}
              hideTabs
            />
          )}
          {activeCategory === 'layout' && <LayoutPanel />}
          {activeCategory === 'effects' && (
            <EffectsPanel
              activeTab={effectsTab}
              onTabChange={setEffectsTab}
              hideTabs
            />
          )}
          {activeCategory === 'custom-css' && <CustomCssPanel />}
        </div>

        {/* Sticky Bottom Export / Import Bar for Individual Design Tabs (hidden on Custom CSS) */}
        {activeCategory !== 'custom-css' && (
          <div
            style={{
              flexShrink: 0,
              padding: '10px 16px 12px',
              borderTop: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              boxShadow: '0 -4px 12px rgba(15, 23, 42, 0.04)',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
              zIndex: 5,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '10.5px', fontWeight: 700, letterSpacing: '0.04em', textTransform: 'uppercase', color: '#64748b' }}>
                {title} JSON
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setJsonModalState({ scope: 'full', mode: 'export' });
                }}
                style={{
                  border: 'none',
                  background: 'transparent',
                  padding: 0,
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#2563eb',
                  cursor: 'pointer',
                }}
              >
                Entire Design →
              </button>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setJsonModalState({ scope: activeJsonScope, mode: 'export' });
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#0f172a',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Download size={13} /> Export JSON
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setJsonModalState({ scope: activeJsonScope, mode: 'import' });
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  padding: '8px 10px',
                  borderRadius: '6px',
                  border: '1px solid #2563eb',
                  background: '#eff6ff',
                  color: '#1d4ed8',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Upload size={13} /> Import JSON
              </button>
            </div>
          </div>
        )}
      </aside>

      {jsonModalState && (
        <DesignJsonModal
          initialScope={jsonModalState.scope}
          initialMode={jsonModalState.mode}
          onClose={() => setJsonModalState(null)}
        />
      )}
    </>
  );
};

// Router component for Design right sidebar - Strictly obeys React Rules of Hooks
export const ThemeEditorRightPanel: React.FC<ThemeEditorRightPanelProps> = ({ isHidden = false }) => {
  const designSection = useLandingEditorStore((s) => s.designSection);

  if (designSection === 'loader') {
    return <LoaderSidebarPanel key="loader" isHidden={isHidden} />;
  }
  if (designSection === 'scroll-behavior') {
    return <ScrollBehaviorSidebarPanel key="scroll-behavior" isHidden={isHidden} />;
  }
  if (designSection === 'mobile-nav' || designSection === 'mobile') {
    return <MobileNavSidebarPanel key="mobile-nav" isHidden={isHidden} />;
  }
  if (designSection === 'mobile-pwa' || designSection === 'mobile-web') {
    return <MobilePwaSidebarPanel key="mobile-pwa" isHidden={isHidden} />;
  }
  if (designSection === 'mobile-app') {
    return <MobileAppSidebarPanel key="mobile-app" isHidden={isHidden} />;
  }

  return <ThemeCategoryRightPanel key="theme-category" isHidden={isHidden} />;
};
