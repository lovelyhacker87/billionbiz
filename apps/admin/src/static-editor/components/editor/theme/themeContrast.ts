// ============================================================
// THEME CONTRAST & COMPOUND COLOR SCHEME ENGINE
// Real-time WCAG 2.1 contrast checks + semantic color schemes
// ============================================================

import type { ThemeColorPalette } from './themePresets';

function parseHex(hex?: string): [number, number, number] | null {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.trim().replace('#', '');
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function relativeLuminance(rgb: [number, number, number]): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  const [r, g, b] = rgb.map(toLinear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(fg?: string, bg?: string): number {
  const c1 = parseHex(fg);
  const c2 = parseHex(bg);
  if (!c1 || !c2) return 0;
  const l1 = relativeLuminance(c1);
  const l2 = relativeLuminance(c2);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

export interface ContrastBadge {
  ratio: number;
  level: 'AAA' | 'AA' | 'AA+' | 'Low';
  color: string;
  bg: string;
}

export function evaluateContrast(fg?: string, bg?: string): ContrastBadge {
  const ratio = getContrastRatio(fg, bg);
  if (ratio >= 7) return { ratio, level: 'AAA', color: '#15803d', bg: '#dcfce7' };
  if (ratio >= 4.5) return { ratio, level: 'AA', color: '#1d4ed8', bg: '#dbeafe' };
  if (ratio >= 3) return { ratio, level: 'AA+', color: '#b45309', bg: '#fef3c7' };
  return { ratio, level: 'Low', color: '#b91c1c', bg: '#fee2e2' };
}

export interface CompoundColorScheme {
  id: 'base' | 'surface' | 'brand' | 'inverse';
  name: string;
  description: string;
  bg: string;
  text: string;
  accent: string;
  border: string;
}

export function deriveCompoundSchemes(palette: ThemeColorPalette): CompoundColorScheme[] {
  return [
    {
      id: 'base',
      name: 'Scheme 1 · Base',
      description: 'Default page canvas',
      bg: palette.background?.background || '#ffffff',
      text: palette.text?.heading || '#0f172a',
      accent: palette.brand?.primary || '#2563eb',
      border: palette.border?.border || '#e2e8f0',
    },
    {
      id: 'surface',
      name: 'Scheme 2 · Surface',
      description: 'Cards, bands & newsletter',
      bg: palette.background?.surface || '#f8fafc',
      text: palette.text?.body || '#334155',
      accent: palette.brand?.secondary || '#0f172a',
      border: palette.border?.divider || '#e2e8f0',
    },
    {
      id: 'brand',
      name: 'Scheme 3 · Accent',
      description: 'CTAs, promos & highlights',
      bg: palette.brand?.primary || '#2563eb',
      text: palette.text?.inverse || '#ffffff',
      accent: palette.brand?.accent || '#f59e0b',
      border: palette.brand?.primary || '#2563eb',
    },
    {
      id: 'inverse',
      name: 'Scheme 4 · Inverse',
      description: 'Footer & dark contrast bands',
      bg: palette.background?.footerBg || '#09090b',
      text: palette.text?.footerText || '#ffffff',
      accent: palette.brand?.accent || '#f59e0b',
      border: palette.border?.footerBorder || 'rgba(255,255,255,0.14)',
    },
  ];
}
