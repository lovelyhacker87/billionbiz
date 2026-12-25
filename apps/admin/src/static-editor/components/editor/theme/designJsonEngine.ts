// ============================================================
// DESIGN JSON EXPORT / IMPORT ENGINE
// Versioned, AI-friendly (ChatGPT/Claude ready) schema with
// strict field validation, auto-fencing strip, safe deep-merge,
// and ready-to-paste AI prompt generation.
// ============================================================

import type {
  GlobalThemeData,
  ThemeColorPalette,
  ThemeTypography,
  ThemeButtons,
  ThemeEffects,
  CustomThemeColor,
} from './themePresets';
import { getDefaultTheme, DEFAULT_TYPOGRAPHY_STYLES } from './themePresets';
import { evaluateContrast } from './themeContrast';

export type DesignJsonScope =
  | 'full'
  | 'colors'
  | 'typography'
  | 'buttons'
  | 'layout'
  | 'effects'
  | 'custom-css';

export const DESIGN_SCHEMA_VERSION = '1.0.0';

export interface DesignJsonEnvelope<T = unknown> {
  name: string;
  description: string;
  platform: 'billionbiz';
  schemaVersion: string;
  scope: DesignJsonScope;
  exportedAt: string;
  tokens: T;
}

export interface ValidationReport {
  valid: boolean;
  isIdentical: boolean;
  changedKeys: string[];
  detectedScope: DesignJsonScope | 'unknown';
  rawCodeFencesStripped: boolean;
  errors: string[];
  warnings: string[];
  summary: Array<{ label: string; value: string }>;
  swatchColors: string[];
  payload: Partial<GlobalThemeData> | null;
  experiencePatch?: Record<string, any> | null;
}

function normalizeForCompare(val: unknown): unknown {
  if (typeof val === 'string') {
    const t = val.trim();
    return /^#([0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(t) ? t.toLowerCase() : t;
  }
  if (Array.isArray(val)) return val.map(normalizeForCompare);
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(val as Record<string, unknown>).sort()) {
      const v = (val as Record<string, unknown>)[k];
      if (v !== undefined) out[k] = normalizeForCompare(v);
    }
    return out;
  }
  return val;
}

function isDeepEqual(a: unknown, b: unknown): boolean {
  return JSON.stringify(normalizeForCompare(a)) === JSON.stringify(normalizeForCompare(b));
}

const SCOPE_LABELS: Record<DesignJsonScope, string> = {
  full: 'Entire Design System',
  colors: 'Colors & Schemes',
  typography: 'Typography',
  buttons: 'Buttons & Inputs',
  layout: 'Layout & Spacing',
  effects: 'Effects & Motion',
  'custom-css': 'Custom CSS',
};

export function getScopeLabel(scope: DesignJsonScope): string {
  return SCOPE_LABELS[scope] || 'Design System';
}

const AI_HINTS: Record<DesignJsonScope, string> = {
  full: 'Modify ONLY the values inside "tokens" (keep keys intact). Colors must be valid hex (#RRGGBB) or rgba(). Numbers must stay realistic (fontSize 10-96, lineHeight 0.9-2.5, maxWidth 960-1600, radius 0-9999). Return ONLY valid JSON.',
  colors: 'Update palette hex colors (#RRGGBB). Ensure strong contrast (WCAG AA >= 4.5:1) between background.background and text.body/text.heading, and between brand.primary and text.inverse. Return ONLY valid JSON.',
  typography: 'Include all 6 font roles (brandFont, headingFont, subheadingFont, bodyFont, buttonFont, accentFont) using Google Font family stacks. Keep baseSize 12-24, headingScale 80-140, bodyScale 80-130, fontWeight 300-900, fontSize 10-96, lineHeight 0.9-2.5, textTransform in ["none","uppercase","capitalize","lowercase"]. Return ONLY valid JSON.',
  buttons: 'Each variant (primary, secondary, ghost) is 100% independent — editing one never affects the others. Support surfaceMode in ["filled","outline","ghost","soft"], bgType in ["solid","gradient","image"] (bgGradient accepts linear-gradient() CSS, bgImage accepts URL or data URI, bgOverlayColor hex + bgOverlayOpacity 0-95), minHeight 0-96, iconGap 0-32, hoverEffect in ["none","lift","glow","scale","shadow-pop"], pressedScale 0.85-1.0, focusRingColor hex, textTransform in ["none","uppercase","capitalize"], shadow in ["none","sm","md","lg"], inputs.borderStyle in ["all","underline","none"], inputs.shadow in ["none","soft","inset"], inputs.borderRadius 0-9999. Return ONLY valid JSON.',
  layout: 'Keep maxWidth 960-1600, sectionSpacing 24-120, gridGap 8-48, cardRadius 0-28, inputRadius 0-9999 (e.g. 8 rounded, 999 pill). Return ONLY valid JSON.',
  effects: 'Keep borderRadius/mediaRadius/badgeRadius as valid CSS lengths ("0px"|"8px"|"12px"|"9999px"), surfaceStyle in ["solid","elevated","bordered","glass"], shadowPreset in ["none","sm","md","lg","xl","pop"], hoverBehavior in ["lift","scale","glow","border","none"], imageHoverEffect in ["none","zoom","brighten","lift"], scrollRevealStyle in ["none","fade","slide-up","zoom","blur-in"], easingPreset in ["smooth","snappy","ease-out","spring"], animationSpeed in ["fast","normal","slow"]. Return ONLY valid JSON.',
  'custom-css': 'Place valid CSS rules inside "tokens.customCss" as a string. Prefer CSS variables like var(--theme-brand-primary), var(--theme-bg-surface), var(--theme-radius). Return ONLY valid JSON.',
};

