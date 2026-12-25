import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Pipette, Plus, Ban, RotateCcw } from 'lucide-react';
import { useSiteStore } from '../../../store/siteStore';
import { getDefaultTheme } from '../theme/themePresets';

interface ColorPickerPopoverProps {
  value?: string;
  onChange: (color: string) => void;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  style?: React.CSSProperties;
  allowTransparent?: boolean;
  allowInherit?: boolean;
  inheritValue?: string;
}

function parseColorAlpha(colorStr: string): { hex: string; alpha: number } {
  if (!colorStr || colorStr === 'inherit' || colorStr === 'transparent') return { hex: '#000000', alpha: colorStr === 'transparent' ? 0 : 100 };
  const trimmed = colorStr.trim();
  const rgbaMatch = trimmed.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
  if (rgbaMatch) {
    const r = Math.min(255, Number(rgbaMatch[1])).toString(16).padStart(2, '0');
    const g = Math.min(255, Number(rgbaMatch[2])).toString(16).padStart(2, '0');
    const b = Math.min(255, Number(rgbaMatch[3])).toString(16).padStart(2, '0');
    const a = rgbaMatch[4] !== undefined ? Math.max(0, Math.min(1, Number(rgbaMatch[4]))) : 1;
    return { hex: `#${r}${g}${b}`, alpha: Math.round(a * 100) };
  }
  if (/^#[0-9a-f]{6}$/i.test(trimmed)) {
    return { hex: trimmed.toLowerCase(), alpha: 100 };
  }
  if (/^#[0-9a-f]{3}$/i.test(trimmed)) {
    const r = trimmed[1] + trimmed[1];
    const g = trimmed[2] + trimmed[2];
    const b = trimmed[3] + trimmed[3];
    return { hex: `#${r}${g}${b}`.toLowerCase(), alpha: 100 };
  }
  if (/^#[0-9a-f]{8}$/i.test(trimmed)) {
    const alphaByte = parseInt(trimmed.slice(7, 9), 16);
    return { hex: trimmed.slice(0, 7).toLowerCase(), alpha: Math.round((alphaByte / 255) * 100) };
  }
  return { hex: '#000000', alpha: 100 };
}

