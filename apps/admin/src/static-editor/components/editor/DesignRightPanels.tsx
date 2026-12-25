import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { useSiteStore } from '../../store/siteStore';
import { useLandingEditorStore } from '../../store/landingEditorStore';
import {
  ChevronRight, Trash2, Plus, Eye,
  MoveUp, Play, ShieldCheck, GripVertical, Download, UploadCloud, X
} from 'lucide-react';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  arrayMove,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { restrictToVerticalAxis, restrictToParentElement } from '@dnd-kit/modifiers';
import { CSS } from '@dnd-kit/utilities';
import { ColorPickerPopover } from './ui/ColorPickerPopover';
import { PageLoaderRenderer } from './ui/PageLoaderRenderer';
import { IconPickerControl, RenderedPlatformIcon } from './ui/IconPickerControl';
import { LinkPathPicker } from './ui/LinkPathPicker';
import {
  MobileBottomBarPreview,
  buildMobileBottomBarConfig,
  type MobileBottomNavItem,
} from './ui/MobileBottomBarPreview';
import {
  PwaInstallBanner,
  buildPwaConfig,
  buildManifestJson,
} from './ui/PwaInstallBanner';
import styles from '../../pages/editor/EditorLayout.module.css';

interface DesignRightPanelProps {
  isHidden?: boolean;
}

