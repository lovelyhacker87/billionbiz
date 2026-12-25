// ============================================================
// EFFECTS & MOTION DESIGN PANEL
// Pinned edge-to-edge underline tabs: Surfaces | Motion
// Live surface depth + hover preview card, glassmorphism controls,
// media hover treatments, live scroll reveal replay sandbox,
// transition easing curves, and reduced-motion accessibility.
// ============================================================

import React, { useMemo, useState } from 'react';
import { Play, Sparkles, ShieldCheck } from 'lucide-react';
import { useSiteStore } from '../../../../store/siteStore';
import type { ThemeEffects } from '../themePresets';
import { ColorPickerPopover } from '../../ui/ColorPickerPopover';

export type EffectsTabId = 'surfaces' | 'motion';

export const SHADOW_PRESET_MAP: Record<NonNullable<ThemeEffects['shadowPreset']>, { label: string; css: string }> = {
  none: { label: 'None', css: 'none' },
  sm: { label: 'Soft', css: '0 1px 3px 0 rgba(15, 23, 42, 0.08), 0 1px 2px -1px rgba(15, 23, 42, 0.06)' },
  md: { label: 'Medium', css: '0 6px 14px -3px rgba(15, 23, 42, 0.12), 0 2px 6px -2px rgba(15, 23, 42, 0.07)' },
  lg: { label: 'Large', css: '0 14px 28px -6px rgba(15, 23, 42, 0.16), 0 6px 12px -4px rgba(15, 23, 42, 0.08)' },
  xl: { label: 'Elevated', css: '0 24px 44px -10px rgba(15, 23, 42, 0.22), 0 10px 18px -6px rgba(15, 23, 42, 0.1)' },
  pop: { label: 'Hard Pop', css: '5px 5px 0px rgba(15, 23, 42, 0.85)' },
};

export const EASING_PRESET_MAP: Record<NonNullable<ThemeEffects['easingPreset']>, { label: string; desc: string; bezier: string }> = {
  smooth: { label: 'Smooth', desc: 'Balanced deceleration', bezier: 'cubic-bezier(0.16, 1, 0.3, 1)' },
  snappy: { label: 'Snappy', desc: 'Quick, crisp feel', bezier: 'cubic-bezier(0.25, 0.8, 0.25, 1)' },
  'ease-out': { label: 'Ease Out', desc: 'Gentle landing', bezier: 'cubic-bezier(0, 0, 0.2, 1)' },
  spring: { label: 'Spring', desc: 'Subtle playful overshoot', bezier: 'cubic-bezier(0.34, 1.4, 0.64, 1)' },
};

export const SPEED_DURATION_MS: Record<ThemeEffects['animationSpeed'], number> = {
  fast: 150,
  normal: 220,
  slow: 380,
};

export function inferShadowPreset(shadow?: string): NonNullable<ThemeEffects['shadowPreset']> {
  if (!shadow || shadow === 'none') return 'none';
  const s = shadow.toLowerCase();
  if (s.includes('5px 5px 0')) return 'pop';
  if (s.includes('24px') || s.includes('20px')) return 'xl';
  if (s.includes('14px') || s.includes('10px')) return 'lg';
  if (s.includes('6px') || s.includes('4px')) return 'md';
  return 'sm';
}

export function buildScaledShadowCss(
  preset: NonNullable<ThemeEffects['shadowPreset']>,
  intensity = 100
): string {
  if (preset === 'none' || intensity <= 0) return 'none';
  const alphaScale = Math.max(0.1, Math.min(1.5, intensity / 100));
  const round = (n: number) => Math.max(0, Math.min(1, Number(n.toFixed(2))));
  switch (preset) {
    case 'sm':
      return `0 1px 3px 0 rgba(15, 23, 42, ${round(0.08 * alphaScale)}), 0 1px 2px -1px rgba(15, 23, 42, ${round(0.06 * alphaScale)})`;
    case 'md':
      return `0 6px 14px -3px rgba(15, 23, 42, ${round(0.12 * alphaScale)}), 0 2px 6px -2px rgba(15, 23, 42, ${round(0.07 * alphaScale)})`;
    case 'lg':
      return `0 14px 28px -6px rgba(15, 23, 42, ${round(0.16 * alphaScale)}), 0 6px 12px -4px rgba(15, 23, 42, ${round(0.08 * alphaScale)})`;
    case 'xl':
      return `0 24px 44px -10px rgba(15, 23, 42, ${round(0.22 * alphaScale)}), 0 10px 18px -6px rgba(15, 23, 42, ${round(0.1 * alphaScale)})`;
    case 'pop':
      return `5px 5px 0px rgba(15, 23, 42, ${round(0.88 * alphaScale)})`;
  }
}

