import React, { useState } from 'react';
import { ChevronDown, ChevronRight, Plus, Trash2, Palette, ShieldCheck } from 'lucide-react';
import { useSiteStore } from '../../../../store/siteStore';
import type { ThemeColorPalette } from '../themePresets';
import { ColorPickerPopover } from '../../ui/ColorPickerPopover';
import { deriveCompoundSchemes, evaluateContrast } from '../themeContrast';

interface ColorItemProps {
  label: string;
  value: string;
  onChange: (newValue: string) => void;
  description?: string;
}

const ColorItem: React.FC<ColorItemProps> = ({ label, value, onChange, description }) => (
  <div style={{
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: '8px 0',
    borderBottom: '1px solid #f1f5f9',
    gap: '8px',
  }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
      <ColorPickerPopover value={value} onChange={onChange} size="md" allowInherit={false} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', minWidth: 0 }}>
        <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#1e293b' }}>{label}</span>
        {description && (
          <span style={{ fontSize: '11px', color: '#94a3b8', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {description}
          </span>
        )}
      </div>
    </div>

    <input
      type="text"
      value={value || ''}
      onChange={(e) => onChange(e.target.value)}
      placeholder="#000000"
      style={{
        width: '82px',
        padding: '5px 7px',
        fontSize: '11.5px',
        fontFamily: 'monospace',
        border: '1px solid #cbd5e1',
        borderRadius: '6px',
        color: '#334155',
        backgroundColor: '#ffffff',
        textAlign: 'center',
        flexShrink: 0,
      }}
    />
  </div>
);

export const ColorPalettePanel: React.FC = () => {
  const { theme, updateTheme, addCustomColor, updateCustomColor, removeCustomColor } = useSiteStore();
  const palette = theme.palette;
  const customColors = theme.customColors || [];

  const [isCreatingCustom, setIsCreatingCustom] = useState(false);
  const [newColorName, setNewColorName] = useState('');
  const [newColorValue, setNewColorValue] = useState('#000000');

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({
    brand: false,
    background: false,
    text: false,
    border: true,
    states: true,
  });

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const updatePaletteSection = <K extends keyof ThemeColorPalette>(
    section: K,
    key: keyof ThemeColorPalette[K],
    val: string
  ) => {
    updateTheme({
      palette: {
        ...palette,
        [section]: {
          ...palette[section],
          [key]: val,
        },
      },
    });
  };

  const handleCreateCustom = () => {
    const trimmed = newColorName.trim();
    if (!trimmed) return;
    addCustomColor(trimmed, newColorValue);
    setNewColorName('');
    setNewColorValue('#000000');
    setIsCreatingCustom(false);
  };

  const compoundSchemes = deriveCompoundSchemes(palette);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* COMPOUND COLOR SCHEMES & LIVE WCAG CONTRAST CHECK */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.06em', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
            <ShieldCheck size={13} color="#2563eb" /> Color Schemes &amp; WCAG
          </span>
          <span style={{ fontSize: '10.5px', color: '#64748b' }}>Auto-synced</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px' }}>
          {compoundSchemes.map((scheme) => {
            const check = evaluateContrast(scheme.text, scheme.bg);
            return (
              <div
                key={scheme.id}
                style={{
                  padding: '9px 10px',
                  borderRadius: '8px',
                  backgroundColor: scheme.bg,
                  color: scheme.text,
                  border: `1px solid ${scheme.border}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '4px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 700, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {scheme.name.split('·')[1]?.trim() || scheme.name}
                  </span>
                  <span
                    title={`Contrast ratio ${check.ratio}:1`}
                    style={{
                      fontSize: '9.5px',
                      fontWeight: 700,
                      padding: '1px 5px',
                      borderRadius: '4px',
                      color: check.color,
                      backgroundColor: check.bg,
                      flexShrink: 0,
                    }}
                  >
                    {check.level}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '3px', backgroundColor: scheme.accent, border: '1px solid rgba(0,0,0,0.12)' }} />
                  <span style={{ fontSize: '10px', opacity: 0.8 }}>{check.ratio}:1</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* TOP: CREATE & MANAGE CUSTOM COLORS */}
      <div style={{
        border: '1px solid #e2e8f0',
        borderRadius: '10px',
        backgroundColor: '#ffffff',
        overflow: 'hidden',
      }}>
        <div style={{
          padding: '10px 14px',
          backgroundColor: '#f8fafc',
          borderBottom: '1px solid #e2e8f0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
            <Palette size={14} color="#0f172a" />
            <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>
              Custom Colors
            </span>
            <span style={{
              fontSize: '10px',
              fontWeight: 600,
              color: '#64748b',
              backgroundColor: '#e2e8f0',
              padding: '1px 6px',
              borderRadius: '999px',
            }}>
              {customColors.length}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setIsCreatingCustom((prev) => !prev)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              padding: '5px 10px',
              borderRadius: '7px',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontSize: '11.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Plus size={13} />
            Add
          </button>
        </div>

        <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {isCreatingCustom && (
            <div style={{
              padding: '10px',
              borderRadius: '8px',
              backgroundColor: '#f8fafc',
              border: '1px solid #cbd5e1',
              display: 'flex',
              flexDirection: 'column',
              gap: '8px',
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ColorPickerPopover
                  value={newColorValue}
                  onChange={setNewColorValue}
                  size="md"
                  allowTransparent={false}
                />
                <input
                  type="text"
                  value={newColorName}
                  onChange={(e) => setNewColorName(e.target.value)}
                  placeholder="Color name (e.g. Sand Beige)"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleCreateCustom();
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '6px 9px',
                    fontSize: '12px',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    backgroundColor: '#ffffff',
                  }}
                />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                <input
                  type="text"
                  value={newColorValue}
                  onChange={(e) => setNewColorValue(e.target.value)}
                  style={{
                    width: '92px',
                    padding: '4px 7px',
                    fontSize: '11.5px',
                    fontFamily: 'monospace',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                    backgroundColor: '#ffffff',
                  }}
                />
                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    type="button"
                    onClick={() => setIsCreatingCustom(false)}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      color: '#475569',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleCreateCustom}
                    disabled={!newColorName.trim()}
                    style={{
                      padding: '5px 12px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: newColorName.trim() ? '#2563eb' : '#94a3b8',
                      color: '#ffffff',
                      fontSize: '11.5px',
                      fontWeight: 600,
                      cursor: newColorName.trim() ? 'pointer' : 'not-allowed',
                    }}
                  >
                    Save Color
                  </button>
                </div>
              </div>
            </div>
          )}

          {customColors.length === 0 && !isCreatingCustom ? (
            <p style={{ margin: 0, fontSize: '11.5px', color: '#64748b', lineHeight: 1.45 }}>
              Create named custom colors to reuse them in every color picker across Pages, Header, Footer, and PDP blocks.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              {customColors.map((cc) => (
                <div
                  key={cc.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '6px 8px',
                    borderRadius: '8px',
                    border: '1px solid #e2e8f0',
                    backgroundColor: '#fafbfc',
                  }}
                >
                  <ColorPickerPopover
                    value={cc.value}
                    onChange={(val) => updateCustomColor(cc.id, { value: val })}
                    size="sm"
                    allowTransparent={false}
                  />
                  <input
                    type="text"
                    value={cc.name}
                    onChange={(e) => updateCustomColor(cc.id, { name: e.target.value })}
                    style={{
                      flex: 1,
                      minWidth: 0,
                      padding: '4px 6px',
                      fontSize: '12px',
                      fontWeight: 600,
                      border: '1px solid transparent',
                      borderRadius: '5px',
                      backgroundColor: 'transparent',
                      color: '#0f172a',
                    }}
                  />
                  <span style={{ fontSize: '11px', fontFamily: 'monospace', color: '#64748b' }}>
                    {cc.value}
                  </span>
                  <button
                    type="button"
                    onClick={() => removeCustomColor(cc.id)}
                    title="Delete custom color"
                    style={{
                      padding: '4px',
                      border: 'none',
                      background: 'none',
                      color: '#94a3b8',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ESSENTIAL GLOBAL COLOR CATEGORIES */}
      {/* 1. BRAND */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
        <div
          onClick={() => toggleGroup('brand')}
          style={{
            padding: '10px 14px',
            backgroundColor: '#f8fafc',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            userSelect: 'none',
          }}
        >
          <div>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>Brand</span>
            <span style={{ marginLeft: '8px', fontSize: '11px', color: '#94a3b8' }}>Primary, Secondary, Accent</span>
          </div>
          {collapsedGroups.brand ? <ChevronRight size={16} color="#64748b" /> : <ChevronDown size={16} color="#64748b" />}
        </div>
        {!collapsedGroups.brand && (
          <div style={{ padding: '4px 14px 8px', backgroundColor: '#ffffff' }}>
            <ColorItem
              label="Primary"
              value={palette.brand.primary}
              onChange={(v) => updatePaletteSection('brand', 'primary', v)}
              description="Primary CTAs, active highlights"
            />
            <ColorItem
              label="Secondary"
              value={palette.brand.secondary}
              onChange={(v) => updatePaletteSection('brand', 'secondary', v)}
              description="Supporting actions & hover fills"
            />
            <ColorItem
              label="Accent"
              value={palette.brand.accent}
              onChange={(v) => updatePaletteSection('brand', 'accent', v)}
              description="Badges, ratings & sale tags"
            />
            <ColorItem
              label="Link"
              value={palette.brand.link}
              onChange={(v) => updatePaletteSection('brand', 'link', v)}
              description="Hyperlinks & text CTAs"
            />
          </div>
        )}
      </div>

      {/* 2. SURFACES & BACKGROUNDS */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
        <div
          onClick={() => toggleGroup('background')}
          style={{
            padding: '10px 14px',
            backgroundColor: '#f8fafc',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            userSelect: 'none',
          }}
        >
          <div>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>Surfaces &amp; Backgrounds</span>
          </div>
          {collapsedGroups.background ? <ChevronRight size={16} color="#64748b" /> : <ChevronDown size={16} color="#64748b" />}
        </div>
        {!collapsedGroups.background && (
          <div style={{ padding: '4px 14px 8px', backgroundColor: '#ffffff' }}>
            <ColorItem
              label="Page Background"
              value={palette.background.background}
              onChange={(v) => updatePaletteSection('background', 'background', v)}
              description="Main canvas background"
            />
            <ColorItem
              label="Surface / Card"
              value={palette.background.surface}
              onChange={(v) => updatePaletteSection('background', 'surface', v)}
              description="Product cards, drawers, inputs"
            />
            <ColorItem
              label="Section Background"
              value={palette.background.sectionBg}
              onChange={(v) => updatePaletteSection('background', 'sectionBg', v)}
              description="Default section fill"
            />
            <ColorItem
              label="Container"
              value={palette.background.containerBg}
              onChange={(v) => updatePaletteSection('background', 'containerBg', v)}
              description="Inner content containers"
            />
            <ColorItem
              label="Footer Background"
              value={palette.background.footerBg || '#09090b'}
              onChange={(v) => updatePaletteSection('background', 'footerBg', v)}
              description="Global site footer background"
            />
          </div>
        )}
      </div>

      {/* 3. TYPOGRAPHY & TEXT */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
        <div
          onClick={() => toggleGroup('text')}
          style={{
            padding: '10px 14px',
            backgroundColor: '#f8fafc',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            userSelect: 'none',
          }}
        >
          <div>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>Text &amp; Contrast</span>
          </div>
          {collapsedGroups.text ? <ChevronRight size={16} color="#64748b" /> : <ChevronDown size={16} color="#64748b" />}
        </div>
        {!collapsedGroups.text && (
          <div style={{ padding: '4px 14px 8px', backgroundColor: '#ffffff' }}>
            <ColorItem
              label="Heading"
              value={palette.text.heading}
              onChange={(v) => updatePaletteSection('text', 'heading', v)}
              description="H1–H4 titles"
            />
            <ColorItem
              label="Subheading"
              value={palette.text.subheading}
              onChange={(v) => updatePaletteSection('text', 'subheading', v)}
              description="Section subtitles"
            />
            <ColorItem
              label="Body"
              value={palette.text.body}
              onChange={(v) => updatePaletteSection('text', 'body', v)}
              description="Paragraphs & descriptions"
            />
            <ColorItem
              label="Muted"
              value={palette.text.muted}
              onChange={(v) => updatePaletteSection('text', 'muted', v)}
              description="Captions & metadata"
            />
            <ColorItem
              label="Inverse"
              value={palette.text.inverse}
              onChange={(v) => updatePaletteSection('text', 'inverse', v)}
              description="Text on dark buttons/banners"
            />
            <ColorItem
              label="Footer Text"
              value={palette.text.footerText || '#ffffff'}
              onChange={(v) => updatePaletteSection('text', 'footerText', v)}
              description="Primary footer copy & links"
            />
            <ColorItem
              label="Footer Muted"
              value={palette.text.footerMuted || '#a1a1aa'}
              onChange={(v) => updatePaletteSection('text', 'footerMuted', v)}
              description="Secondary footer captions"
            />
          </div>
        )}
      </div>

      {/* 4. BORDERS & DIVIDERS */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
        <div
          onClick={() => toggleGroup('border')}
          style={{
            padding: '10px 14px',
            backgroundColor: '#f8fafc',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            userSelect: 'none',
          }}
        >
          <div>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>Borders &amp; Dividers</span>
          </div>
          {collapsedGroups.border ? <ChevronRight size={16} color="#64748b" /> : <ChevronDown size={16} color="#64748b" />}
        </div>
        {!collapsedGroups.border && (
          <div style={{ padding: '4px 14px 8px', backgroundColor: '#ffffff' }}>
            <ColorItem
              label="Border"
              value={palette.border.border}
              onChange={(v) => updatePaletteSection('border', 'border', v)}
              description="Card & input outlines"
            />
            <ColorItem
              label="Divider"
              value={palette.border.divider}
              onChange={(v) => updatePaletteSection('border', 'divider', v)}
              description="Section & list dividers"
            />
            <ColorItem
              label="Footer Border"
              value={palette.border.footerBorder || '#27272a'}
              onChange={(v) => updatePaletteSection('border', 'footerBorder', v)}
              description="Footer internal dividers"
            />
          </div>
        )}
      </div>

      {/* 5. FEEDBACK STATES */}
      <div style={{ border: '1px solid #e2e8f0', borderRadius: '10px', overflow: 'hidden' }}>
        <div
          onClick={() => toggleGroup('states')}
          style={{
            padding: '10px 14px',
            backgroundColor: '#f8fafc',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            userSelect: 'none',
          }}
        >
          <div>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>Status &amp; Feedback</span>
          </div>
          {collapsedGroups.states ? <ChevronRight size={16} color="#64748b" /> : <ChevronDown size={16} color="#64748b" />}
        </div>
        {!collapsedGroups.states && (
          <div style={{ padding: '4px 14px 8px', backgroundColor: '#ffffff' }}>
            <ColorItem label="Success" value={palette.states.success} onChange={(v) => updatePaletteSection('states', 'success', v)} />
            <ColorItem label="Warning" value={palette.states.warning} onChange={(v) => updatePaletteSection('states', 'warning', v)} />
            <ColorItem label="Error" value={palette.states.error} onChange={(v) => updatePaletteSection('states', 'error', v)} />
            <ColorItem label="Info" value={palette.states.info} onChange={(v) => updatePaletteSection('states', 'info', v)} />
          </div>
        )}
      </div>
    </div>
  );
};
