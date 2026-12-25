// ============================================================
// BUTTONS & INPUTS DESIGN PANEL
// Pinned edge-to-edge underline tabs: Primary | Secondary | Ghost | Inputs
// Visual border width/style/color sliders (no raw CSS string inputs),
// live hover & focus simulation, and full form input styling.
// ============================================================

import React, { useState } from 'react';
import { useSiteStore } from '../../../../store/siteStore';
import {
  buildButtonBgCss,
  resolveButtonVariantTokens,
  type ButtonHoverEffect,
  type ThemeButtons,
  type ThemeButtonVariantStyle,
  type ThemeInputsStyle,
} from '../themePresets';
import { ColorPickerPopover } from '../../ui/ColorPickerPopover';

export type ButtonsTabId = 'primary' | 'secondary' | 'ghost' | 'inputs';

export const DEFAULT_INPUT_STYLE: ThemeInputsStyle = {
  bg: '#ffffff',
  text: '#0f172a',
  placeholder: '#94a3b8',
  borderColor: '#cbd5e1',
  borderWidth: 1,
  borderStyle: 'all',
  borderRadius: 8,
  paddingX: 12,
  paddingY: 10,
  fontSize: 14,
  focusBorderColor: '#2563eb',
  focusRingColor: 'rgba(37, 99, 235, 0.2)',
  focusRingWidth: 3,
  shadow: 'none',
};

export interface ButtonsTabsBarProps {
  activeTab: ButtonsTabId;
  onChange: (tab: ButtonsTabId) => void;
}