export interface EffectsTabsBarProps {
  activeTab: EffectsTabId;
  onChange: (tab: EffectsTabId) => void;
}

/** Shared edge-to-edge underline tab bar mounted above the right-rail scroll area */
export const EffectsTabsBar: React.FC<EffectsTabsBarProps> = ({ activeTab, onChange }) => {
  const tabs: Array<{ id: EffectsTabId; label: string }> = [
    { id: 'surfaces', label: 'Surfaces' },
    { id: 'motion', label: 'Motion' },
  ];

  return (
    <div
      role="tablist"
      aria-label="Effects and motion tabs"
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
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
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
              transition: 'color 0.14s ease, border-color 0.14s ease',
            }}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
};

export interface EffectsPanelProps {
  activeTab?: EffectsTabId;
  onTabChange?: (tab: EffectsTabId) => void;
  hideTabs?: boolean;
}

function parseRadiusPx(val?: string, fallback = 8): number {
  if (!val) return fallback;
  const n = parseInt(String(val), 10);
  return Number.isFinite(n) ? Math.max(0, n) : fallback;
}

export const EffectsPanel: React.FC<EffectsPanelProps> = ({
  activeTab: controlledTab,
  onTabChange,
  hideTabs = false,
}) => {
  const { theme, updateTheme } = useSiteStore();
  const [internalTab, setInternalTab] = useState<EffectsTabId>('surfaces');
  const [simulateHover, setSimulateHover] = useState(false);
  const [replayKey, setReplayKey] = useState(0);

  const activeTab = controlledTab ?? internalTab;
  const setTab = (tab: EffectsTabId) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  const e = theme.effects;
  const p = theme.palette;

  const shadowPreset = e.shadowPreset ?? inferShadowPreset(e.shadow);
  const shadowIntensity = e.shadowIntensity ?? 100;
  const surfaceStyle = e.surfaceStyle ?? (theme.ui?.glassmorphism ? 'glass' : shadowPreset === 'none' ? 'bordered' : 'elevated');
  const cardBorderWidth = e.cardBorderWidth ?? (surfaceStyle === 'bordered' ? 1 : surfaceStyle === 'glass' ? 1 : 0);
  const cardBorderStyle = e.cardBorderStyle ?? (cardBorderWidth > 0 ? 'solid' : 'none');
  const cardBorderColor = e.cardBorderColor || '';
  const glassBlur = e.glassBlur ?? 14;
  const glassOpacity = e.glassOpacity ?? 78;
  const mediaRadius = e.mediaRadius ?? e.borderRadius ?? '12px';
  const badgeRadius = e.badgeRadius ?? '9999px';
  const imageHoverEffect = e.imageHoverEffect ?? 'zoom';
  const imageOverlayOpacity = e.imageOverlayOpacity ?? 0;

  const scrollRevealEnabled = theme.animation?.enableScrollReveal !== false && (e.scrollRevealStyle ?? 'slide-up') !== 'none';
  const scrollRevealStyle = e.scrollRevealStyle ?? (theme.animation?.enableScrollReveal === false ? 'none' : 'slide-up');
  const scrollRevealDuration = e.scrollRevealDuration ?? 520;
  const scrollRevealDistance = e.scrollRevealDistance ?? 22;
  const scrollRevealStagger = e.scrollRevealStagger ?? 70;
  const easingPreset = e.easingPreset ?? 'smooth';
  const animSpeed = e.animationSpeed ?? 'normal';
  const respectReducedMotion = e.respectReducedMotion !== false;

  const computedShadow = useMemo(
    () => buildScaledShadowCss(shadowPreset, shadowIntensity),
    [shadowPreset, shadowIntensity]
  );
  const computedDurationMs = SPEED_DURATION_MS[animSpeed] ?? 220;
  const computedBezier = EASING_PRESET_MAP[easingPreset]?.bezier || EASING_PRESET_MAP.smooth.bezier;
  const computedTransition = `all ${computedDurationMs}ms ${computedBezier}`;

  const updateEffects = (
    updates: Partial<ThemeEffects>,
    extra?: { cardRadius?: number; enableScrollReveal?: boolean; glassmorphism?: boolean }
  ) => {
    const nextEffects: ThemeEffects = {
      ...e,
      ...updates,
    };
    const nextShadowPreset = nextEffects.shadowPreset ?? inferShadowPreset(nextEffects.shadow);
    const nextIntensity = nextEffects.shadowIntensity ?? 100;
    const nextShadow =
      updates.shadow !== undefined
        ? updates.shadow
        : updates.shadowPreset !== undefined || updates.shadowIntensity !== undefined
          ? buildScaledShadowCss(nextShadowPreset, nextIntensity)
          : nextEffects.shadow;

    const nextSpeed = nextEffects.animationSpeed ?? 'normal';
    const nextEasing = nextEffects.easingPreset ?? 'smooth';
    const nextTransition =
      updates.transition !== undefined
        ? updates.transition
        : updates.animationSpeed !== undefined || updates.easingPreset !== undefined
          ? `all ${SPEED_DURATION_MS[nextSpeed] ?? 220}ms ${EASING_PRESET_MAP[nextEasing]?.bezier || EASING_PRESET_MAP.smooth.bezier}`
          : nextEffects.transition;

    nextEffects.shadow = nextShadow;
    nextEffects.transition = nextTransition;

    updateTheme({
      effects: nextEffects,
      ui: {
        ...theme.ui,
        borderRadius: nextEffects.borderRadius,
        shadow: nextShadow,
        buttonHover: nextEffects.hoverBehavior === 'border' ? 'lift' : nextEffects.hoverBehavior,
        glassmorphism:
          extra?.glassmorphism !== undefined
            ? extra.glassmorphism
            : (nextEffects.surfaceStyle ?? surfaceStyle) === 'glass',
      },
      ...(extra?.cardRadius !== undefined
        ? { layout: { ...theme.layout, cardRadius: extra.cardRadius } }
        : {}),
      ...(extra?.enableScrollReveal !== undefined
        ? { animation: { enableScrollReveal: extra.enableScrollReveal } }
        : {}),
    });
  };

  const applySurfaceStyle = (style: NonNullable<ThemeEffects['surfaceStyle']>) => {
    if (style === 'solid') {
      updateEffects(
        { surfaceStyle: 'solid', shadowPreset: 'none', cardBorderWidth: 0, cardBorderStyle: 'none' },
        { glassmorphism: false }
      );
    } else if (style === 'bordered') {
      updateEffects(
        { surfaceStyle: 'bordered', shadowPreset: 'none', cardBorderWidth: 1, cardBorderStyle: 'solid' },
        { glassmorphism: false }
      );
    } else if (style === 'elevated') {
      updateEffects(
        { surfaceStyle: 'elevated', shadowPreset: 'md', shadowIntensity: 100, cardBorderWidth: 0, cardBorderStyle: 'none' },
        { glassmorphism: false }
      );
    } else {
      updateEffects(
        { surfaceStyle: 'glass', shadowPreset: 'md', shadowIntensity: 70, cardBorderWidth: 1, cardBorderStyle: 'solid', glassBlur: glassBlur || 14, glassOpacity: glassOpacity || 78 },
        { glassmorphism: true }
      );
    }
  };

  const previewCardHoverTransform = (() => {
    if (!simulateHover) return 'none';
    if (e.hoverBehavior === 'lift') return 'translateY(-4px)';
    if (e.hoverBehavior === 'scale') return 'scale(1.03)';
    return 'none';
  })();

  const previewCardHoverShadow = (() => {
    if (!simulateHover) return computedShadow;
    if (e.hoverBehavior === 'glow') return `0 0 0 3px color-mix(in srgb, ${p.brand.primary} 28%, transparent), ${computedShadow === 'none' ? '0 8px 20px rgba(15,23,42,0.12)' : computedShadow}`;
    if (e.hoverBehavior === 'lift') return '0 18px 32px -8px rgba(15, 23, 42, 0.22)';
    return computedShadow;
  })();

  const previewCardBorder = (() => {
    const bw = cardBorderStyle === 'none' ? 0 : cardBorderWidth;
    if (simulateHover && e.hoverBehavior === 'border') {
      return `${Math.max(1, bw)}px solid ${p.brand.primary}`;
    }
    if (bw <= 0) return '1px solid transparent';
    return `${bw}px ${cardBorderStyle} ${cardBorderColor || p.border.border}`;
  })();

  const previewImgTransform = (() => {
    if (!simulateHover) return 'none';
    if (imageHoverEffect === 'zoom') return 'scale(1.08)';
    if (imageHoverEffect === 'lift') return 'translateY(-4px)';
    return 'none';
  })();

  const cardRadiusPx = parseRadiusPx(e.borderRadius, 12);
  const mediaRadiusPx = parseRadiusPx(mediaRadius, 10);
  const badgeRadiusPx = parseRadiusPx(badgeRadius, 999);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {!hideTabs && <EffectsTabsBar activeTab={activeTab} onChange={setTab} />}

      {activeTab === 'surfaces' ? (
        <>
          {/* Live Interactive Surface Preview */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={sectionHeadingStyle}>Live Surface Preview</span>
              <button
                type="button"
                onClick={() => setSimulateHover((v) => !v)}
                style={{
                  border: simulateHover ? '1px solid #2563eb' : '1px solid #cbd5e1',
                  backgroundColor: simulateHover ? '#eff6ff' : '#ffffff',
                  color: simulateHover ? '#1d4ed8' : '#475569',
                  borderRadius: '999px',
                  padding: '2px 9px',
                  fontSize: '10.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                {simulateHover ? 'Hover: On' : 'Simulate Hover'}
              </button>
            </div>
            <div
              style={{
                padding: '16px',
                borderRadius: '10px',
                background:
                  surfaceStyle === 'glass'
                    ? `linear-gradient(135deg, ${p.brand.primary}22 0%, ${p.brand.accent}28 50%, #e2e8f0 100%)`
                    : '#f1f5f9',
                backgroundImage:
                  surfaceStyle === 'glass'
                    ? `radial-gradient(circle at 20% 20%, ${p.brand.primary}44 0%, transparent 45%), radial-gradient(circle at 82% 75%, ${p.brand.accent}44 0%, transparent 48%), linear-gradient(135deg, #e2e8f0 0%, #f8fafc 100%)`
                    : undefined,
                display: 'flex',
                justifyContent: 'center',
              }}
            >
              <div
                style={{
                  width: '100%',
                  maxWidth: '210px',
                  padding: '10px',
                  borderRadius: `${Math.min(28, cardRadiusPx)}px`,
                  backgroundColor:
                    surfaceStyle === 'glass'
                      ? `rgba(255, 255, 255, ${glassOpacity / 100})`
                      : p.background.surface || '#ffffff',
                  backdropFilter: surfaceStyle === 'glass' ? `blur(${glassBlur}px)` : undefined,
                  WebkitBackdropFilter: surfaceStyle === 'glass' ? `blur(${glassBlur}px)` : undefined,
                  border: previewCardBorder,
                  boxShadow: previewCardHoverShadow,
                  transform: previewCardHoverTransform,
                  transition: computedTransition,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '8px',
                }}
              >
                <div
                  style={{
                    position: 'relative',
                    aspectRatio: '16 / 10',
                    overflow: 'hidden',
                    borderRadius: `${Math.min(24, mediaRadiusPx)}px`,
                    background: `linear-gradient(135deg, ${p.brand.primary}18 0%, ${p.brand.secondary}26 100%)`,
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: '100%',
                      background: `radial-gradient(circle at 30% 35%, #ffffff 0%, transparent 42%), linear-gradient(125deg, ${p.brand.primary}40, ${p.brand.accent}55)`,
                      transform: previewImgTransform,
                      filter: simulateHover && imageHoverEffect === 'brighten' ? 'brightness(1.12)' : 'none',
                      transition: computedTransition,
                    }}
                  />
                  {simulateHover && imageOverlayOpacity > 0 && (
                    <div
                      style={{
                        position: 'absolute',
                        inset: 0,
                        backgroundColor: `rgba(15, 23, 42, ${imageOverlayOpacity / 100})`,
                        transition: computedTransition,
                      }}
                    />
                  )}
                  <span
                    style={{
                      position: 'absolute',
                      top: '7px',
                      left: '7px',
                      padding: '2px 7px',
                      borderRadius: `${Math.min(999, badgeRadiusPx)}px`,
                      backgroundColor: p.brand.primary,
                      color: p.text.inverse || '#ffffff',
                      fontSize: '9.5px',
                      fontWeight: 700,
                      letterSpacing: '0.03em',
                    }}
                  >
                    NEW
                  </span>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: p.text.heading }}>Ceramic Vase</span>
                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: p.brand.primary }}>$89</span>
                </div>
              </div>
            </div>
          </div>

          {/* Surface Style & Elevation */}
          <div style={cardStyle}>
            <span style={sectionHeadingStyle}>Surface Style</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
              {([
                { id: 'solid', label: 'Solid' },
                { id: 'bordered', label: 'Border' },
                { id: 'elevated', label: 'Shadow' },
                { id: 'glass', label: 'Glass' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applySurfaceStyle(opt.id)}
                  style={chipStyle(surfaceStyle === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {surfaceStyle === 'glass' && (
              <div
                style={{
                  marginTop: '4px',
                  padding: '10px',
                  borderRadius: '8px',
                  backgroundColor: '#f8fafc',
                  border: '1px solid #e2e8f0',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 700, color: '#2563eb' }}>
                  <Sparkles size={12} />
                  <span>Frosted Glass Settings</span>
                </div>
                <RangeRow
                  label="Backdrop Blur"
                  value={glassBlur}
                  min={0}
                  max={24}
                  unit="px"
                  onChange={(v) => updateEffects({ glassBlur: v })}
                />
                <RangeRow
                  label="Surface Opacity"
                  value={glassOpacity}
                  min={25}
                  max={98}
                  unit="%"
                  onChange={(v) => updateEffects({ glassOpacity: v })}
                />
              </div>
            )}

            <span style={{ ...sectionHeadingStyle, marginTop: '4px' }}>Shadow Depth</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
              {(Object.keys(SHADOW_PRESET_MAP) as Array<NonNullable<ThemeEffects['shadowPreset']>>).map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => updateEffects({ shadowPreset: key })}
                  style={chipStyle(shadowPreset === key)}
                >
                  {SHADOW_PRESET_MAP[key].label}
                </button>
              ))}
            </div>
            {shadowPreset !== 'none' && (
              <RangeRow
                label="Shadow Intensity"
                value={shadowIntensity}
                min={20}
                max={150}
                step={5}
                unit="%"
                onChange={(v) => updateEffects({ shadowIntensity: v })}
              />
            )}
          </div>

          {/* Corner Radius System */}
          <div style={cardStyle}>
            <span style={sectionHeadingStyle}>Corner Radius</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
              {[
                { label: 'Sharp', val: '0px', num: 0 },
                { label: 'Subtle', val: '4px', num: 4 },
                { label: 'Rounded', val: '8px', num: 8 },
                { label: 'Smooth', val: '12px', num: 12 },
                { label: 'Soft', val: '20px', num: 20 },
                { label: 'Pill', val: '9999px', num: 28 },
              ].map((opt) => (
                <button
                  key={opt.val}
                  type="button"
                  onClick={() => updateEffects({ borderRadius: opt.val, mediaRadius: opt.val === '9999px' ? '24px' : opt.val }, { cardRadius: opt.num })}
                  style={chipStyle(e.borderRadius === opt.val)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <RangeRow
              label="Card Radius"
              value={Math.min(32, cardRadiusPx)}
              min={0}
              max={32}
              unit="px"
              onChange={(v) => updateEffects({ borderRadius: `${v}px` }, { cardRadius: Math.min(28, v) })}
            />
            <RangeRow
              label="Media / Image Radius"
              value={Math.min(32, mediaRadiusPx)}
              min={0}
              max={32}
              unit="px"
              onChange={(v) => updateEffects({ mediaRadius: `${v}px` })}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <span style={{ fontSize: '12px', color: '#334155', fontWeight: 500 }}>Badge Radius</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                {[
                  { label: 'Square', val: '2px' },
                  { label: 'Rounded', val: '6px' },
                  { label: 'Pill', val: '9999px' },
                ].map((opt) => (
                  <button
                    key={opt.val}
                    type="button"
                    onClick={() => updateEffects({ badgeRadius: opt.val })}
                    style={chipStyle(badgeRadius === opt.val)}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Card Borders */}
          <div style={cardStyle}>
            <span style={sectionHeadingStyle}>Card Borders</span>
            <Segmented
              label="Border Style"
              value={cardBorderStyle}
              options={[
                { label: 'None', value: 'none' },
                { label: 'Solid', value: 'solid' },
                { label: 'Dashed', value: 'dashed' },
              ]}
              onChange={(v) =>
                updateEffects({
                  cardBorderStyle: v as 'none' | 'solid' | 'dashed',
                  cardBorderWidth: v === 'none' ? 0 : Math.max(1, cardBorderWidth),
                })
              }
            />
            {cardBorderStyle !== 'none' && (
              <>
                <RangeRow
                  label="Border Width"
                  value={cardBorderWidth}
                  min={1}
                  max={4}
                  unit="px"
                  onChange={(v) => updateEffects({ cardBorderWidth: v })}
                />
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ColorPickerPopover
                      value={cardBorderColor || p.border.border}
                      onChange={(v) => updateEffects({ cardBorderColor: v })}
                      size="sm"
                      allowInherit
                      inheritValue=""
                    />
                    <span style={{ fontSize: '12px', color: '#334155' }}>Border Color</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => updateEffects({ cardBorderColor: '' })}
                    style={{
                      border: '1px solid #e2e8f0',
                      background: '#f8fafc',
                      color: '#64748b',
                      borderRadius: '5px',
                      padding: '3px 7px',
                      fontSize: '10.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    {cardBorderColor ? 'Auto' : 'Theme'}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Media & Image Hover Effects */}
          <div style={cardStyle}>
            <span style={sectionHeadingStyle}>Media Hover Effects</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
              {([
                { id: 'none', label: 'None' },
                { id: 'zoom', label: 'Zoom' },
                { id: 'brighten', label: 'Bright' },
                { id: 'lift', label: 'Lift' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateEffects({ imageHoverEffect: opt.id })}
                  style={chipStyle(imageHoverEffect === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <RangeRow
              label="Hover Tint Overlay"
              value={imageOverlayOpacity}
              min={0}
              max={40}
              step={2}
              unit="%"
              onChange={(v) => updateEffects({ imageOverlayOpacity: v })}
            />
          </div>
        </>
      ) : (
        <>
          {/* Live Motion Replay Sandbox */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={sectionHeadingStyle}>Live Motion Preview</span>
              <button
                type="button"
                onClick={() => setReplayKey((k) => k + 1)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  border: '1px solid #2563eb',
                  backgroundColor: '#eff6ff',
                  color: '#1d4ed8',
                  borderRadius: '999px',
                  padding: '3px 9px',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                <Play size={10} fill="currentColor" />
                <span>Replay</span>
              </button>
            </div>
            <style>{`
              @keyframes bbPanelRevealFade { from { opacity: 0; } to { opacity: 1; } }
              @keyframes bbPanelRevealSlideUp { from { opacity: 0; transform: translateY(${scrollRevealDistance}px); } to { opacity: 1; transform: translateY(0); } }
              @keyframes bbPanelRevealZoom { from { opacity: 0; transform: scale(0.92); } to { opacity: 1; transform: scale(1); } }
              @keyframes bbPanelRevealBlur { from { opacity: 0; filter: blur(6px); transform: translateY(${Math.round(scrollRevealDistance * 0.5)}px); } to { opacity: 1; filter: blur(0); transform: translateY(0); } }
            `}</style>
            <div
              key={replayKey}
              style={{
                padding: '14px 12px',
                borderRadius: '9px',
                backgroundColor: '#f1f5f9',
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 1fr)',
                gap: '8px',
              }}
            >
              {[0, 1, 2].map((idx) => {
                const animName =
                  !scrollRevealEnabled || scrollRevealStyle === 'none'
                    ? 'none'
                    : scrollRevealStyle === 'fade'
                      ? 'bbPanelRevealFade'
                      : scrollRevealStyle === 'zoom'
                        ? 'bbPanelRevealZoom'
                        : scrollRevealStyle === 'blur-in'
                          ? 'bbPanelRevealBlur'
                          : 'bbPanelRevealSlideUp';
                return (
                  <div
                    key={idx}
                    style={{
                      height: '58px',
                      borderRadius: '8px',
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                      boxShadow: '0 2px 6px rgba(15,23,42,0.06)',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'center',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '6px',
                      animation:
                        animName === 'none'
                          ? 'none'
                          : `${animName} ${scrollRevealDuration}ms ${computedBezier} ${idx * scrollRevealStagger}ms both`,
                    }}
                  >
                    <div style={{ width: '24px', height: '24px', borderRadius: '6px', backgroundColor: `${p.brand.primary}22` }} />
                    <div style={{ width: '70%', height: '5px', borderRadius: '3px', backgroundColor: '#cbd5e1' }} />
                  </div>
                );
              })}
            </div>
          </div>

          {/* Scroll Reveal Animations */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={sectionHeadingStyle}>Scroll Reveal</span>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontSize: '12px', fontWeight: 600, color: '#334155' }}>
                <input
                  type="checkbox"
                  checked={scrollRevealEnabled}
                  onChange={(ev) => {
                    const enabled = ev.target.checked;
                    updateEffects(
                      { scrollRevealStyle: enabled ? (scrollRevealStyle === 'none' ? 'slide-up' : scrollRevealStyle) : 'none' },
                      { enableScrollReveal: enabled }
                    );
                    if (enabled) setReplayKey((k) => k + 1);
                  }}
                  style={{ accentColor: '#2563eb' }}
                />
                <span>{scrollRevealEnabled ? 'On' : 'Off'}</span>
              </label>
            </div>
            {scrollRevealEnabled && (
              <>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
                  {([
                    { id: 'fade', label: 'Fade' },
                    { id: 'slide-up', label: 'Slide Up' },
                    { id: 'zoom', label: 'Zoom' },
                    { id: 'blur-in', label: 'Blur In' },
                  ] as const).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        updateEffects({ scrollRevealStyle: opt.id }, { enableScrollReveal: true });
                        setReplayKey((k) => k + 1);
                      }}
                      style={chipStyle(scrollRevealStyle === opt.id)}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <RangeRow
                  label="Duration"
                  value={scrollRevealDuration}
                  min={200}
                  max={1000}
                  step={20}
                  unit="ms"
                  onChange={(v) => updateEffects({ scrollRevealDuration: v })}
                />
                {(scrollRevealStyle === 'slide-up' || scrollRevealStyle === 'blur-in') && (
                  <RangeRow
                    label="Travel Distance"
                    value={scrollRevealDistance}
                    min={8}
                    max={48}
                    step={2}
                    unit="px"
                    onChange={(v) => updateEffects({ scrollRevealDistance: v })}
                  />
                )}
                <RangeRow
                  label="Grid Stagger Delay"
                  value={scrollRevealStagger}
                  min={0}
                  max={160}
                  step={10}
                  unit="ms"
                  onChange={(v) => updateEffects({ scrollRevealStagger: v })}
                />
              </>
            )}
          </div>

          {/* Card & Element Hover Behavior */}
          <div style={cardStyle}>
            <span style={sectionHeadingStyle}>Card Hover Behavior</span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
              {([
                { id: 'lift', label: 'Lift' },
                { id: 'scale', label: 'Scale' },
                { id: 'glow', label: 'Glow' },
                { id: 'border', label: 'Border' },
                { id: 'none', label: 'Static' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateEffects({ hoverBehavior: opt.id })}
                  style={chipStyle(e.hoverBehavior === opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {/* Transition Speed & Easing */}
          <div style={cardStyle}>
            <span style={sectionHeadingStyle}>Transition Speed &amp; Curve</span>
            <Segmented
              label="Interaction Speed"
              value={animSpeed}
              options={[
                { label: 'Fast', value: 'fast' },
                { label: 'Normal', value: 'normal' },
                { label: 'Slow', value: 'slow' },
              ]}
              onChange={(v) => {
                updateEffects({ animationSpeed: v as ThemeEffects['animationSpeed'] });
                setReplayKey((k) => k + 1);
              }}
            />
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              {(Object.keys(EASING_PRESET_MAP) as Array<NonNullable<ThemeEffects['easingPreset']>>).map((key) => {
                const info = EASING_PRESET_MAP[key];
                const active = easingPreset === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => {
                      updateEffects({ easingPreset: key });
                      setReplayKey((k) => k + 1);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '8px 10px',
                      borderRadius: '7px',
                      border: active ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                      backgroundColor: active ? '#eff6ff' : '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ fontSize: '12px', fontWeight: 700, color: active ? '#1d4ed8' : '#0f172a' }}>{info.label}</div>
                    <div style={{ fontSize: '10.5px', color: '#64748b' }}>{info.desc}</div>
                  </button>
                );
              })}
            </div>
            <div
              style={{
                padding: '6px 9px',
                borderRadius: '6px',
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '10.5px',
                color: '#475569',
                overflowX: 'auto',
                whiteSpace: 'nowrap',
              }}
            >
              transition: {computedTransition}
            </div>
          </div>

          {/* Accessibility */}
          <div style={cardStyle}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px' }}>
                <ShieldCheck size={16} color="#2563eb" style={{ flexShrink: 0, marginTop: '1px' }} />
                <div>
                  <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>Respect Reduced Motion</div>
                  <div style={{ fontSize: '11px', color: '#64748b', lineHeight: 1.4 }}>
                    Automatically disables reveals and hover transforms for visitors with reduced-motion enabled.
                  </div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={respectReducedMotion}
                onChange={(ev) => updateEffects({ respectReducedMotion: ev.target.checked })}
                style={{ accentColor: '#2563eb', flexShrink: 0 }}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
};

// ─── Local UI Primitives ─────────────────────────────────────

const cardStyle: React.CSSProperties = {
  border: '1px solid #e2e8f0',
  borderRadius: '10px',
  padding: '13px',
  backgroundColor: '#ffffff',
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
};

const sectionHeadingStyle: React.CSSProperties = {
  fontSize: '11px',
  fontWeight: 700,
  color: '#64748b',
  textTransform: 'uppercase',
  letterSpacing: '0.04em',
};

const chipStyle = (active: boolean): React.CSSProperties => ({
  padding: '6px 4px',
  borderRadius: '6px',
  border: active ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
  backgroundColor: active ? '#eff6ff' : '#ffffff',
  color: active ? '#1d4ed8' : '#334155',
  fontSize: '11.5px',
  fontWeight: active ? 700 : 500,
  cursor: 'pointer',
});

const Segmented: React.FC<{
  label: string;
  value: string;
  options: Array<{ label: string; value: string }>;
  onChange: (val: string) => void;
}> = ({ label, value, options, onChange }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
    <span style={{ fontSize: '12px', color: '#334155', fontWeight: 500 }}>{label}</span>
    <div style={{ display: 'flex', gap: '3px', padding: '3px', borderRadius: '7px', backgroundColor: '#f1f5f9' }}>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            style={{
              flex: 1,
              border: 'none',
              borderRadius: '5px',
              padding: '5px 4px',
              fontSize: '11.5px',
              fontWeight: active ? 700 : 500,
              backgroundColor: active ? '#ffffff' : 'transparent',
              color: active ? '#2563eb' : '#64748b',
              boxShadow: active ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  </div>
);

const RangeRow: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (val: number) => void;
}> = ({ label, value, min, max, step = 1, unit = '', onChange }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
    <div style={{ display: 'flex', justifyContent: 'space-between' }}>
      <span style={{ fontSize: '12px', color: '#334155' }}>{label}</span>
      <span style={{ fontSize: '12px', fontWeight: 600, color: '#2563eb' }}>{value}{unit}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      style={{ accentColor: '#2563eb' }}
    />
  </div>
);