// ─────────────────────────────────────────────────────────────
// 1. PAGE LOADER SIDEBAR PANEL (Pinned Tabs: Style | Behavior)
// ─────────────────────────────────────────────────────────────
export const LoaderSidebarPanel: React.FC<DesignRightPanelProps> = ({ isHidden = false }) => {
  const { settings, updateSettings } = useSiteStore();
  const { closeRightSidebar } = useLandingEditorStore();
  const [activeTab, setActiveTab] = useState<'style' | 'behavior'>('style');
  const [isSimulating, setIsSimulating] = useState(false);
  const [isExiting, setIsExiting] = useState(false);

  const loaderEnabled = settings.loaderEnabled !== false;
  const loaderStyle = settings.loaderStyle || 'skeleton';
  const loaderSize = settings.loaderSize || 'medium';
  const loaderBg = settings.loaderBg || 'blur';
  const loaderCustomBg = settings.loaderCustomBg || '#ffffff';
  const loaderBlurPx = settings.loaderBlurPx ?? 12;
  const loaderBgOpacity = settings.loaderBgOpacity ?? 86;
  const loaderShowText = settings.loaderShowText !== false;
  const loaderText = settings.loaderLoadingText || 'Loading...';
  const loaderShowLogo = Boolean(settings.loaderShowLogo) || loaderStyle === 'logo';
  const loaderLogoUrl = settings.loaderLogoUrl || '';
  const loaderLogoShape = settings.loaderLogoShape || 'rounded';
  const loaderLogoAnimation = settings.loaderLogoAnimation || (loaderStyle === 'logo' ? 'pulse' : 'none');
  const loaderColor = settings.loaderColor || '#2563eb';
  const loaderSpeed = settings.loaderSpeed || 'normal';
  const skeletonLayout = settings.skeletonLayout || 'storefront';
  const skeletonAnimation = settings.skeletonAnimation || 'wave';
  const skeletonBaseColor = settings.skeletonBaseColor || '#e2e8f0';
  const skeletonHighlightColor = settings.skeletonHighlightColor || '#f8fafc';
  const skeletonRadius = settings.skeletonRadius ?? 8;
  const skeletonShowHeader = settings.skeletonShowHeader !== false;
  const progressHeight = settings.loaderProgressHeight ?? 5;
  const progressGlow = settings.loaderProgressGlow !== false;
  const progressPosition = settings.loaderProgressPosition || 'center';
  const showPercent = Boolean(settings.loaderShowPercent);
  const loaderTrigger = settings.loaderTrigger || 'initial';
  const loaderMinDuration = settings.loaderMinDuration ?? 450;
  const loaderMaxTimeout = settings.loaderMaxTimeout ?? 5;
  const loaderExitTransition = settings.loaderExitTransition || 'fade';
  const loaderExitDuration = settings.loaderExitDuration ?? 320;
  const loaderRespectReducedMotion = settings.loaderRespectReducedMotion !== false;
  const loaderShowDesktop = settings.loaderShowDesktop !== false;
  const loaderShowTablet = settings.loaderShowTablet !== false;
  const loaderShowMobile = settings.loaderShowMobile !== false;

  const handleUpdate = (updates: Record<string, any>) => {
    updateSettings(updates);
  };

  const dismissSimulation = () => {
    setIsExiting(true);
    window.setTimeout(() => {
      setIsSimulating(false);
      setIsExiting(false);
    }, loaderExitTransition === 'none' ? 20 : loaderExitDuration);
  };

  const triggerSimulation = () => {
    setIsExiting(false);
    setIsSimulating(true);
    window.setTimeout(() => {
      setIsExiting(true);
      window.setTimeout(() => {
        setIsSimulating(false);
        setIsExiting(false);
      }, loaderExitTransition === 'none' ? 20 : loaderExitDuration);
    }, Math.max(1800, loaderMinDuration + 1200));
  };

  const chipBtn = (active: boolean): React.CSSProperties => ({
    padding: '6px 6px',
    borderRadius: '6px',
    border: `1.5px solid ${active ? '#2563eb' : '#e2e8f0'}`,
    background: active ? '#eff6ff' : '#ffffff',
    color: active ? '#1d4ed8' : '#334155',
    fontSize: '11px',
    fontWeight: active ? 700 : 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });

  const sectionCard: React.CSSProperties = {
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '13px',
    background: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  };

  const sectionTitle: React.CSSProperties = {
    fontSize: '11px',
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  };

  return (
    <aside className={`${styles.rightPanel} ${isHidden ? styles.rightPanelHidden : ''}`}>
      <div className={styles.panelHeader} style={{ padding: '14px 18px', gap: '12px', justifyContent: 'space-between' }}>
        <div className={styles.phLeft} style={{ gap: '8px', minWidth: 0, flexShrink: 1 }}>
          <button className={styles.iconBtn} onClick={closeRightSidebar} title="Close Panel" style={{ flexShrink: 0 }}>
            <ChevronRight size={18} className={styles.backIcon} />
          </button>
          <h3 className={styles.fw600} style={{ margin: 0, fontSize: '15px', whiteSpace: 'nowrap' }}>
            Page Loader
          </h3>
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '11.5px', fontWeight: 600, color: loaderEnabled ? '#1d4ed8' : '#64748b' }}>
          <span>{loaderEnabled ? 'On' : 'Off'}</span>
          <input
            type="checkbox"
            checked={loaderEnabled}
            onChange={(e) => handleUpdate({ loaderEnabled: e.target.checked })}
            style={{ accentColor: '#2563eb', cursor: 'pointer' }}
          />
        </label>
      </div>

      {/* Pinned Edge-to-Edge Underline Tabs */}
      <div
        role="tablist"
        aria-label="Page loader tabs"
        style={{
          display: 'flex',
          alignItems: 'stretch',
          width: '100%',
          padding: '0 12px',
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          flexShrink: 0,
          boxSizing: 'border-box',
          zIndex: 10,
        }}
      >
        {([
          { id: 'style', label: 'Style' },
          { id: 'behavior', label: 'Behavior' },
        ] as const).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              style={{
                flex: 1,
                padding: '12px 8px 11px',
                fontSize: '13px',
                fontWeight: active ? 700 : 500,
                border: 'none',
                borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
                marginBottom: '-1px',
                backgroundColor: 'transparent',
                color: active ? '#0f172a' : '#64748b',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className={styles.propContent} style={{ padding: '16px', overflowY: 'auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {!loaderEnabled && (
          <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', fontSize: '12px', color: '#92400e', lineHeight: 1.45 }}>
            Page Loader is currently turned off. Toggle it <strong>On</strong> above to display it on your storefront and live canvas.
          </div>
        )}

        {/* Live Simulator Card (shared across both tabs for instant visual feedback) */}
        <div style={sectionCard}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Eye size={14} color="#2563eb" /> Live Preview
            </span>
            <button
              type="button"
              onClick={triggerSimulation}
              disabled={isSimulating || !loaderEnabled}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '4px 9px',
                borderRadius: '999px',
                border: '1px solid #bfdbfe',
                background: isSimulating ? '#dbeafe' : '#eff6ff',
                color: '#1d4ed8',
                fontSize: '11px',
                fontWeight: 600,
                cursor: isSimulating || !loaderEnabled ? 'not-allowed' : 'pointer',
                opacity: loaderEnabled ? 1 : 0.5,
              }}
            >
              <Play size={10} fill="currentColor" />
              {isSimulating ? 'Playing...' : 'Test Fullscreen'}
            </button>
          </div>
          <div style={{ opacity: loaderEnabled ? 1 : 0.45, transition: 'opacity 0.15s ease', position: 'relative' }}>
            <PageLoaderRenderer settings={settings} mode="compact" />
          </div>
        </div>

        {activeTab === 'style' ? (
          <>
            {/* Style Presets (8 styles) */}
            <div style={sectionCard}>
              <span style={sectionTitle}>Loader Style</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                {[
                  { id: 'skeleton', label: 'Skeleton Wireframe' },
                  { id: 'logo', label: 'Brand Logo Reveal' },
                  { id: 'spinner', label: 'Circular Spinner' },
                  { id: 'ring', label: 'Dual Ring' },
                  { id: 'dots', label: 'Dots Wave' },
                  { id: 'bars', label: 'Equalizer Bars' },
                  { id: 'pulse', label: 'Pulse Radar' },
                  { id: 'progress', label: 'Progress Bar' },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleUpdate({ loaderStyle: s.id })}
                    style={{
                      ...chipBtn(loaderStyle === s.id),
                      textAlign: 'left',
                      padding: '8px 10px',
                    }}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Skeleton-Specific Controls */}
            {loaderStyle === 'skeleton' && (
              <div style={sectionCard}>
                <span style={sectionTitle}>Skeleton Options</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#475569' }}>Wireframe Layout</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                    {[
                      { id: 'storefront', label: 'Storefront' },
                      { id: 'product', label: 'Product Detail' },
                      { id: 'catalog', label: 'Product Grid' },
                      { id: 'minimal', label: 'Minimal' },
                    ].map((opt) => (
                      <button key={opt.id} type="button" onClick={() => handleUpdate({ skeletonLayout: opt.id })} style={chipBtn(skeletonLayout === opt.id)}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#475569' }}>Shimmer Animation</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                    {[
                      { id: 'wave', label: 'Shimmer Wave' },
                      { id: 'pulse', label: 'Soft Pulse' },
                    ].map((anim) => (
                      <button key={anim.id} type="button" onClick={() => handleUpdate({ skeletonAnimation: anim.id })} style={chipBtn(skeletonAnimation === anim.id)}>
                        {anim.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 500, color: '#475569', display: 'block', marginBottom: '4px' }}>Base Fill</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <ColorPickerPopover value={skeletonBaseColor} onChange={(v) => handleUpdate({ skeletonBaseColor: v })} size="sm" allowInherit={false} />
                      <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#475569' }}>{skeletonBaseColor}</span>
                    </div>
                  </div>
                  <div>
                    <span style={{ fontSize: '11px', fontWeight: 500, color: '#475569', display: 'block', marginBottom: '4px' }}>Shimmer</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <ColorPickerPopover value={skeletonHighlightColor} onChange={(v) => handleUpdate({ skeletonHighlightColor: v })} size="sm" allowInherit={false} />
                      <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#475569' }}>{skeletonHighlightColor}</span>
                    </div>
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ fontSize: '11.5px', color: '#334155' }}>Corner Radius</span>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{skeletonRadius}px</span>
                  </div>
                  <input type="range" min={0} max={20} value={skeletonRadius} onChange={(e) => handleUpdate({ skeletonRadius: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                  <span>Header Placeholder</span>
                  <input type="checkbox" checked={skeletonShowHeader} onChange={(e) => handleUpdate({ skeletonShowHeader: e.target.checked })} style={{ accentColor: '#2563eb' }} />
                </label>
              </div>
            )}

            {/* Progress-Specific Controls */}
            {loaderStyle === 'progress' && (
              <div style={sectionCard}>
                <span style={sectionTitle}>Progress Bar Options</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#475569' }}>Placement</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                    <button type="button" onClick={() => handleUpdate({ loaderProgressPosition: 'center' })} style={chipBtn(progressPosition === 'center')}>Centered</button>
                    <button type="button" onClick={() => handleUpdate({ loaderProgressPosition: 'top' })} style={chipBtn(progressPosition === 'top')}>Top Edge Bar</button>
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ fontSize: '11.5px', color: '#334155' }}>Bar Thickness</span>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{progressHeight}px</span>
                  </div>
                  <input type="range" min={2} max={12} value={progressHeight} onChange={(e) => handleUpdate({ loaderProgressHeight: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                </div>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                  <span>Bar Glow Effect</span>
                  <input type="checkbox" checked={progressGlow} onChange={(e) => handleUpdate({ loaderProgressGlow: e.target.checked })} style={{ accentColor: '#2563eb' }} />
                </label>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                  <span>Show Percentage (0–100%)</span>
                  <input type="checkbox" checked={showPercent} onChange={(e) => handleUpdate({ loaderShowPercent: e.target.checked })} style={{ accentColor: '#2563eb' }} />
                </label>
              </div>
            )}

            {/* Backdrop Screen (hidden for Skeleton and Top Edge Progress Bar) */}
            {loaderStyle !== 'skeleton' && !(loaderStyle === 'progress' && progressPosition === 'top') && (
            <div style={sectionCard}>
              <span style={sectionTitle}>Backdrop Screen</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                {[
                  { id: 'blur', label: 'Glass Blur' },
                  { id: 'solid', label: 'Solid' },
                  { id: 'transparent', label: 'Transparent' },
                ].map((b) => (
                  <button key={b.id} type="button" onClick={() => handleUpdate({ loaderBg: b.id })} style={chipBtn(loaderBg === b.id)}>
                    {b.label}
                  </button>
                ))}
              </div>
              {loaderBg === 'blur' && (
                <>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                      <span style={{ fontSize: '11.5px', color: '#334155' }}>Blur Strength</span>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{loaderBlurPx}px</span>
                    </div>
                    <input type="range" min={0} max={24} value={loaderBlurPx} onChange={(e) => handleUpdate({ loaderBlurPx: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                      <span style={{ fontSize: '11.5px', color: '#334155' }}>Backdrop Opacity</span>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{loaderBgOpacity}%</span>
                    </div>
                    <input type="range" min={30} max={100} value={loaderBgOpacity} onChange={(e) => handleUpdate({ loaderBgOpacity: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                  </div>
                </>
              )}
              {loaderBg === 'solid' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                      <ColorPickerPopover value={loaderCustomBg} onChange={(val) => handleUpdate({ loaderCustomBg: val })} size="sm" />
                      <span style={{ fontSize: '11.5px', fontFamily: 'monospace', color: '#475569' }}>{loaderCustomBg}</span>
                    </div>
                    <div style={{ display: 'flex', gap: '4px' }}>
                      {['#ffffff', '#f8fafc', '#0f172a'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleUpdate({ loaderCustomBg: preset })}
                          title={preset}
                          style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '4px',
                            backgroundColor: preset,
                            border: loaderCustomBg === preset ? '2px solid #2563eb' : '1px solid #cbd5e1',
                            cursor: 'pointer',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
            )}

            {/* Scale, Speed & Color (dynamically adapts to loader type) */}
            <div style={sectionCard}>
              <span style={sectionTitle}>
                {loaderStyle === 'skeleton'
                  ? 'Animation Speed'
                  : loaderStyle === 'progress'
                    ? 'Speed & Accent'
                    : 'Scale, Speed & Accent'}
              </span>
              {loaderStyle !== 'skeleton' && loaderStyle !== 'progress' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#475569' }}>Size</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                    {(['small', 'medium', 'large'] as const).map((sz) => (
                      <button key={sz} type="button" onClick={() => handleUpdate({ loaderSize: sz })} style={{ ...chipBtn(loaderSize === sz), textTransform: 'capitalize' }}>
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#475569' }}>Animation Speed</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                  {[
                    { id: 'slow', label: 'Slow' },
                    { id: 'normal', label: 'Normal' },
                    { id: 'fast', label: 'Fast' },
                  ].map((sp) => (
                    <button key={sp.id} type="button" onClick={() => handleUpdate({ loaderSpeed: sp.id })} style={chipBtn(loaderSpeed === sp.id)}>
                      {sp.label}
                    </button>
                  ))}
                </div>
              </div>
              {loaderStyle !== 'skeleton' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#475569' }}>Accent Color</span>
                  <div style={{ display: 'flex', gap: '7px', alignItems: 'center', flexWrap: 'wrap', paddingTop: '2px' }}>
                    {['#2563eb', '#0f172a', '#16a34a', '#d97706', '#7c3aed', '#dc2626'].map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => handleUpdate({ loaderColor: col })}
                        aria-label={`Color ${col}`}
                        style={{
                          width: '22px',
                          height: '22px',
                          borderRadius: '50%',
                          backgroundColor: col,
                          cursor: 'pointer',
                          border: loaderColor === col ? '2px solid #0f172a' : '2px solid transparent',
                          boxShadow: loaderColor === col ? '0 0 0 2px #fff inset' : 'none',
                        }}
                      />
                    ))}
                    <ColorPickerPopover value={loaderColor} onChange={(val) => handleUpdate({ loaderColor: val })} size="sm" allowTransparent={false} />
                  </div>
                </div>
              )}
            </div>

            {/* Branded Content */}
            {loaderStyle !== 'skeleton' && (
              <div style={sectionCard}>
                <span style={sectionTitle}>Brand &amp; Message</span>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                  <span>Show Brand Logo</span>
                  <input
                    type="checkbox"
                    checked={loaderShowLogo}
                    disabled={loaderStyle === 'logo'}
                    onChange={(e) => handleUpdate({ loaderShowLogo: e.target.checked })}
                    style={{ accentColor: '#2563eb' }}
                  />
                </label>
                {loaderShowLogo && (
                  <>
                    <input
                      type="url"
                      value={loaderLogoUrl}
                      onChange={(e) => handleUpdate({ loaderLogoUrl: e.target.value })}
                      placeholder="Custom logo URL (optional — uses store initial)"
                      style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '11.5px', boxSizing: 'border-box' }}
                    />
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#475569' }}>Logo Shape</span>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                        {(['rounded', 'square', 'circle'] as const).map((sh) => (
                          <button key={sh} type="button" onClick={() => handleUpdate({ loaderLogoShape: sh })} style={{ ...chipBtn(loaderLogoShape === sh), textTransform: 'capitalize' }}>
                            {sh}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#475569' }}>Logo Animation</span>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                        {(['none', 'pulse', 'float', 'spin'] as const).map((an) => (
                          <button key={an} type="button" onClick={() => handleUpdate({ loaderLogoAnimation: an })} style={{ ...chipBtn(loaderLogoAnimation === an), textTransform: 'capitalize' }}>
                            {an}
                          </button>
                        ))}
                      </div>
                    </div>
                  </>
                )}

                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155', marginTop: '4px' }}>
                  <span>Show Loading Text</span>
                  <input type="checkbox" checked={loaderShowText} onChange={(e) => handleUpdate({ loaderShowText: e.target.checked })} style={{ accentColor: '#2563eb' }} />
                </label>
                {loaderShowText && (
                  <>
                    <input
                      type="text"
                      value={loaderText}
                      onChange={(e) => handleUpdate({ loaderLoadingText: e.target.value })}
                      placeholder="Loading..."
                      style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', boxSizing: 'border-box' }}
                    />
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                      {['Loading...', 'Preparing your store...', 'Just a moment...'].map((msg) => (
                        <button
                          key={msg}
                          type="button"
                          onClick={() => handleUpdate({ loaderLoadingText: msg })}
                          style={{
                            border: '1px solid #e2e8f0',
                            background: loaderText === msg ? '#eff6ff' : '#f8fafc',
                            color: loaderText === msg ? '#1d4ed8' : '#475569',
                            borderRadius: '999px',
                            padding: '2px 8px',
                            fontSize: '10.5px',
                            fontWeight: 500,
                            cursor: 'pointer',
                          }}
                        >
                          {msg}
                        </button>
                      ))}
                    </div>
                  </>
                )}
              </div>
            )}
          </>
        ) : (
          <>
            {/* Display Trigger */}
            <div style={sectionCard}>
              <span style={sectionTitle}>When To Show</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {[
                  { id: 'initial', label: 'First Visit Only', desc: 'Shows once when a visitor opens the store.' },
                  { id: 'navigation', label: 'Every Page Change', desc: 'Shows briefly during page transitions.' },
                  { id: 'both', label: 'Initial Load & Navigation', desc: 'Shows on first load and every page switch.' },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleUpdate({ loaderTrigger: opt.id })}
                    style={{
                      textAlign: 'left',
                      padding: '9px 11px',
                      borderRadius: '7px',
                      border: loaderTrigger === opt.id ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                      background: loaderTrigger === opt.id ? '#eff6ff' : '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 700, color: loaderTrigger === opt.id ? '#1d4ed8' : '#0f172a' }}>{opt.label}</div>
                    <div style={{ fontSize: '11px', color: '#64748b' }}>{opt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Timing & Exit Transition */}
            <div style={sectionCard}>
              <span style={sectionTitle}>Timing &amp; Exit Transition</span>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                  <span style={{ fontSize: '11.5px', color: '#334155' }}>Minimum Display Time</span>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{loaderMinDuration}ms</span>
                </div>
                <input type="range" min={0} max={2000} step={50} value={loaderMinDuration} onChange={(e) => handleUpdate({ loaderMinDuration: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                  <span style={{ fontSize: '11.5px', color: '#334155' }}>Safety Max Timeout</span>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{loaderMaxTimeout}s</span>
                </div>
                <input type="range" min={2} max={10} step={1} value={loaderMaxTimeout} onChange={(e) => handleUpdate({ loaderMaxTimeout: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                {[
                  { id: 'fade', label: 'Fade Out' },
                  { id: 'slide-up', label: 'Slide Up' },
                  { id: 'zoom-out', label: 'Zoom Out' },
                  { id: 'none', label: 'Instant' },
                ].map((opt) => (
                  <button key={opt.id} type="button" onClick={() => handleUpdate({ loaderExitTransition: opt.id })} style={chipBtn(loaderExitTransition === opt.id)}>
                    {opt.label}
                  </button>
                ))}
              </div>
              {loaderExitTransition !== 'none' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={{ fontSize: '11.5px', color: '#334155' }}>Exit Speed</span>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{loaderExitDuration}ms</span>
                  </div>
                  <input type="range" min={150} max={600} step={25} value={loaderExitDuration} onChange={(e) => handleUpdate({ loaderExitDuration: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                </div>
              )}
            </div>

            {/* Device Visibility */}
            <div style={sectionCard}>
              <span style={sectionTitle}>Show On Devices</span>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                <span>Desktop</span>
                <input type="checkbox" checked={loaderShowDesktop} onChange={(e) => handleUpdate({ loaderShowDesktop: e.target.checked })} style={{ accentColor: '#2563eb' }} />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                <span>Tablet</span>
                <input type="checkbox" checked={loaderShowTablet} onChange={(e) => handleUpdate({ loaderShowTablet: e.target.checked })} style={{ accentColor: '#2563eb' }} />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                <span>Mobile</span>
                <input type="checkbox" checked={loaderShowMobile} onChange={(e) => handleUpdate({ loaderShowMobile: e.target.checked })} style={{ accentColor: '#2563eb' }} />
              </label>
            </div>

            {/* Accessibility */}
            <div style={sectionCard}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                  <ShieldCheck size={16} color="#2563eb" style={{ flexShrink: 0, marginTop: '1px' }} />
                  <div>
                    <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>Respect Reduced Motion</div>
                    <div style={{ fontSize: '11px', color: '#64748b', lineHeight: 1.4 }}>
                      Simplifies exit &amp; indicator motion for visitors who prefer reduced motion.
                    </div>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={loaderRespectReducedMotion}
                  onChange={(e) => handleUpdate({ loaderRespectReducedMotion: e.target.checked })}
                  style={{ accentColor: '#2563eb', flexShrink: 0 }}
                />
              </div>
            </div>
          </>
        )}
      </div>

      {/* True viewport portal for Fullscreen Test Simulation */}
      {isSimulating &&
        createPortal(
          <PageLoaderRenderer
            settings={settings}
            mode="fullscreen"
            exiting={isExiting}
            onDismiss={dismissSimulation}
          />,
          document.body
        )}
    </aside>
  );
};


// ─────────────────────────────────────────────────────────────
// 2. SCROLL & PROGRESS SIDEBAR PANEL (Pinned Tabs: Scrollbar | Progress | Back to Top)
// ─────────────────────────────────────────────────────────────
export const ScrollBehaviorSidebarPanel: React.FC<DesignRightPanelProps> = ({ isHidden = false }) => {
  const { settings, updateSettings, theme } = useSiteStore();
  const { closeRightSidebar } = useLandingEditorStore();
  const [activeTab, setActiveTab] = useState<'scrollbar' | 'progress' | 'top'>('scrollbar');
  const [testPercent, setTestPercent] = useState(58);

  const brandPrimary = theme.palette?.brand?.primary || '#2563eb';
  const brandAccent = theme.palette?.brand?.accent || '#7c3aed';
  const brandInverse = theme.palette?.text?.inverse || '#ffffff';

  const scrollbarPreset = settings.scrollbarPreset || 'minimal';
  const rawW = parseInt(String(settings.scrollbarWidth ?? 6), 10);
  const scrollbarWidthPx = Number.isFinite(rawW) ? rawW : 6;
  const rawR = parseInt(String(settings.scrollbarRadius ?? 999), 10);
  const scrollbarRadiusPx = Number.isFinite(rawR) ? rawR : 999;
  const scrollbarThumbColor = settings.scrollbarThumbColor || '#94a3b8';
  const scrollbarHoverColor = settings.scrollbarHoverColor || brandPrimary;
  const scrollbarTrackColor = settings.scrollbarTrackColor || 'transparent';
  const smoothScroll = settings.smoothScroll !== false;

  const showReadingProgress = Boolean(settings.showReadingProgressBar);
  const rpPosition = settings.readingProgressPosition || 'top';
  const rpHeight = Number(settings.readingProgressHeight ?? 3);
  const rpColor = settings.readingProgressColor || brandPrimary;
  const rpGradient = Boolean(settings.readingProgressGradient);
  const rpGradientEnd = settings.readingProgressGradientEnd || brandAccent;
  const rpGlow = Boolean(settings.readingProgressGlow);
  const rpTrack = settings.readingProgressTrack || 'subtle';
  const rpShowPercent = Boolean(settings.readingProgressShowPercent);

  const showBackToTop = settings.showBackToTop !== false;
  const bttStyle = settings.backToTopStyle || 'solid';
  const bttPosition = settings.backToTopPosition || 'right';
  const bttShape = settings.backToTopShape || 'circle';
  const bttSize = settings.backToTopSize || 'medium';
  const bttOffset = Number(settings.backToTopOffset ?? 24);
  const bttBg = settings.backToTopBgColor || brandPrimary;
  const bttIcon = settings.backToTopIconColor || brandInverse;
  const bttLabel = settings.backToTopLabel || 'Top';
  const bttThreshold = Number(settings.backToTopThreshold ?? 240);

  const handleUpdate = (updates: Record<string, any>) => {
    updateSettings(updates);
  };

  const applyPreset = (preset: string) => {
    if (preset === 'minimal') {
      handleUpdate({ scrollbarPreset: 'minimal', scrollbarWidth: '6px', scrollbarThumbColor: '#cbd5e1', scrollbarHoverColor: '#94a3b8', scrollbarTrackColor: 'transparent', scrollbarRadius: '999px' });
    } else if (preset === 'brand') {
      handleUpdate({ scrollbarPreset: 'brand', scrollbarWidth: '8px', scrollbarThumbColor: brandPrimary, scrollbarHoverColor: brandPrimary, scrollbarTrackColor: `${brandPrimary}18`, scrollbarRadius: '999px' });
    } else if (preset === 'dark') {
      handleUpdate({ scrollbarPreset: 'dark', scrollbarWidth: '8px', scrollbarThumbColor: '#334155', scrollbarHoverColor: '#0f172a', scrollbarTrackColor: '#f1f5f9', scrollbarRadius: '4px' });
    } else if (preset === 'pill') {
      handleUpdate({ scrollbarPreset: 'pill', scrollbarWidth: '10px', scrollbarThumbColor: '#64748b', scrollbarHoverColor: '#334155', scrollbarTrackColor: '#f8fafc', scrollbarRadius: '999px' });
    } else if (preset === 'default') {
      handleUpdate({ scrollbarPreset: 'default', scrollbarWidth: '8px', scrollbarThumbColor: '#94a3b8', scrollbarHoverColor: '#64748b', scrollbarTrackColor: 'transparent', scrollbarRadius: '999px' });
    } else if (preset === 'hidden') {
      handleUpdate({ scrollbarPreset: 'hidden', scrollbarWidth: '0px', scrollbarThumbColor: 'transparent', scrollbarHoverColor: 'transparent', scrollbarTrackColor: 'transparent', scrollbarRadius: '0px' });
    }
  };

  const chipBtn = (active: boolean): React.CSSProperties => ({
    padding: '6px 6px',
    borderRadius: '6px',
    border: `1.5px solid ${active ? '#2563eb' : '#e2e8f0'}`,
    background: active ? '#eff6ff' : '#ffffff',
    color: active ? '#1d4ed8' : '#334155',
    fontSize: '11px',
    fontWeight: active ? 700 : 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });

  const sectionCard: React.CSSProperties = {
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '13px',
    background: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  };

  const sectionTitle: React.CSSProperties = {
    fontSize: '11px',
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  };

  const subLabel: React.CSSProperties = {
    fontSize: '11.5px',
    fontWeight: 500,
    color: '#475569',
  };

  const previewDim = bttSize === 'small' ? 36 : bttSize === 'large' ? 48 : 42;
  const ringR = (previewDim - 5) / 2;
  const ringC = 2 * Math.PI * ringR;

  return (
    <aside className={`${styles.rightPanel} ${isHidden ? styles.rightPanelHidden : ''}`}>
      <div className={styles.panelHeader} style={{ padding: '14px 18px', gap: '14px' }}>
        <div className={styles.phLeft} style={{ gap: '8px', minWidth: 0, flexShrink: 1 }}>
          <button className={styles.iconBtn} onClick={closeRightSidebar} title="Close Panel" style={{ flexShrink: 0 }}>
            <ChevronRight size={18} className={styles.backIcon} />
          </button>
          <h3 className={styles.fw600} style={{ margin: 0, fontSize: '15px', whiteSpace: 'nowrap' }}>
            Scroll &amp; Progress
          </h3>
        </div>
      </div>

      {/* Pinned Edge-to-Edge Underline Tabs */}
      <div
        role="tablist"
        aria-label="Scroll and progress tabs"
        style={{
          display: 'flex',
          alignItems: 'stretch',
          width: '100%',
          padding: '0 8px',
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          flexShrink: 0,
          boxSizing: 'border-box',
          zIndex: 10,
        }}
      >
        {([
          { id: 'scrollbar', label: 'Scrollbar' },
          { id: 'progress', label: 'Progress' },
          { id: 'top', label: 'Back to Top' },
        ] as const).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              style={{
                flex: 1,
                padding: '12px 6px 11px',
                fontSize: '12.5px',
                fontWeight: active ? 700 : 500,
                border: 'none',
                borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
                marginBottom: '-1px',
                backgroundColor: 'transparent',
                color: active ? '#0f172a' : '#64748b',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className={styles.propContent} style={{ padding: '16px', overflowY: 'auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {activeTab === 'scrollbar' && (
          <>
            {/* Live Interactive Scrollbar Demo */}
            <div style={sectionCard}>
              <span style={sectionTitle}>Live Scrollbar Preview</span>
              <div
                id="demo-scrollbar-container"
                style={{
                  height: '92px',
                  overflowY: 'scroll',
                  padding: '9px 11px',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  fontSize: '11.5px',
                  lineHeight: 1.6,
                  color: '#64748b',
                  scrollBehavior: smoothScroll ? 'smooth' : 'auto',
                }}
              >
                <p style={{ margin: '0 0 6px 0', fontWeight: 600, color: '#334155' }}>
                  Scroll or hover the bar to test your style.
                </p>
                <p style={{ margin: '0 0 6px 0' }}>
                  Changes also apply directly to the storefront canvas scrollbar on the left.
                </p>
                <p style={{ margin: '0 0 6px 0' }}>
                  Adjust preset, thickness, corner radius, thumb, hover, and track colors below.
                </p>
                <p style={{ margin: 0 }}>
                  Hidden mode removes the bar cleanly across desktop and mobile browsers.
                </p>
              </div>
              <style>{`
                #demo-scrollbar-container {
                  scrollbar-width: ${scrollbarPreset === 'hidden' ? 'none' : scrollbarWidthPx <= 6 ? 'thin' : 'auto'};
                  scrollbar-color: ${scrollbarThumbColor} ${scrollbarTrackColor};
                }
                #demo-scrollbar-container::-webkit-scrollbar {
                  width: ${scrollbarPreset === 'hidden' ? 0 : scrollbarWidthPx}px;
                  ${scrollbarPreset === 'hidden' ? 'display: none;' : ''}
                }
                #demo-scrollbar-container::-webkit-scrollbar-track {
                  background: ${scrollbarTrackColor};
                }
                #demo-scrollbar-container::-webkit-scrollbar-thumb {
                  background: ${scrollbarThumbColor};
                  border-radius: ${scrollbarRadiusPx}px;
                }
                #demo-scrollbar-container::-webkit-scrollbar-thumb:hover {
                  background: ${scrollbarHoverColor};
                }
              `}</style>
            </div>

            {/* Presets */}
            <div style={sectionCard}>
              <span style={sectionTitle}>Scrollbar Preset</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '6px' }}>
                {[
                  { id: 'minimal', label: 'Minimal Slim' },
                  { id: 'brand', label: 'Brand Color' },
                  { id: 'dark', label: 'Dark Contrast' },
                  { id: 'pill', label: 'Curved Pill' },
                  { id: 'default', label: 'Browser Default' },
                  { id: 'hidden', label: 'Hidden (Clean)' },
                ].map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyPreset(preset.id)}
                    style={{ ...chipBtn(scrollbarPreset === preset.id), textAlign: 'left', padding: '8px 10px' }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Detailed customization (hidden when Hidden or Default) */}
            {scrollbarPreset !== 'hidden' && scrollbarPreset !== 'default' && (
              <div style={sectionCard}>
                <span style={sectionTitle}>Scrollbar Styling</span>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={subLabel}>Thickness</span>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{scrollbarWidthPx}px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={14}
                    value={scrollbarWidthPx}
                    onChange={(e) => handleUpdate({ scrollbarWidth: `${e.target.value}px`, scrollbarPreset: 'custom' })}
                    style={{ width: '100%', accentColor: '#2563eb' }}
                  />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={subLabel}>Corner Radius</span>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{Math.min(20, scrollbarRadiusPx)}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={Math.min(20, scrollbarRadiusPx)}
                    onChange={(e) => handleUpdate({ scrollbarRadius: `${e.target.value}px`, scrollbarPreset: 'custom' })}
                    style={{ width: '100%', accentColor: '#2563eb' }}
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={subLabel}>Thumb Color</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ColorPickerPopover
                      value={scrollbarThumbColor === 'transparent' ? '#94a3b8' : scrollbarThumbColor}
                      onChange={(val) => handleUpdate({ scrollbarThumbColor: val, scrollbarPreset: 'custom' })}
                      size="sm"
                    />
                    <span style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>{scrollbarThumbColor}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={subLabel}>Thumb Hover Color</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ColorPickerPopover
                      value={scrollbarHoverColor === 'transparent' ? brandPrimary : scrollbarHoverColor}
                      onChange={(val) => handleUpdate({ scrollbarHoverColor: val, scrollbarPreset: 'custom' })}
                      size="sm"
                    />
                    <span style={{ fontSize: '11px', color: '#64748b', fontFamily: 'monospace' }}>{scrollbarHoverColor}</span>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={subLabel}>Track Color</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ColorPickerPopover
                      value={scrollbarTrackColor === 'transparent' ? '#f1f5f9' : scrollbarTrackColor}
                      onChange={(val) => handleUpdate({ scrollbarTrackColor: val, scrollbarPreset: 'custom' })}
                      size="sm"
                    />
                    <button
                      type="button"
                      onClick={() => handleUpdate({ scrollbarTrackColor: 'transparent', scrollbarPreset: 'custom' })}
                      style={{ padding: '3px 7px', fontSize: '10.5px', borderRadius: '5px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', color: '#475569' }}
                    >
                      Clear
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Smooth Scrolling */}
            <div style={sectionCard}>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', gap: '10px' }}>
                <div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>Smooth Page Scrolling</div>
                  <div style={{ fontSize: '11px', color: '#64748b' }}>Smooth glide on anchor links &amp; Back-to-Top</div>
                </div>
                <input
                  type="checkbox"
                  checked={smoothScroll}
                  onChange={(e) => handleUpdate({ smoothScroll: e.target.checked })}
                  style={{ accentColor: '#2563eb', flexShrink: 0 }}
                />
              </label>
            </div>
          </>
        )}

        {activeTab === 'progress' && (
          <>
            {/* Live Progress Bar Simulator */}
            <div style={sectionCard}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={sectionTitle}>Reading Progress Preview</span>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '11.5px', fontWeight: 600, color: showReadingProgress ? '#1d4ed8' : '#64748b' }}>
                  <span>{showReadingProgress ? 'On' : 'Off'}</span>
                  <input
                    type="checkbox"
                    checked={showReadingProgress}
                    onChange={(e) => handleUpdate({ showReadingProgressBar: e.target.checked })}
                    style={{ accentColor: '#2563eb' }}
                  />
                </label>
              </div>
              <div style={{ padding: '14px 10px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', opacity: showReadingProgress ? 1 : 0.45 }}>
                <div style={{ position: 'relative', height: `${rpHeight}px`, borderRadius: '999px', backgroundColor: rpTrack === 'transparent' ? 'transparent' : 'rgba(15, 23, 42, 0.1)', overflow: 'hidden' }}>
                  <div
                    style={{
                      width: `${testPercent}%`,
                      height: '100%',
                      background: rpGradient ? `linear-gradient(90deg, ${rpColor}, ${rpGradientEnd})` : rpColor,
                      boxShadow: rpGlow ? `0 0 10px ${rpColor}99` : 'none',
                      borderRadius: '999px',
                      transition: 'width 0.1s ease',
                    }}
                  />
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px', gap: '8px' }}>
                  <span style={{ fontSize: '10.5px', color: '#64748b' }}>Test Scroll Position</span>
                  <span style={{ fontSize: '10.5px', fontWeight: 700, color: '#2563eb', fontVariantNumeric: 'tabular-nums' }}>{testPercent}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={testPercent}
                  onChange={(e) => setTestPercent(Number(e.target.value))}
                  style={{ width: '100%', accentColor: '#2563eb' }}
                />
              </div>
            </div>

            {showReadingProgress && (
              <div style={sectionCard}>
                <span style={sectionTitle}>Bar Appearance</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={subLabel}>Placement</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                    <button type="button" onClick={() => handleUpdate({ readingProgressPosition: 'top' })} style={chipBtn(rpPosition === 'top')}>Top Edge</button>
                    <button type="button" onClick={() => handleUpdate({ readingProgressPosition: 'bottom' })} style={chipBtn(rpPosition === 'bottom')}>Bottom Edge</button>
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={subLabel}>Thickness</span>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{rpHeight}px</span>
                  </div>
                  <input type="range" min={2} max={8} value={rpHeight} onChange={(e) => handleUpdate({ readingProgressHeight: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={subLabel}>Fill Color</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ColorPickerPopover value={rpColor} onChange={(val) => handleUpdate({ readingProgressColor: val })} size="sm" allowInherit inheritValue={brandPrimary} />
                    <button type="button" onClick={() => handleUpdate({ readingProgressColor: '' })} style={{ padding: '2px 6px', fontSize: '10.5px', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', color: '#64748b' }}>Theme</button>
                  </div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                  <span>Gradient Fill</span>
                  <input type="checkbox" checked={rpGradient} onChange={(e) => handleUpdate({ readingProgressGradient: e.target.checked })} style={{ accentColor: '#2563eb' }} />
                </label>
                {rpGradient && (
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={subLabel}>Gradient End Color</span>
                    <ColorPickerPopover value={rpGradientEnd} onChange={(val) => handleUpdate({ readingProgressGradientEnd: val })} size="sm" />
                  </div>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={subLabel}>Track Background</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                    <button type="button" onClick={() => handleUpdate({ readingProgressTrack: 'subtle' })} style={chipBtn(rpTrack === 'subtle')}>Subtle</button>
                    <button type="button" onClick={() => handleUpdate({ readingProgressTrack: 'transparent' })} style={chipBtn(rpTrack === 'transparent')}>Transparent</button>
                  </div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                  <span>Glow Effect</span>
                  <input type="checkbox" checked={rpGlow} onChange={(e) => handleUpdate({ readingProgressGlow: e.target.checked })} style={{ accentColor: '#2563eb' }} />
                </label>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                  <span>Show Percentage Badge</span>
                  <input type="checkbox" checked={rpShowPercent} onChange={(e) => handleUpdate({ readingProgressShowPercent: e.target.checked })} style={{ accentColor: '#2563eb' }} />
                </label>
              </div>
            )}
          </>
        )}

        {activeTab === 'top' && (
          <>
            {/* Live Back-to-Top Preview */}
            <div style={sectionCard}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={sectionTitle}>Button Preview</span>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '11.5px', fontWeight: 600, color: showBackToTop ? '#1d4ed8' : '#64748b' }}>
                  <span>{showBackToTop ? 'On' : 'Off'}</span>
                  <input
                    type="checkbox"
                    checked={showBackToTop}
                    onChange={(e) => handleUpdate({ showBackToTop: e.target.checked })}
                    style={{ accentColor: '#2563eb' }}
                  />
                </label>
              </div>
              <div style={{ height: '86px', borderRadius: '8px', background: '#f1f5f9', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', opacity: showBackToTop ? 1 : 0.4 }}>
                <div
                  style={{
                    position: 'relative',
                    width: bttShape === 'pill' ? 'auto' : `${previewDim}px`,
                    height: `${previewDim}px`,
                    padding: bttShape === 'pill' ? '0 14px' : '0',
                    borderRadius: bttShape === 'circle' || bttStyle === 'progress-ring' ? '50%' : bttShape === 'pill' ? '999px' : '10px',
                    backgroundColor: bttStyle === 'glass' ? 'rgba(255,255,255,0.85)' : bttStyle === 'outline' ? '#ffffff' : bttBg,
                    color: bttStyle === 'glass' || bttStyle === 'outline' ? bttBg : bttIcon,
                    border: bttStyle === 'outline' ? `1.5px solid ${bttBg}` : bttStyle === 'glass' ? '1px solid rgba(15,23,42,0.12)' : 'none',
                    boxShadow: '0 6px 18px rgba(15,23,42,0.18)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                    fontSize: '12px',
                    fontWeight: 700,
                  }}
                >
                  {bttStyle === 'progress-ring' && bttShape !== 'pill' && (
                    <svg width={previewDim} height={previewDim} style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)' }}>
                      <circle cx={previewDim / 2} cy={previewDim / 2} r={ringR} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={2.5} />
                      <circle cx={previewDim / 2} cy={previewDim / 2} r={ringR} fill="none" stroke={bttIcon} strokeWidth={2.5} strokeDasharray={ringC} strokeDashoffset={ringC * 0.35} strokeLinecap="round" />
                    </svg>
                  )}
                  <MoveUp size={bttSize === 'small' ? 14 : bttSize === 'large' ? 19 : 16} />
                  {bttShape === 'pill' && <span>{bttLabel}</span>}
                </div>
              </div>
            </div>

            {showBackToTop && (
              <div style={sectionCard}>
                <span style={sectionTitle}>Style &amp; Shape</span>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={subLabel}>Button Style</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                    {[
                      { id: 'solid', label: 'Solid' },
                      { id: 'progress-ring', label: 'Progress Ring' },
                      { id: 'outline', label: 'Outline' },
                      { id: 'glass', label: 'Frosted Glass' },
                    ].map((opt) => (
                      <button key={opt.id} type="button" onClick={() => handleUpdate({ backToTopStyle: opt.id })} style={chipBtn(bttStyle === opt.id)}>
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={subLabel}>Shape</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                    {[
                      { id: 'circle', label: 'Circle' },
                      { id: 'square', label: 'Square' },
                      { id: 'pill', label: 'Pill' },
                    ].map((sh) => (
                      <button key={sh.id} type="button" onClick={() => handleUpdate({ backToTopShape: sh.id })} style={chipBtn(bttShape === sh.id)}>
                        {sh.label}
                      </button>
                    ))}
                  </div>
                </div>
                {bttShape === 'pill' && (
                  <input
                    type="text"
                    value={bttLabel}
                    onChange={(e) => handleUpdate({ backToTopLabel: e.target.value })}
                    placeholder="Top"
                    style={{ width: '100%', padding: '7px 9px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', boxSizing: 'border-box' }}
                  />
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={subLabel}>Size</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                    {(['small', 'medium', 'large'] as const).map((sz) => (
                      <button key={sz} type="button" onClick={() => handleUpdate({ backToTopSize: sz })} style={{ ...chipBtn(bttSize === sz), textTransform: 'capitalize' }}>
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={subLabel}>Position</span>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                    <button type="button" onClick={() => handleUpdate({ backToTopPosition: 'right' })} style={chipBtn(bttPosition === 'right')}>Bottom Right</button>
                    <button type="button" onClick={() => handleUpdate({ backToTopPosition: 'left' })} style={chipBtn(bttPosition === 'left')}>Bottom Left</button>
                  </div>
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={subLabel}>Edge Offset</span>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{bttOffset}px</span>
                  </div>
                  <input type="range" min={12} max={64} value={bttOffset} onChange={(e) => handleUpdate({ backToTopOffset: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                </div>
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                    <span style={subLabel}>Show After Scroll</span>
                    <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{bttThreshold}px</span>
                  </div>
                  <input type="range" min={0} max={800} step={40} value={bttThreshold} onChange={(e) => handleUpdate({ backToTopThreshold: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={subLabel}>Background Color</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ColorPickerPopover value={bttBg} onChange={(val) => handleUpdate({ backToTopBgColor: val })} size="sm" allowInherit inheritValue={brandPrimary} />
                    <button type="button" onClick={() => handleUpdate({ backToTopBgColor: '' })} style={{ padding: '2px 6px', fontSize: '10.5px', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', color: '#64748b' }}>Theme</button>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={subLabel}>Icon / Ring Color</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ColorPickerPopover value={bttIcon} onChange={(val) => handleUpdate({ backToTopIconColor: val })} size="sm" allowInherit inheritValue={brandInverse} />
                    <button type="button" onClick={() => handleUpdate({ backToTopIconColor: '' })} style={{ padding: '2px 6px', fontSize: '10.5px', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', color: '#64748b' }}>Theme</button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};


interface SortableNavTabCardProps {
  item: MobileBottomNavItem;
  isOpen: boolean;
  canDelete: boolean;
  badgeColor: string;
  onToggleOpen: () => void;
  onUpdate: (patch: Partial<MobileBottomNavItem>) => void;
  onDelete: () => void;
}

const SortableNavTabCard: React.FC<SortableNavTabCardProps> = ({
  item,
  isOpen,
  canDelete,
  badgeColor,
  onToggleOpen,
  onUpdate,
  onDelete,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const cardMotionStyle: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition || 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1)',
    zIndex: isDragging ? 30 : 1,
    position: 'relative',
    borderRadius: '8px',
    border: isDragging
      ? '1.5px solid #2563eb'
      : isOpen
        ? '1.5px solid #2563eb'
        : '1px solid #e2e8f0',
    backgroundColor: isDragging ? '#eff6ff' : isOpen ? '#f8fafc' : '#ffffff',
    boxShadow: isDragging ? '0 10px 24px rgba(37, 99, 235, 0.2), 0 2px 6px rgba(15, 23, 42, 0.08)' : 'none',
    overflow: 'hidden',
    userSelect: isDragging ? 'none' : undefined,
  };

  return (
    <div ref={setNodeRef} style={cardMotionStyle}>
      <div
        onClick={onToggleOpen}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          padding: '8px 9px',
          cursor: 'pointer',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', minWidth: 0 }}>
          <button
            type="button"
            {...attributes}
            {...listeners}
            onClick={(e) => e.stopPropagation()}
            aria-label={`Drag to reorder ${item.text || 'tab'}`}
            title="Drag to reorder"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '3px 2px',
              border: 'none',
              borderRadius: '4px',
              background: isDragging ? '#dbeafe' : 'transparent',
              color: isDragging ? '#1d4ed8' : '#94a3b8',
              cursor: isDragging ? 'grabbing' : 'grab',
              touchAction: 'none',
              flexShrink: 0,
            }}
          >
            <GripVertical size={14} />
          </button>
          <div
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '7px',
              backgroundColor: '#f1f5f9',
              border: '1px solid #e2e8f0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <RenderedPlatformIcon
              iconType={item.icon}
              customIconUrl={item.customIconUrl}
              size={15}
              color="#0f172a"
            />
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: '12.5px', fontWeight: 600, color: '#0f172a', display: 'flex', alignItems: 'center', gap: '5px' }}>
              <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {item.text || 'Untitled'}
              </span>
              {item.badgeMode === 'dot' ? (
                <span style={{ width: '7px', height: '7px', borderRadius: '50%', backgroundColor: badgeColor, flexShrink: 0 }} />
              ) : item.badge ? (
                <span style={{ fontSize: '9px', fontWeight: 700, padding: '1px 5px', borderRadius: '999px', backgroundColor: badgeColor, color: '#ffffff', flexShrink: 0 }}>
                  {item.badge}
                </span>
              ) : null}
            </div>
            <div style={{ fontSize: '10.5px', color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {item.link || '/'}
            </div>
          </div>
        </div>
        {canDelete && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            title="Delete tab"
            style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer', padding: '4px', flexShrink: 0, display: 'inline-flex', borderRadius: '5px' }}
          >
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {isOpen && !isDragging && (
        <div style={{ padding: '10px', borderTop: '1px solid #e2e8f0', display: 'flex', flexDirection: 'column', gap: '10px', background: '#ffffff' }}>
          <div>
            <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#64748b', display: 'block', marginBottom: '3px' }}>Tab Label</span>
            <input
              type="text"
              value={item.text}
              onChange={(e) => onUpdate({ text: e.target.value })}
              placeholder="Tab name"
              style={{ width: '100%', padding: '6px 8px', fontSize: '12px', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }}
            />
          </div>

          <IconPickerControl
            label="Icon"
            showToggle={false}
            showAlignmentControls={false}
            showPositionControls={false}
            showSizeControls={false}
            value={{
              showIcon: true,
              iconType: item.icon,
              customIconUrl: item.customIconUrl || '',
            }}
            onChange={(patch) => {
              onUpdate({
                ...(patch.iconType !== undefined ? { icon: patch.iconType } : {}),
                ...(patch.customIconUrl !== undefined ? { customIconUrl: patch.customIconUrl } : {}),
              });
            }}
          />

          <LinkPathPicker
            label="Link Destination"
            value={item.link}
            onChange={(nextUrl) => onUpdate({ link: nextUrl })}
            openInNewTab={Boolean(item.openInNewTab)}
            onOpenInNewTabChange={(open) => onUpdate({ openInNewTab: open })}
          />

          <div
            style={{
              padding: '10px',
              borderRadius: '9px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 700, color: '#0f172a' }}>Badge Indicator</span>
              {(item.badgeMode && item.badgeMode !== 'none') || item.badge ? (
                <span
                  style={{
                    fontSize: '9.5px',
                    fontWeight: 700,
                    padding: item.badgeMode === 'dot' ? '4px' : '1px 6px',
                    borderRadius: '999px',
                    backgroundColor: item.badgeColor || badgeColor,
                    color: item.badgeTextColor || '#ffffff',
                    display: 'inline-block',
                  }}
                >
                  {item.badgeMode === 'dot' ? '' : item.badge || '3'}
                </span>
              ) : (
                <span style={{ fontSize: '10px', color: '#94a3b8' }}>Off</span>
              )}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
              {([
                { id: 'none', label: 'None' },
                { id: 'dot', label: 'Dot' },
                { id: 'counter', label: 'Count' },
                { id: 'text', label: 'Tag' },
              ] as const).map((bm) => {
                const currentBm = item.badgeMode || (item.badge ? (/^\d+\+?$/.test(item.badge) ? 'counter' : 'text') : 'none');
                const active = currentBm === bm.id;
                return (
                  <button
                    key={bm.id}
                    type="button"
                    onClick={() =>
                      onUpdate({
                        badgeMode: bm.id,
                        ...(bm.id === 'none'
                          ? { badge: '' }
                          : bm.id === 'counter' && (!item.badge || !/^\d+\+?$/.test(item.badge))
                            ? { badge: '3' }
                            : bm.id === 'text' && (!item.badge || /^\d+\+?$/.test(item.badge))
                              ? { badge: 'New' }
                              : {}),
                      })
                    }
                    style={{
                      padding: '5px 3px',
                      borderRadius: '6px',
                      border: active ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                      backgroundColor: active ? '#eff6ff' : '#ffffff',
                      color: active ? '#1d4ed8' : '#334155',
                      fontSize: '10.5px',
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    {bm.label}
                  </button>
                );
              })}
            </div>

            {(() => {
              const currentBm = item.badgeMode || (item.badge ? (/^\d+\+?$/.test(item.badge) ? 'counter' : 'text') : 'none');
              if (currentBm === 'none') return null;
              return (
                <>
                  {(currentBm === 'counter' || currentBm === 'text') && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <input
                        type="text"
                        value={item.badge || ''}
                        onChange={(e) => onUpdate({ badge: e.target.value })}
                        placeholder={currentBm === 'counter' ? 'e.g. 3 or 9+' : 'e.g. New, Hot, Sale'}
                        maxLength={6}
                        style={{ width: '100%', padding: '6px 8px', fontSize: '12px', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#fff', boxSizing: 'border-box' }}
                      />
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                        {(currentBm === 'counter' ? ['1', '3', '5', '9+'] : ['New', 'Hot', 'Sale', 'Pro']).map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => onUpdate({ badge: preset })}
                            style={{
                              border: item.badge === preset ? '1px solid #2563eb' : '1px solid #cbd5e1',
                              backgroundColor: item.badge === preset ? '#eff6ff' : '#ffffff',
                              color: item.badge === preset ? '#1d4ed8' : '#475569',
                              borderRadius: '999px',
                              padding: '2px 7px',
                              fontSize: '10px',
                              fontWeight: 600,
                              cursor: 'pointer',
                            }}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <span style={{ fontSize: '11px', color: '#475569', fontWeight: 500 }}>Badge Color</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <ColorPickerPopover
                        value={item.badgeColor || badgeColor}
                        onChange={(v) => onUpdate({ badgeColor: v })}
                        size="sm"
                        allowInherit
                        inheritValue={badgeColor}
                      />
                      {item.badgeColor && (
                        <button
                          type="button"
                          onClick={() => onUpdate({ badgeColor: '' })}
                          style={{ padding: '2px 6px', fontSize: '10px', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', color: '#64748b' }}
                        >
                          Default
                        </button>
                      )}
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '11.5px', color: '#334155' }}>
                    <span>Subtle Pulse Animation</span>
                    <input
                      type="checkbox"
                      checked={Boolean(item.badgePulse)}
                      onChange={(e) => onUpdate({ badgePulse: e.target.checked })}
                      style={{ accentColor: '#2563eb' }}
                    />
                  </label>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};

// ─────────────────────────────────────────────────────────────
// 3. MOBILE BOTTOM BAR SIDEBAR PANEL (Pinned Tabs: Tabs | Style | Behavior)
// ─────────────────────────────────────────────────────────────
export const MobileNavSidebarPanel: React.FC<DesignRightPanelProps> = ({ isHidden = false }) => {
  const { settings, updateSettings, theme } = useSiteStore();
  const { closeRightSidebar } = useLandingEditorStore();
  const [activeTab, setActiveTab] = useState<'tabs' | 'style' | 'behavior'>('tabs');
  const [previewActiveIdx, setPreviewActiveIdx] = useState(0);
  const [expandedItemId, setExpandedItemId] = useState<string | null>(null);

  const brandPrimary = theme.palette?.brand?.primary || '#2563eb';
  const showBottomNav = settings.showBottomNav !== false;
  const barConfig = buildMobileBottomBarConfig(settings, theme);
  const bottomNavItems = barConfig.items;

  const navStyle = barConfig.style || 'pill';
  const navPosition = barConfig.position || 'floating';
  const activeColor = barConfig.activeColor || brandPrimary;
  const inactiveColor = barConfig.inactiveColor || '#64748b';
  const bgColor = barConfig.bgColor || '#ffffff';
  const badgeColor = barConfig.badgeColor || '#ef4444';
  const showBadges = barConfig.showBadges !== false;
  const indicator = barConfig.indicator || 'soft-pill';
  const labelMode = barConfig.labelMode || 'always';
  const centerAction = Boolean(barConfig.centerAction);
  const shadow = barConfig.shadow || 'soft';
  const blurPx = barConfig.blurPx ?? 16;
  const bgOpacity = barConfig.bgOpacity ?? 82;
  const floatingOffset = barConfig.floatingBottomOffset ?? 12;
  const floatingRadius = barConfig.floatingRadius ?? (navStyle === 'pill' ? 999 : 18);
  const iconSize = barConfig.iconSize ?? 20;
  const labelSize = barConfig.labelSize ?? 10;
  const barHeight = barConfig.barHeight ?? 60;
  const iconLabelGap = barConfig.iconLabelGap ?? 2;
  const scrollMode: 'always' | 'hide-on-scroll' | 'dim-on-scroll' | 'reveal-on-scroll' =
    settings.bottomNavScrollMode || (settings.bottomNavHideOnScroll ? 'hide-on-scroll' : 'always');
  const scrollSensitivity = settings.bottomNavScrollSensitivity || 'balanced';
  const scrollThreshold = Number(settings.bottomNavScrollThreshold ?? 80);
  const showAtPageBottom = settings.bottomNavShowAtBottom !== false;
  const showOnTablet = Boolean(settings.bottomNavShowOnTablet);
  const tapScrollToTop = settings.bottomNavTapScrollToTop !== false;
  const tapFeedback = settings.bottomNavTapFeedback || 'scale';
  const respectSafeArea = settings.bottomNavSafeArea !== false;

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const saveItems = (items: MobileBottomNavItem[]) => updateSettings({ bottomNavLinks: items });

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = bottomNavItems.findIndex((i) => i.id === active.id);
    const newIndex = bottomNavItems.findIndex((i) => i.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(bottomNavItems, oldIndex, newIndex);
    saveItems(reordered);
    setPreviewActiveIdx((prev) => {
      if (prev === oldIndex) return newIndex;
      if (oldIndex < prev && newIndex >= prev) return prev - 1;
      if (oldIndex > prev && newIndex <= prev) return prev + 1;
      return prev;
    });
  };

  const handleAddItem = () => {
    if (bottomNavItems.length >= 5) return;
    const newItem: MobileBottomNavItem = {
      id: Date.now().toString(),
      icon: 'Search',
      text: 'Search',
      link: '/search',
    };
    saveItems([...bottomNavItems, newItem]);
    setExpandedItemId(newItem.id);
  };

  const handleRemoveItem = (id: string) => {
    const next = bottomNavItems.filter((item) => item.id !== id);
    saveItems(next);
    if (previewActiveIdx >= next.length) setPreviewActiveIdx(Math.max(0, next.length - 1));
    if (expandedItemId === id) setExpandedItemId(null);
  };

  const chipBtn = (active: boolean): React.CSSProperties => ({
    padding: '6px 6px',
    borderRadius: '6px',
    border: `1.5px solid ${active ? '#2563eb' : '#e2e8f0'}`,
    background: active ? '#eff6ff' : '#ffffff',
    color: active ? '#1d4ed8' : '#334155',
    fontSize: '11px',
    fontWeight: active ? 700 : 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });

  const sectionCard: React.CSSProperties = {
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '13px',
    background: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  };

  const sectionTitle: React.CSSProperties = {
    fontSize: '11px',
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  };

  const subLabel: React.CSSProperties = {
    fontSize: '11.5px',
    fontWeight: 500,
    color: '#475569',
  };

  return (
    <aside className={`${styles.rightPanel} ${isHidden ? styles.rightPanelHidden : ''}`}>
      <div className={styles.panelHeader} style={{ padding: '14px 18px', gap: '12px', justifyContent: 'space-between' }}>
        <div className={styles.phLeft} style={{ gap: '8px', minWidth: 0, flexShrink: 1 }}>
          <button className={styles.iconBtn} onClick={closeRightSidebar} title="Close Panel" style={{ flexShrink: 0 }}>
            <ChevronRight size={18} className={styles.backIcon} />
          </button>
          <h3 className={styles.fw600} style={{ margin: 0, fontSize: '15px', whiteSpace: 'nowrap' }}>
            Mobile Bottom Bar
          </h3>
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '11.5px', fontWeight: 600, color: showBottomNav ? '#1d4ed8' : '#64748b' }}>
          <span>{showBottomNav ? 'On' : 'Off'}</span>
          <input
            type="checkbox"
            checked={showBottomNav}
            onChange={(e) => updateSettings({ showBottomNav: e.target.checked })}
            style={{ accentColor: '#2563eb', cursor: 'pointer' }}
          />
        </label>
      </div>

      {/* Pinned Edge-to-Edge Underline Tabs */}
      <div
        role="tablist"
        aria-label="Mobile bottom bar tabs"
        style={{
          display: 'flex',
          alignItems: 'stretch',
          width: '100%',
          padding: '0 8px',
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          flexShrink: 0,
          boxSizing: 'border-box',
          zIndex: 10,
        }}
      >
        {([
          { id: 'tabs', label: `Tabs (${bottomNavItems.length})` },
          { id: 'style', label: 'Style' },
          { id: 'behavior', label: 'Behavior' },
        ] as const).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              style={{
                flex: 1,
                padding: '12px 6px 11px',
                fontSize: '12.5px',
                fontWeight: active ? 700 : 500,
                border: 'none',
                borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
                marginBottom: '-1px',
                backgroundColor: 'transparent',
                color: active ? '#0f172a' : '#64748b',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className={styles.propContent} style={{ padding: '16px', overflowY: 'auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Always-Visible Live Mobile Preview (works even on Desktop canvas!) */}
        <div style={sectionCard}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={sectionTitle}>Live Mobile Preview</span>
            <span style={{ fontSize: '10.5px', color: '#64748b' }}>Tap tabs to test</span>
          </div>
          <div
            style={{
              borderRadius: '12px',
              background:
                navStyle === 'blur'
                  ? `radial-gradient(circle at 20% 25%, ${activeColor}40 0%, transparent 45%), radial-gradient(circle at 80% 70%, #f59e0b35 0%, transparent 50%), #e2e8f0`
                  : '#f1f5f9',
              padding: navPosition === 'floating' ? '26px 10px 10px' : '26px 0 0',
              border: '1px solid #e2e8f0',
              overflow: 'hidden',
              opacity: showBottomNav ? 1 : 0.4,
              transition: 'opacity 0.15s ease',
            }}
          >
            <MobileBottomBarPreview
              mode="preview"
              activeIndex={Math.min(previewActiveIdx, Math.max(0, bottomNavItems.length - 1))}
              onSelectIndex={setPreviewActiveIdx}
              config={barConfig}
            />
          </div>
        </div>

        {!showBottomNav && (
          <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', fontSize: '12px', color: '#92400e', lineHeight: 1.45 }}>
            Mobile Bottom Bar is turned off. Toggle it <strong>On</strong> above to display it on mobile devices.
          </div>
        )}

        {activeTab === 'tabs' && showBottomNav && (
          <div style={sectionCard}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={sectionTitle}>Navigation Tabs ({bottomNavItems.length}/5)</span>
              {bottomNavItems.length < 5 && (
                <button
                  type="button"
                  onClick={handleAddItem}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    border: 'none',
                    background: 'transparent',
                    color: '#2563eb',
                    fontSize: '11.5px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    padding: 0,
                  }}
                >
                  <Plus size={13} /> Add Tab
                </button>
              )}
            </div>

            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              modifiers={[restrictToVerticalAxis, restrictToParentElement]}
              onDragStart={() => setExpandedItemId(null)}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={bottomNavItems.map((i) => i.id)}
                strategy={verticalListSortingStrategy}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                  {bottomNavItems.map((item, idx) => (
                    <SortableNavTabCard
                      key={item.id}
                      item={item}
                      isOpen={expandedItemId === item.id}
                      canDelete={bottomNavItems.length > 2}
                      badgeColor={badgeColor}
                      onToggleOpen={() => {
                        setExpandedItemId(expandedItemId === item.id ? null : item.id);
                        setPreviewActiveIdx(idx);
                      }}
                      onUpdate={(patch) => {
                        const updated = [...bottomNavItems];
                        updated[idx] = { ...item, ...patch };
                        saveItems(updated);
                      }}
                      onDelete={() => handleRemoveItem(item.id)}
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
            {centerAction && bottomNavItems.length % 2 === 0 && (
              <div style={{ fontSize: '11px', color: '#92400e', background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px', padding: '7px 9px' }}>
                Add or remove 1 tab (use 3 or 5 tabs) to enable the elevated center action button.
              </div>
            )}
          </div>
        )}

        {activeTab === 'style' && showBottomNav && (
          <>
            {/* 1. Layout & Position */}
            <div style={sectionCard}>
              <span style={sectionTitle}>Layout &amp; Position</span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px' }}>
                <button
                  type="button"
                  onClick={() => updateSettings({ bottomNavPosition: 'docked' })}
                  style={chipBtn(navPosition === 'docked')}
                >
                  Docked
                </button>
                <button
                  type="button"
                  onClick={() => updateSettings({ bottomNavPosition: 'floating' })}
                  style={chipBtn(navPosition === 'floating')}
                >
                  Floating
                </button>
              </div>

              {navPosition === 'floating' && (
                <>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <span style={subLabel}>Corner Shape</span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                      {[
                        { label: 'Sharp', val: 0 },
                        { label: 'Soft', val: 14 },
                        { label: 'Round', val: 22 },
                        { label: 'Pill', val: 999 },
                      ].map((sh) => (
                        <button
                          key={sh.label}
                          type="button"
                          onClick={() => updateSettings({ bottomNavFloatingRadius: sh.val })}
                          style={chipBtn(floatingRadius === sh.val)}
                        >
                          {sh.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                      <span style={subLabel}>Corner Radius</span>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{floatingRadius >= 100 ? 'Pill' : `${floatingRadius}px`}</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={36}
                      value={Math.min(36, floatingRadius)}
                      onChange={(e) => updateSettings({ bottomNavFloatingRadius: Number(e.target.value) >= 34 ? 999 : Number(e.target.value) })}
                      style={{ width: '100%', accentColor: '#2563eb' }}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                      <span style={subLabel}>Bottom Margin</span>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{floatingOffset}px</span>
                    </div>
                    <input
                      type="range"
                      min={6}
                      max={28}
                      value={floatingOffset}
                      onChange={(e) => updateSettings({ bottomNavFloatingOffset: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: '#2563eb' }}
                    />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                      <span style={subLabel}>Side Margin</span>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{barConfig.floatingSideOffset ?? 14}px</span>
                    </div>
                    <input
                      type="range"
                      min={8}
                      max={28}
                      value={barConfig.floatingSideOffset ?? 14}
                      onChange={(e) => updateSettings({ bottomNavFloatingSideOffset: Number(e.target.value) })}
                      style={{ width: '100%', accentColor: '#2563eb' }}
                    />
                  </div>
                </>
              )}
            </div>

            {/* 2. Surface & Depth */}
            <div style={sectionCard}>
              <span style={sectionTitle}>Surface &amp; Depth</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <span style={subLabel}>Surface Material</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                  {[
                    { id: 'solid', label: 'Solid' },
                    { id: 'blur', label: 'Glass' },
                    { id: 'minimal', label: 'Minimal' },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => updateSettings({ bottomNavStyle: s.id })}
                      style={chipBtn(navStyle === s.id)}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>

              {navStyle === 'blur' && (
                <>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                      <span style={subLabel}>Blur Strength</span>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{blurPx}px</span>
                    </div>
                    <input type="range" min={4} max={24} value={blurPx} onChange={(e) => updateSettings({ bottomNavBlurPx: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                  </div>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                      <span style={subLabel}>Surface Opacity</span>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{bgOpacity}%</span>
                    </div>
                    <input type="range" min={40} max={98} value={bgOpacity} onChange={(e) => updateSettings({ bottomNavBgOpacity: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                  </div>
                </>
              )}

              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                <span>Hairline Border</span>
                <input
                  type="checkbox"
                  checked={barConfig.showBorder !== false}
                  onChange={(e) => updateSettings({ bottomNavShowBorder: e.target.checked })}
                  style={{ accentColor: '#2563eb' }}
                />
              </label>

              {barConfig.showBorder !== false && (
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={subLabel}>Border Color</span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <ColorPickerPopover
                      value={barConfig.borderColor || '#e2e8f0'}
                      onChange={(v) => updateSettings({ bottomNavBorderColor: v })}
                      size="sm"
                    />
                    {barConfig.borderColor && (
                      <button
                        type="button"
                        onClick={() => updateSettings({ bottomNavBorderColor: '' })}
                        style={{ padding: '2px 6px', fontSize: '10px', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', color: '#64748b' }}
                      >
                        Auto
                      </button>
                    )}
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <span style={subLabel}>Shadow</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                  {(['none', 'soft', 'elevated'] as const).map((sh) => (
                    <button key={sh} type="button" onClick={() => updateSettings({ bottomNavShadow: sh })} style={{ ...chipBtn(shadow === sh), textTransform: 'capitalize' }}>
                      {sh}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 3. Dimensions & Sizing */}
            <div style={sectionCard}>
              <span style={sectionTitle}>Dimensions &amp; Sizing</span>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                  <span style={subLabel}>Bottom Bar Height</span>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{barHeight}px</span>
                </div>
                <input
                  type="range"
                  min={48}
                  max={88}
                  value={barHeight}
                  onChange={(e) => updateSettings({ bottomNavHeight: Number(e.target.value) })}
                  style={{ width: '100%', accentColor: '#2563eb' }}
                />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                  <span style={subLabel}>Icon Size</span>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{iconSize}px</span>
                </div>
                <input
                  type="range"
                  min={14}
                  max={28}
                  value={iconSize}
                  onChange={(e) => updateSettings({ bottomNavIconSize: Number(e.target.value) })}
                  style={{ width: '100%', accentColor: '#2563eb' }}
                />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                  <span style={subLabel}>Label Text Size</span>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{labelSize}px</span>
                </div>
                <input
                  type="range"
                  min={8}
                  max={14}
                  step={0.5}
                  value={labelSize}
                  onChange={(e) => updateSettings({ bottomNavLabelSize: Number(e.target.value) })}
                  style={{ width: '100%', accentColor: '#2563eb' }}
                />
              </div>
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                  <span style={subLabel}>Icon &amp; Label Gap</span>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{iconLabelGap}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={8}
                  value={iconLabelGap}
                  onChange={(e) => updateSettings({ bottomNavIconLabelGap: Number(e.target.value) })}
                  style={{ width: '100%', accentColor: '#2563eb' }}
                />
              </div>
            </div>

            <div style={sectionCard}>
              <span style={sectionTitle}>Indicators &amp; Labels</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <span style={subLabel}>Active Tab Indicator</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                  {[
                    { id: 'soft-pill', label: 'Soft Pill' },
                    { id: 'top-line', label: 'Top Line' },
                    { id: 'dot', label: 'Bottom Dot' },
                    { id: 'none', label: 'Color Only' },
                  ].map((ind) => (
                    <button key={ind.id} type="button" onClick={() => updateSettings({ bottomNavIndicator: ind.id })} style={chipBtn(indicator === ind.id)}>
                      {ind.label}
                    </button>
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <span style={subLabel}>Label Display</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                  {[
                    { id: 'always', label: 'Always' },
                    { id: 'active-only', label: 'Active' },
                    { id: 'icons-only', label: 'Icons Only' },
                  ].map((lm) => (
                    <button key={lm.id} type="button" onClick={() => updateSettings({ bottomNavLabelMode: lm.id })} style={chipBtn(labelMode === lm.id)}>
                      {lm.label}
                    </button>
                  ))}
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155', paddingTop: '2px' }}>
                <span>Elevate Center Action Tab</span>
                <input type="checkbox" checked={centerAction} onChange={(e) => updateSettings({ bottomNavCenterAction: e.target.checked })} style={{ accentColor: '#2563eb' }} />
              </label>
            </div>

            <div style={sectionCard}>
              <span style={sectionTitle}>Colors</span>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={subLabel}>Active Accent</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <ColorPickerPopover value={activeColor} onChange={(v) => updateSettings({ bottomNavActiveColor: v })} size="sm" allowInherit inheritValue={brandPrimary} />
                  <button type="button" onClick={() => updateSettings({ bottomNavActiveColor: '' })} style={{ padding: '2px 6px', fontSize: '10.5px', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', color: '#64748b' }}>Theme</button>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={subLabel}>Inactive Icons</span>
                <ColorPickerPopover value={inactiveColor} onChange={(v) => updateSettings({ bottomNavInactiveColor: v })} size="sm" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={subLabel}>Bar Background</span>
                <ColorPickerPopover value={bgColor} onChange={(v) => updateSettings({ bottomNavBgColor: v })} size="sm" />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={subLabel}>Badge Color</span>
                <ColorPickerPopover value={badgeColor} onChange={(v) => updateSettings({ bottomNavBadgeColor: v })} size="sm" />
              </div>
            </div>
          </>
        )}

        {activeTab === 'behavior' && (
          <>
            {showBottomNav ? (
              <>
                {/* Scroll Behavior */}
                <div style={sectionCard}>
                  <span style={sectionTitle}>Scroll Behavior</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    {([
                      { id: 'always', label: 'Always Visible', desc: 'Stays pinned cleanly at the bottom.' },
                      { id: 'hide-on-scroll', label: 'Hide on Scroll Down', desc: 'Slides away scrolling down, returns scrolling up.' },
                      { id: 'dim-on-scroll', label: 'Auto-Dim on Scroll', desc: 'Softly fades down while scrolling down.' },
                      { id: 'reveal-on-scroll', label: 'Reveal After Scroll', desc: 'Hidden at top hero, appears as you scroll.' },
                    ] as const).map((opt) => {
                      const active = scrollMode === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            updateSettings({
                              bottomNavScrollMode: opt.id,
                              bottomNavHideOnScroll: opt.id === 'hide-on-scroll',
                            })
                          }
                          style={{
                            textAlign: 'left',
                            padding: '8px 10px',
                            borderRadius: '7px',
                            border: active ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                            backgroundColor: active ? '#eff6ff' : '#ffffff',
                            cursor: 'pointer',
                          }}
                        >
                          <div style={{ fontSize: '12px', fontWeight: 700, color: active ? '#1d4ed8' : '#0f172a' }}>{opt.label}</div>
                          <div style={{ fontSize: '10.5px', color: '#64748b' }}>{opt.desc}</div>
                        </button>
                      );
                    })}
                  </div>

                  {(scrollMode === 'hide-on-scroll' || scrollMode === 'dim-on-scroll') && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                      <span style={subLabel}>Scroll Sensitivity</span>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                        {([
                          { id: 'responsive', label: 'Responsive' },
                          { id: 'balanced', label: 'Balanced' },
                          { id: 'gentle', label: 'Gentle' },
                        ] as const).map((sen) => (
                          <button
                            key={sen.id}
                            type="button"
                            onClick={() => updateSettings({ bottomNavScrollSensitivity: sen.id })}
                            style={chipBtn(scrollSensitivity === sen.id)}
                          >
                            {sen.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {scrollMode !== 'always' && (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                        <span style={subLabel}>
                          {scrollMode === 'reveal-on-scroll' ? 'Reveal After Scroll' : 'Activation Threshold'}
                        </span>
                        <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{scrollThreshold}px</span>
                      </div>
                      <input
                        type="range"
                        min={40}
                        max={400}
                        step={20}
                        value={scrollThreshold}
                        onChange={(e) => updateSettings({ bottomNavScrollThreshold: Number(e.target.value) })}
                        style={{ width: '100%', accentColor: '#2563eb' }}
                      />
                    </div>
                  )}

                  {(scrollMode === 'hide-on-scroll' || scrollMode === 'dim-on-scroll') && (
                    <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                      <div>
                        <div style={{ fontWeight: 600, color: '#0f172a' }}>Show at Page Bottom</div>
                        <div style={{ fontSize: '10.5px', color: '#64748b' }}>Reappears automatically at footer</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={showAtPageBottom}
                        onChange={(e) => updateSettings({ bottomNavShowAtBottom: e.target.checked })}
                        style={{ accentColor: '#2563eb', flexShrink: 0 }}
                      />
                    </label>
                  )}
                </div>

                {/* Interaction & Reach */}
                <div style={sectionCard}>
                  <span style={sectionTitle}>Interaction &amp; Visibility</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <span style={subLabel}>Tap Feedback</span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                      {([
                        { id: 'none', label: 'None' },
                        { id: 'scale', label: 'Scale' },
                        { id: 'glow', label: 'Highlight' },
                      ] as const).map((fb) => (
                        <button
                          key={fb.id}
                          type="button"
                          onClick={() => updateSettings({ bottomNavTapFeedback: fb.id })}
                          style={chipBtn(tapFeedback === fb.id)}
                        >
                          {fb.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                    <div>
                      <div style={{ fontWeight: 600, color: '#0f172a' }}>Tap Active Tab → Scroll Top</div>
                      <div style={{ fontSize: '10.5px', color: '#64748b' }}>Like native mobile shopping apps</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={tapScrollToTop}
                      onChange={(e) => updateSettings({ bottomNavTapScrollToTop: e.target.checked })}
                      style={{ accentColor: '#2563eb', flexShrink: 0 }}
                    />
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                    <span>Show Badge Counters</span>
                    <input
                      type="checkbox"
                      checked={showBadges}
                      onChange={(e) => updateSettings({ bottomNavShowBadges: e.target.checked })}
                      style={{ accentColor: '#2563eb' }}
                    />
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                    <span>Also Show on Tablet</span>
                    <input
                      type="checkbox"
                      checked={showOnTablet}
                      onChange={(e) => updateSettings({ bottomNavShowOnTablet: e.target.checked })}
                      style={{ accentColor: '#2563eb' }}
                    />
                  </label>

                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                    <span>Safe-Area Bottom Padding</span>
                    <input
                      type="checkbox"
                      checked={respectSafeArea}
                      onChange={(e) => updateSettings({ bottomNavSafeArea: e.target.checked })}
                      style={{ accentColor: '#2563eb' }}
                    />
                  </label>
                </div>
              </>
            ) : (
              <div style={{ padding: '12px', borderRadius: '8px', background: '#f8fafc', border: '1px solid #e2e8f0', fontSize: '12px', color: '#64748b' }}>
                Turn on Mobile Bottom Bar to configure scroll and interaction behavior.
              </div>
            )}
          </>
        )}
      </div>
    </aside>
  );
};


// ─────────────────────────────────────────────────────────────
// 4. WEB APP (PWA) SIDEBAR PANEL (Pinned Tabs: Banner | App | Mobile Web)
// Defaults to OFF until merchant enables it.
// ─────────────────────────────────────────────────────────────
export const MobilePwaSidebarPanel: React.FC<DesignRightPanelProps> = ({ isHidden = false }) => {
  const { settings, updateSettings, theme } = useSiteStore();
  const { closeRightSidebar } = useLandingEditorStore();
  const [activeTab, setActiveTab] = useState<'banner' | 'app' | 'mobile'>('banner');
  const [uploadError, setUploadError] = useState('');
  const [showManifest, setShowManifest] = useState(false);
  const iconFileRef = React.useRef<HTMLInputElement>(null);

  const pwaConfig = buildPwaConfig(settings, theme);
  const appInstallBanner = pwaConfig.enabled;
  const pwaTriggerDelay = Number(settings.pwaTriggerDelay ?? 3);
  const pwaFrequency = settings.pwaFrequency || 'session';
  const pwaIosHint = settings.pwaIosHint !== false;
  const mobileStickyBuy = settings.mobileStickyBuy !== false;
  const mobileSearchMode = settings.mobileSearchMode || 'expandable';
  const mobileCartBehavior = settings.mobileCartBehavior || 'drawer';
  const mobileFontScale = settings.mobileFontScale || 100;
  const mobileSectionSpacing = settings.mobileSectionSpacing || 24;

  const handleUpdate = (updates: Record<string, any>) => updateSettings(updates);

  const handleIconUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');
    if (!file.type.startsWith('image/') && !file.name.toLowerCase().endsWith('.svg')) {
      setUploadError('Upload a PNG, SVG, JPG, or WebP icon.');
      return;
    }
    if (file.size > 512 * 1024) {
      setUploadError('Icon must be under 512 KB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => handleUpdate({ pwaIconUrl: String(reader.result || '') });
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleDownloadManifest = () => {
    const json = JSON.stringify(buildManifestJson(pwaConfig), null, 2);
    const blob = new Blob([json], { type: 'application/manifest+json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'manifest.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const chipBtn = (active: boolean): React.CSSProperties => ({
    padding: '6px 6px',
    borderRadius: '6px',
    border: `1.5px solid ${active ? '#2563eb' : '#e2e8f0'}`,
    background: active ? '#eff6ff' : '#ffffff',
    color: active ? '#1d4ed8' : '#334155',
    fontSize: '11px',
    fontWeight: active ? 700 : 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  });

  const sectionCard: React.CSSProperties = {
    border: '1px solid #e2e8f0',
    borderRadius: '10px',
    padding: '13px',
    background: '#ffffff',
    display: 'flex',
    flexDirection: 'column',
    gap: '10px',
  };

  const sectionTitle: React.CSSProperties = {
    fontSize: '11px',
    fontWeight: 700,
    color: '#64748b',
    textTransform: 'uppercase',
    letterSpacing: '0.04em',
  };

  const subLabel: React.CSSProperties = {
    fontSize: '11.5px',
    fontWeight: 500,
    color: '#475569',
  };

  const brandPrimary = theme?.palette?.brand?.primary || '#2563eb';

  return (
    <aside className={`${styles.rightPanel} ${isHidden ? styles.rightPanelHidden : ''}`}>
      <div className={styles.panelHeader} style={{ padding: '14px 18px', gap: '12px', justifyContent: 'space-between' }}>
        <div className={styles.phLeft} style={{ gap: '8px', minWidth: 0, flexShrink: 1 }}>
          <button className={styles.iconBtn} onClick={closeRightSidebar} title="Close Panel" style={{ flexShrink: 0 }}>
            <ChevronRight size={18} className={styles.backIcon} />
          </button>
          <h3 className={styles.fw600} style={{ margin: 0, fontSize: '15px', whiteSpace: 'nowrap' }}>
            Web App (PWA)
          </h3>
        </div>
        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '11.5px', fontWeight: 600, color: appInstallBanner ? '#1d4ed8' : '#64748b' }}>
          <span>{appInstallBanner ? 'On' : 'Off'}</span>
          <input
            type="checkbox"
            checked={appInstallBanner}
            onChange={(e) => handleUpdate({ appInstallBanner: e.target.checked })}
            style={{ accentColor: '#2563eb', cursor: 'pointer' }}
          />
        </label>
      </div>

      {/* Pinned Edge-to-Edge Underline Tabs */}
      <div
        role="tablist"
        aria-label="Web App PWA tabs"
        style={{
          display: 'flex',
          alignItems: 'stretch',
          width: '100%',
          padding: '0 8px',
          backgroundColor: '#ffffff',
          borderBottom: '1px solid #e2e8f0',
          flexShrink: 0,
          boxSizing: 'border-box',
          zIndex: 10,
        }}
      >
        {([
          { id: 'banner', label: 'Banner' },
          { id: 'app', label: 'App Setup' },
          { id: 'mobile', label: 'Mobile Web' },
        ] as const).map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setActiveTab(tab.id)}
              style={{
                flex: 1,
                padding: '12px 6px 11px',
                fontSize: '12.5px',
                fontWeight: active ? 700 : 500,
                border: 'none',
                borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
                marginBottom: '-1px',
                backgroundColor: 'transparent',
                color: active ? '#0f172a' : '#64748b',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className={styles.propContent} style={{ padding: '16px', overflowY: 'auto', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {/* Live Install Banner Preview */}
        {activeTab !== 'mobile' && (
          <div style={sectionCard}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={sectionTitle}>Live Install Preview</span>
              <span
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  color: appInstallBanner ? '#15803d' : '#64748b',
                  backgroundColor: appInstallBanner ? '#dcfce7' : '#f1f5f9',
                  padding: '2px 7px',
                  borderRadius: '999px',
                }}
              >
                {appInstallBanner ? 'Active' : 'Off'}
              </span>
            </div>
            <div
              style={{
                borderRadius: '9px',
                background: '#f1f5f9',
                border: '1px solid #e2e8f0',
                padding: pwaConfig.style === 'bottom-sheet' ? '16px 0 0' : '12px 10px',
                overflow: 'hidden',
                opacity: appInstallBanner ? 1 : 0.45,
                transition: 'opacity 0.15s ease',
              }}
            >
              <PwaInstallBanner config={pwaConfig} mode="preview" />
            </div>
          </div>
        )}

        {activeTab === 'banner' && (
          <>
            {!appInstallBanner && (
              <div style={{ padding: '10px 12px', borderRadius: '8px', background: '#fffbeb', border: '1px solid #fde68a', fontSize: '12px', color: '#92400e', lineHeight: 1.45 }}>
                Install Banner is turned <strong>Off</strong> by default. Toggle it <strong>On</strong> in the header to prompt shoppers to install your store app.
              </div>
            )}

            {appInstallBanner && (
              <>
                <div style={sectionCard}>
                  <span style={sectionTitle}>Layout &amp; Copy</span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <span style={subLabel}>Banner Style</span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                      {[
                        { id: 'floating-card', label: 'Floating' },
                        { id: 'top-bar', label: 'Top Bar' },
                        { id: 'bottom-sheet', label: 'Sheet' },
                      ].map((st) => (
                        <button key={st.id} type="button" onClick={() => handleUpdate({ pwaBannerStyle: st.id })} style={chipBtn(pwaConfig.style === st.id)}>
                          {st.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  {pwaConfig.style === 'floating-card' && (
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                        <span style={subLabel}>Corner Radius</span>
                        <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{pwaConfig.radius}px</span>
                      </div>
                      <input type="range" min={0} max={24} value={pwaConfig.radius} onChange={(e) => handleUpdate({ pwaBannerRadius: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                    </div>
                  )}
                  <div>
                    <span style={{ ...subLabel, display: 'block', marginBottom: '3px' }}>Headline / App Name</span>
                    <input
                      type="text"
                      value={pwaConfig.appName}
                      onChange={(e) => handleUpdate({ pwaAppName: e.target.value })}
                      style={{ width: '100%', padding: '6px 8px', fontSize: '12px', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <span style={{ ...subLabel, display: 'block', marginBottom: '3px' }}>Subtitle</span>
                    <input
                      type="text"
                      value={pwaConfig.subtitle}
                      onChange={(e) => handleUpdate({ pwaSubtitle: e.target.value })}
                      style={{ width: '100%', padding: '6px 8px', fontSize: '12px', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div>
                    <span style={{ ...subLabel, display: 'block', marginBottom: '3px' }}>Button Text</span>
                    <input
                      type="text"
                      value={pwaConfig.ctaLabel}
                      onChange={(e) => handleUpdate({ pwaBannerCta: e.target.value })}
                      style={{ width: '100%', padding: '6px 8px', fontSize: '12px', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }}
                    />
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                    <span>Show Dismiss (&times;) Button</span>
                    <input type="checkbox" checked={pwaConfig.showDismiss} onChange={(e) => handleUpdate({ pwaShowDismiss: e.target.checked })} style={{ accentColor: '#2563eb' }} />
                  </label>
                </div>

                <div style={sectionCard}>
                  <span style={sectionTitle}>Colors</span>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={subLabel}>Brand Accent</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <ColorPickerPopover value={pwaConfig.themeColor} onChange={(v) => handleUpdate({ pwaThemeColor: v })} size="sm" allowInherit inheritValue={brandPrimary} />
                      <button type="button" onClick={() => handleUpdate({ pwaThemeColor: '' })} style={{ padding: '2px 6px', fontSize: '10px', borderRadius: '4px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer', color: '#64748b' }}>Theme</button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={subLabel}>Card Background</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <ColorPickerPopover value={pwaConfig.bgColor} onChange={(v) => handleUpdate({ pwaBgColor: v })} size="sm" />
                      {['#ffffff', '#0f172a'].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => handleUpdate({ pwaBgColor: preset })}
                          title={preset}
                          style={{
                            width: '18px',
                            height: '18px',
                            borderRadius: '4px',
                            backgroundColor: preset,
                            border: pwaConfig.bgColor === preset ? '2px solid #2563eb' : '1px solid #cbd5e1',
                            cursor: 'pointer',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div style={sectionCard}>
                  <span style={sectionTitle}>Prompt Timing &amp; Reach</span>
                  <div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                      <span style={subLabel}>Show Delay</span>
                      <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{pwaTriggerDelay}s</span>
                    </div>
                    <input type="range" min={0} max={15} value={pwaTriggerDelay} onChange={(e) => handleUpdate({ pwaTriggerDelay: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                    <span style={subLabel}>Frequency</span>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
                      {[
                        { id: 'always', label: 'Every Visit' },
                        { id: 'session', label: 'Per Session' },
                        { id: 'weekly', label: 'Weekly' },
                      ].map((f) => (
                        <button key={f.id} type="button" onClick={() => handleUpdate({ pwaFrequency: f.id })} style={chipBtn(pwaFrequency === f.id)}>
                          {f.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                    <span>Also Show on Tablet</span>
                    <input type="checkbox" checked={pwaConfig.showOnTablet} onChange={(e) => handleUpdate({ pwaShowOnTablet: e.target.checked })} style={{ accentColor: '#2563eb' }} />
                  </label>
                </div>
              </>
            )}
          </>
        )}

        {activeTab === 'app' && (
          <>
            <div style={sectionCard}>
              <span style={sectionTitle}>Home Screen Identity</span>
              <div>
                <span style={{ ...subLabel, display: 'block', marginBottom: '3px' }}>Short Icon Label (max 12 chars)</span>
                <input
                  type="text"
                  maxLength={12}
                  value={pwaConfig.shortName}
                  onChange={(e) => handleUpdate({ pwaShortName: e.target.value })}
                  style={{ width: '100%', padding: '6px 8px', fontSize: '12px', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                <span style={subLabel}>App Icon (512&times;512 recommended)</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <input ref={iconFileRef} type="file" accept=".svg,image/*" onChange={handleIconUpload} style={{ display: 'none' }} />
                  <button
                    type="button"
                    onClick={() => iconFileRef.current?.click()}
                    style={{
                      flex: 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                      padding: '7px 10px',
                      borderRadius: '7px',
                      border: '1px solid #2563eb',
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    <UploadCloud size={13} />
                    <span>Upload Icon</span>
                  </button>
                  {pwaConfig.iconUrl && (
                    <button
                      type="button"
                      onClick={() => handleUpdate({ pwaIconUrl: '' })}
                      aria-label="Remove app icon"
                      style={{
                        padding: '7px',
                        borderRadius: '7px',
                        border: '1px solid #fecaca',
                        backgroundColor: '#fef2f2',
                        color: '#dc2626',
                        cursor: 'pointer',
                        display: 'flex',
                      }}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
                <input
                  type="url"
                  value={pwaConfig.iconUrl}
                  onChange={(e) => handleUpdate({ pwaIconUrl: e.target.value })}
                  placeholder="Or paste image URL..."
                  style={{ width: '100%', padding: '6px 8px', fontSize: '11.5px', border: '1px solid #cbd5e1', borderRadius: '6px', boxSizing: 'border-box' }}
                />
                {uploadError && <span style={{ fontSize: '11px', color: '#dc2626' }}>{uploadError}</span>}
              </div>
            </div>

            <div style={sectionCard}>
              <span style={sectionTitle}>Manifest &amp; Capabilities</span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <span style={subLabel}>Display Mode</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
                  {[
                    { id: 'standalone', label: 'Standalone' },
                    { id: 'minimal-ui', label: 'Minimal UI' },
                    { id: 'fullscreen', label: 'Fullscreen' },
                  ].map((dm) => (
                    <button key={dm.id} type="button" onClick={() => handleUpdate({ pwaDisplayMode: dm.id })} style={chipBtn(pwaConfig.displayMode === dm.id)}>
                      {dm.label}
                    </button>
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                <span style={subLabel}>Orientation</span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '4px' }}>
                  {(['portrait', 'any', 'landscape'] as const).map((ori) => (
                    <button key={ori} type="button" onClick={() => handleUpdate({ pwaOrientation: ori })} style={{ ...chipBtn(pwaConfig.orientation === ori), textTransform: 'capitalize' }}>
                      {ori}
                    </button>
                  ))}
                </div>
              </div>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                <span>Offline Caching Support</span>
                <input type="checkbox" checked={pwaConfig.offlineSupport} onChange={(e) => handleUpdate({ pwaOfflineSupport: e.target.checked })} style={{ accentColor: '#2563eb' }} />
              </label>
              <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
                <span>iOS &ldquo;Add to Home Screen&rdquo; Hint</span>
                <input type="checkbox" checked={pwaIosHint} onChange={(e) => handleUpdate({ pwaIosHint: e.target.checked })} style={{ accentColor: '#2563eb' }} />
              </label>

              <div style={{ display: 'flex', gap: '6px', paddingTop: '4px' }}>
                <button
                  type="button"
                  onClick={() => setShowManifest((v) => !v)}
                  style={{ flex: 1, padding: '7px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#f8fafc', color: '#334155', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
                >
                  {showManifest ? 'Hide Manifest' : 'View Manifest'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadManifest}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', padding: '7px 10px', borderRadius: '6px', border: '1px solid #2563eb', background: '#eff6ff', color: '#1d4ed8', fontSize: '11.5px', fontWeight: 600, cursor: 'pointer' }}
                >
                  <Download size={12} />
                  <span>manifest.json</span>
                </button>
              </div>
              {showManifest && (
                <pre
                  style={{
                    margin: 0,
                    padding: '9px',
                    borderRadius: '7px',
                    backgroundColor: '#f1f5f9',
                    border: '1px solid #e2e8f0',
                    fontSize: '10px',
                    lineHeight: 1.45,
                    color: '#0f172a',
                    overflowX: 'auto',
                    maxHeight: '160px',
                  }}
                >
                  {JSON.stringify(buildManifestJson(pwaConfig), null, 2)}
                </pre>
              )}
            </div>
          </>
        )}

        {activeTab === 'mobile' && (
          <div style={sectionCard}>
            <span style={sectionTitle}>Mobile Storefront</span>
            <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '12px', color: '#334155' }}>
              <div>
                <div style={{ fontWeight: 600, color: '#0f172a' }}>Sticky Mobile Buy Bar</div>
                <div style={{ fontSize: '10.5px', color: '#64748b' }}>Quick-buy bar on mobile product pages</div>
              </div>
              <input type="checkbox" checked={mobileStickyBuy} onChange={(e) => handleUpdate({ mobileStickyBuy: e.target.checked })} style={{ accentColor: '#2563eb', flexShrink: 0 }} />
            </label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <span style={subLabel}>Mobile Search Style</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                {[
                  { id: 'expandable', label: 'Icon' },
                  { id: 'fixed-bar', label: 'Bar' },
                  { id: 'modal', label: 'Overlay' },
                ].map((s) => (
                  <button key={s.id} type="button" onClick={() => handleUpdate({ mobileSearchMode: s.id })} style={chipBtn(mobileSearchMode === s.id)}>
                    {s.label}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <span style={{ ...subLabel, display: 'block', marginBottom: '4px' }}>Mobile Cart Action</span>
              <select
                value={mobileCartBehavior}
                onChange={(e) => handleUpdate({ mobileCartBehavior: e.target.value })}
                style={{ width: '100%', padding: '6px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '11.5px', background: '#fff' }}
              >
                <option value="drawer">Slide-Over Cart Drawer</option>
                <option value="page">Redirect to /cart Page</option>
                <option value="popup">Toast Notification Pop-up</option>
              </select>
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                <span style={subLabel}>Mobile Font Scale</span>
                <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{mobileFontScale}%</span>
              </div>
              <input type="range" min={85} max={120} value={mobileFontScale} onChange={(e) => handleUpdate({ mobileFontScale: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
            </div>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                <span style={subLabel}>Section Gap Spacing</span>
                <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#2563eb' }}>{mobileSectionSpacing}px</span>
              </div>
              <input type="range" min={8} max={48} value={mobileSectionSpacing} onChange={(e) => handleUpdate({ mobileSectionSpacing: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2563eb' }} />
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};


// ─────────────────────────────────────────────────────────────
// 5. MOBILE APP SHELL SIDEBAR PANEL
// ─────────────────────────────────────────────────────────────
export const MobileAppSidebarPanel: React.FC<DesignRightPanelProps> = ({ isHidden = false }) => {
  const { settings, updateSettings } = useSiteStore();
  const { closeRightSidebar } = useLandingEditorStore();

  const iosSafeArea = settings.iosSafeArea !== false;
  const appSplashScreen = settings.appSplashScreen || false;
  const splashBg = settings.splashBg || '#0f172a';
  const splashDuration = settings.splashDuration || '2.0s';
  const statusBarMode = settings.statusBarMode || 'auto';
  const pullToRefresh = settings.pullToRefresh !== false;

  const handleUpdate = (updates: Record<string, any>) => {
    updateSettings(updates);
  };

  return (
    <aside className={`${styles.rightPanel} ${isHidden ? styles.rightPanelHidden : ''}`}>
      <div className={styles.panelHeader} style={{ padding: '14px 18px', gap: '14px' }}>
        <div className={styles.phLeft} style={{ gap: '8px', minWidth: 0, flexShrink: 1 }}>
          <button className={styles.iconBtn} onClick={closeRightSidebar} title="Close Panel" style={{ flexShrink: 0 }}>
            <ChevronRight size={18} className={styles.backIcon} />
          </button>
          <h3 className={styles.fw600} style={{ margin: 0, fontSize: '15px', whiteSpace: 'nowrap' }}>
            Mobile App Shell
          </h3>
        </div>
      </div>

      <div className={styles.propContent} style={{ padding: '16px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '16px' }}>
        {/* Native Safe Area Insets */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a', display: 'block' }}>iOS Safe Area Insets</span>
            <span style={{ fontSize: '10.5px', color: '#64748b' }}>Dynamic notch and home indicator padding</span>
          </div>
          <input
            type="checkbox"
            checked={iosSafeArea}
            onChange={(e) => handleUpdate({ iosSafeArea: e.target.checked })}
            style={{ width: '16px', height: '16px', cursor: 'pointer' }}
          />
        </div>

        {/* Status Bar Appearance */}
        <div>
          <label style={{ fontSize: '11.5px', fontWeight: 700, color: '#334155', display: 'block', marginBottom: '6px' }}>
            Status Bar Appearance
          </label>
          <div style={{ display: 'flex', gap: '6px' }}>
            {[
              { id: 'auto', label: 'Auto (Adaptive)' },
              { id: 'light', label: 'Light Content' },
              { id: 'dark', label: 'Dark Content' },
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => handleUpdate({ statusBarMode: m.id })}
                style={{
                  flex: 1,
                  padding: '7px 4px',
                  borderRadius: '6px',
                  border: `1.5px solid ${statusBarMode === m.id ? '#2563eb' : '#e2e8f0'}`,
                  background: statusBarMode === m.id ? '#eff6ff' : '#ffffff',
                  color: statusBarMode === m.id ? '#1d4ed8' : '#475569',
                  fontSize: '11px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        {/* Pull to Refresh */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
          <div>
            <span style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a', display: 'block' }}>Pull to Refresh</span>
            <span style={{ fontSize: '10.5px', color: '#64748b' }}>Native downward swipe to reload catalog items</span>
          </div>
          <input
            type="checkbox"
            checked={pullToRefresh}
            onChange={(e) => handleUpdate({ pullToRefresh: e.target.checked })}
            style={{ width: '16px', height: '16px', cursor: 'pointer' }}
          />
        </div>

        {/* App Splash Screen */}
        <div style={{ borderTop: '1px solid #e2e8f0', paddingTop: '14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div>
              <span style={{ fontSize: '12px', fontWeight: 600, color: '#0f172a', display: 'block' }}>App Launch Splash Screen</span>
              <span style={{ fontSize: '10.5px', color: '#64748b' }}>Show monogram splash when app opens</span>
            </div>
            <input
              type="checkbox"
              checked={appSplashScreen}
              onChange={(e) => handleUpdate({ appSplashScreen: e.target.checked })}
              style={{ width: '16px', height: '16px', cursor: 'pointer' }}
            />
          </div>

          {appSplashScreen && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', padding: '10px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
              <div>
                <label style={{ fontSize: '11px', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '4px' }}>Splash Background</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ColorPickerPopover
                    value={splashBg}
                    onChange={(val) => handleUpdate({ splashBg: val })}
                    size="sm"
                  />
                  <span style={{ fontSize: '11.5px', color: '#475569', fontFamily: 'monospace' }}>{splashBg}</span>
                </div>
              </div>

              <div>
                <label style={{ fontSize: '11px', fontWeight: 600, color: '#475569', display: 'block', marginBottom: '4px' }}>Duration</label>
                <div style={{ display: 'flex', gap: '6px' }}>
                  {['1.5s', '2.0s', '3.0s'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => handleUpdate({ splashDuration: d })}
                      style={{
                        flex: 1,
                        padding: '5px',
                        borderRadius: '5px',
                        border: `1.5px solid ${splashDuration === d ? '#2563eb' : '#e2e8f0'}`,
                        background: splashDuration === d ? '#eff6ff' : '#ffffff',
                        color: splashDuration === d ? '#1d4ed8' : '#475569',
                        fontSize: '11px',
                        fontWeight: 600,
                        cursor: 'pointer',
                      }}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};

// Aliases for compatibility
export const MobileExperienceSidebarPanel = MobileNavSidebarPanel;
export const MobileWebSidebarPanel = MobilePwaSidebarPanel;
