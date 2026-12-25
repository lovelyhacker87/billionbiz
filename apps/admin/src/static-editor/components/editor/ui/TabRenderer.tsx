import React, { useState, useRef, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { SectionTabConfig, SectionLayoutOption } from '../sectionConfigs/types';
import { FieldRenderer, isConditionMet } from './FieldRenderer';
import { CollapsibleGroup } from './CollapsibleGroup';
import { LayoutSelector } from './LayoutSelector';
import { SpacingEditor, SectionWidthEditor } from './SpacingEditor';
import { VisibilityEditor } from './VisibilityEditor';
import { AdvancedEditor } from './AdvancedEditor';
import { EffectsMotionOverrideControls } from './EffectsMotionOverrideControls';
import { getDefaultPadding } from '../SectionRenderer';
import { useContentState } from '../../../hooks/useContentState';
import styles from '../../../pages/editor/EditorLayout.module.css';

interface TabRendererProps {
  /** Dynamic tabs from the section config */
  tabs: SectionTabConfig[];
  /** Available layouts (if any) */
  layouts?: SectionLayoutOption[];
  /** Current section props */
  props: Record<string, any>;
  /** Callback to update a prop */
  onPropChange: (key: string, value: any) => void;
  /** Section name for display */
  sectionName: string;
  /** Section instance ID (for content state tracking) */
  sectionId?: string;
  /** Section type key (for content state tracking) */
  sectionType?: string;
  /** Optional inline action rendered at the very end of the scrollable rail (never sticky) */
  footerAction?: React.ReactNode;
}

export const TabRenderer: React.FC<TabRendererProps> = ({
  tabs,
  layouts,
  props,
  onPropChange,
  sectionName: _sectionName,
  sectionId,
  sectionType,
  footerAction,
}) => {
  // ---- Content State Hook ----
  const contentState = useContentState({
    sectionId: sectionId || '',
    sectionType: sectionType || '',
    props,
    onPropChange,
  });

  // Wrap onPropChange to auto-detect manual edits to content fields
  const wrappedOnPropChange = useCallback(
    (key: string, value: any) => {
      onPropChange(key, value);
      // If the edited field is a content field and status is still 'default',
      // mark the content config as customized so the Clear button disappears
      if (
        sectionId &&
        sectionType &&
        contentState.contentStatus === 'default' &&
        contentState.contentFieldKeys.includes(key)
      ) {
        // Pass the updated value immediately instead of using a timeout
        // which might capture a stale closure of props
        contentState.markAsCustomized({ [key]: value });
      }
    },
    [onPropChange, sectionId, sectionType, contentState]
  );

  // Build the full list of available tabs (Content/dynamic settings first, then Layout & Spacing)
  const allTabs: { id: string; label: string }[] = [];

  // Dynamic tabs from config (filtered by conditions)
  tabs.forEach((tab) => {
    if (tab.showWhen && !isConditionMet(tab.showWhen, props)) return;
    allTabs.push({ id: tab.id, label: tab.label });
  });

  // Layout, width & spacing controls (replaces legacy Look tab)
  allTabs.push({ id: '__layout__', label: 'Layout' });

  // Universal tabs
  allTabs.push({ id: '__visibility__', label: 'Visibility' });
  allTabs.push({ id: '__advanced__', label: 'Advanced' });

  const [activeTabId, setActiveTabId] = useState(allTabs[0]?.id || '__layout__');
  const tabsRef = useRef<HTMLDivElement>(null);

  // Ensure active tab is valid
  const validTabId = allTabs.find((t) => t.id === activeTabId) ? activeTabId : allTabs[0]?.id;

  const scrollTabs = (direction: 'left' | 'right') => {
    if (tabsRef.current) {
      tabsRef.current.scrollBy({ left: direction === 'left' ? -150 : 150, behavior: 'smooth' });
    }
  };

  // Handle layout change through the content state system
  const handleLayoutChange = (layoutId: string) => {
    if (sectionId && sectionType) {
      contentState.handleLayoutChange(layoutId);
    } else {
      // Fallback for sections without content state tracking
      onPropChange('selectedLayout', layoutId);
    }
  };

  // Render the content of the active tab
  const renderTabContent = () => {
    // Templates tab for Header and Footer
    if (validTabId === '__templates__') {
      if (sectionType === 'Header') {
        return (
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#64748b', display: 'block', marginBottom: '10px' }}>
                Header Templates &amp; Variants
              </span>
              <div className={styles.globalPresetGrid}>
                {[
                  { id: 'classic', layoutId: 'logo-left', title: 'Classic Brand', desc: 'Left logo & right navigation' },
                  { id: 'centered', layoutId: 'logo-center', title: 'Centered Split', desc: 'Logo center & split menu' },
                  { id: 'mega-menu', layoutId: 'nav-below', title: 'Mega Menu', desc: 'Category-rich commerce' },
                  { id: 'compact', layoutId: 'minimal', title: 'Minimal Sticky', desc: 'Clean single-row bar' }
                ].map((preset) => {
                  const isPresetActive = (props?.preset || 'classic') === preset.id || props?.selectedLayout === preset.layoutId;
                  return (
                    <div 
                      key={preset.id}
                      className={`${styles.globalPresetCard} ${isPresetActive ? styles.globalPresetCardActive : ''}`}
                      onClick={() => {
                        onPropChange('preset', preset.id);
                        handleLayoutChange(preset.layoutId);
                      }}
                    >
                      <span className={styles.globalPresetTitle}>{preset.title}</span>
                      <span className={styles.globalPresetDesc}>{preset.desc}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Feature Toggles for Header */}
            <div>
              <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#64748b', display: 'block', marginBottom: '10px' }}>
                Header Options
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <div>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a', display: 'block' }}>Sticky on Scroll</span>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>Keep header visible while scrolling</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={props?.sticky !== false}
                    onChange={(e) => onPropChange('sticky', e.target.checked)}
                    style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#2563eb' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <div>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a', display: 'block' }}>Search Bar / Icon</span>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>Storefront product search</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={props?.showSearch !== false}
                    onChange={(e) => onPropChange('showSearch', e.target.checked)}
                    style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#2563eb' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <div>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a', display: 'block' }}>Shopping Cart</span>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>Cart badge &amp; drawer link</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={props?.showCart !== false}
                    onChange={(e) => onPropChange('showCart', e.target.checked)}
                    style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#2563eb' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <div>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a', display: 'block' }}>Customer Account</span>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>Profile icon &amp; sign in link</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={props?.showAccount !== false}
                    onChange={(e) => onPropChange('showAccount', e.target.checked)}
                    style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#2563eb' }}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      } else if (sectionType === 'Footer') {
        return (
          <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '18px' }}>
            <div>
              <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#64748b', display: 'block', marginBottom: '10px' }}>
                Footer Templates &amp; Variants
              </span>
              <div className={styles.globalPresetGrid}>
                {[
                  { id: 'multi-column', layoutId: 'standard', title: 'Multi-Column', desc: 'Corporate 4-column layout' },
                  { id: 'minimal', layoutId: 'minimal', title: 'Minimalist', desc: 'Clean copyright & socials' },
                  { id: 'newsletter', layoutId: 'centered', title: 'Newsletter Focus', desc: 'Centered lead capture' },
                  { id: 'app-style', layoutId: 'split', title: 'Modern App', desc: 'Badge cards & links' }
                ].map((preset) => {
                  const isPresetActive = (props?.preset || 'multi-column') === preset.id || props?.selectedLayout === preset.layoutId;
                  return (
                    <div 
                      key={preset.id}
                      className={`${styles.globalPresetCard} ${isPresetActive ? styles.globalPresetCardActive : ''}`}
                      onClick={() => {
                        onPropChange('preset', preset.id);
                        handleLayoutChange(preset.layoutId);
                      }}
                    >
                      <span className={styles.globalPresetTitle}>{preset.title}</span>
                      <span className={styles.globalPresetDesc}>{preset.desc}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Feature Toggles for Footer */}
            <div>
              <span style={{ fontSize: '11px', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.5px', color: '#64748b', display: 'block', marginBottom: '10px' }}>
                Footer Options
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <div>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a', display: 'block' }}>Payment Badges</span>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>Visa, Mastercard, PayPal &amp; UPI icons</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={props?.showPaymentIcons !== false && props?.showPayment !== false}
                    onChange={(e) => {
                      onPropChange('showPaymentIcons', e.target.checked);
                      onPropChange('showPayment', e.target.checked);
                    }}
                    style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#2563eb' }}
                  />
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                  <div>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a', display: 'block' }}>Social Media Icons</span>
                    <span style={{ fontSize: '11px', color: '#64748b' }}>Instagram, Facebook, Twitter links</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={props?.showSocials !== false && props?.showSocial !== false}
                    onChange={(e) => {
                      onPropChange('showSocials', e.target.checked);
                      onPropChange('showSocial', e.target.checked);
                    }}
                    style={{ cursor: 'pointer', width: '16px', height: '16px', accentColor: '#2563eb' }}
                  />
                </div>
              </div>
            </div>
          </div>
        );
      }
    }

    // Layout & Spacing tab (formerly Look)
    if (validTabId === '__layout__') {
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {layouts && layouts.length > 0 && (
            <LayoutSelector
              layouts={layouts}
              value={props.selectedLayout || layouts[0]?.id || ''}
              onChange={handleLayoutChange}
            />
          )}

          {layouts && layouts.length > 0 && <div style={{ height: '6px' }} />}
          
          <SectionWidthEditor
            value={props.sectionWidth || 'wide'}
            onChange={(v) => onPropChange('sectionWidth', v)}
          />
          <div style={{ paddingTop: '6px' }}>
            <SpacingEditor
              label="Padding"
              value={props._padding || getDefaultPadding(sectionType || '')}
              onChange={(v) => onPropChange('_padding', v)}
            />
          </div>
          <SpacingEditor
            label="Margin"
            value={props._margin || {}}
            onChange={(v) => onPropChange('_margin', v)}
            showLeftRight={false}
          />
          <div style={{ paddingTop: '12px', borderTop: '1px solid #f1f5f9' }}>
            <EffectsMotionOverrideControls
              value={props.effectsOverride}
              onChange={(next) => onPropChange('effectsOverride', next)}
              showMediaHover={['FeaturedCollection', 'CategoryList', 'Gallery', 'BlogPosts', 'HeroBanner', 'ImageWithText'].includes(sectionType || '')}
            />
          </div>
        </div>
      );
    }

    // Visibility tab
    if (validTabId === '__visibility__') {
      return (
        <VisibilityEditor
          value={props.visibility || {}}
          onChange={(v) => onPropChange('visibility', v)}
        />
      );
    }

    // Advanced tab
    if (validTabId === '__advanced__') {
      return (
        <AdvancedEditor
          value={props._advanced || {}}
          onChange={(v) => onPropChange('_advanced', v)}
        />
      );
    }

    // Dynamic tab from config
    const tab = tabs.find((t) => t.id === validTabId);
    if (!tab) return null;

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '0' }}>
        {tab.groups.map((group) => {
          // Check group-level condition
          if (group.showWhen && !isConditionMet(group.showWhen, props)) return null;

          // Filter fields by condition
          const visibleFields = group.fields.filter(
            (f) => !f.showWhen || isConditionMet(f.showWhen, props)
          );

          if (visibleFields.length === 0) return null;

          return (
            <CollapsibleGroup
              key={group.id}
              label={group.label}
              defaultCollapsed={group.defaultCollapsed}
            >
              {visibleFields.map((field) => (
                <FieldRenderer
                  key={field.key}
                  field={field}
                  value={props[field.key]}
                  onChange={wrappedOnPropChange}
                  allProps={props}
                  sectionType={sectionType}
                />
              ))}
            </CollapsibleGroup>
          );
        })}
      </div>
    );
  };

  const showTabArrows = allTabs.length > 4;

  return (
    <>
      {/* PDP-Matched Clean Tab Bar */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        borderBottom: '1px solid #e2e8f0',
        backgroundColor: '#f8fafc',
        padding: showTabArrows ? '0 2px' : '0 8px',
        flexShrink: 0,
      }}>
        {showTabArrows && (
          <button
            type="button"
            onClick={() => scrollTabs('left')}
            aria-label="Scroll tabs left"
            style={{
              padding: '8px 4px',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              color: '#64748b',
              flexShrink: 0,
            }}
          >
            <ChevronLeft size={15} />
          </button>
        )}
        <div
          ref={tabsRef}
          style={{
            display: 'flex',
            flex: 1,
            overflowX: 'auto',
            flexWrap: 'nowrap',
            scrollbarWidth: 'none',
          }}
        >
          {allTabs.map((tab) => {
            const active = validTabId === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTabId(tab.id)}
                style={{
                  flex: showTabArrows ? '0 0 auto' : 1,
                  padding: showTabArrows ? '10px 10px' : '10px 6px',
                  fontSize: '12px',
                  fontWeight: active ? 700 : 500,
                  color: active ? '#2563eb' : '#64748b',
                  border: 'none',
                  borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
                  background: 'transparent',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                  transition: 'color 0.12s ease, border-color 0.12s ease',
                }}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
        {showTabArrows && (
          <button
            type="button"
            onClick={() => scrollTabs('right')}
            aria-label="Scroll tabs right"
            style={{
              padding: '8px 4px',
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              color: '#64748b',
              flexShrink: 0,
            }}
          >
            <ChevronRight size={15} />
          </button>
        )}
      </div>

      {/* Continuous Vertical Tab Content */}
      <div className={styles.propContent} style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '18px',
        padding: '20px 18px',
      }}>
        {renderTabContent()}
        {footerAction && (
          <div style={{ marginTop: '6px', paddingTop: '14px', borderTop: '1px solid #f1f5f9' }}>
            {footerAction}
          </div>
        )}
      </div>
    </>
  );
};
