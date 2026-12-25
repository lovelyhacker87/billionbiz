import React, { useState, useRef, useEffect } from 'react';
import {
  ChevronDown,
  ChevronRight,
  UploadCloud,
  Trash2,
  Type,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import { useSiteStore } from '../../../../store/siteStore';
import { FloatingFontPicker } from '../../ui/FloatingFontPicker';
import {
  DEFAULT_TYPOGRAPHY_STYLES,
  type TypographyFontRole,
  type TypographyScaleItem,
  type ThemeTypography,
} from '../themePresets';
import {
  ensureGoogleFontLoaded,
  formatFontStack,
  detectFontFormat,
  getSupportedWeights,
  syncUploadedFontsToHead,
  type UploadedFontPack,
} from '../fontCatalog';

const WEIGHT_LABELS: Record<number, string> = {
  300: 'Light',
  400: 'Regular',
  500: 'Medium',
  600: 'Semi Bold',
  700: 'Bold',
  800: 'Extra Bold',
  900: 'Black',
};

const STYLE_LABELS: Record<keyof ThemeTypography['styles'], { label: string; desc: string; sample: string }> = {
  h1: { label: 'Heading 1 (H1)', desc: 'Primary hero headline', sample: 'Crafted for Modern Living' },
  h2: { label: 'Heading 2 (H2)', desc: 'Main section titles', sample: 'Featured Collections' },
  h3: { label: 'Heading 3 (H3)', desc: 'Card & subsection titles', sample: 'Signature Essentials' },
  h4: { label: 'Heading 4 (H4)', desc: 'Minor titles & widgets', sample: 'Details & Specifications' },
  h5: { label: 'Heading 5 (H5)', desc: 'Compact feature headers', sample: 'Key Highlights' },
  h6: { label: 'Heading 6 (H6)', desc: 'Small section labels', sample: 'Product Specs' },
  subheading: { label: 'Subheading', desc: 'Lead subtitles below headings', sample: 'Built with enduring materials and refined detail.' },
  body: { label: 'Body', desc: 'Standard paragraph copy', sample: 'Thoughtfully designed goods built to last every season.' },
  eyebrow: { label: 'Eyebrow / Badge', desc: 'Overlines, pills & tags', sample: 'NEW ARRIVAL' },
  small: { label: 'Small', desc: 'Secondary details & metadata', sample: 'Free express shipping on orders over $75' },
  caption: { label: 'Caption', desc: 'Micro-copy & helper text', sample: 'SKU: BB-4092 • In Stock' },
  label: { label: 'Label', desc: 'Form field headers & badges', sample: 'SELECT SIZE' },
  navigation: { label: 'Navigation', desc: 'Header menu & tab links', sample: 'Shop All   Collections   Journal' },
  button: { label: 'Button', desc: 'Call to action labels', sample: 'ADD TO CART' },
  quote: { label: 'Quote', desc: 'Testimonials & pull quotes', sample: '“The quality exceeded every expectation.”' },
};

export type TypographyTabId = 'families' | 'scale' | 'packs';

export interface TypographyTabsBarProps {
  activeTab: TypographyTabId;
  onChange: (tab: TypographyTabId) => void;
  packCount: number;
}

/** Shared edge-to-edge underline tab bar (matches reference design, zero truncation) */
export const TypographyTabsBar: React.FC<TypographyTabsBarProps> = ({
  activeTab,
  onChange,
  packCount,
}) => {
  const tabs: Array<{ id: TypographyTabId; label: string; count?: number }> = [
    { id: 'families', label: 'Families' },
    { id: 'scale', label: 'Type Scale' },
    { id: 'packs', label: 'Font Packs', count: packCount },
  ];

  return (
    <div
      role="tablist"
      aria-label="Typography settings tabs"
      style={{
        display: 'flex',
        alignItems: 'stretch',
        justifyContent: 'space-between',
        width: '100%',
        padding: '0 10px',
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
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '5px',
              padding: '12px 10px 11px',
              fontSize: '12.5px',
              fontWeight: active ? 700 : 500,
              letterSpacing: '-0.005em',
              border: 'none',
              borderBottom: active ? '2px solid #2563eb' : '2px solid transparent',
              marginBottom: '-1px',
              backgroundColor: 'transparent',
              color: active ? '#0f172a' : '#64748b',
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              transition: 'color 0.14s ease, border-color 0.14s ease',
            }}
            onMouseEnter={(e) => {
              if (!active) e.currentTarget.style.color = '#1e293b';
            }}
            onMouseLeave={(e) => {
              if (!active) e.currentTarget.style.color = '#64748b';
            }}
          >
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                style={{
                  minWidth: '17px',
                  height: '17px',
                  padding: '0 5px',
                  borderRadius: '999px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: '10px',
                  fontWeight: 700,
                  lineHeight: 1,
                  fontVariantNumeric: 'tabular-nums',
                  backgroundColor:
                    tab.count > 0 ? (active ? '#eff6ff' : '#f1f5f9') : '#f1f5f9',
                  color: tab.count > 0 ? '#2563eb' : '#64748b',
                  boxSizing: 'border-box',
                }}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
};

export interface TypographyPanelProps {
  /** Controlled active tab (when tab bar is rendered externally above the scroll container) */
  activeTab?: TypographyTabId;
  onTabChange?: (tab: TypographyTabId) => void;
  /** Hide internal tab bar when parent renders TypographyTabsBar as a fixed sibling above scrolling content */
  hideTabs?: boolean;
}

export const TypographyPanel: React.FC<TypographyPanelProps> = ({
  activeTab: controlledTab,
  onTabChange,
  hideTabs = false,
}) => {
  const { theme, updateTheme, addUploadedFont, removeUploadedFont } = useSiteStore();
  const typography = theme.typography;
  const uploadedFonts = theme.uploadedFonts || [];

  const [internalTab, setInternalTab] = useState<TypographyTabId>('families');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: TypographyTabId) => {
    setInternalTab(tab);
    onTabChange?.(tab);
  };
  const [activeStyleKey, setActiveStyleKey] = useState<string | null>('h1');
  const [customPackName, setCustomPackName] = useState('');
  const [uploadError, setUploadError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    syncUploadedFontsToHead(uploadedFonts);
  }, [uploadedFonts]);

  const updateFamily = (key: keyof ThemeTypography, val: string) => {
    ensureGoogleFontLoaded(val);
    updateTheme({
      typography: {
        ...typography,
        [key]: val,
      },
    });
  };

  const updateBaseSize = (size: number) => {
    updateTheme({
      typography: {
        ...typography,
        baseSize: size,
      },
    });
  };

  const updateStyleItem = (
    styleKey: keyof ThemeTypography['styles'],
    prop: keyof TypographyScaleItem,
    val: any
  ) => {
    const baseItem = typography.styles?.[styleKey] || DEFAULT_TYPOGRAPHY_STYLES[styleKey];
    updateTheme({
      typography: {
        ...typography,
        styles: {
          ...typography.styles,
          [styleKey]: {
            ...baseItem,
            [prop]: val,
          },
        },
      },
    });
  };

  const handleFontUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    const validExts = ['.woff2', '.woff', '.ttf', '.otf'];
    const lower = file.name.toLowerCase();
    if (!validExts.some((ext) => lower.endsWith(ext))) {
      setUploadError('Please upload a .woff2, .woff, .ttf, or .otf font file.');
      return;
    }

    if (file.size > 1.5 * 1024 * 1024) {
      setUploadError('Font file should be under 1.5 MB for local storage persistence.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || '');
      const baseName = file.name.replace(/\.(woff2?|ttf|otf)$/i, '').replace(/[-_]+/g, ' ');
      const family = (customPackName.trim() || baseName || 'Custom Font').trim();
      const pack: UploadedFontPack = {
        id: `font-${Date.now()}`,
        name: file.name,
        family,
        dataUrl,
        format: detectFontFormat(file.name),
        uploadedAt: new Date().toISOString(),
      };
      addUploadedFont(pack);
      setCustomPackName('');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {!hideTabs && (
        <TypographyTabsBar
          activeTab={activeTab}
          onChange={setActiveTab}
          packCount={uploadedFonts.length}
        />
      )}

      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '16px',
        }}
      >

      {/* TAB 1: FONT FAMILIES & LIVE PAIRING */}
      {activeTab === 'families' && (() => {
        const brandFont = typography.brandFont || typography.headingFont;
        const subheadingFont = typography.subheadingFont || typography.bodyFont;
        const buttonFont = typography.buttonFont || typography.bodyFont;
        const accentFont = typography.accentFont || typography.headingFont;
        const headingScale = typography.headingScale ?? 100;
        const bodyScale = typography.bodyScale ?? 100;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Live Specimen Card showing ALL 6 semantic roles */}
            <div style={{
              padding: '14px',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontFamily: brandFont, fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                  BRAND MARK
                </span>
                <span style={{
                  fontFamily: accentFont,
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.8px',
                  textTransform: 'uppercase',
                  color: '#2563eb',
                  background: '#eff6ff',
                  padding: '2px 7px',
                  borderRadius: '999px',
                }}>
                  Eyebrow Tag
                </span>
              </div>
              <div style={{ fontFamily: typography.headingFont, fontSize: `${Math.round(20 * (headingScale / 100))}px`, fontWeight: 700, color: '#0f172a', lineHeight: 1.18 }}>
                Modern Commerce, Elevated.
              </div>
              <div style={{ fontFamily: subheadingFont, fontSize: `${Math.round(13.5 * (bodyScale / 100))}px`, fontWeight: 500, color: '#334155', lineHeight: 1.4 }}>
                Distinct subheading tone for section intros.
              </div>
              <div style={{ fontFamily: typography.bodyFont, fontSize: `${Math.round(12.5 * (bodyScale / 100))}px`, color: '#64748b', lineHeight: 1.45 }}>
                Clean readable body copy across desktop, tablet, and mobile viewports.
              </div>
              <div style={{ marginTop: '4px', display: 'flex', gap: '8px', alignItems: 'center' }}>
                <span style={{
                  fontFamily: buttonFont,
                  fontSize: '11.5px',
                  fontWeight: 600,
                  padding: '5px 12px',
                  borderRadius: '6px',
                  backgroundColor: '#2563eb',
                  color: '#ffffff',
                }}>
                  Shop Now
                </span>
              </div>
            </div>

            {/* All 6 Semantic Font Family Pickers */}
            <div style={{
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '14px',
              backgroundColor: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              gap: '13px',
            }}>
              <FloatingFontPicker
                label="Brand / Wordmark Font"
                value={brandFont}
                uploadedFonts={uploadedFonts}
                onChange={(val) => updateFamily('brandFont', val)}
              />
              <FloatingFontPicker
                label="Heading Font"
                value={typography.headingFont}
                uploadedFonts={uploadedFonts}
                onChange={(val) => updateFamily('headingFont', val)}
              />
              <FloatingFontPicker
                label="Subheading Font"
                value={subheadingFont}
                uploadedFonts={uploadedFonts}
                onChange={(val) => updateFamily('subheadingFont', val)}
              />
              <FloatingFontPicker
                label="Body Font"
                value={typography.bodyFont}
                uploadedFonts={uploadedFonts}
                onChange={(val) => updateFamily('bodyFont', val)}
              />
              <FloatingFontPicker
                label="Button Font"
                value={buttonFont}
                uploadedFonts={uploadedFonts}
                onChange={(val) => updateFamily('buttonFont', val)}
              />
              <FloatingFontPicker
                label="Accent / Eyebrow Font"
                value={accentFont}
                uploadedFonts={uploadedFonts}
                onChange={(val) => updateFamily('accentFont', val)}
              />
            </div>

            {/* Global Proportional Scale Sliders */}
            <div style={{
              border: '1px solid #e2e8f0',
              borderRadius: '10px',
              padding: '14px',
              backgroundColor: '#ffffff',
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
            }}>
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Global Scale
              </span>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Base Root Size</label>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb' }}>{typography.baseSize || 16}px</span>
                </div>
                <input
                  type="range"
                  min={12}
                  max={20}
                  value={typography.baseSize || 16}
                  onChange={(e) => updateBaseSize(parseInt(e.target.value, 10))}
                  style={{ accentColor: '#2563eb' }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Heading Scale</label>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb' }}>{headingScale}%</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={140}
                  step={5}
                  value={headingScale}
                  onChange={(e) => updateTheme({ typography: { ...typography, headingScale: parseInt(e.target.value, 10) } })}
                  style={{ accentColor: '#2563eb' }}
                />
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ fontSize: '12px', fontWeight: 600, color: '#334155' }}>Body Scale</label>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb' }}>{bodyScale}%</span>
                </div>
                <input
                  type="range"
                  min={80}
                  max={130}
                  step={5}
                  value={bodyScale}
                  onChange={(e) => updateTheme({ typography: { ...typography, bodyScale: parseInt(e.target.value, 10) } })}
                  style={{ accentColor: '#2563eb' }}
                />
              </div>
            </div>
          </div>
        );
      })()}

      {/* TAB 2: TYPE SCALE */}
      {activeTab === 'scale' && (
        <div style={{
          border: '1px solid #e2e8f0',
          borderRadius: '10px',
          overflow: 'hidden',
          backgroundColor: '#ffffff',
        }}>
          {(Object.keys(STYLE_LABELS) as Array<keyof ThemeTypography['styles']>).map((styleKey) => {
            const item = typography.styles?.[styleKey] || DEFAULT_TYPOGRAPHY_STYLES[styleKey];
            if (!item) return null;

            const isExpanded = activeStyleKey === styleKey;
            const meta = STYLE_LABELS[styleKey];
            const roleStackMap: Record<TypographyFontRole, string> = {
              brand: typography.brandFont || typography.headingFont,
              heading: typography.headingFont,
              subheading: typography.subheadingFont || typography.bodyFont,
              body: typography.bodyFont,
              button: typography.buttonFont || typography.bodyFont,
              accent: typography.accentFont || typography.headingFont,
            };
            const activeRole: TypographyFontRole = item.fontFamily || 'body';
            const supportedWeights = getSupportedWeights(roleStackMap[activeRole]);

            return (
              <div key={styleKey} style={{ borderBottom: '1px solid #f1f5f9' }}>
                <div
                  onClick={() => setActiveStyleKey(isExpanded ? null : styleKey)}
                  style={{
                    padding: '10px 14px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    backgroundColor: isExpanded ? '#f8fafc' : '#ffffff',
                    userSelect: 'none',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                    <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#1e293b', whiteSpace: 'nowrap' }}>{meta.label}</span>
                    <span style={{ fontSize: '11px', color: '#94a3b8', whiteSpace: 'nowrap' }}>
                      {item.fontSize}px / {item.fontWeight}
                    </span>
                  </div>
                  {isExpanded ? <ChevronDown size={15} color="#64748b" /> : <ChevronRight size={15} color="#64748b" />}
                </div>

                {isExpanded && (
                  <div style={{
                    padding: '12px 14px 16px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '11px',
                    backgroundColor: '#fafbfc',
                  }}>
                    <div style={{
                      padding: '8px 10px',
                      borderRadius: '7px',
                      backgroundColor: '#ffffff',
                      border: '1px solid #e2e8f0',
                      fontFamily: roleStackMap[activeRole],
                      fontSize: `${Math.min(44, item.fontSize)}px`,
                      fontWeight: item.fontWeight,
                      lineHeight: item.lineHeight,
                      letterSpacing: `${item.letterSpacing}px`,
                      textTransform: item.textTransform || 'none',
                      color: '#0f172a',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}>
                      {meta.sample}
                    </div>

                    {/* Font Role */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label style={{ fontSize: '12px', color: '#475569' }}>Font Role</label>
                      <select
                        value={activeRole}
                        onChange={(e) => updateStyleItem(styleKey, 'fontFamily', e.target.value)}
                        style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff' }}
                      >
                        <option value="brand">Brand / Wordmark</option>
                        <option value="heading">Heading Font</option>
                        <option value="subheading">Subheading Font</option>
                        <option value="body">Body Font</option>
                        <option value="button">Button Font</option>
                        <option value="accent">Accent / Eyebrow</option>
                      </select>
                    </div>

                    {/* Font Size (slider + numeric input) */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={{ fontSize: '12px', color: '#475569' }}>Font Size</label>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <input
                            type="number"
                            min={10}
                            max={96}
                            value={item.fontSize}
                            onChange={(e) => updateStyleItem(styleKey, 'fontSize', Math.max(10, Math.min(96, parseInt(e.target.value, 10) || item.fontSize)))}
                            style={{ width: '48px', padding: '2px 5px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '11.5px', fontWeight: 600, textAlign: 'right' }}
                          />
                          <span style={{ fontSize: '11px', color: '#64748b' }}>px</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={10}
                        max={72}
                        value={Math.min(72, item.fontSize)}
                        onChange={(e) => updateStyleItem(styleKey, 'fontSize', parseInt(e.target.value, 10))}
                        style={{ accentColor: '#2563eb' }}
                      />
                    </div>

                    {/* Font Weight (filtered to supported weights for the chosen font!) */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <label style={{ fontSize: '12px', color: '#475569' }}>Font Weight</label>
                      <select
                        value={supportedWeights.includes(item.fontWeight) ? item.fontWeight : supportedWeights[0]}
                        onChange={(e) => updateStyleItem(styleKey, 'fontWeight', parseInt(e.target.value, 10))}
                        style={{ padding: '5px 8px', borderRadius: '6px', border: '1px solid #cbd5e1', fontSize: '12px', backgroundColor: '#ffffff' }}
                      >
                        {supportedWeights.map((w) => (
                          <option key={w} value={w}>{w} - {WEIGHT_LABELS[w] || 'Weight'}</option>
                        ))}
                      </select>
                    </div>

                    {/* Text Case */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <label style={{ fontSize: '12px', color: '#475569' }}>Text Case</label>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '3px', padding: '2px', borderRadius: '6px', background: '#e2e8f0' }}>
                        {([
                          { label: 'Default', value: 'none' },
                          { label: 'UPPER', value: 'uppercase' },
                          { label: 'Title', value: 'capitalize' },
                          { label: 'lower', value: 'lowercase' },
                        ] as const).map((opt) => {
                          const active = (item.textTransform || 'none') === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => updateStyleItem(styleKey, 'textTransform', opt.value)}
                              style={{
                                border: 0,
                                borderRadius: '4px',
                                padding: '4px 2px',
                                fontSize: '11px',
                                fontWeight: active ? 700 : 500,
                                background: active ? '#ffffff' : 'transparent',
                                color: active ? '#2563eb' : '#475569',
                                cursor: 'pointer',
                              }}
                            >
                              {opt.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Line Height + Quick Presets */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={{ fontSize: '12px', color: '#475569' }}>Line Height</label>
                        <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                          {[
                            { label: 'Tight', val: 1.15 },
                            { label: 'Norm', val: 1.5 },
                            { label: 'Loose', val: 1.8 },
                          ].map((p) => (
                            <button
                              key={p.label}
                              type="button"
                              onClick={() => updateStyleItem(styleKey, 'lineHeight', p.val)}
                              style={{
                                border: '1px solid #cbd5e1',
                                borderRadius: '4px',
                                padding: '1px 5px',
                                fontSize: '10px',
                                fontWeight: 600,
                                background: Math.abs(item.lineHeight - p.val) < 0.06 ? '#eff6ff' : '#ffffff',
                                color: Math.abs(item.lineHeight - p.val) < 0.06 ? '#2563eb' : '#64748b',
                                cursor: 'pointer',
                              }}
                            >
                              {p.label}
                            </button>
                          ))}
                          <span style={{ fontSize: '11.5px', fontWeight: 600, minWidth: '28px', textAlign: 'right' }}>{item.lineHeight}</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={0.9}
                        max={2.2}
                        step={0.05}
                        value={item.lineHeight}
                        onChange={(e) => updateStyleItem(styleKey, 'lineHeight', parseFloat(e.target.value))}
                        style={{ accentColor: '#2563eb' }}
                      />
                    </div>

                    {/* Letter Spacing */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <label style={{ fontSize: '12px', color: '#475569' }}>Letter Spacing</label>
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <input
                            type="number"
                            min={-4}
                            max={10}
                            step={0.1}
                            value={item.letterSpacing}
                            onChange={(e) => updateStyleItem(styleKey, 'letterSpacing', Math.max(-4, Math.min(10, parseFloat(e.target.value) || 0)))}
                            style={{ width: '48px', padding: '2px 5px', borderRadius: '4px', border: '1px solid #cbd5e1', fontSize: '11.5px', fontWeight: 600, textAlign: 'right' }}
                          />
                          <span style={{ fontSize: '11px', color: '#64748b' }}>px</span>
                        </div>
                      </div>
                      <input
                        type="range"
                        min={-2}
                        max={6}
                        step={0.1}
                        value={Math.max(-2, Math.min(6, item.letterSpacing))}
                        onChange={(e) => updateStyleItem(styleKey, 'letterSpacing', parseFloat(e.target.value))}
                        style={{ accentColor: '#2563eb' }}
                      />
                    </div>

                    {/* Reset single style */}
                    <button
                      type="button"
                      onClick={() => {
                        const def = DEFAULT_TYPOGRAPHY_STYLES[styleKey];
                        updateTheme({
                          typography: {
                            ...typography,
                            styles: {
                              ...typography.styles,
                              [styleKey]: { ...def },
                            },
                          },
                        });
                      }}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: '5px',
                        padding: '6px 10px',
                        borderRadius: '6px',
                        border: '1px solid #e2e8f0',
                        backgroundColor: '#ffffff',
                        color: '#475569',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        cursor: 'pointer',
                        marginTop: '2px',
                      }}
                    >
                      <RotateCcw size={12} /> Reset {meta.label}
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* TAB 3: UPLOAD FONT PACKS */}
      {activeTab === 'packs' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div style={{
            padding: '14px',
            borderRadius: '10px',
            border: '1px dashed #cbd5e1',
            backgroundColor: '#f8fafc',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Sparkles size={15} color="#0f172a" />
              <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>
                Upload Custom Font Pack
              </span>
            </div>
            <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b', lineHeight: 1.45 }}>
              Upload `.woff2`, `.woff`, `.ttf`, or `.otf` font files to use your proprietary brand typeface across the entire website.
            </p>
            <input
              type="text"
              value={customPackName}
              onChange={(e) => setCustomPackName(e.target.value)}
              placeholder="Font family name (optional)"
              style={{
                padding: '7px 10px',
                borderRadius: '7px',
                border: '1px solid #cbd5e1',
                fontSize: '12px',
                backgroundColor: '#ffffff',
              }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept=".woff2,.woff,.ttf,.otf"
              onChange={handleFontUpload}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '7px',
                padding: '9px 12px',
                borderRadius: '8px',
                border: 'none',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <UploadCloud size={15} />
              Choose Font File (.woff2 / .ttf / .otf)
            </button>
            {uploadError && (
              <span style={{ fontSize: '11.5px', color: '#dc2626', fontWeight: 500 }}>{uploadError}</span>
            )}
          </div>

          {uploadedFonts.length === 0 ? (
            <div style={{
              padding: '18px',
              textAlign: 'center',
              borderRadius: '10px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#ffffff',
              color: '#94a3b8',
              fontSize: '12px',
            }}>
              No custom font packs uploaded yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {uploadedFonts.map((pack) => (
                <div
                  key={pack.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '9px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '9px', minWidth: 0 }}>
                    <Type size={15} color="#2563eb" style={{ flexShrink: 0 }} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', fontFamily: formatFontStack(pack.family) }}>
                        {pack.family}
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#64748b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {pack.name} • {pack.format.toUpperCase()}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeUploadedFont(pack.id)}
                    title="Delete font pack"
                    style={{ border: 'none', background: 'none', color: '#94a3b8', cursor: 'pointer', padding: '4px' }}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>
    </div>
  );
};