/** Shared edge-to-edge underline tab bar mounted above the right-rail scroll area */
export const ButtonsTabsBar: React.FC<ButtonsTabsBarProps> = ({ activeTab, onChange }) => {
  const tabs: Array<{ id: ButtonsTabId; label: string }> = [
    { id: 'primary', label: 'Primary' },
    { id: 'secondary', label: 'Secondary' },
    { id: 'ghost', label: 'Ghost' },
    { id: 'inputs', label: 'Inputs' },
  ];

  return (
    <div
      role="tablist"
      aria-label="Buttons and inputs tabs"
      style={{
        display: 'flex',
        alignItems: 'stretch',
        justifyContent: 'space-between',
        width: '100%',
        padding: '0 8px',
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

function parseBorderCss(borderStr?: string): { width: number; style: 'solid' | 'dashed' | 'dotted' | 'none'; color: string } {
  if (!borderStr || borderStr === 'none') return { width: 0, style: 'none', color: 'transparent' };
  const m = borderStr.trim().match(/^(\d+(?:\.\d+)?)px\s+(solid|dashed|dotted)\s+(.+)$/i);
  if (!m) return { width: 1, style: 'solid', color: '#0f172a' };
  return {
    width: Math.max(0, Math.min(6, Math.round(Number(m[1])))),
    style: m[2].toLowerCase() as 'solid' | 'dashed' | 'dotted',
    color: m[3].trim(),
  };
}

function parseRadiusPx(radiusStr?: string): number {
  if (!radiusStr) return 8;
  const n = parseInt(radiusStr, 10);
  return Number.isFinite(n) ? Math.max(0, n) : 8;
}

export interface ButtonsPanelProps {
  activeTab?: ButtonsTabId;
  onTabChange?: (tab: ButtonsTabId) => void;
  hideTabs?: boolean;
}

export const ButtonsPanel: React.FC<ButtonsPanelProps> = ({
  activeTab: controlledTab,
  onTabChange,
  hideTabs = false,
}) => {
  const { theme, updateTheme } = useSiteStore();
  const buttons = theme.buttons;
  const [internalTab, setInternalTab] = useState<ButtonsTabId>('primary');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: ButtonsTabId) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  const [simulateHover, setSimulateHover] = useState(false);
  const [simulateFocus, setSimulateFocus] = useState(false);

  const brandPrimary = theme.palette?.brand?.primary || '#000000';
  const brandSecondary = theme.palette?.brand?.secondary || '#262626';
  const textInverse = theme.palette?.text?.inverse || '#ffffff';
  const textHeading = theme.palette?.text?.heading || '#000000';
  const bgSurface = theme.palette?.background?.surface || '#f4f4f5';
  const borderDefault = theme.palette?.border?.border || '#cbd5e1';

  const typoButton = theme.typography?.styles?.button;

  const resolveVariant = (key: 'primary' | 'secondary' | 'ghost') =>
    resolveButtonVariantTokens(key, buttons, theme.palette, typoButton);

  const primaryResolved = resolveVariant('primary');
  const secondaryResolved = resolveVariant('secondary');
  const ghostResolved = resolveVariant('ghost');
  const resolvedMap = {
    primary: primaryResolved,
    secondary: secondaryResolved,
    ghost: ghostResolved,
  } as const;

  const ghostDefaults: ThemeButtonVariantStyle = {
    surfaceMode: 'ghost',
    bg: 'transparent',
    text: brandPrimary,
    border: '1px solid transparent',
    borderRadius: '8px',
    fontWeight: 600,
    hoverBg: bgSurface,
    hoverText: textHeading,
    hoverBorder: 'transparent',
    hoverEffect: 'scale',
  };
  const ghost: ThemeButtonVariantStyle = { ...ghostDefaults, ...(buttons.ghost || {}) };
  const inputStyle: ThemeInputsStyle = { ...DEFAULT_INPUT_STYLE, ...(buttons.inputs || {}) };

  /** Strictly isolated update: editing Primary NEVER affects Secondary or Ghost (and vice versa). */
  const updateVariant = (
    variant: 'primary' | 'secondary' | 'ghost',
    updates: Partial<ThemeButtonVariantStyle>,
  ) => {
    const base = variant === 'ghost' ? ghost : buttons[variant];
    const nextVariant = { ...base, ...updates };
    const nextButtons: ThemeButtons = {
      ...buttons,
      [variant]: nextVariant,
      ...(variant === 'primary' && updates.surfaceMode ? { style: updates.surfaceMode } : {}),
    };
    updateTheme({ buttons: nextButtons });
  };

  /** Intentional 1-click copy from another variant (only when user explicitly chooses). */
  const copyStyleFrom = (from: 'primary' | 'secondary' | 'ghost', to: 'primary' | 'secondary' | 'ghost') => {
    if (from === to) return;
    const src = resolvedMap[from];
    const rawSrc = from === 'ghost' ? ghost : buttons[from];
    updateVariant(to, {
      ...rawSrc,
      surfaceMode: src.surfaceMode,
      bg: rawSrc.bg || src.baseBg,
      text: rawSrc.text || src.text,
      border: src.border,
      borderRadius: src.borderRadius,
      fontWeight: src.fontWeight,
      sizePreset: src.sizePreset,
      widthMode: src.widthMode,
      maxWidth: src.maxWidth,
      customWidth: src.customWidth,
      paddingX: src.paddingX,
      paddingY: src.paddingY,
      minHeight: src.minHeight,
      iconGap: src.iconGap,
      fontSize: src.fontSize,
      letterSpacing: src.letterSpacing,
      textTransform: src.textTransform,
      shadow: src.shadow,
      hoverEffect: src.hoverEffect,
      hoverOpacity: src.hoverOpacity,
      pressedScale: src.pressedScale,
      focusRingColor: src.focusRingColor,
    });
  };

  /** Intentional 1-click sync of Size, Corners & Spacing from active variant to all 3 variants. */
  const syncSizingToAll = (from: 'primary' | 'secondary' | 'ghost') => {
    const src = resolvedMap[from];
    const sharedPatch: Partial<ThemeButtonVariantStyle> = {
      borderRadius: src.borderRadius,
      sizePreset: src.sizePreset,
      widthMode: src.widthMode,
      maxWidth: src.maxWidth,
      customWidth: src.customWidth,
      paddingX: src.paddingX,
      paddingY: src.paddingY,
      minHeight: src.minHeight,
      iconGap: src.iconGap,
      fontSize: src.fontSize,
      fontWeight: src.fontWeight,
      letterSpacing: src.letterSpacing,
      textTransform: src.textTransform,
      shadow: src.shadow,
    };
    updateTheme({
      buttons: {
        ...buttons,
        primary: { ...buttons.primary, ...sharedPatch },
        secondary: { ...buttons.secondary, ...sharedPatch },
        ghost: { ...ghost, ...sharedPatch },
      },
    });
  };

  const updateInputs = (updates: Partial<ThemeInputsStyle>) => {
    updateTheme({
      buttons: {
        ...buttons,
        inputs: { ...inputStyle, ...updates },
      },
      ...(updates.borderRadius !== undefined
        ? { layout: { ...theme.layout, inputRadius: updates.borderRadius } }
        : {}),
    });
  };

  const applySizePreset = (
    variant: 'primary' | 'secondary' | 'ghost',
    preset: 'compact' | 'default' | 'large' | 'custom',
  ) => {
    if (preset === 'compact') {
      updateVariant(variant, { sizePreset: 'compact', paddingX: 14, paddingY: 8, fontSize: 13 });
    } else if (preset === 'default') {
      updateVariant(variant, { sizePreset: 'default', paddingX: 22, paddingY: 12, fontSize: 14 });
    } else if (preset === 'large') {
      updateVariant(variant, { sizePreset: 'large', paddingX: 30, paddingY: 15, fontSize: 16 });
    } else {
      updateVariant(variant, { sizePreset: 'custom' });
    }
  };

  const getVariantPreviewStyle = (
    key: 'primary' | 'secondary' | 'ghost',
    compact = false,
  ): React.CSSProperties => {
    const r = resolvedMap[key];
    const useMedia = r.bgMedia.hasCustomMedia;
    const isHover = !compact && simulateHover;

    return {
      width: compact ? 'auto' : r.widthMode === 'full' ? '100%' : r.widthMode === 'custom' ? `${r.customWidth}px` : 'auto',
      maxWidth: compact ? '100%' : r.widthMode === 'full' && r.maxWidth ? `${r.maxWidth}px` : '100%',
      minHeight: !compact && r.minHeight ? `${r.minHeight}px` : undefined,
      backgroundColor: isHover && !useMedia ? r.hoverBg : r.bg,
      ...(useMedia
        ? {
            backgroundImage: r.bgMedia.backgroundImage,
            backgroundSize: r.bgMedia.backgroundSize,
            backgroundPosition: r.bgMedia.backgroundPosition,
            backgroundRepeat: r.bgMedia.backgroundRepeat,
          }
        : {}),
      filter: isHover && useMedia ? 'brightness(0.94)' : undefined,
      color: isHover ? r.hoverText : r.text,
      border: isHover ? r.hoverBorder : r.border,
      borderRadius: r.borderRadius,
      fontWeight: r.fontWeight,
      fontSize: compact ? '11px' : `${r.fontSize}px`,
      letterSpacing: compact ? '0px' : `${r.letterSpacing}px`,
      textTransform: r.textTransform,
      padding: compact ? '5px 10px' : `${r.paddingY}px ${r.paddingX}px`,
      gap: compact ? '4px' : `${r.iconGap}px`,
      fontFamily: theme.typography.buttonFont || theme.typography.bodyFont,
      boxShadow: isHover ? r.hoverShadowCss : r.shadowCss,
      opacity: isHover ? r.hoverOpacity : 1,
      transform: !isHover
        ? 'none'
        : r.hoverEffect === 'lift'
          ? 'translateY(-2px)'
          : r.hoverEffect === 'scale'
            ? 'scale(1.03)'
            : r.hoverEffect === 'shadow-pop'
              ? 'translate(-1px,-2px)'
              : 'none',
      cursor: 'pointer',
      transition: 'all 0.16s ease',
      display: 'inline-flex',
      alignItems: 'center',
      justifyContent: 'center',
      boxSizing: 'border-box',
      whiteSpace: 'nowrap',
    };
  };

  // ── INPUTS TAB ──
  if (activeTab === 'inputs') {
    const isFocused = simulateFocus;
    const inputPreviewStyle: React.CSSProperties = {
      width: '100%',
      boxSizing: 'border-box',
      backgroundColor: inputStyle.bg,
      color: inputStyle.text,
      borderRadius: inputStyle.borderStyle === 'underline' ? 0 : `${inputStyle.borderRadius}px`,
      border:
        inputStyle.borderStyle === 'none'
          ? 'none'
          : inputStyle.borderStyle === 'underline'
            ? 'none'
            : `${inputStyle.borderWidth}px solid ${isFocused ? inputStyle.focusBorderColor : inputStyle.borderColor}`,
      borderBottom:
        inputStyle.borderStyle === 'underline'
          ? `${Math.max(1, inputStyle.borderWidth)}px solid ${isFocused ? inputStyle.focusBorderColor : inputStyle.borderColor}`
          : undefined,
      padding: `${inputStyle.paddingY}px ${inputStyle.paddingX}px`,
      fontSize: `${inputStyle.fontSize}px`,
      fontFamily: theme.typography.bodyFont,
      outline: 'none',
      boxShadow: isFocused && inputStyle.focusRingWidth > 0
        ? `0 0 0 ${inputStyle.focusRingWidth}px ${inputStyle.focusRingColor}`
        : inputStyle.shadow === 'soft'
          ? '0 1px 3px rgba(15,23,42,0.08)'
          : inputStyle.shadow === 'inset'
            ? 'inset 0 1px 2px rgba(15,23,42,0.08)'
            : 'none',
    };

    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
        {!hideTabs && <ButtonsTabsBar activeTab={activeTab} onChange={setActiveTab} />}

        {/* Live Input Preview */}
        <div style={cardStyle}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={sectionHeadingStyle}>Live Input Preview</span>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={simulateFocus}
                onChange={(e) => setSimulateFocus(e.target.checked)}
                style={{ accentColor: '#2563eb' }}
              />
              Simulate Focus
            </label>
          </div>
          <input type="text" readOnly value="" placeholder="Email address" style={inputPreviewStyle} />
          <select value="opt1" onChange={() => {}} style={inputPreviewStyle}>
            <option value="opt1">Select size: Medium</option>
          </select>
        </div>

        {/* Colors */}
        <div style={cardStyle}>
          <span style={sectionHeadingStyle}>Colors</span>
          <ColorRow label="Background" value={inputStyle.bg} onChange={(v) => updateInputs({ bg: v })} />
          <ColorRow label="Text Color" value={inputStyle.text} onChange={(v) => updateInputs({ text: v })} />
          <ColorRow label="Placeholder" value={inputStyle.placeholder} onChange={(v) => updateInputs({ placeholder: v })} />
          <ColorRow label="Border Color" value={inputStyle.borderColor} onChange={(v) => updateInputs({ borderColor: v })} />
          <ColorRow label="Focus Border" value={inputStyle.focusBorderColor} onChange={(v) => updateInputs({ focusBorderColor: v })} />
          <ColorRow label="Focus Ring" value={inputStyle.focusRingColor} onChange={(v) => updateInputs({ focusRingColor: v })} />
        </div>

        {/* Border & Shape */}
        <div style={cardStyle}>
          <span style={sectionHeadingStyle}>Border &amp; Shape</span>
          <Segmented
            label="Border Style"
            value={inputStyle.borderStyle}
            options={[
              { label: 'All Sides', value: 'all' },
              { label: 'Underline', value: 'underline' },
              { label: 'None', value: 'none' },
            ]}
            onChange={(v) => updateInputs({ borderStyle: v as ThemeInputsStyle['borderStyle'] })}
          />
          {inputStyle.borderStyle !== 'none' && (
            <RangeRow label="Border Width" value={inputStyle.borderWidth} min={0} max={4} unit="px" onChange={(v) => updateInputs({ borderWidth: v })} />
          )}
          {inputStyle.borderStyle !== 'underline' && (
            <>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
                {([
                  { label: 'Square', val: 0 },
                  { label: 'Rounded', val: 8 },
                  { label: 'Pill', val: 999 },
                ] as const).map((p) => (
                  <button
                    key={p.label}
                    type="button"
                    onClick={() => updateInputs({ borderRadius: p.val })}
                    style={chipStyle(inputStyle.borderRadius === p.val)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <RangeRow
                label="Corner Radius"
                value={Math.min(32, inputStyle.borderRadius)}
                min={0}
                max={32}
                unit="px"
                onChange={(v) => updateInputs({ borderRadius: v })}
              />
            </>
          )}
          <RangeRow
            label="Focus Ring Width"
            value={inputStyle.focusRingWidth}
            min={0}
            max={6}
            unit="px"
            onChange={(v) => updateInputs({ focusRingWidth: v })}
          />
          <Segmented
            label="Shadow"
            value={inputStyle.shadow}
            options={[
              { label: 'None', value: 'none' },
              { label: 'Soft', value: 'soft' },
              { label: 'Inset', value: 'inset' },
            ]}
            onChange={(v) => updateInputs({ shadow: v as ThemeInputsStyle['shadow'] })}
          />
        </div>

        {/* Size & Spacing */}
        <div style={cardStyle}>
          <span style={sectionHeadingStyle}>Size &amp; Spacing</span>
          <RangeRow label="Vertical Padding" value={inputStyle.paddingY} min={6} max={20} unit="px" onChange={(v) => updateInputs({ paddingY: v })} />
          <RangeRow label="Horizontal Padding" value={inputStyle.paddingX} min={8} max={28} unit="px" onChange={(v) => updateInputs({ paddingX: v })} />
          <RangeRow label="Font Size" value={inputStyle.fontSize} min={12} max={18} unit="px" onChange={(v) => updateInputs({ fontSize: v })} />
        </div>
      </div>
    );
  }

  // ── BUTTONS TABS: PRIMARY / SECONDARY / GHOST (100% Independent & Symmetrical) ──
  const currentVariant: ThemeButtonVariantStyle = activeTab === 'ghost' ? ghost : buttons[activeTab];
  const currentSizing = resolvedMap[activeTab];
  const parsedBorder = parseBorderCss(currentVariant.border);
  const borderWidth = currentVariant.borderWidth ?? parsedBorder.width;
  const borderStyle = currentVariant.borderStyle ?? parsedBorder.style;
  const borderColor = currentVariant.borderColor ?? parsedBorder.color;
  const radiusPx = parseRadiusPx(currentVariant.borderRadius);
  const variantLabel = activeTab === 'primary' ? 'Primary' : activeTab === 'secondary' ? 'Secondary' : 'Ghost';
  const otherVariants = (['primary', 'secondary', 'ghost'] as const).filter((k) => k !== activeTab);

  const setBorderParts = (next: { width?: number; style?: 'solid' | 'dashed' | 'dotted' | 'none'; color?: string }) => {
    const w = next.width ?? borderWidth;
    const st = next.style ?? borderStyle;
    const col = next.color ?? borderColor;
    const css = st === 'none' || w === 0 ? '0px solid transparent' : `${w}px ${st} ${col || 'transparent'}`;
    updateVariant(activeTab, { borderWidth: w, borderStyle: st, borderColor: col, border: css });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      {!hideTabs && <ButtonsTabsBar activeTab={activeTab} onChange={setActiveTab} />}

      {/* Live Preview + All-Variant Isolation Strip */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={sectionHeadingStyle}>{variantLabel} Preview</span>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '11px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={simulateHover}
              onChange={(e) => setSimulateHover(e.target.checked)}
              style={{ accentColor: '#2563eb' }}
            />
            Simulate Hover
          </label>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center', padding: '10px 0' }}>
          <button type="button" style={getVariantPreviewStyle(activeTab)}>
            {activeTab === 'primary' ? 'Shop Now' : activeTab === 'secondary' ? 'Learn More' : 'View All'}
          </button>
        </div>

        {/* All 3 variants side-by-side so independence is immediately visible */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            paddingTop: '10px',
            borderTop: '1px solid #f1f5f9',
            flexWrap: 'wrap',
          }}
        >
          {(['primary', 'secondary', 'ghost'] as const).map((k) => {
            const isActive = activeTab === k;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setActiveTab(k)}
                title={`Edit ${k} button independently`}
                style={{
                  ...getVariantPreviewStyle(k, true),
                  outline: isActive ? '2px solid #2563eb' : 'none',
                  outlineOffset: '2px',
                  textTransform: 'capitalize',
                }}
              >
                {k}
              </button>
            );
          })}
        </div>

        {/* Intentional Cross-Variant Actions (No hidden coupling!) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '6px',
            paddingTop: '6px',
            flexWrap: 'wrap',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
            <span style={{ fontSize: '10.5px', color: '#64748b', fontWeight: 600 }}>Copy:</span>
            {otherVariants.map((srcKey) => (
              <button
                key={srcKey}
                type="button"
                onClick={() => copyStyleFrom(srcKey, activeTab)}
                style={{
                  border: '1px solid #e2e8f0',
                  background: '#f8fafc',
                  color: '#334155',
                  borderRadius: '5px',
                  padding: '2px 6px',
                  fontSize: '10.5px',
                  fontWeight: 600,
                  textTransform: 'capitalize',
                  cursor: 'pointer',
                }}
              >
                {srcKey}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => syncSizingToAll(activeTab)}
            title="Copy this variant's size, spacing, radius, and font to all 3 buttons"
            style={{
              border: '1px solid #bfdbfe',
              background: '#eff6ff',
              color: '#1d4ed8',
              borderRadius: '5px',
              padding: '2px 7px',
              fontSize: '10.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Sync Size to All
          </button>
        </div>
        <span style={{ fontSize: '10.5px', color: '#94a3b8', lineHeight: 1.35 }}>
          Independent mode: edits here affect only the <strong style={{ color: '#64748b' }}>{variantLabel}</strong> button.
        </span>
      </div>

      {/* Style & Colors */}
      <div style={cardStyle}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={sectionHeadingStyle}>Style &amp; Colors</span>
          <button
            type="button"
            onClick={() => {
              if (activeTab === 'primary') {
                updateVariant('primary', { surfaceMode: 'filled', bgType: 'solid', bg: brandPrimary, text: textInverse, borderColor: brandPrimary, borderWidth: 1, borderStyle: 'solid', border: `1px solid ${brandPrimary}`, hoverBg: brandSecondary, hoverText: textInverse });
              } else if (activeTab === 'secondary') {
                updateVariant('secondary', { surfaceMode: 'filled', bgType: 'solid', bg: '#ffffff', text: textHeading, borderColor: borderDefault, borderWidth: 1, borderStyle: 'solid', border: `1px solid ${borderDefault}`, hoverBg: bgSurface, hoverText: textHeading });
              } else {
                updateVariant('ghost', { surfaceMode: 'ghost', bgType: 'solid', bg: 'transparent', text: brandPrimary, borderColor: 'transparent', borderWidth: 0, borderStyle: 'none', border: '1px solid transparent', hoverBg: bgSurface, hoverText: textHeading });
              }
            }}
            style={{ border: '1px solid #bfdbfe', background: '#eff6ff', color: '#1d4ed8', borderRadius: '5px', padding: '2px 7px', fontSize: '10.5px', fontWeight: 600, cursor: 'pointer' }}
          >
            Sync Brand
          </button>
        </div>

        <Segmented
          label="Surface Mode"
          value={currentSizing.surfaceMode}
          options={[
            { label: 'Filled', value: 'filled' },
            { label: 'Outline', value: 'outline' },
            { label: 'Soft', value: 'soft' },
            { label: 'Ghost', value: 'ghost' },
          ]}
          onChange={(v) => {
            const nextMode = v as 'filled' | 'outline' | 'soft' | 'ghost';
            if (nextMode === 'filled') {
              updateVariant(activeTab, {
                surfaceMode: 'filled',
                bgType: currentVariant.bgImage
                  ? 'image'
                  : currentVariant.bgGradient
                    ? 'gradient'
                    : currentVariant.bgType || 'solid',
              });
            } else {
              updateVariant(activeTab, {
                surfaceMode: nextMode,
                bgType: 'solid',
              });
            }
          }}
        />

        <Segmented
          label="Background Type"
          value={currentVariant.bgType || 'solid'}
          options={[
            { label: 'Solid', value: 'solid' },
            { label: 'Gradient', value: 'gradient' },
            { label: 'Image', value: 'image' },
          ]}
          onChange={(v) => {
            const nextBgType = v as 'solid' | 'gradient' | 'image';
            updateVariant(activeTab, {
              bgType: nextBgType,
              ...(nextBgType !== 'solid' ? { surfaceMode: 'filled' } : {}),
              ...(nextBgType === 'gradient'
                ? {
                    bgGradientFrom: currentVariant.bgGradientFrom || (activeTab === 'primary' ? brandPrimary : '#2563eb'),
                    bgGradientTo: currentVariant.bgGradientTo || brandSecondary,
                    bgGradientAngle: currentVariant.bgGradientAngle ?? 90,
                  }
                : {}),
            });
          }}
        />

        {(currentVariant.bgType || 'solid') === 'solid' && (
          <ColorRow
            label="Background"
            value={currentVariant.bg}
            inheritValue={activeTab === 'primary' ? brandPrimary : activeTab === 'secondary' ? '#ffffff' : 'transparent'}
            onChange={(v) => {
              if (!borderColor || borderColor === currentVariant.bg) {
                updateVariant(activeTab, { bg: v, borderColor: v, border: `${borderWidth}px ${borderStyle} ${v}` });
              } else {
                updateVariant(activeTab, { bg: v });
              }
            }}
          />
        )}

        {currentVariant.bgType === 'gradient' && (
          <>
            <div
              style={{
                width: '100%',
                height: '26px',
                borderRadius: '6px',
                border: '1px solid #e2e8f0',
                backgroundImage: buildButtonBgCss(currentVariant, currentVariant.bg, brandSecondary).backgroundImage,
              }}
            />
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569' }}>Linear Gradient CSS</span>
                {currentVariant.bgGradient && (
                  <button
                    type="button"
                    onClick={() => updateVariant(activeTab, { bgGradient: '' })}
                    style={{ border: 'none', background: 'none', color: '#2563eb', fontSize: '11px', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                  >
                    Clear
                  </button>
                )}
              </div>
              <textarea
                rows={2}
                spellCheck={false}
                placeholder="linear-gradient(90deg, #0f172a 0%, #2563eb 100%)"
                value={currentVariant.bgGradient || ''}
                onChange={(e) => updateVariant(activeTab, { bgType: 'gradient', bgGradient: e.target.value })}
                style={{
                  width: '100%',
                  boxSizing: 'border-box',
                  padding: '6px 8px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#f8fafc',
                  fontSize: '11px',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  lineHeight: 1.4,
                  resize: 'vertical',
                  outline: 'none',
                }}
              />
            </div>
            <ColorRow
              label="Start Color"
              value={currentVariant.bgGradientFrom || brandPrimary}
              onChange={(v) => updateVariant(activeTab, { bgType: 'gradient', bgGradient: '', bgGradientFrom: v })}
            />
            <ColorRow
              label="End Color"
              value={currentVariant.bgGradientTo || brandSecondary}
              onChange={(v) => updateVariant(activeTab, { bgType: 'gradient', bgGradient: '', bgGradientTo: v })}
            />
            <RangeRow
              label="Gradient Angle"
              value={currentVariant.bgGradientAngle ?? 90}
              min={0}
              max={360}
              step={5}
              unit="°"
              onChange={(v) => updateVariant(activeTab, { bgType: 'gradient', bgGradient: '', bgGradientAngle: v })}
            />
          </>
        )}

        {currentVariant.bgType === 'image' && (
          <>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#475569' }}>Background Image URL</span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  placeholder="https://... or upload image"
                  value={currentVariant.bgImage || ''}
                  onChange={(e) => updateVariant(activeTab, { bgType: 'image', bgImage: e.target.value })}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '6px 9px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    fontSize: '12px',
                    outline: 'none',
                  }}
                />
                {currentVariant.bgImage && (
                  <button
                    type="button"
                    onClick={() => updateVariant(activeTab, { bgImage: '' })}
                    style={{
                      padding: '6px 8px',
                      borderRadius: '6px',
                      border: '1px solid #fecaca',
                      backgroundColor: '#fef2f2',
                      color: '#dc2626',
                      fontSize: '11px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Clear
                  </button>
                )}
              </div>
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '7px 10px',
                  borderRadius: '6px',
                  border: '1px dashed #93c5fd',
                  backgroundColor: '#eff6ff',
                  color: '#1d4ed8',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Upload Button Image (max 2 MB)
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file || file.size > 2 * 1024 * 1024) return;
                    const reader = new FileReader();
                    reader.onload = () => {
                      updateVariant(activeTab, { bgType: 'image', bgImage: String(reader.result || '') });
                    };
                    reader.readAsDataURL(file);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <Segmented
              label="Image Fit"
              value={currentVariant.bgSize || 'cover'}
              options={[
                { label: 'Cover', value: 'cover' },
                { label: 'Contain', value: 'contain' },
                { label: 'Auto', value: 'auto' },
              ]}
              onChange={(v) => updateVariant(activeTab, { bgSize: v as 'cover' | 'contain' | 'auto' })}
            />
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <span style={{ fontSize: '12px', color: '#334155' }}>Image Position</span>
              <select
                value={currentVariant.bgPosition || 'center'}
                onChange={(e) => updateVariant(activeTab, { bgPosition: e.target.value })}
                style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', background: '#fff' }}
              >
                <option value="center">Center</option>
                <option value="top">Top</option>
                <option value="bottom">Bottom</option>
                <option value="left">Left</option>
                <option value="right">Right</option>
                <option value="top left">Top Left</option>
                <option value="top right">Top Right</option>
                <option value="bottom left">Bottom Left</option>
                <option value="bottom right">Bottom Right</option>
              </select>
            </div>
            <Segmented
              label="Repeat"
              value={currentVariant.bgRepeat || 'no-repeat'}
              options={[
                { label: 'No Repeat', value: 'no-repeat' },
                { label: 'Tile / Repeat', value: 'repeat' },
              ]}
              onChange={(v) => updateVariant(activeTab, { bgRepeat: v as 'no-repeat' | 'repeat' })}
            />
            <ColorRow
              label="Overlay Tint"
              value={currentVariant.bgOverlayColor || '#0f172a'}
              onChange={(v) => updateVariant(activeTab, { bgOverlayColor: v })}
            />
            <RangeRow
              label="Overlay Opacity"
              value={currentVariant.bgOverlayOpacity ?? 35}
              min={0}
              max={90}
              step={5}
              unit="%"
              onChange={(v) => updateVariant(activeTab, { bgOverlayOpacity: v })}
            />
            <ColorRow
              label="Fallback Color"
              value={currentVariant.bg}
              inheritValue={activeTab === 'primary' ? brandPrimary : 'transparent'}
              onChange={(v) => updateVariant(activeTab, { bg: v })}
            />
          </>
        )}
        <ColorRow
          label="Text Color"
          value={currentVariant.text}
          inheritValue={activeTab === 'primary' ? textInverse : brandPrimary}
          onChange={(v) => updateVariant(activeTab, { text: v })}
        />
      </div>

      {/* Border & Corners (Visual controls — no raw CSS string!) */}
      <div style={cardStyle}>
        <span style={sectionHeadingStyle}>Border &amp; Corners</span>
        <Segmented
          label="Border Style"
          value={borderStyle}
          options={[
            { label: 'None', value: 'none' },
            { label: 'Solid', value: 'solid' },
            { label: 'Dashed', value: 'dashed' },
            { label: 'Dotted', value: 'dotted' },
          ]}
          onChange={(v) => setBorderParts({ style: v as 'none' | 'solid' | 'dashed' | 'dotted', width: v === 'none' ? 0 : Math.max(1, borderWidth) })}
        />
        {borderStyle !== 'none' && (
          <>
            <RangeRow label="Border Width" value={borderWidth} min={0} max={5} unit="px" onChange={(v) => setBorderParts({ width: v })} />
            <ColorRow label="Border Color" value={borderColor} onChange={(v) => setBorderParts({ color: v })} />
          </>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '5px' }}>
          {([
            { id: 'square', label: 'Square', radius: '0px' },
            { id: 'rounded', label: 'Rounded', radius: '8px' },
            { id: 'pill', label: 'Pill', radius: '9999px' },
          ] as const).map((sh) => (
            <button
              key={sh.id}
              type="button"
              onClick={() => updateVariant(activeTab, { borderRadius: sh.radius })}
              style={chipStyle(currentVariant.borderRadius === sh.radius)}
            >
              {sh.label}
            </button>
          ))}
        </div>
        <RangeRow
          label="Corner Radius"
          value={Math.min(40, radiusPx)}
          min={0}
          max={40}
          unit="px"
          onChange={(v) => updateVariant(activeTab, { borderRadius: `${v}px` })}
        />
        <Segmented
          label="Shadow"
          value={currentSizing.shadow}
          options={[
            { label: 'None', value: 'none' },
            { label: 'Soft', value: 'sm' },
            { label: 'Med', value: 'md' },
            { label: 'Strong', value: 'lg' },
          ]}
          onChange={(v) => updateVariant(activeTab, { shadow: v as 'none' | 'sm' | 'md' | 'lg' })}
        />
      </div>

      {/* Size & Typography */}
      <div style={cardStyle}>
        <span style={sectionHeadingStyle}>Size &amp; Spacing</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '5px' }}>
          {(['compact', 'default', 'large', 'custom'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => applySizePreset(activeTab, p)}
              style={{ ...chipStyle(currentSizing.sizePreset === p), textTransform: 'capitalize' }}
            >
              {p}
            </button>
          ))}
        </div>
        <Segmented
          label="Width"
          value={currentSizing.widthMode}
          options={[
            { label: 'Fit', value: 'default' },
            { label: 'Full', value: 'full' },
            { label: 'Custom', value: 'custom' },
          ]}
          onChange={(v) => updateVariant(activeTab, { widthMode: v as 'default' | 'full' | 'custom' })}
        />
        {currentSizing.widthMode === 'custom' && (
          <RangeRow label="Custom Width" value={currentSizing.customWidth ?? 220} min={100} max={480} step={5} unit="px" onChange={(v) => updateVariant(activeTab, { customWidth: v })} />
        )}
        {currentSizing.widthMode === 'full' && (
          <RangeRow label="Max Width (0 = none)" value={currentSizing.maxWidth ?? 0} min={0} max={640} step={20} unit={currentSizing.maxWidth ? 'px' : ''} onChange={(v) => updateVariant(activeTab, { maxWidth: v })} />
        )}
        <RangeRow label="Horizontal Padding" value={currentSizing.paddingX} min={8} max={44} unit="px" onChange={(v) => updateVariant(activeTab, { paddingX: v, sizePreset: 'custom' })} />
        <RangeRow label="Vertical Padding" value={currentSizing.paddingY} min={6} max={24} unit="px" onChange={(v) => updateVariant(activeTab, { paddingY: v, sizePreset: 'custom' })} />
        <RangeRow label="Min Height (0 = auto)" value={currentVariant.minHeight ?? 0} min={0} max={72} unit={currentVariant.minHeight ? 'px' : ''} onChange={(v) => updateVariant(activeTab, { minHeight: v })} />
        <RangeRow label="Icon Gap" value={currentSizing.iconGap} min={0} max={20} unit="px" onChange={(v) => updateVariant(activeTab, { iconGap: v })} />
        <RangeRow label="Font Size" value={currentSizing.fontSize} min={11} max={22} unit="px" onChange={(v) => updateVariant(activeTab, { fontSize: v, sizePreset: 'custom' })} />
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '12px', color: '#334155' }}>Font Weight</span>
          <select
            value={currentVariant.fontWeight ?? 600}
            onChange={(e) => updateVariant(activeTab, { fontWeight: parseInt(e.target.value, 10) })}
            style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', background: '#fff' }}
          >
            <option value="400">400 - Regular</option>
            <option value="500">500 - Medium</option>
            <option value="600">600 - Semi Bold</option>
            <option value="700">700 - Bold</option>
          </select>
        </div>
        <RangeRow label="Letter Spacing" value={currentSizing.letterSpacing} min={-0.5} max={3} step={0.1} unit="px" onChange={(v) => updateVariant(activeTab, { letterSpacing: v })} />
        <Segmented
          label="Text Case"
          value={currentSizing.textTransform}
          options={[
            { label: 'Normal', value: 'none' },
            { label: 'UPPER', value: 'uppercase' },
            { label: 'Title', value: 'capitalize' },
          ]}
          onChange={(v) => updateVariant(activeTab, { textTransform: v as 'none' | 'uppercase' | 'capitalize' })}
        />
      </div>

      {/* Hover & Interaction */}
      <div style={cardStyle}>
        <span style={sectionHeadingStyle}>Hover &amp; Press States</span>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
          <span style={{ fontSize: '12px', color: '#334155' }}>Hover Effect</span>
          <select
            value={currentVariant.hoverEffect || 'lift'}
            onChange={(e) => updateVariant(activeTab, { hoverEffect: e.target.value as ButtonHoverEffect })}
            style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', background: '#fff' }}
          >
            <option value="lift">Elevation Lift</option>
            <option value="scale">Subtle Scale</option>
            <option value="glow">Focus Aura Glow</option>
            <option value="shadow-pop">Shadow Pop</option>
            <option value="none">Color Only</option>
          </select>
        </div>
        <ColorRow
          label="Hover Background"
          value={currentVariant.hoverBg || currentVariant.bg}
          inheritValue={activeTab === 'primary' ? brandSecondary : bgSurface}
          onChange={(v) => updateVariant(activeTab, { hoverBg: v })}
        />
        <ColorRow
          label="Hover Text"
          value={currentVariant.hoverText || currentVariant.text}
          inheritValue={activeTab === 'primary' ? textInverse : textHeading}
          onChange={(v) => updateVariant(activeTab, { hoverText: v })}
        />
        <ColorRow
          label="Hover Border"
          value={currentVariant.hoverBorder || 'transparent'}
          inheritValue={activeTab === 'ghost' ? 'transparent' : brandPrimary}
          onChange={(v) => updateVariant(activeTab, { hoverBorder: v })}
        />
        <RangeRow label="Hover Opacity" value={currentSizing.hoverOpacity} min={0.6} max={1.0} step={0.02} onChange={(v) => updateVariant(activeTab, { hoverOpacity: v })} />
        <RangeRow
          label="Pressed Scale"
          value={currentSizing.pressedScale}
          min={0.9}
          max={1.0}
          step={0.01}
          onChange={(v) => updateVariant(activeTab, { pressedScale: v })}
        />
        <ColorRow
          label="Focus Ring"
          value={currentSizing.focusRingColor}
          inheritValue={brandPrimary}
          onChange={(v) => updateVariant(activeTab, { focusRingColor: v })}
        />
      </div>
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

const ColorRow: React.FC<{
  label: string;
  value: string;
  inheritValue?: string;
  onChange: (val: string) => void;
}> = ({ label, value, inheritValue, onChange }) => (
  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
      <ColorPickerPopover
        value={value}
        onChange={onChange}
        size="sm"
        allowInherit={Boolean(inheritValue)}
        inheritValue={inheritValue || 'inherit'}
      />
      <span style={{ fontSize: '12px', color: '#334155' }}>{label}</span>
    </div>
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{
        width: '86px',
        padding: '4px 6px',
        fontSize: '11px',
        fontFamily: 'monospace',
        border: '1px solid #cbd5e1',
        borderRadius: '6px',
        textAlign: 'center',
      }}
    />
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