// ── Color & Primitive Validators ──
const COLOR_REGEX =
  /^(#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(\s*,\s*(0|1|0?\.\d+))?\s*\)|hsla?\([^)]+\)|transparent|inherit|currentColor|var\(--[a-zA-Z0-9-_]+\))$/i;

function isValidColor(val: unknown): val is string {
  return typeof val === 'string' && COLOR_REGEX.test(val.trim());
}

function isPlainObject(val: unknown): val is Record<string, any> {
  return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

const CSS_LENGTH_REGEX = /^(0|\d+(\.\d+)?(px|rem|em|%))$/i;
const SEMVER_REGEX = /^\d+\.\d+\.\d+$/;
const ENVELOPE_KEYS = new Set(['name', 'description', 'platform', 'schemaVersion', 'scope', 'exportedAt', 'tokens', 'data']);

const PALETTE_ALLOWED_KEYS: Record<keyof ThemeColorPalette, readonly string[]> = {
  brand: ['primary', 'secondary', 'accent', 'link'],
  background: ['background', 'surface', 'sectionBg', 'containerBg', 'footerBg'],
  text: ['heading', 'subheading', 'body', 'muted', 'inverse', 'footerText', 'footerMuted'],
  border: ['border', 'divider', 'footerBorder'],
  states: ['success', 'warning', 'error', 'info'],
};

const TYPO_FONT_KEYS = ['brandFont', 'headingFont', 'subheadingFont', 'bodyFont', 'buttonFont', 'accentFont'] as const;
const TYPO_ALLOWED_KEYS = new Set<string>([...TYPO_FONT_KEYS, 'baseSize', 'headingScale', 'bodyScale', 'styles']);
const TYPO_STYLE_ALLOWED_KEYS = new Set(['fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'textTransform', 'fontFamily']);

const BTN_ALLOWED_KEYS = new Set(['primary', 'secondary', 'ghost', 'inputs', 'states', 'sizing', 'style', 'shape']);
const BTN_VARIANT_ALLOWED_KEYS = new Set([
  'bg', 'text', 'border', 'borderRadius', 'fontWeight', 'borderWidth', 'borderStyle', 'borderColor',
  'surfaceMode', 'bgType', 'bgGradient', 'bgGradientFrom', 'bgGradientTo', 'bgGradientAngle',
  'bgImage', 'bgSize', 'bgPosition', 'bgRepeat', 'bgOverlayColor', 'bgOverlayOpacity',
  'hoverBg', 'hoverText', 'hoverBorder', 'hoverEffect', 'sizePreset', 'widthMode', 'maxWidth',
  'customWidth', 'paddingX', 'paddingY', 'minHeight', 'iconGap', 'fontSize', 'letterSpacing',
  'textTransform', 'shadow', 'hoverOpacity', 'pressedScale', 'focusRingColor',
]);
const BTN_INPUTS_ALLOWED_KEYS = new Set([
  'bg', 'text', 'placeholder', 'borderColor', 'borderWidth', 'borderStyle', 'borderRadius',
  'paddingX', 'paddingY', 'fontSize', 'focusBorderColor', 'focusRingColor', 'focusRingWidth', 'shadow',
]);
const BTN_STATES_ALLOWED_KEYS = new Set(['hoverOpacity', 'hoverLift', 'focusRingColor', 'pressedScale', 'disabledOpacity', 'hoverScale']);
const BTN_SIZING_ALLOWED_KEYS = new Set([
  'sizePreset', 'widthMode', 'maxWidth', 'customWidth', 'paddingX', 'paddingY',
  'fontSize', 'letterSpacing', 'textTransform', 'borderWidth', 'shadow', 'iconGap',
]);
const LAYOUT_ALLOWED_KEYS = new Set(['maxWidth', 'sectionSpacing', 'gridGap', 'cardRadius', 'inputRadius']);
const EFFECTS_ALLOWED_KEYS = new Set([
  'borderRadius', 'shadow', 'transition', 'hoverBehavior', 'animationStyle', 'animationSpeed',
  'shadowPreset', 'shadowIntensity', 'cardBorderWidth', 'cardBorderStyle', 'cardBorderColor',
  'mediaRadius', 'badgeRadius', 'surfaceStyle', 'glassBlur', 'glassOpacity',
  'imageHoverEffect', 'imageOverlayOpacity',
  'scrollRevealStyle', 'scrollRevealDuration', 'scrollRevealDistance', 'scrollRevealStagger',
  'easingPreset', 'respectReducedMotion',
]);
const UI_ALLOWED_KEYS = new Set(['borderRadius', 'shadow', 'buttonHover', 'glassmorphism']);
const ANIMATION_ALLOWED_KEYS = new Set(['enableScrollReveal']);
const EXPERIENCE_ALLOWED_KEYS = new Set([
  // Page Loader
  'loaderEnabled', 'loaderStyle', 'loaderSize', 'loaderColor', 'loaderSpeed',
  'loaderBg', 'loaderBgOpacity', 'loaderBlurPx', 'loaderShowText', 'loaderLoadingText',
  'loaderShowLogo', 'loaderLogoShape', 'loaderLogoAnimation', 'loaderShowPercent',
  'skeletonLayout', 'skeletonAnimation', 'skeletonRadius', 'skeletonBaseColor', 'skeletonHighlightColor', 'skeletonShowHeader',
  // Scroll & Progress
  'showBackToTop', 'backToTopStyle', 'backToTopPosition', 'backToTopShape', 'backToTopSize',
  'backToTopBgColor', 'backToTopIconColor', 'backToTopThreshold', 'backToTopOffset', 'smoothScroll',
  'showReadingProgressBar', 'readingProgressPosition', 'readingProgressHeight',
  'readingProgressColor', 'readingProgressGradient', 'readingProgressGradientEnd',
  'readingProgressTrack', 'readingProgressGlow', 'readingProgressShowPercent',
  'scrollbarPreset', 'scrollbarWidth', 'scrollbarRadius', 'scrollbarThumbColor', 'scrollbarHoverColor', 'scrollbarTrackColor',
  // Mobile Bottom Bar & PWA
  'showBottomNav', 'bottomNavHideOnScroll', 'bottomNavScrollMode', 'bottomNavShowOnTablet',
  'bottomNavTapFeedback', 'bottomNavTapScrollToTop',
  'appInstallBanner', 'pwaTriggerDelay', 'pwaFrequency', 'pwaIosHint',
]);

function checkUnknownKeys(
  obj: Record<string, any>,
  allowed: Set<string> | readonly string[],
  prefix: string,
  errors: string[]
) {
  const allowedSet = allowed instanceof Set ? allowed : new Set(allowed);
  for (const k of Object.keys(obj)) {
    if (!allowedSet.has(k)) {
      errors.push(`${prefix ? `${prefix}.` : ''}${k}: Unknown or unsupported field.`);
    }
  }
}

function validateNumberField(
  val: unknown,
  min: number,
  max: number,
  path: string,
  errors: string[],
  fallback?: number
): number | undefined {
  if (val === undefined) return fallback;
  if (typeof val !== 'number' || !Number.isFinite(val)) {
    errors.push(`${path}: must be a valid number (got ${val === null ? 'null' : typeof val}).`);
    return fallback;
  }
  if (val < min || val > max) {
    errors.push(`${path}: value ${val} is out of range (allowed: ${min} to ${max}).`);
    return fallback;
  }
  return val;
}

function validateColorField(val: unknown, path: string, errors: string[]): string | undefined {
  if (typeof val !== 'string' || !isValidColor(val)) {
    errors.push(`${path}: invalid color value "${String(val)}".`);
    return undefined;
  }
  return val.trim();
}

function validateCssLengthField(val: unknown, path: string, errors: string[]): string | undefined {
  if (typeof val !== 'string' || !CSS_LENGTH_REGEX.test(val.trim())) {
    errors.push(`${path}: invalid CSS length "${String(val)}" (expected e.g. "8px", "0.5rem", "9999px").`);
    return undefined;
  }
  return val.trim();
}

function validateBooleanField(val: unknown, path: string, errors: string[], fallback?: boolean): boolean | undefined {
  if (val === undefined) return fallback;
  if (typeof val !== 'boolean') {
    errors.push(`${path}: must be true or false (got ${typeof val}).`);
    return fallback;
  }
  return val;
}

function checkEnum<T extends string>(
  val: unknown,
  allowed: readonly T[],
  path: string,
  errors: string[],
  fallback?: T
): T | undefined {
  if (val === undefined) return fallback;
  if (typeof val === 'string' && (allowed as readonly string[]).includes(val)) {
    return val as T;
  }
  errors.push(`${path}: "${String(val)}" must be one of [${allowed.join(', ')}]`);
  return fallback;
}

const SCOPE_DESCRIPTIONS: Record<DesignJsonScope, string> = {
  full: 'Complete storefront design system tokens.',
  colors: 'Brand, surface, text, border, and semantic color tokens.',
  typography: 'Font families (brand, heading, subheading, body, button, accent), global scales, and full type scale tokens.',
  buttons: 'Button variant styles, sizing, and interaction state tokens.',
  layout: 'Container width, spacing rhythm, grid gap, and radius tokens.',
  effects: 'Corner radii, elevation shadows, motion speed, and UI effect tokens.',
  'custom-css': 'Custom CSS overrides.',
};

function normalizeTypographyForExport(typography: ThemeTypography): ThemeTypography {
  const styles: Record<string, any> = {};
  for (const key of Object.keys(DEFAULT_TYPOGRAPHY_STYLES) as Array<keyof typeof DEFAULT_TYPOGRAPHY_STYLES>) {
    styles[key] = {
      ...DEFAULT_TYPOGRAPHY_STYLES[key],
      ...(typography.styles?.[key] || {}),
    };
  }
  return {
    brandFont: typography.brandFont || typography.headingFont,
    headingFont: typography.headingFont,
    subheadingFont: typography.subheadingFont || typography.bodyFont,
    bodyFont: typography.bodyFont,
    buttonFont: typography.buttonFont || typography.bodyFont,
    accentFont: typography.accentFont || typography.headingFont,
    baseSize: typography.baseSize ?? 16,
    headingScale: typography.headingScale ?? 100,
    bodyScale: typography.bodyScale ?? 100,
    styles: styles as ThemeTypography['styles'],
  };
}

function parseBorderCss(borderStr?: string): {
  borderWidth: number;
  borderStyle: 'solid' | 'dashed' | 'dotted' | 'none';
  borderColor: string;
} {
  if (!borderStr || borderStr.trim() === 'none') {
    return { borderWidth: 0, borderStyle: 'none', borderColor: 'transparent' };
  }
  const m = borderStr.trim().match(/^(\d+(?:\.\d+)?)px\s+(solid|dashed|dotted)\s+(.+)$/i);
  if (!m) {
    return { borderWidth: 1, borderStyle: 'solid', borderColor: '#0f172a' };
  }
  return {
    borderWidth: Math.max(0, Math.min(6, Number(m[1]))),
    borderStyle: m[2].toLowerCase() as 'solid' | 'dashed' | 'dotted',
    borderColor: m[3].trim(),
  };
}

function formatBorderCss(
  width: number,
  style: 'solid' | 'dashed' | 'dotted' | 'none',
  color: string
): string {
  if (style === 'none' || width <= 0) return 'none';
  return `${width}px ${style} ${color || 'transparent'}`;
}

function buildExperienceSnapshot(settings: Record<string, any>): Record<string, any> {
  return {
    loaderEnabled: settings.loaderEnabled !== false,
    loaderStyle: settings.loaderStyle || 'skeleton',
    loaderSize: settings.loaderSize || 'medium',
    loaderColor: settings.loaderColor || '#2563eb',
    loaderSpeed: settings.loaderSpeed || 'normal',
    loaderBg: settings.loaderBg || 'white',
    loaderBgOpacity: settings.loaderBgOpacity ?? 100,
    loaderBlurPx: settings.loaderBlurPx ?? 0,
    loaderShowText: Boolean(settings.loaderShowText),
    loaderLoadingText: settings.loaderLoadingText || 'Loading...',
    loaderShowLogo: Boolean(settings.loaderShowLogo),
    loaderLogoShape: settings.loaderLogoShape || 'rounded',
    loaderLogoAnimation: settings.loaderLogoAnimation || 'none',
    loaderShowPercent: Boolean(settings.loaderShowPercent),
    skeletonLayout: settings.skeletonLayout || 'ecommerce',
    skeletonAnimation: settings.skeletonAnimation || 'shimmer',
    skeletonRadius: settings.skeletonRadius ?? 8,
    skeletonBaseColor: settings.skeletonBaseColor || '#e2e8f0',
    skeletonHighlightColor: settings.skeletonHighlightColor || '#f8fafc',
    skeletonShowHeader: settings.skeletonShowHeader !== false,
    showBackToTop: settings.showBackToTop !== false,
    backToTopStyle: settings.backToTopStyle || 'solid',
    backToTopPosition: settings.backToTopPosition || 'bottom-right',
    backToTopShape: settings.backToTopShape || 'circle',
    backToTopSize: settings.backToTopSize || 'medium',
    backToTopBgColor: settings.backToTopBgColor || '',
    backToTopIconColor: settings.backToTopIconColor || '',
    backToTopThreshold: settings.backToTopThreshold ?? 300,
    backToTopOffset: settings.backToTopOffset ?? 24,
    smoothScroll: settings.smoothScroll !== false,
    showReadingProgressBar: Boolean(settings.showReadingProgressBar),
    readingProgressPosition: settings.readingProgressPosition || 'top',
    readingProgressHeight: settings.readingProgressHeight ?? 3,
    readingProgressColor: settings.readingProgressColor || '',
    readingProgressGradient: Boolean(settings.readingProgressGradient),
    readingProgressGradientEnd: settings.readingProgressGradientEnd || '',
    readingProgressTrack: settings.readingProgressTrack || 'transparent',
    readingProgressGlow: Boolean(settings.readingProgressGlow),
    readingProgressShowPercent: Boolean(settings.readingProgressShowPercent),
    scrollbarPreset: settings.scrollbarPreset || 'default',
    scrollbarWidth: settings.scrollbarWidth || '8px',
    scrollbarRadius: settings.scrollbarRadius || '999px',
    scrollbarThumbColor: settings.scrollbarThumbColor || '#94a3b8',
    scrollbarHoverColor: settings.scrollbarHoverColor || '#64748b',
    scrollbarTrackColor: settings.scrollbarTrackColor || 'transparent',
    showBottomNav: settings.showBottomNav !== false,
    bottomNavHideOnScroll: Boolean(settings.bottomNavHideOnScroll),
    bottomNavScrollMode: settings.bottomNavScrollMode || 'sticky',
    bottomNavShowOnTablet: Boolean(settings.bottomNavShowOnTablet),
    bottomNavTapFeedback: settings.bottomNavTapFeedback || 'scale',
    bottomNavTapScrollToTop: settings.bottomNavTapScrollToTop !== false,
    appInstallBanner: Boolean(settings.appInstallBanner),
    pwaTriggerDelay: settings.pwaTriggerDelay ?? 3,
    pwaFrequency: settings.pwaFrequency || 'session',
    pwaIosHint: settings.pwaIosHint !== false,
  };
}

function normalizeButtonsForExport(buttons: ThemeButtons, theme: GlobalThemeData): ThemeButtons {
  const cloned: ThemeButtons = JSON.parse(JSON.stringify(buttons || getDefaultTheme().buttons));
  for (const variant of ['primary', 'secondary', 'ghost'] as const) {
    const v = cloned[variant];
    if (!v) continue;
    const parsed = parseBorderCss(v.border);
    if (v.borderWidth === undefined) v.borderWidth = parsed.borderWidth;
    if (v.borderStyle === undefined) v.borderStyle = parsed.borderStyle;
    if (v.borderColor === undefined) v.borderColor = parsed.borderColor;
  }
  const p = theme.palette;
  cloned.inputs = {
    bg: '#ffffff',
    text: p?.text?.body || '#0f172a',
    placeholder: '#94a3b8',
    borderColor: p?.border?.border || '#cbd5e1',
    borderWidth: 1,
    borderStyle: 'all',
    borderRadius: theme.layout?.inputRadius ?? 8,
    paddingX: 12,
    paddingY: 10,
    fontSize: 14,
    focusBorderColor: cloned.states?.focusRingColor || p?.brand?.primary || '#2563eb',
    focusRingColor: 'rgba(37, 99, 235, 0.2)',
    focusRingWidth: 3,
    shadow: 'none',
    ...(cloned.inputs || {}),
  };
  return cloned;
}

function normalizeEffectsForExport(effects: ThemeEffects, theme: GlobalThemeData): ThemeEffects {
  const base = effects || getDefaultTheme().effects;
  const inferredShadowPreset = (() => {
    if (base.shadowPreset) return base.shadowPreset;
    const s = String(base.shadow || '').toLowerCase();
    if (!s || s === 'none') return 'none';
    if (s.includes('5px 5px 0')) return 'pop';
    if (s.includes('24px') || s.includes('20px')) return 'xl';
    if (s.includes('14px') || s.includes('10px')) return 'lg';
    if (s.includes('6px') || s.includes('4px')) return 'md';
    return 'sm';
  })();
  const inferredSurface =
    base.surfaceStyle ?? (theme.ui?.glassmorphism ? 'glass' : inferredShadowPreset === 'none' ? 'bordered' : 'elevated');
  const inferredBorderWidth =
    base.cardBorderWidth ?? (inferredSurface === 'bordered' || inferredSurface === 'glass' ? 1 : 0);
  return {
    borderRadius: base.borderRadius || '8px',
    shadow: base.shadow || 'none',
    transition: base.transition || 'all 220ms cubic-bezier(0.16, 1, 0.3, 1)',
    hoverBehavior: base.hoverBehavior || 'lift',
    animationStyle: base.animationStyle || 'smooth',
    animationSpeed: base.animationSpeed || 'normal',
    shadowPreset: inferredShadowPreset,
    shadowIntensity: base.shadowIntensity ?? 100,
    cardBorderWidth: inferredBorderWidth,
    cardBorderStyle: base.cardBorderStyle ?? (inferredBorderWidth > 0 ? 'solid' : 'none'),
    cardBorderColor: base.cardBorderColor ?? '',
    mediaRadius: base.mediaRadius ?? base.borderRadius ?? '12px',
    badgeRadius: base.badgeRadius ?? '9999px',
    surfaceStyle: inferredSurface,
    glassBlur: base.glassBlur ?? 14,
    glassOpacity: base.glassOpacity ?? 78,
    imageHoverEffect: base.imageHoverEffect ?? 'zoom',
    imageOverlayOpacity: base.imageOverlayOpacity ?? 0,
    scrollRevealStyle: base.scrollRevealStyle ?? (theme.animation?.enableScrollReveal === false ? 'none' : 'slide-up'),
    scrollRevealDuration: base.scrollRevealDuration ?? 520,
    scrollRevealDistance: base.scrollRevealDistance ?? 22,
    scrollRevealStagger: base.scrollRevealStagger ?? 70,
    easingPreset: base.easingPreset ?? 'smooth',
    respectReducedMotion: base.respectReducedMotion !== false,
  };
}

// ── EXPORT BUILDERS ──
export function exportDesignJson(
  scope: DesignJsonScope,
  theme: GlobalThemeData,
  settings?: Record<string, any>
): DesignJsonEnvelope<any> {
  const base = {
    name: theme.presetName || 'Custom',
    description:
      scope === 'full' && theme.description
        ? theme.description
        : SCOPE_DESCRIPTIONS[scope],
    platform: 'billionbiz' as const,
    schemaVersion: DESIGN_SCHEMA_VERSION,
    scope,
    exportedAt: new Date().toISOString(),
  };

  if (scope === 'colors') {
    return {
      ...base,
      tokens: {
        palette: theme.palette,
        customColors: theme.customColors || [],
      },
    };
  }

  if (scope === 'typography') {
    return {
      ...base,
      tokens: {
        typography: normalizeTypographyForExport(theme.typography),
      },
    };
  }

  if (scope === 'buttons') {
    return {
      ...base,
      tokens: {
        buttons: normalizeButtonsForExport(theme.buttons, theme),
      },
    };
  }

  if (scope === 'layout') {
    return {
      ...base,
      tokens: {
        layout: theme.layout,
      },
    };
  }

  if (scope === 'effects') {
    return {
      ...base,
      tokens: {
        effects: normalizeEffectsForExport(theme.effects, theme),
        ui: theme.ui,
        animation: theme.animation,
      },
    };
  }

  if (scope === 'custom-css') {
    return {
      ...base,
      tokens: {
        customCss: theme.customCss || '',
      },
    };
  }

  // Full export includes all design system tokens + experience configuration
  return {
    ...base,
    tokens: {
      palette: theme.palette,
      customColors: theme.customColors || [],
      typography: normalizeTypographyForExport(theme.typography),
      buttons: normalizeButtonsForExport(theme.buttons, theme),
      layout: theme.layout,
      effects: normalizeEffectsForExport(theme.effects, theme),
      ui: theme.ui,
      animation: theme.animation,
      ...(settings
        ? {
            experience: buildExperienceSnapshot(settings),
          }
        : {}),
    },
  };
}

export function buildAiDesignPrompt(
  scope: DesignJsonScope,
  theme: GlobalThemeData,
  settings?: Record<string, any>
): string {
  const json = JSON.stringify(exportDesignJson(scope, theme, settings), null, 2);
  return [
    `You are a senior e-commerce design systems architect.`,
    `Below is my BillionBiz "${getScopeLabel(scope)}" design tokens JSON.`,
    `Please customize the token values for: [DESCRIBE YOUR BRAND / NICHE / STYLE HERE].`,
    ``,
    `Guidelines:`,
    `1. Keep the JSON structure ("name", "platform", "schemaVersion", "scope", "tokens") intact.`,
    `2. ${AI_HINTS[scope]}`,
    `3. Return ONLY the final valid JSON.`,
    ``,
    '```json',
    json,
    '```',
  ].join('\n');
}

// ── STRICT VALIDATION & NORMALIZATION ENGINE ──
export function validateAndNormalizeDesignJson(
  rawText: string,
  expectedScope: DesignJsonScope,
  currentTheme: GlobalThemeData,
  currentSettings?: Record<string, any>
): ValidationReport {
  const errors: string[] = [];
  const warnings: string[] = [];
  const summary: Array<{ label: string; value: string }> = [];
  const swatchColors: string[] = [];
  const rawCodeFencesStripped = false;

  const fail = (msgs: string[], detected: DesignJsonScope | 'unknown' = 'unknown'): ValidationReport => ({
    valid: false,
    isIdentical: false,
    changedKeys: [],
    detectedScope: detected,
    rawCodeFencesStripped,
    errors: msgs,
    warnings,
    summary,
    swatchColors,
    payload: null,
  });

  const trimmed = rawText.trim();
  if (!trimmed) {
    return fail(['Paste valid JSON or upload a .json file to validate.']);
  }

  // Strictly reject prompt text, prose, or markdown code fences — pure JSON only
  if (trimmed.includes('```')) {
    return fail([
      'Markdown code fences and AI prompt text are not allowed. Paste pure JSON only (starting with "{" and ending with "}").',
    ]);
  }
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) {
    const looksLikePrompt =
      /you are a|guidelines:|return only|please customize|```/i.test(trimmed) || trimmed.includes('{');
    return fail([
      looksLikePrompt
        ? 'Extra text or prompt content detected. Remove all text outside the JSON object and paste pure JSON only ({ ... }).'
        : 'Input must be a single JSON object starting with "{" and ending with "}".',
    ]);
  }

  let parsed: any;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err: any) {
    return fail([`Invalid JSON syntax: ${err?.message || 'Could not parse JSON'}`]);
  }

  if (!isPlainObject(parsed)) {
    return fail(['JSON root must be an object ({ ... }).']);
  }

  // Check envelope validity
  const hasTokensKey = 'tokens' in parsed;
  const hasLegacyKey = 'data' in parsed;
  if (hasTokensKey && hasLegacyKey) {
    return fail(['Ambiguous JSON: remove either "tokens" or legacy "data" — only one envelope key is allowed.']);
  }
  if (hasTokensKey && !isPlainObject(parsed.tokens)) {
    return fail(['"tokens" must be a JSON object ({ ... }).']);
  }
  if (hasLegacyKey && !isPlainObject(parsed.data)) {
    return fail(['"data" must be a JSON object ({ ... }).']);
  }

  const hasEnvelope = hasTokensKey || hasLegacyKey;
  if (hasEnvelope) {
    checkUnknownKeys(parsed, ENVELOPE_KEYS, '', errors);
  }

  if ('platform' in parsed && parsed.platform !== 'billionbiz') {
    errors.push(`platform: expected "billionbiz", got "${String(parsed.platform)}".`);
  }
  if ('schemaVersion' in parsed && (typeof parsed.schemaVersion !== 'string' || !SEMVER_REGEX.test(parsed.schemaVersion))) {
    errors.push(`schemaVersion: expected a version string like "1.0.0", got "${String(parsed.schemaVersion)}".`);
  }
  if ('name' in parsed && typeof parsed.name !== 'string') {
    errors.push('name: must be a string.');
  }
  if ('description' in parsed && typeof parsed.description !== 'string') {
    errors.push('description: must be a string.');
  }
  if ('exportedAt' in parsed && typeof parsed.exportedAt !== 'string') {
    errors.push('exportedAt: must be an ISO timestamp string.');
  }

  const data: Record<string, any> = hasTokensKey ? parsed.tokens : hasLegacyKey ? parsed.data : parsed;

  // Validate scope field explicitly
  let detectedScope: DesignJsonScope | 'unknown' = 'unknown';
  if ('scope' in parsed) {
    if (typeof parsed.scope !== 'string' || !(parsed.scope in SCOPE_LABELS)) {
      errors.push(
        `scope: "${String(parsed.scope)}" is invalid. Expected "${expectedScope}".`
      );
    } else {
      detectedScope = parsed.scope as DesignJsonScope;
    }
  } else if (hasEnvelope) {
    errors.push(`Missing required "scope" field. Expected "${expectedScope}".`);
  }

  if (detectedScope === 'unknown') {
    const keys = Object.keys(data);
    const coreCount = ['palette', 'typography', 'buttons', 'layout', 'effects'].filter((k) => keys.includes(k)).length;
    if (coreCount >= 2) detectedScope = 'full';
    else if (keys.includes('palette') || keys.includes('brand') || keys.includes('customColors')) detectedScope = 'colors';
    else if (keys.includes('typography') || TYPO_FONT_KEYS.some((k) => keys.includes(k)) || keys.includes('styles')) detectedScope = 'typography';
    else if (keys.includes('buttons')) detectedScope = 'buttons';
    else if (keys.includes('layout') || [...LAYOUT_ALLOWED_KEYS].some((k) => keys.includes(k))) detectedScope = 'layout';
    else if (keys.includes('effects') || keys.includes('borderRadius') || keys.includes('hoverBehavior')) detectedScope = 'effects';
    else if (keys.includes('customCss')) detectedScope = 'custom-css';
  }

  // Strict 1-to-1 scope matching (rejects sub-scope pasted in Entire Design AND vice versa)
  if (detectedScope !== 'unknown' && detectedScope !== expectedScope) {
    return fail(
      [
        `Scope mismatch: you selected "${getScopeLabel(expectedScope)}", but this JSON is "${getScopeLabel(detectedScope)}". Switch to the "${getScopeLabel(detectedScope)}" tab or paste a valid "${getScopeLabel(expectedScope)}" JSON.`,
      ],
      detectedScope
    );
  }

  // Validate allowed top-level keys inside data/tokens for the selected scope
  const ALLOWED_DATA_KEYS: Record<DesignJsonScope, Set<string>> = {
    full: new Set([
      'palette', 'customColors', 'typography', 'buttons', 'layout', 'effects',
      'ui', 'animation', 'experience', 'presetName', 'description',
    ]),
    colors: hasEnvelope
      ? new Set(['palette', 'customColors'])
      : new Set(['palette', 'customColors', 'brand', 'background', 'text', 'border', 'states']),
    typography: hasEnvelope
      ? new Set(['typography'])
      : new Set(['typography', ...TYPO_ALLOWED_KEYS]),
    buttons: new Set(['buttons']),
    layout: hasEnvelope
      ? new Set(['layout'])
      : new Set(['layout', ...LAYOUT_ALLOWED_KEYS]),
    effects: hasEnvelope
      ? new Set(['effects', 'ui', 'animation'])
      : new Set(['effects', 'ui', 'animation', ...EFFECTS_ALLOWED_KEYS]),
    'custom-css': new Set(['customCss']),
  };

  checkUnknownKeys(data, ALLOWED_DATA_KEYS[expectedScope], hasTokensKey ? 'tokens' : hasLegacyKey ? 'data' : '', errors);

  // Full Design imports must include all core design system sections
  if (expectedScope === 'full') {
    const requiredFullSections = ['palette', 'typography', 'buttons', 'layout', 'effects'] as const;
    const missing = requiredFullSections.filter((k) => !(k in data));
    if (missing.length > 0) {
      errors.push(
        `Entire Design System JSON is missing required section(s): ${missing.join(', ')}.`
      );
    }
  }

  if (!hasEnvelope) {
    warnings.push('No BillionBiz envelope found — validated as raw token data.');
  }

  const defaults = getDefaultTheme();
  const payload: Partial<GlobalThemeData> = {};
  let experiencePatch: Record<string, any> | null = null;

  const shouldInclude = (section: Exclude<DesignJsonScope, 'full'>) =>
    expectedScope === 'full' || expectedScope === section;

  // ── Validate Colors & Palette ──
  if (shouldInclude('colors')) {
    if ('palette' in data || (!hasEnvelope && 'brand' in data)) {
      const rawPalette = 'palette' in data ? data.palette : data;
      if (!isPlainObject(rawPalette)) {
        errors.push('palette: must be an object ({ brand, background, text, border, states }).');
      } else {
        const nextPalette: ThemeColorPalette = JSON.parse(
          JSON.stringify(currentTheme.palette || defaults.palette)
        );
        const groups: Array<keyof ThemeColorPalette> = ['brand', 'background', 'text', 'border', 'states'];
        if ('palette' in data) {
          checkUnknownKeys(rawPalette, groups, 'palette', errors);
        }
        for (const group of groups) {
          if (!(group in rawPalette)) continue;
          const src = rawPalette[group];
          if (!isPlainObject(src)) {
            errors.push(`palette.${group}: must be an object.`);
            continue;
          }
          checkUnknownKeys(src, PALETTE_ALLOWED_KEYS[group], `palette.${group}`, errors);
          for (const [k, v] of Object.entries(src)) {
            if (!PALETTE_ALLOWED_KEYS[group].includes(k)) continue;
            const validColor = validateColorField(v, `palette.${group}.${k}`, errors);
            if (validColor) {
              (nextPalette[group] as Record<string, string>)[k] = validColor;
            }
          }
        }
        payload.palette = nextPalette;
        payload.colors = {
          primary: nextPalette.brand.primary,
          secondary: nextPalette.brand.secondary,
          background: nextPalette.background.background,
          text: nextPalette.text.body,
          accent: nextPalette.brand.accent,
          border: nextPalette.border.border,
        };
        swatchColors.push(
          nextPalette.brand.primary,
          nextPalette.brand.secondary,
          nextPalette.brand.accent,
          nextPalette.background.background,
          nextPalette.background.footerBg
        );
        const bodyContrast = evaluateContrast(nextPalette.text.body, nextPalette.background.background);
        if (bodyContrast.level === 'Low') {
          warnings.push(`Low WCAG contrast (${bodyContrast.ratio}:1) between text.body and background.background.`);
        }
        summary.push({ label: 'Primary Color', value: nextPalette.brand.primary });
        summary.push({ label: 'Body Contrast', value: `${bodyContrast.ratio}:1 (${bodyContrast.level})` });
      }
    }

    if ('customColors' in data) {
      if (!Array.isArray(data.customColors)) {
        errors.push('customColors: must be an array.');
      } else {
        const cleanCustom: CustomThemeColor[] = [];
        data.customColors.forEach((cc: any, idx: number) => {
          if (!isPlainObject(cc)) {
            errors.push(`customColors[${idx}]: must be an object with "name" and "value".`);
            return;
          }
          checkUnknownKeys(cc, ['id', 'name', 'value'], `customColors[${idx}]`, errors);
          if (typeof cc.name !== 'string' || !cc.name.trim()) {
            errors.push(`customColors[${idx}].name: must be a non-empty string.`);
          }
          const validVal = validateColorField(cc.value, `customColors[${idx}].value`, errors);
          if ('id' in cc && typeof cc.id !== 'string') {
            errors.push(`customColors[${idx}].id: must be a string.`);
          }
          if (typeof cc.name === 'string' && cc.name.trim() && validVal) {
            cleanCustom.push({
              id: typeof cc.id === 'string' && cc.id.trim() ? cc.id.trim() : `cc-${Date.now()}-${idx}`,
              name: cc.name.trim().slice(0, 40),
              value: validVal,
            });
          }
        });
        payload.customColors = cleanCustom;
        if (cleanCustom.length > 0) {
          summary.push({ label: 'Custom Colors', value: `${cleanCustom.length} token(s)` });
        }
      }
    }
  }

  // ── Validate Typography ──
  if (shouldInclude('typography')) {
    const hasTypoKey = 'typography' in data;
    const hasRawTypoKeys = !hasEnvelope && [...TYPO_ALLOWED_KEYS].some((k) => k in data);
    if (hasTypoKey || hasRawTypoKeys) {
      const rawTypo = hasTypoKey ? data.typography : data;
      if (!isPlainObject(rawTypo)) {
        errors.push('typography: must be an object.');
      } else {
        checkUnknownKeys(rawTypo, TYPO_ALLOWED_KEYS, 'typography', errors);
        const nextTypo: ThemeTypography = normalizeTypographyForExport(
          JSON.parse(JSON.stringify(currentTheme.typography || defaults.typography))
        );
        for (const fk of TYPO_FONT_KEYS) {
          if (fk in rawTypo) {
            if (typeof rawTypo[fk] !== 'string' || !rawTypo[fk].trim()) {
              errors.push(`typography.${fk}: must be a non-empty font family string.`);
            } else {
              nextTypo[fk] = rawTypo[fk].trim();
            }
          }
        }
        if ('baseSize' in rawTypo) {
          nextTypo.baseSize = validateNumberField(rawTypo.baseSize, 12, 24, 'typography.baseSize', errors, nextTypo.baseSize) ?? 16;
        }
        if ('headingScale' in rawTypo) {
          nextTypo.headingScale = validateNumberField(rawTypo.headingScale, 80, 140, 'typography.headingScale', errors, nextTypo.headingScale ?? 100) ?? 100;
        }
        if ('bodyScale' in rawTypo) {
          nextTypo.bodyScale = validateNumberField(rawTypo.bodyScale, 80, 130, 'typography.bodyScale', errors, nextTypo.bodyScale ?? 100) ?? 100;
        }
        if ('styles' in rawTypo) {
          if (!isPlainObject(rawTypo.styles)) {
            errors.push('typography.styles: must be an object.');
          } else {
            const validStyleKeys = Object.keys(DEFAULT_TYPOGRAPHY_STYLES);
            checkUnknownKeys(rawTypo.styles, validStyleKeys, 'typography.styles', errors);
            for (const [styleKey, styleVal] of Object.entries(rawTypo.styles)) {
              if (!validStyleKeys.includes(styleKey)) continue;
              if (!isPlainObject(styleVal)) {
                errors.push(`typography.styles.${styleKey}: must be an object.`);
                continue;
              }
              checkUnknownKeys(styleVal, TYPO_STYLE_ALLOWED_KEYS, `typography.styles.${styleKey}`, errors);
              const s = styleVal as any;
              const key = styleKey as keyof ThemeTypography['styles'];
              if (!nextTypo.styles[key]) {
                (nextTypo.styles as any)[key] = { ...DEFAULT_TYPOGRAPHY_STYLES[key] };
              }
              const target = nextTypo.styles[key]!;
              if ('fontSize' in s) target.fontSize = validateNumberField(s.fontSize, 10, 96, `typography.styles.${styleKey}.fontSize`, errors, target.fontSize) ?? target.fontSize;
              if ('fontWeight' in s) target.fontWeight = validateNumberField(s.fontWeight, 100, 900, `typography.styles.${styleKey}.fontWeight`, errors, target.fontWeight) ?? target.fontWeight;
              if ('lineHeight' in s) target.lineHeight = validateNumberField(s.lineHeight, 0.9, 2.5, `typography.styles.${styleKey}.lineHeight`, errors, target.lineHeight) ?? target.lineHeight;
              if ('letterSpacing' in s) target.letterSpacing = validateNumberField(s.letterSpacing, -4, 12, `typography.styles.${styleKey}.letterSpacing`, errors, target.letterSpacing) ?? target.letterSpacing;
              if ('textTransform' in s) {
                const tt = checkEnum(
                  s.textTransform,
                  ['none', 'uppercase', 'capitalize', 'lowercase'] as const,
                  `typography.styles.${styleKey}.textTransform`,
                  errors,
                  target.textTransform ?? 'none'
                );
                if (tt) target.textTransform = tt;
              }
              if ('fontFamily' in s) {
                const ff = checkEnum(
                  s.fontFamily,
                  ['brand', 'heading', 'subheading', 'body', 'accent', 'button'] as const,
                  `typography.styles.${styleKey}.fontFamily`,
                  errors,
                  target.fontFamily ?? 'body'
                );
                if (ff) target.fontFamily = ff;
              }
            }
          }
        }
        payload.typography = nextTypo;
        const cleanName = (stack?: string) => (stack || '').split(',')[0].replace(/['"]/g, '');
        if (nextTypo.brandFont) summary.push({ label: 'Brand Font', value: cleanName(nextTypo.brandFont) });
        summary.push({ label: 'Heading Font', value: cleanName(nextTypo.headingFont) });
        if (nextTypo.subheadingFont) summary.push({ label: 'Subheading Font', value: cleanName(nextTypo.subheadingFont) });
        summary.push({ label: 'Body Font', value: cleanName(nextTypo.bodyFont) });
        summary.push({ label: 'Scale', value: `Heading ${nextTypo.headingScale ?? 100}% · Body ${nextTypo.bodyScale ?? 100}%` });
      }
    }
  }

  // ── Validate Buttons ──
  if (shouldInclude('buttons') && 'buttons' in data) {
    const rawBtn = data.buttons;
    if (!isPlainObject(rawBtn)) {
      errors.push('buttons: must be an object.');
    } else {
      checkUnknownKeys(rawBtn, BTN_ALLOWED_KEYS, 'buttons', errors);
      const nextBtn: ThemeButtons = normalizeButtonsForExport(currentTheme.buttons || defaults.buttons, currentTheme);
      if ('style' in rawBtn) {
        const btnStyle = checkEnum(rawBtn.style, ['filled', 'outline', 'ghost', 'soft'] as const, 'buttons.style', errors, nextBtn.style);
        if (btnStyle) nextBtn.style = btnStyle;
      }
      if ('shape' in rawBtn) {
        const btnShape = checkEnum(rawBtn.shape, ['square', 'rounded', 'pill'] as const, 'buttons.shape', errors, nextBtn.shape);
        if (btnShape) nextBtn.shape = btnShape;
      }

      for (const variant of ['primary', 'secondary', 'ghost'] as const) {
        if (!(variant in rawBtn)) continue;
        const src = rawBtn[variant];
        if (!isPlainObject(src)) {
          errors.push(`buttons.${variant}: must be an object.`);
          continue;
        }
        checkUnknownKeys(src, BTN_VARIANT_ALLOWED_KEYS, `buttons.${variant}`, errors);
        const tgt: any = nextBtn[variant] || {};
        for (const ck of ['bg', 'text', 'hoverBg', 'hoverText', 'hoverBorder'] as const) {
          if (ck in src) {
            const validColor = validateColorField(src[ck], `buttons.${variant}.${ck}`, errors);
            if (validColor) tgt[ck] = validColor;
          }
        }
        const hasBorderString = 'border' in src;
        const hasStructuredBorder =
          'borderWidth' in src || 'borderStyle' in src || 'borderColor' in src;
        if (hasBorderString) {
          if (typeof src.border !== 'string' || !src.border.trim()) {
            errors.push(`buttons.${variant}.border: must be a non-empty CSS border string (e.g. "1px solid #000000" or "none").`);
          } else {
            tgt.border = src.border.trim();
          }
        }
        if ('borderRadius' in src) {
          const validLen = validateCssLengthField(src.borderRadius, `buttons.${variant}.borderRadius`, errors);
          if (validLen) tgt.borderRadius = validLen;
        }
        if ('borderWidth' in src) tgt.borderWidth = validateNumberField(src.borderWidth, 0, 6, `buttons.${variant}.borderWidth`, errors, tgt.borderWidth);
        if ('borderStyle' in src) {
          tgt.borderStyle = checkEnum(src.borderStyle, ['solid', 'dashed', 'dotted', 'none'] as const, `buttons.${variant}.borderStyle`, errors, tgt.borderStyle);
        }
        if ('borderColor' in src) {
          const validColor = validateColorField(src.borderColor, `buttons.${variant}.borderColor`, errors);
          if (validColor) tgt.borderColor = validColor;
        }
        if (hasStructuredBorder && !hasBorderString) {
          tgt.border = formatBorderCss(tgt.borderWidth ?? 1, tgt.borderStyle ?? 'solid', tgt.borderColor ?? 'transparent');
        } else if (hasBorderString && !hasStructuredBorder && typeof tgt.border === 'string') {
          const parsedB = parseBorderCss(tgt.border);
          tgt.borderWidth = parsedB.borderWidth;
          tgt.borderStyle = parsedB.borderStyle;
          tgt.borderColor = parsedB.borderColor;
        }
        if ('fontWeight' in src) tgt.fontWeight = validateNumberField(src.fontWeight, 300, 900, `buttons.${variant}.fontWeight`, errors, tgt.fontWeight);
        if ('paddingX' in src) tgt.paddingX = validateNumberField(src.paddingX, 4, 60, `buttons.${variant}.paddingX`, errors, tgt.paddingX);
        if ('paddingY' in src) tgt.paddingY = validateNumberField(src.paddingY, 4, 36, `buttons.${variant}.paddingY`, errors, tgt.paddingY);
        if ('minHeight' in src) tgt.minHeight = validateNumberField(src.minHeight, 0, 96, `buttons.${variant}.minHeight`, errors, tgt.minHeight);
        if ('iconGap' in src) tgt.iconGap = validateNumberField(src.iconGap, 0, 32, `buttons.${variant}.iconGap`, errors, tgt.iconGap);
        if ('bgType' in src) {
          tgt.bgType = checkEnum(src.bgType, ['solid', 'gradient', 'image'] as const, `buttons.${variant}.bgType`, errors, tgt.bgType);
        }
        if ('surfaceMode' in src) {
          tgt.surfaceMode = checkEnum(src.surfaceMode, ['filled', 'outline', 'soft', 'ghost'] as const, `buttons.${variant}.surfaceMode`, errors, tgt.surfaceMode);
        }
        if ('pressedScale' in src) {
          tgt.pressedScale = validateNumberField(src.pressedScale, 0.85, 1.0, `buttons.${variant}.pressedScale`, errors, tgt.pressedScale);
        }
        if ('focusRingColor' in src) {
          if (src.focusRingColor === '' || src.focusRingColor === null) {
            tgt.focusRingColor = '';
          } else {
            const validColor = validateColorField(src.focusRingColor, `buttons.${variant}.focusRingColor`, errors);
            if (validColor) tgt.focusRingColor = validColor;
          }
        }
        if ('bgGradient' in src && typeof src.bgGradient === 'string') tgt.bgGradient = src.bgGradient.trim();
        for (const gk of ['bgGradientFrom', 'bgGradientTo', 'bgOverlayColor'] as const) {
          if (gk in src) {
            if (src[gk] === '' || src[gk] === null) {
              tgt[gk] = '';
            } else {
              const validColor = validateColorField(src[gk], `buttons.${variant}.${gk}`, errors);
              if (validColor) tgt[gk] = validColor;
            }
          }
        }
        if ('bgGradientAngle' in src) tgt.bgGradientAngle = validateNumberField(src.bgGradientAngle, 0, 360, `buttons.${variant}.bgGradientAngle`, errors, tgt.bgGradientAngle);
        if ('bgImage' in src && typeof src.bgImage === 'string') tgt.bgImage = src.bgImage.trim();
        if ('bgSize' in src) {
          tgt.bgSize = checkEnum(src.bgSize, ['cover', 'contain', 'auto'] as const, `buttons.${variant}.bgSize`, errors, tgt.bgSize);
        }
        if ('bgPosition' in src && typeof src.bgPosition === 'string') tgt.bgPosition = src.bgPosition.trim();
        if ('bgRepeat' in src) {
          tgt.bgRepeat = checkEnum(src.bgRepeat, ['no-repeat', 'repeat'] as const, `buttons.${variant}.bgRepeat`, errors, tgt.bgRepeat);
        }
        if ('bgOverlayOpacity' in src) tgt.bgOverlayOpacity = validateNumberField(src.bgOverlayOpacity, 0, 95, `buttons.${variant}.bgOverlayOpacity`, errors, tgt.bgOverlayOpacity);
        if ('fontSize' in src) tgt.fontSize = validateNumberField(src.fontSize, 10, 28, `buttons.${variant}.fontSize`, errors, tgt.fontSize);
        if ('letterSpacing' in src) tgt.letterSpacing = validateNumberField(src.letterSpacing, -2, 8, `buttons.${variant}.letterSpacing`, errors, tgt.letterSpacing);
        if ('hoverOpacity' in src) tgt.hoverOpacity = validateNumberField(src.hoverOpacity, 0.1, 1, `buttons.${variant}.hoverOpacity`, errors, tgt.hoverOpacity);
        if ('maxWidth' in src) tgt.maxWidth = validateNumberField(src.maxWidth, 80, 1200, `buttons.${variant}.maxWidth`, errors, tgt.maxWidth);
        if ('customWidth' in src) tgt.customWidth = validateNumberField(src.customWidth, 60, 800, `buttons.${variant}.customWidth`, errors, tgt.customWidth);
        if ('sizePreset' in src) {
          tgt.sizePreset = checkEnum(src.sizePreset, ['compact', 'default', 'large', 'custom'] as const, `buttons.${variant}.sizePreset`, errors, tgt.sizePreset);
        }
        if ('widthMode' in src) {
          tgt.widthMode = checkEnum(src.widthMode, ['default', 'full', 'custom'] as const, `buttons.${variant}.widthMode`, errors, tgt.widthMode);
        }
        if ('shadow' in src) {
          tgt.shadow = checkEnum(src.shadow, ['none', 'sm', 'md', 'lg'] as const, `buttons.${variant}.shadow`, errors, tgt.shadow);
        }
        if ('hoverEffect' in src) {
          tgt.hoverEffect = checkEnum(src.hoverEffect, ['none', 'lift', 'glow', 'scale', 'shadow-pop'] as const, `buttons.${variant}.hoverEffect`, errors, tgt.hoverEffect);
        }
        if ('textTransform' in src) {
          tgt.textTransform = checkEnum(src.textTransform, ['none', 'uppercase', 'capitalize'] as const, `buttons.${variant}.textTransform`, errors, tgt.textTransform);
        }
        (nextBtn as any)[variant] = tgt;
      }

      if ('inputs' in rawBtn) {
        if (!isPlainObject(rawBtn.inputs)) {
          errors.push('buttons.inputs: must be an object.');
        } else {
          const srcIn = rawBtn.inputs;
          checkUnknownKeys(srcIn, BTN_INPUTS_ALLOWED_KEYS, 'buttons.inputs', errors);
          const tgtIn: any = { ...(nextBtn.inputs || {}) };
          for (const ck of ['bg', 'text', 'placeholder', 'borderColor', 'focusBorderColor', 'focusRingColor'] as const) {
            if (ck in srcIn) {
              const validColor = validateColorField(srcIn[ck], `buttons.inputs.${ck}`, errors);
              if (validColor) tgtIn[ck] = validColor;
            }
          }
          if ('borderWidth' in srcIn) tgtIn.borderWidth = validateNumberField(srcIn.borderWidth, 0, 4, 'buttons.inputs.borderWidth', errors, tgtIn.borderWidth);
          if ('borderRadius' in srcIn) tgtIn.borderRadius = validateNumberField(srcIn.borderRadius, 0, 9999, 'buttons.inputs.borderRadius', errors, tgtIn.borderRadius);
          if ('paddingX' in srcIn) tgtIn.paddingX = validateNumberField(srcIn.paddingX, 4, 32, 'buttons.inputs.paddingX', errors, tgtIn.paddingX);
          if ('paddingY' in srcIn) tgtIn.paddingY = validateNumberField(srcIn.paddingY, 4, 24, 'buttons.inputs.paddingY', errors, tgtIn.paddingY);
          if ('fontSize' in srcIn) tgtIn.fontSize = validateNumberField(srcIn.fontSize, 11, 20, 'buttons.inputs.fontSize', errors, tgtIn.fontSize);
          if ('focusRingWidth' in srcIn) tgtIn.focusRingWidth = validateNumberField(srcIn.focusRingWidth, 0, 6, 'buttons.inputs.focusRingWidth', errors, tgtIn.focusRingWidth);
          if ('borderStyle' in srcIn) {
            tgtIn.borderStyle = checkEnum(srcIn.borderStyle, ['all', 'underline', 'none'] as const, 'buttons.inputs.borderStyle', errors, tgtIn.borderStyle);
          }
          if ('shadow' in srcIn) {
            tgtIn.shadow = checkEnum(srcIn.shadow, ['none', 'soft', 'inset'] as const, 'buttons.inputs.shadow', errors, tgtIn.shadow);
          }
          nextBtn.inputs = tgtIn;
        }
      }

      if ('states' in rawBtn) {
        if (!isPlainObject(rawBtn.states)) {
          errors.push('buttons.states: must be an object.');
        } else {
          const st = rawBtn.states;
          checkUnknownKeys(st, BTN_STATES_ALLOWED_KEYS, 'buttons.states', errors);
          const nextStates = { ...(nextBtn.states || defaults.buttons.states) };
          if ('hoverOpacity' in st) nextStates.hoverOpacity = validateNumberField(st.hoverOpacity, 0.1, 1, 'buttons.states.hoverOpacity', errors, nextStates.hoverOpacity) ?? nextStates.hoverOpacity;
          if ('pressedScale' in st) nextStates.pressedScale = validateNumberField(st.pressedScale, 0.85, 1.05, 'buttons.states.pressedScale', errors, nextStates.pressedScale) ?? nextStates.pressedScale;
          if ('disabledOpacity' in st) nextStates.disabledOpacity = validateNumberField(st.disabledOpacity, 0.1, 1, 'buttons.states.disabledOpacity', errors, nextStates.disabledOpacity) ?? nextStates.disabledOpacity;
          if ('hoverScale' in st) nextStates.hoverScale = validateNumberField(st.hoverScale, 0.9, 1.2, 'buttons.states.hoverScale', errors, nextStates.hoverScale);
          if ('hoverLift' in st) nextStates.hoverLift = validateBooleanField(st.hoverLift, 'buttons.states.hoverLift', errors, nextStates.hoverLift) ?? nextStates.hoverLift;
          if ('focusRingColor' in st) {
            const validColor = validateColorField(st.focusRingColor, 'buttons.states.focusRingColor', errors);
            if (validColor) nextStates.focusRingColor = validColor;
          }
          nextBtn.states = nextStates;
        }
      }

      if ('sizing' in rawBtn) {
        if (!isPlainObject(rawBtn.sizing)) {
          errors.push('buttons.sizing: must be an object.');
        } else {
          const sz = rawBtn.sizing;
          checkUnknownKeys(sz, BTN_SIZING_ALLOWED_KEYS, 'buttons.sizing', errors);
          const nextSizing = { ...(nextBtn.sizing || defaults.buttons.sizing!) };
          if ('sizePreset' in sz) nextSizing.sizePreset = checkEnum(sz.sizePreset, ['compact', 'default', 'large', 'custom'] as const, 'buttons.sizing.sizePreset', errors, nextSizing.sizePreset);
          if ('widthMode' in sz) nextSizing.widthMode = checkEnum(sz.widthMode, ['default', 'full', 'custom'] as const, 'buttons.sizing.widthMode', errors, nextSizing.widthMode);
          if ('textTransform' in sz) nextSizing.textTransform = checkEnum(sz.textTransform, ['none', 'uppercase', 'capitalize'] as const, 'buttons.sizing.textTransform', errors, nextSizing.textTransform) ?? nextSizing.textTransform;
          if ('shadow' in sz) nextSizing.shadow = checkEnum(sz.shadow, ['none', 'sm', 'md', 'lg'] as const, 'buttons.sizing.shadow', errors, nextSizing.shadow) ?? nextSizing.shadow;
          if ('paddingX' in sz) nextSizing.paddingX = validateNumberField(sz.paddingX, 4, 60, 'buttons.sizing.paddingX', errors, nextSizing.paddingX) ?? nextSizing.paddingX;
          if ('paddingY' in sz) nextSizing.paddingY = validateNumberField(sz.paddingY, 4, 36, 'buttons.sizing.paddingY', errors, nextSizing.paddingY) ?? nextSizing.paddingY;
          if ('fontSize' in sz) nextSizing.fontSize = validateNumberField(sz.fontSize, 10, 28, 'buttons.sizing.fontSize', errors, nextSizing.fontSize) ?? nextSizing.fontSize;
          if ('letterSpacing' in sz) nextSizing.letterSpacing = validateNumberField(sz.letterSpacing, -2, 8, 'buttons.sizing.letterSpacing', errors, nextSizing.letterSpacing) ?? nextSizing.letterSpacing;
          if ('borderWidth' in sz) nextSizing.borderWidth = validateNumberField(sz.borderWidth, 0, 6, 'buttons.sizing.borderWidth', errors, nextSizing.borderWidth) ?? nextSizing.borderWidth;
          if ('iconGap' in sz) nextSizing.iconGap = validateNumberField(sz.iconGap, 0, 24, 'buttons.sizing.iconGap', errors, nextSizing.iconGap) ?? nextSizing.iconGap;
          if ('maxWidth' in sz) nextSizing.maxWidth = validateNumberField(sz.maxWidth, 80, 1200, 'buttons.sizing.maxWidth', errors, nextSizing.maxWidth);
          if ('customWidth' in sz) nextSizing.customWidth = validateNumberField(sz.customWidth, 60, 800, 'buttons.sizing.customWidth', errors, nextSizing.customWidth);
          nextBtn.sizing = nextSizing;
        }
      }

      payload.buttons = nextBtn;
      summary.push({ label: 'Button Style', value: `${nextBtn.style} · ${nextBtn.shape}` });
    }
  }

  // ── Validate Layout ──
  if (shouldInclude('layout')) {
    const hasLayoutKey = 'layout' in data;
    const hasRawLayoutKeys = !hasEnvelope && [...LAYOUT_ALLOWED_KEYS].some((k) => k in data);
    if (hasLayoutKey || hasRawLayoutKeys) {
      const rawLayout = hasLayoutKey ? data.layout : data;
      if (!isPlainObject(rawLayout)) {
        errors.push('layout: must be an object.');
      } else {
        checkUnknownKeys(rawLayout, LAYOUT_ALLOWED_KEYS, 'layout', errors);
        const nextLayout = { ...(currentTheme.layout || defaults.layout) };
        if ('maxWidth' in rawLayout) nextLayout.maxWidth = validateNumberField(rawLayout.maxWidth, 960, 1600, 'layout.maxWidth', errors, nextLayout.maxWidth) ?? 1280;
        if ('sectionSpacing' in rawLayout) nextLayout.sectionSpacing = validateNumberField(rawLayout.sectionSpacing, 24, 120, 'layout.sectionSpacing', errors, 64);
        if ('gridGap' in rawLayout) nextLayout.gridGap = validateNumberField(rawLayout.gridGap, 8, 48, 'layout.gridGap', errors, 24);
        if ('cardRadius' in rawLayout) nextLayout.cardRadius = validateNumberField(rawLayout.cardRadius, 0, 28, 'layout.cardRadius', errors, 8);
        if ('inputRadius' in rawLayout) nextLayout.inputRadius = validateNumberField(rawLayout.inputRadius, 0, 9999, 'layout.inputRadius', errors, 8);
        payload.layout = nextLayout;
        summary.push({ label: 'Max Width', value: `${nextLayout.maxWidth}px` });
        if (nextLayout.sectionSpacing) summary.push({ label: 'Section Rhythm', value: `${nextLayout.sectionSpacing}px` });
      }
    }
  }

  // ── Validate Effects ──
  if (shouldInclude('effects')) {
    const hasEffKey = 'effects' in data;
    const hasRawEffKeys = !hasEnvelope && [...EFFECTS_ALLOWED_KEYS].some((k) => k in data);
    if (hasEffKey || hasRawEffKeys || 'ui' in data || 'animation' in data) {
      const rawEff = hasEffKey ? data.effects : hasRawEffKeys ? data : undefined;
      const nextEff: ThemeEffects = normalizeEffectsForExport(currentTheme.effects || defaults.effects, currentTheme);
      if (rawEff !== undefined) {
        if (!isPlainObject(rawEff)) {
          errors.push('effects: must be an object.');
        } else {
          checkUnknownKeys(rawEff, EFFECTS_ALLOWED_KEYS, 'effects', errors);
          if ('borderRadius' in rawEff) {
            const len = validateCssLengthField(rawEff.borderRadius, 'effects.borderRadius', errors);
            if (len) nextEff.borderRadius = len;
          }
          if ('mediaRadius' in rawEff) {
            const len = validateCssLengthField(rawEff.mediaRadius, 'effects.mediaRadius', errors);
            if (len) nextEff.mediaRadius = len;
          }
          if ('badgeRadius' in rawEff) {
            const len = validateCssLengthField(rawEff.badgeRadius, 'effects.badgeRadius', errors);
            if (len) nextEff.badgeRadius = len;
          }
          if ('shadow' in rawEff) {
            if (typeof rawEff.shadow !== 'string' || !rawEff.shadow.trim()) {
              errors.push('effects.shadow: must be a non-empty CSS shadow string.');
            } else {
              nextEff.shadow = rawEff.shadow.trim();
            }
          }
          if ('transition' in rawEff) {
            if (typeof rawEff.transition !== 'string' || !rawEff.transition.trim()) {
              errors.push('effects.transition: must be a non-empty CSS transition string.');
            } else {
              nextEff.transition = rawEff.transition.trim();
            }
          }
          if ('hoverBehavior' in rawEff) {
            nextEff.hoverBehavior = checkEnum(rawEff.hoverBehavior, ['lift', 'scale', 'glow', 'border', 'none'] as const, 'effects.hoverBehavior', errors, nextEff.hoverBehavior) ?? nextEff.hoverBehavior;
          }
          if ('animationStyle' in rawEff) {
            nextEff.animationStyle = checkEnum(rawEff.animationStyle, ['smooth', 'snappy', 'fade', 'slide-up', 'zoom', 'none'] as const, 'effects.animationStyle', errors, nextEff.animationStyle) ?? nextEff.animationStyle;
          }
          if ('animationSpeed' in rawEff) {
            nextEff.animationSpeed = checkEnum(rawEff.animationSpeed, ['fast', 'normal', 'slow'] as const, 'effects.animationSpeed', errors, nextEff.animationSpeed) ?? nextEff.animationSpeed;
          }
          if ('shadowPreset' in rawEff) {
            nextEff.shadowPreset = checkEnum(rawEff.shadowPreset, ['none', 'sm', 'md', 'lg', 'xl', 'pop'] as const, 'effects.shadowPreset', errors, nextEff.shadowPreset);
          }
          if ('shadowIntensity' in rawEff) {
            nextEff.shadowIntensity = validateNumberField(rawEff.shadowIntensity, 0, 150, 'effects.shadowIntensity', errors, nextEff.shadowIntensity);
          }
          if ('cardBorderWidth' in rawEff) {
            nextEff.cardBorderWidth = validateNumberField(rawEff.cardBorderWidth, 0, 4, 'effects.cardBorderWidth', errors, nextEff.cardBorderWidth);
          }
          if ('cardBorderStyle' in rawEff) {
            nextEff.cardBorderStyle = checkEnum(rawEff.cardBorderStyle, ['none', 'solid', 'dashed'] as const, 'effects.cardBorderStyle', errors, nextEff.cardBorderStyle);
          }
          if ('cardBorderColor' in rawEff) {
            if (rawEff.cardBorderColor === '') {
              nextEff.cardBorderColor = '';
            } else {
              const validColor = validateColorField(rawEff.cardBorderColor, 'effects.cardBorderColor', errors);
              if (validColor) nextEff.cardBorderColor = validColor;
            }
          }
          if ('surfaceStyle' in rawEff) {
            nextEff.surfaceStyle = checkEnum(rawEff.surfaceStyle, ['solid', 'elevated', 'bordered', 'glass'] as const, 'effects.surfaceStyle', errors, nextEff.surfaceStyle);
          }
          if ('glassBlur' in rawEff) {
            nextEff.glassBlur = validateNumberField(rawEff.glassBlur, 0, 24, 'effects.glassBlur', errors, nextEff.glassBlur);
          }
          if ('glassOpacity' in rawEff) {
            nextEff.glassOpacity = validateNumberField(rawEff.glassOpacity, 20, 98, 'effects.glassOpacity', errors, nextEff.glassOpacity);
          }
          if ('imageHoverEffect' in rawEff) {
            nextEff.imageHoverEffect = checkEnum(rawEff.imageHoverEffect, ['none', 'zoom', 'brighten', 'lift'] as const, 'effects.imageHoverEffect', errors, nextEff.imageHoverEffect);
          }
          if ('imageOverlayOpacity' in rawEff) {
            nextEff.imageOverlayOpacity = validateNumberField(rawEff.imageOverlayOpacity, 0, 40, 'effects.imageOverlayOpacity', errors, nextEff.imageOverlayOpacity);
          }
          if ('scrollRevealStyle' in rawEff) {
            nextEff.scrollRevealStyle = checkEnum(rawEff.scrollRevealStyle, ['none', 'fade', 'slide-up', 'zoom', 'blur-in'] as const, 'effects.scrollRevealStyle', errors, nextEff.scrollRevealStyle);
          }
          if ('scrollRevealDuration' in rawEff) {
            nextEff.scrollRevealDuration = validateNumberField(rawEff.scrollRevealDuration, 200, 1000, 'effects.scrollRevealDuration', errors, nextEff.scrollRevealDuration);
          }
          if ('scrollRevealDistance' in rawEff) {
            nextEff.scrollRevealDistance = validateNumberField(rawEff.scrollRevealDistance, 8, 48, 'effects.scrollRevealDistance', errors, nextEff.scrollRevealDistance);
          }
          if ('scrollRevealStagger' in rawEff) {
            nextEff.scrollRevealStagger = validateNumberField(rawEff.scrollRevealStagger, 0, 160, 'effects.scrollRevealStagger', errors, nextEff.scrollRevealStagger);
          }
          if ('easingPreset' in rawEff) {
            nextEff.easingPreset = checkEnum(rawEff.easingPreset, ['smooth', 'snappy', 'ease-out', 'spring'] as const, 'effects.easingPreset', errors, nextEff.easingPreset);
          }
          if ('respectReducedMotion' in rawEff) {
            nextEff.respectReducedMotion = validateBooleanField(rawEff.respectReducedMotion, 'effects.respectReducedMotion', errors, nextEff.respectReducedMotion);
          }
          payload.effects = nextEff;
          summary.push({ label: 'Surface', value: `${nextEff.surfaceStyle} · ${nextEff.borderRadius}` });
          summary.push({ label: 'Motion', value: `${nextEff.scrollRevealStyle} · ${nextEff.hoverBehavior}` });
        }
      }

      if ('ui' in data) {
        if (!isPlainObject(data.ui)) {
          errors.push('ui: must be an object.');
        } else {
          checkUnknownKeys(data.ui, UI_ALLOWED_KEYS, 'ui', errors);
          const nextUi = { ...(currentTheme.ui || defaults.ui) };
          if ('borderRadius' in data.ui) {
            const len = validateCssLengthField(data.ui.borderRadius, 'ui.borderRadius', errors);
            if (len) nextUi.borderRadius = len;
          }
          if ('shadow' in data.ui) {
            if (typeof data.ui.shadow !== 'string' || !data.ui.shadow.trim()) {
              errors.push('ui.shadow: must be a non-empty string.');
            } else {
              nextUi.shadow = data.ui.shadow.trim();
            }
          }
          if ('buttonHover' in data.ui) {
            if (typeof data.ui.buttonHover !== 'string' || !data.ui.buttonHover.trim()) {
              errors.push('ui.buttonHover: must be a non-empty string.');
            } else {
              nextUi.buttonHover = data.ui.buttonHover.trim();
            }
          }
          if ('glassmorphism' in data.ui) {
            nextUi.glassmorphism = validateBooleanField(data.ui.glassmorphism, 'ui.glassmorphism', errors, nextUi.glassmorphism) ?? nextUi.glassmorphism;
          }
          payload.ui = nextUi;
        }
      } else if (payload.effects) {
        payload.ui = {
          ...(currentTheme.ui || defaults.ui),
          borderRadius: nextEff.borderRadius,
          shadow: nextEff.shadow,
        };
      }

      if ('animation' in data) {
        if (!isPlainObject(data.animation)) {
          errors.push('animation: must be an object.');
        } else {
          checkUnknownKeys(data.animation, ANIMATION_ALLOWED_KEYS, 'animation', errors);
          if ('enableScrollReveal' in data.animation) {
            const flag = validateBooleanField(
              data.animation.enableScrollReveal,
              'animation.enableScrollReveal',
              errors,
              currentTheme.animation?.enableScrollReveal ?? true
            );
            if (flag !== undefined) payload.animation = { enableScrollReveal: flag };
          }
        }
      }
    }
  }

  // ── Validate Custom CSS ──
  if (shouldInclude('custom-css') && 'customCss' in data) {
    if (typeof data.customCss !== 'string') {
      errors.push('customCss: must be a string.');
    } else if (data.customCss.length > 50000) {
      errors.push('customCss exceeds the 50,000 character safety limit.');
    } else {
      payload.customCss = data.customCss;
      summary.push({ label: 'Custom CSS', value: `${data.customCss.length} chars` });
    }
  }

  // ── Optional Full Metadata & Experience ──
  if (expectedScope === 'full') {
    if (typeof parsed.name === 'string' && parsed.name.trim()) {
      payload.presetName = parsed.name.trim().slice(0, 60);
    } else if (typeof data.presetName === 'string' && data.presetName.trim()) {
      payload.presetName = data.presetName.trim().slice(0, 60);
    }
    if (typeof parsed.description === 'string' && parsed.description.trim()) {
      payload.description = parsed.description.trim().slice(0, 180);
    } else if (typeof data.description === 'string') {
      payload.description = data.description.trim().slice(0, 180);
    }
    if ('experience' in data) {
      if (!isPlainObject(data.experience)) {
        errors.push('experience: must be an object.');
      } else {
        const exp = data.experience;
        checkUnknownKeys(exp, EXPERIENCE_ALLOWED_KEYS, 'experience', errors);
        const cleanExp: Record<string, any> = {};
        const expBoolKeys = [
          'loaderEnabled', 'loaderShowText', 'loaderShowLogo', 'loaderShowPercent', 'skeletonShowHeader',
          'showBackToTop', 'smoothScroll', 'showReadingProgressBar', 'readingProgressGradient',
          'readingProgressGlow', 'readingProgressShowPercent', 'showBottomNav', 'bottomNavHideOnScroll',
          'bottomNavShowOnTablet', 'bottomNavTapScrollToTop', 'appInstallBanner', 'pwaIosHint',
        ] as const;
        for (const bk of expBoolKeys) {
          if (bk in exp) cleanExp[bk] = validateBooleanField(exp[bk], `experience.${bk}`, errors);
        }
        const expColorKeys = [
          'loaderColor', 'skeletonBaseColor', 'skeletonHighlightColor', 'backToTopBgColor',
          'backToTopIconColor', 'readingProgressColor', 'readingProgressGradientEnd',
          'readingProgressTrack', 'scrollbarThumbColor', 'scrollbarHoverColor', 'scrollbarTrackColor',
        ] as const;
        for (const ck of expColorKeys) {
          if (ck in exp) {
            if (exp[ck] === '' || exp[ck] === null) {
              cleanExp[ck] = '';
            } else {
              const valid = validateColorField(exp[ck], `experience.${ck}`, errors);
              if (valid !== undefined) cleanExp[ck] = valid;
            }
          }
        }
        if ('loaderStyle' in exp) {
          cleanExp.loaderStyle = checkEnum(exp.loaderStyle, ['skeleton', 'logo', 'spinner', 'dots', 'pulse', 'progress', 'bars', 'ring'] as const, 'experience.loaderStyle', errors);
        }
        if ('loaderSize' in exp) {
          cleanExp.loaderSize = checkEnum(exp.loaderSize, ['small', 'medium', 'large'] as const, 'experience.loaderSize', errors);
        }
        if ('loaderSpeed' in exp) {
          cleanExp.loaderSpeed = checkEnum(exp.loaderSpeed, ['fast', 'normal', 'slow'] as const, 'experience.loaderSpeed', errors);
        }
        if ('loaderBg' in exp && typeof exp.loaderBg === 'string') cleanExp.loaderBg = exp.loaderBg.trim();
        if ('loaderBgOpacity' in exp) cleanExp.loaderBgOpacity = validateNumberField(exp.loaderBgOpacity, 0, 100, 'experience.loaderBgOpacity', errors);
        if ('loaderBlurPx' in exp) cleanExp.loaderBlurPx = validateNumberField(exp.loaderBlurPx, 0, 40, 'experience.loaderBlurPx', errors);
        if ('loaderLoadingText' in exp && typeof exp.loaderLoadingText === 'string') cleanExp.loaderLoadingText = exp.loaderLoadingText.slice(0, 80);
        if ('loaderLogoShape' in exp && typeof exp.loaderLogoShape === 'string') cleanExp.loaderLogoShape = exp.loaderLogoShape;
        if ('loaderLogoAnimation' in exp && typeof exp.loaderLogoAnimation === 'string') cleanExp.loaderLogoAnimation = exp.loaderLogoAnimation;
        if ('skeletonLayout' in exp && typeof exp.skeletonLayout === 'string') cleanExp.skeletonLayout = exp.skeletonLayout;
        if ('skeletonAnimation' in exp && typeof exp.skeletonAnimation === 'string') cleanExp.skeletonAnimation = exp.skeletonAnimation;
        if ('skeletonRadius' in exp) cleanExp.skeletonRadius = validateNumberField(exp.skeletonRadius, 0, 32, 'experience.skeletonRadius', errors);
        if ('backToTopStyle' in exp && typeof exp.backToTopStyle === 'string') cleanExp.backToTopStyle = exp.backToTopStyle;
        if ('backToTopPosition' in exp && typeof exp.backToTopPosition === 'string') cleanExp.backToTopPosition = exp.backToTopPosition;
        if ('backToTopShape' in exp && typeof exp.backToTopShape === 'string') cleanExp.backToTopShape = exp.backToTopShape;
        if ('backToTopSize' in exp && typeof exp.backToTopSize === 'string') cleanExp.backToTopSize = exp.backToTopSize;
        if ('backToTopThreshold' in exp) cleanExp.backToTopThreshold = validateNumberField(exp.backToTopThreshold, 0, 2000, 'experience.backToTopThreshold', errors);
        if ('backToTopOffset' in exp) cleanExp.backToTopOffset = validateNumberField(exp.backToTopOffset, 0, 160, 'experience.backToTopOffset', errors);
        if ('readingProgressPosition' in exp && typeof exp.readingProgressPosition === 'string') cleanExp.readingProgressPosition = exp.readingProgressPosition;
        if ('readingProgressHeight' in exp) cleanExp.readingProgressHeight = validateNumberField(exp.readingProgressHeight, 1, 20, 'experience.readingProgressHeight', errors);
        if ('scrollbarPreset' in exp) {
          cleanExp.scrollbarPreset = checkEnum(
            exp.scrollbarPreset,
            ['default', 'minimal', 'brand', 'dark', 'pill', 'hidden', 'custom'] as const,
            'experience.scrollbarPreset',
            errors
          );
        }
        if ('scrollbarWidth' in exp && typeof exp.scrollbarWidth === 'string') cleanExp.scrollbarWidth = exp.scrollbarWidth;
        if ('scrollbarRadius' in exp && typeof exp.scrollbarRadius === 'string') cleanExp.scrollbarRadius = exp.scrollbarRadius;
        if ('bottomNavScrollMode' in exp && typeof exp.bottomNavScrollMode === 'string') cleanExp.bottomNavScrollMode = exp.bottomNavScrollMode;
        if ('bottomNavTapFeedback' in exp && typeof exp.bottomNavTapFeedback === 'string') cleanExp.bottomNavTapFeedback = exp.bottomNavTapFeedback;
        if ('pwaTriggerDelay' in exp) cleanExp.pwaTriggerDelay = validateNumberField(exp.pwaTriggerDelay, 0, 120, 'experience.pwaTriggerDelay', errors);
        if ('pwaFrequency' in exp && typeof exp.pwaFrequency === 'string') cleanExp.pwaFrequency = exp.pwaFrequency;
        experiencePatch = cleanExp;
        summary.push({ label: 'Experience Config', value: `${Object.keys(cleanExp).length} settings` });
      }
    }
  }

  if (Object.keys(payload).length === 0 && !experiencePatch && errors.length === 0) {
    errors.push(`No matching fields found for "${getScopeLabel(expectedScope)}".`);
  }

  // ── Detect Identical JSON (No Actual Changes vs Active Design) ──
  const changedKeys: string[] = [];
  if (errors.length === 0) {
    if (payload.palette && !isDeepEqual(payload.palette, currentTheme.palette || defaults.palette)) {
      changedKeys.push('Palette');
    }
    if (payload.customColors && !isDeepEqual(payload.customColors, currentTheme.customColors || [])) {
      changedKeys.push('Custom Colors');
    }
    if (payload.typography && !isDeepEqual(payload.typography, normalizeTypographyForExport(currentTheme.typography || defaults.typography))) {
      changedKeys.push('Typography');
    }
    if (payload.buttons && !isDeepEqual(payload.buttons, normalizeButtonsForExport(currentTheme.buttons || defaults.buttons, currentTheme))) {
      changedKeys.push('Buttons');
    }
    if (payload.layout && !isDeepEqual(payload.layout, currentTheme.layout || defaults.layout)) {
      changedKeys.push('Layout');
    }
    if (payload.effects && !isDeepEqual(payload.effects, normalizeEffectsForExport(currentTheme.effects || defaults.effects, currentTheme))) {
      changedKeys.push('Effects');
    }
    if (payload.ui && !isDeepEqual(payload.ui, currentTheme.ui || defaults.ui)) {
      if (!changedKeys.includes('Effects')) changedKeys.push('Effects');
    }
    if (payload.animation && !isDeepEqual(payload.animation, currentTheme.animation || defaults.animation)) {
      if (!changedKeys.includes('Effects')) changedKeys.push('Effects');
    }
    if (payload.customCss !== undefined && (payload.customCss || '') !== (currentTheme.customCss || '')) {
      changedKeys.push('Custom CSS');
    }
    if (payload.presetName && payload.presetName !== (currentTheme.presetName || 'Custom')) {
      changedKeys.push('Name');
    }
    if (
      payload.description !== undefined &&
      payload.description !== (currentTheme.description || '') &&
      payload.description !== SCOPE_DESCRIPTIONS.full
    ) {
      changedKeys.push('Description');
    }
    if (experiencePatch && currentSettings) {
      const defaultExp = buildExperienceSnapshot({});
      const expChanged = Object.keys(experiencePatch).some((k) => {
        const currentVal = currentSettings[k] !== undefined ? currentSettings[k] : defaultExp[k];
        return !isDeepEqual(experiencePatch![k], currentVal);
      });
      if (expChanged) changedKeys.push('Experience');
    } else if (experiencePatch) {
      changedKeys.push('Experience');
    }
  }

  const isIdentical = errors.length === 0 && changedKeys.length === 0;
  if (isIdentical) {
    warnings.push(
      `This JSON matches your currently active ${getScopeLabel(expectedScope)} — no changes detected.`
    );
  } else if (errors.length === 0 && changedKeys.length > 0) {
    summary.push({ label: 'Changes', value: changedKeys.join(', ') });
  }

  return {
    valid: errors.length === 0,
    isIdentical,
    changedKeys,
    detectedScope,
    rawCodeFencesStripped,
    errors,
    warnings,
    summary,
    swatchColors,
    payload: errors.length === 0 ? payload : null,
    experiencePatch,
  };
}
