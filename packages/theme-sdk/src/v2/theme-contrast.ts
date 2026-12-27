/**
 * BillionBiz WCAG 2.1 Contrast Guard & Accessible Ink Suggestions
 * Pure math — zero browser dependencies, safe in API, Admin, and Storefront.
 */

export type ContrastLevel = 'AAA' | 'AA' | 'AA_LARGE' | 'FAIL';

export interface ContrastCheckResult {
  pair: string;
  foreground: string;
  background: string;
  ratio: number;
  level: ContrastLevel;
  passesAA: boolean;
  suggestedFg?: string;
}

export function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    const r = Number.parseInt(clean[0]! + clean[0]!, 16);
    const g = Number.parseInt(clean[1]! + clean[1]!, 16);
    const b = Number.parseInt(clean[2]! + clean[2]!, 16);
    return [r, g, b];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean) || /^[0-9a-fA-F]{8}$/.test(clean)) {
    const r = Number.parseInt(clean.slice(0, 2), 16);
    const g = Number.parseInt(clean.slice(2, 4), 16);
    const b = Number.parseInt(clean.slice(4, 6), 16);
    return [r, g, b];
  }
  return null;
}

function channelToLinear(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

export function relativeLuminance(hex: string): number | null {
  const rgb = hexToRgb(hex);
  if (!rgb) return null;
  const [r, g, b] = rgb;
  return 0.2126 * channelToLinear(r) + 0.7152 * channelToLinear(g) + 0.0722 * channelToLinear(b);
}

export function contrastRatio(foreground: string, background: string): number {
  const l1 = relativeLuminance(foreground);
  const l2 = relativeLuminance(background);
  if (l1 === null || l2 === null) return 1;
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return Math.round(((lighter + 0.05) / (darker + 0.05)) * 100) / 100;
}

export function classifyContrast(ratio: number): ContrastLevel {
  if (ratio >= 7) return 'AAA';
  if (ratio >= 4.5) return 'AA';
  if (ratio >= 3) return 'AA_LARGE';
  return 'FAIL';
}

export function suggestAccessibleInk(background: string): '#03313A' | '#111827' | '#FFFFFF' {
  const onDark = contrastRatio('#FFFFFF', background);
  const onBrandTeal = contrastRatio('#03313A', background);
  const onNearBlack = contrastRatio('#111827', background);
  if (onDark >= onBrandTeal && onDark >= onNearBlack) return '#FFFFFF';
  return onBrandTeal >= 4.5 ? '#03313A' : '#111827';
}

export function evaluateColorPairContrast(
  pair: string,
  foreground: string,
  background: string,
): ContrastCheckResult {
  const ratio = contrastRatio(foreground, background);
  const level = classifyContrast(ratio);
  const passesAA = ratio >= 4.5;
  return {
    pair,
    foreground,
    background,
    ratio,
    level,
    passesAA,
    ...(passesAA ? {} : { suggestedFg: suggestAccessibleInk(background) }),
  };
}

export interface BasicThemeColorPalette {
  background: string;
  surface: string;
  text: string;
  mutedText: string;
  primary: string;
  primaryForeground: string;
  accent: string;
}

export function evaluateThemeContrast(colors: BasicThemeColorPalette): ContrastCheckResult[] {
  return [
    evaluateColorPairContrast('Body / Background', colors.text, colors.background),
    evaluateColorPairContrast('Body / Surface', colors.text, colors.surface),
    evaluateColorPairContrast('Muted / Background', colors.mutedText, colors.background),
    evaluateColorPairContrast('Primary Button', colors.primaryForeground, colors.primary),
  ];
}