function formatHexWithAlpha(hex: string, alphaPercent: number): string {
  const cleanHex = /^#[0-9a-f]{6}$/i.test(hex) ? hex : '#000000';
  if (alphaPercent >= 100) return cleanHex;
  if (alphaPercent <= 0) return 'transparent';
  const r = parseInt(cleanHex.slice(1, 3), 16);
  const g = parseInt(cleanHex.slice(3, 5), 16);
  const b = parseInt(cleanHex.slice(5, 7), 16);
  const a = Number((alphaPercent / 100).toFixed(2));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export const ColorPickerPopover: React.FC<ColorPickerPopoverProps> = ({
  value,
  onChange,
  size = 'md',
  className,
  style,
  allowTransparent = true,
  allowInherit = true,
  inheritValue = 'inherit',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSavingCustom, setIsSavingCustom] = useState(false);
  const [newCustomName, setNewCustomName] = useState('');
  const [popoverPos, setPopoverPos] = useState({
    top: 0,
    left: 0,
    width: 312,
    isAbove: false,
    arrowLeft: 40,
  });
  const triggerRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const nativePickerRef = useRef<HTMLInputElement>(null);

  const { theme, addCustomColor } = useSiteStore();
  const defaultPalette = getDefaultTheme().palette;
  const palette = theme?.palette || defaultPalette;
  const customColors = theme?.customColors || [];

  const isInheritedValue = value === 'inherit' || value === '' || value === undefined;
  const parsed = parseColorAlpha(value || '#000000');
  const currentHex = parsed.hex;
  const currentAlpha = value === 'transparent' ? 0 : parsed.alpha;

  // 1. Active Theme Kit palette tokens (deduplicated)
  const rawThemeTokens = [
    { label: 'Primary', color: palette.brand?.primary || '#000000' },
    { label: 'Secondary', color: palette.brand?.secondary || '#262626' },
    { label: 'Accent', color: palette.brand?.accent || '#52525b' },
    { label: 'Background', color: palette.background?.background || '#ffffff' },
    { label: 'Surface', color: palette.background?.surface || '#f4f4f5' },
    { label: 'Section Bg', color: palette.background?.sectionBg || '#ffffff' },
    { label: 'Heading', color: palette.text?.heading || '#000000' },
    { label: 'Body Text', color: palette.text?.body || '#18181b' },
    { label: 'Border', color: palette.border?.border || '#e4e4e7' },
  ];

  const uniqueThemeSwatches: { label: string; color: string; aliases: string[] }[] = [];
  const themeHexSet = new Set<string>();

  for (const token of rawThemeTokens) {
    if (!token.color) continue;
    const hex = token.color.toLowerCase().trim();
    const existing = uniqueThemeSwatches.find(s => s.color === hex);
    if (existing) {
      if (!existing.aliases.includes(token.label)) {
        existing.aliases.push(token.label);
        if (existing.aliases.length === 2) {
          existing.label = `${existing.aliases[0]} / ${existing.aliases[1]}`;
        }
      }
    } else {
      themeHexSet.add(hex);
      uniqueThemeSwatches.push({
        label: token.label,
        color: hex,
        aliases: [token.label],
      });
    }
  }

  const updatePosition = () => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const sidebar = triggerRef.current.closest('aside') || document.querySelector('aside');
    let left = 0;
    let popoverWidth = 312;

    if (sidebar) {
      const sRect = sidebar.getBoundingClientRect();
      popoverWidth = Math.min(312, Math.max(268, sRect.width - 24));
      left = sRect.left + (sRect.width - popoverWidth) / 2;
    } else {
      popoverWidth = 292;
      left = rect.left;
      if (left + popoverWidth > window.innerWidth - 12) {
        left = window.innerWidth - popoverWidth - 12;
      }
      if (left < 12) left = 12;
    }

    const popoverHeight = popoverRef.current ? popoverRef.current.offsetHeight : 360;
    const spaceBelow = window.innerHeight - rect.bottom - 12;
    const spaceAbove = rect.top - 54;

    let isAbove = false;
    let top = 0;

    if (spaceBelow >= popoverHeight + 8) {
      isAbove = false;
      top = rect.bottom + 8;
    } else if (spaceAbove >= popoverHeight + 8) {
      isAbove = true;
      top = rect.top - popoverHeight - 8;
    } else if (spaceBelow >= spaceAbove) {
      isAbove = false;
      top = Math.max(54, window.innerHeight - popoverHeight - 12);
    } else {
      isAbove = true;
      top = Math.max(54, rect.top - popoverHeight - 8);
    }

    const triggerCenter = rect.left + rect.width / 2;
    const arrowLeft = Math.max(20, Math.min(popoverWidth - 20, triggerCenter - left));

    setPopoverPos({ top, left, width: popoverWidth, isAbove, arrowLeft });
  };

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isOpen) {
      updatePosition();
      setIsOpen(true);
      setIsSavingCustom(false);
    } else {
      setIsOpen(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      updatePosition();
    }
  }, [isOpen, customColors.length, isSavingCustom]);

  useEffect(() => {
    if (!isOpen) return;

    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    const handleResizeOrScroll = () => updatePosition();

    window.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('resize', handleResizeOrScroll);
    window.addEventListener('scroll', handleResizeOrScroll, true);

    return () => {
      window.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleResizeOrScroll);
      window.removeEventListener('scroll', handleResizeOrScroll, true);
    };
  }, [isOpen]);

  const handleEyeDropper = async () => {
    if (typeof window !== 'undefined' && 'EyeDropper' in window) {
      try {
        const eyeDropper = new (window as any).EyeDropper();
        const result = await eyeDropper.open();
        if (result?.sRGBHex) {
          onChange(result.sRGBHex);
        }
      } catch {
        // cancelled
      }
    } else if (nativePickerRef.current) {
      nativePickerRef.current.click();
    }
  };

  const handleSaveCustom = () => {
    const colorToSave = value && value !== 'transparent' ? value : currentHex;
    addCustomColor(newCustomName.trim() || `Custom ${customColors.length + 1}`, colorToSave);
    setNewCustomName('');
    setIsSavingCustom(false);
  };

  const sizeDimensions = {
    sm: { width: '22px', height: '22px', borderRadius: '5px' },
    md: { width: '28px', height: '28px', borderRadius: '6px' },
    lg: { width: '34px', height: '34px', borderRadius: '8px' },
  }[size];

  const isTransparent = !value || value === 'transparent';

  return (
    <>
      <div
        ref={triggerRef}
        onClick={handleToggle}
        className={className}
        title="Click to choose color"
        style={{
          ...sizeDimensions,
          position: 'relative',
          backgroundColor: isTransparent ? '#ffffff' : value,
          backgroundImage: isTransparent
            ? 'linear-gradient(45deg, #e2e8f0 25%, transparent 25%), linear-gradient(-45deg, #e2e8f0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #e2e8f0 75%), linear-gradient(-45deg, transparent 75%, #e2e8f0 75%)'
            : undefined,
          backgroundSize: isTransparent ? '8px 8px' : undefined,
          backgroundPosition: isTransparent ? '0 0, 0 4px, 4px -4px, -4px 0' : undefined,
          border: '1px solid #cbd5e1',
          boxShadow: '0 1px 2px rgba(0,0,0,0.08)',
          cursor: 'pointer',
          flexShrink: 0,
          transition: 'transform 0.1s ease, box-shadow 0.1s ease',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          ...style,
        }}
      >
        <div style={{
          position: 'absolute',
          inset: 0,
          borderRadius: sizeDimensions.borderRadius,
          boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.06)',
          pointerEvents: 'none',
        }} />
      </div>

      {isOpen && createPortal(
        <div
          ref={popoverRef}
          onClick={(e) => e.stopPropagation()}
          style={{
            position: 'fixed',
            top: `${popoverPos.top}px`,
            left: `${popoverPos.left}px`,
            width: `${popoverPos.width}px`,
            maxHeight: '80vh',
            overflowY: 'auto',
            backgroundColor: '#ffffff',
            borderRadius: '12px',
            boxShadow: '0 14px 40px -4px rgba(0, 0, 0, 0.2), 0 4px 12px -2px rgba(0, 0, 0, 0.08), 0 0 0 1px rgba(0, 0, 0, 0.08)',
            zIndex: 999999,
            padding: '14px',
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            fontFamily: 'Inter, -apple-system, sans-serif',
            boxSizing: 'border-box',
          }}
        >
          {/* Pointer Arrow */}
          <div
            style={{
              position: 'absolute',
              [popoverPos.isAbove ? 'bottom' : 'top']: '-5px',
              left: `${popoverPos.arrowLeft}px`,
              width: '10px',
              height: '10px',
              backgroundColor: '#ffffff',
              transform: 'translateX(-50%) rotate(45deg)',
              borderLeft: popoverPos.isAbove ? 'none' : '1px solid rgba(0,0,0,0.1)',
              borderTop: popoverPos.isAbove ? 'none' : '1px solid rgba(0,0,0,0.1)',
              borderRight: popoverPos.isAbove ? '1px solid rgba(0,0,0,0.1)' : 'none',
              borderBottom: popoverPos.isAbove ? '1px solid rgba(0,0,0,0.1)' : 'none',
              zIndex: 1,
            }}
          />

          {/* 1. TOP: Color Selection Controls (Spectrum Picker, Hex Input, Opacity, Eyedropper) */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '7px' }}>
              <label
                title="Open native color spectrum"
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: '7px',
                  backgroundColor: isTransparent ? '#ffffff' : (value || currentHex),
                  border: '1px solid #cbd5e1',
                  boxShadow: 'inset 0 0 0 1px rgba(0,0,0,0.08)',
                  flexShrink: 0,
                  cursor: 'pointer',
                  position: 'relative',
                  overflow: 'hidden',
                }}
              >
                <input
                  ref={nativePickerRef}
                  type="color"
                  value={currentHex}
                  onChange={(e) => onChange(currentAlpha < 100 && currentAlpha > 0 ? formatHexWithAlpha(e.target.value, currentAlpha) : e.target.value)}
                  style={{ position: 'absolute', inset: 0, opacity: 0, width: '100%', height: '100%', cursor: 'pointer' }}
                />
              </label>
              <input
                type="text"
                value={value || ''}
                onChange={(e) => onChange(e.target.value)}
                placeholder="#000000"
                style={{
                  flex: 1,
                  minWidth: 0,
                  padding: '6px 8px',
                  fontSize: '12px',
                  fontFamily: 'monospace',
                  fontWeight: 600,
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  outline: 'none',
                  color: '#0f172a',
                  backgroundColor: '#f8fafc',
                }}
              />
              <button
                type="button"
                onClick={handleEyeDropper}
                title="Eyedropper"
                style={{
                  width: '30px',
                  height: '30px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid #cbd5e1',
                  borderRadius: '6px',
                  backgroundColor: '#ffffff',
                  color: '#475569',
                  cursor: 'pointer',
                  flexShrink: 0,
                }}
              >
                <Pipette size={14} />
              </button>
              {allowTransparent && (
                <button
                  type="button"
                  onClick={() => onChange('transparent')}
                  title="Transparent / Clear"
                  style={{
                    width: '30px',
                    height: '30px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: value === 'transparent' ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                    borderRadius: '6px',
                    backgroundColor: value === 'transparent' ? '#eff6ff' : '#ffffff',
                    color: '#64748b',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <Ban size={13} />
                </button>
              )}
              {allowInherit && (
                <button
                  type="button"
                  onClick={() => onChange(inheritValue)}
                  title="Inherit from Theme"
                  style={{
                    height: '30px',
                    padding: '0 8px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '4px',
                    border: isInheritedValue ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                    borderRadius: '6px',
                    backgroundColor: isInheritedValue ? '#eff6ff' : '#ffffff',
                    color: isInheritedValue ? '#1d4ed8' : '#475569',
                    fontSize: '10.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  <RotateCcw size={11} />
                  <span>Inherit</span>
                </button>
              )}
            </div>

            {/* Opacity Slider */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '11px', fontWeight: 500, color: '#64748b', width: '48px' }}>
                Opacity
              </span>
              <input
                type="range"
                min={0}
                max={100}
                value={currentAlpha}
                onChange={(e) => onChange(formatHexWithAlpha(currentHex, Number(e.target.value)))}
                style={{ flex: 1, accentColor: '#2563eb', cursor: 'pointer' }}
              />
              <span style={{ fontSize: '11px', fontWeight: 600, color: '#334155', width: '34px', textAlign: 'right' }}>
                {currentAlpha}%
              </span>
            </div>
          </div>

          {/* 2. CUSTOM COLORS */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                Custom Colors
              </span>
              <button
                type="button"
                onClick={() => setIsSavingCustom(!isSavingCustom)}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '3px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#2563eb',
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '2px 4px',
                }}
              >
                <Plus size={12} /> Save Current
              </button>
            </div>

            {isSavingCustom && (
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <input
                  type="text"
                  value={newCustomName}
                  onChange={(e) => setNewCustomName(e.target.value)}
                  placeholder="Color name (e.g. Brand Coral)"
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleSaveCustom();
                  }}
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '5px 8px',
                    fontSize: '11px',
                    border: '1px solid #cbd5e1',
                    borderRadius: '6px',
                  }}
                />
                <button
                  type="button"
                  onClick={handleSaveCustom}
                  style={{
                    padding: '5px 10px',
                    fontSize: '11px',
                    fontWeight: 600,
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                  }}
                >
                  Save
                </button>
              </div>
            )}

            {customColors.length > 0 ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
                {customColors.map((cc) => {
                  const isSelected = value?.toLowerCase() === cc.value.toLowerCase();
                  return (
                    <button
                      key={cc.id}
                      type="button"
                      onClick={() => onChange(cc.value)}
                      title={`${cc.name}: ${cc.value}`}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '7px',
                        padding: '5px 8px',
                        backgroundColor: isSelected ? '#eff6ff' : '#f8fafc',
                        border: isSelected ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                        borderRadius: '6px',
                        cursor: 'pointer',
                        textAlign: 'left',
                        minWidth: 0,
                      }}
                    >
                      <span
                        style={{
                          width: '13px',
                          height: '13px',
                          borderRadius: '4px',
                          backgroundColor: cc.value,
                          border: '1px solid rgba(0,0,0,0.16)',
                          flexShrink: 0,
                        }}
                      />
                      <span style={{ fontSize: '11px', fontWeight: 500, color: '#1e293b', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {cc.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <span style={{ fontSize: '11px', color: '#94a3b8' }}>
                No custom colors yet. Save colors here or in Design → Colors.
              </span>
            )}
          </div>

          {/* 3. DEFAULT THEME COLORS */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', borderTop: '1px solid #f1f5f9', paddingTop: '10px' }}>
            <span style={{ fontSize: '10px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
              Theme Colors
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '5px' }}>
              {uniqueThemeSwatches.map((item) => {
                const isSelected = value?.toLowerCase() === item.color.toLowerCase();
                return (
                  <button
                    key={item.color}
                    type="button"
                    onClick={() => onChange(item.color)}
                    title={`${item.aliases.join(' & ')}: ${item.color}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '7px',
                      padding: '5px 8px',
                      backgroundColor: isSelected ? '#eff6ff' : '#f8fafc',
                      border: isSelected ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                      borderRadius: '6px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      minWidth: 0,
                    }}
                  >
                    <div style={{
                      width: '13px',
                      height: '13px',
                      borderRadius: '50%',
                      backgroundColor: item.color,
                      border: '1px solid rgba(0,0,0,0.16)',
                      flexShrink: 0,
                    }} />
                    <span style={{
                      fontSize: '11px',
                      fontWeight: 500,
                      color: '#334155',
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}>
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>,
        document.body
      )}
    </>
  );
};
