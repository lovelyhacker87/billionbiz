// ============================================================
// THEME KITS & DESIGN SYSTEM TOKENS
// Centralized design tokens for the BillionBiz Ecommerce Builder
// ============================================================

import type { UploadedFontPack } from './fontCatalog';

export interface CustomThemeColor {
  id: string;
  name: string;
  value: string;
}

export interface ThemeLoaderConfig {
  style: 'skeleton' | 'spinner' | 'dots' | 'pulse' | 'progress' | 'bars' | 'ring';
  size: 'small' | 'medium' | 'large';
  color: string;
  bgMode: 'blur' | 'solid' | 'transparent';
  customBg: string;
  showLogo: boolean;
  showText: boolean;
  loadingText: string;
  speed: 'fast' | 'normal' | 'slow';
  skeletonLayout?: 'storefront' | 'product' | 'minimal';
  skeletonAnimation?: 'wave' | 'pulse';
  skeletonBaseColor?: string;
  skeletonHighlightColor?: string;
  skeletonRadius?: number;
  skeletonShowHeader?: boolean;
}

export interface ThemeColorPalette {
  brand: {
    primary: string;
    secondary: string;
    accent: string;
    link: string;
  };
  background: {
    background: string;
    surface: string;
    sectionBg: string;
    containerBg: string;
    footerBg: string;
  };
  text: {
    heading: string;
    subheading: string;
    body: string;
    muted: string;
    inverse: string;
    footerText: string;
    footerMuted?: string;
  };
  border: {
    border: string;
    divider: string;
    footerBorder?: string;
  };
  states: {
    success: string;
    warning: string;
    error: string;
    info: string;
  };
}

export type TypographyFontRole = 'brand' | 'heading' | 'subheading' | 'body' | 'button' | 'accent';

export interface TypographyScaleItem {
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  letterSpacing: number;
  textTransform?: 'none' | 'uppercase' | 'capitalize' | 'lowercase';
  fontFamily?: TypographyFontRole;
}

export interface ThemeTypography {
  brandFont?: string;
  headingFont: string;
  subheadingFont?: string;
  bodyFont: string;
  buttonFont: string;
  accentFont: string;
  baseSize: number;
  headingScale?: number;
  bodyScale?: number;
  styles: {
    h1: TypographyScaleItem;
    h2: TypographyScaleItem;
    h3: TypographyScaleItem;
    h4: TypographyScaleItem;
    h5?: TypographyScaleItem;
    h6?: TypographyScaleItem;
    subheading?: TypographyScaleItem;
    body: TypographyScaleItem;
    eyebrow?: TypographyScaleItem;
    small: TypographyScaleItem;
    caption: TypographyScaleItem;
    label: TypographyScaleItem;
    navigation: TypographyScaleItem;
    button: TypographyScaleItem;
    quote: TypographyScaleItem;
  };
}

export type ButtonHoverEffect = 'none' | 'lift' | 'glow' | 'scale' | 'shadow-pop';

export interface ThemeButtonVariantStyle {
  bg: string;
  text: string;
  border: string;
  borderRadius: string;
  fontWeight?: number;
  borderWidth?: number;
  borderStyle?: 'solid' | 'dashed' | 'dotted' | 'none';
  borderColor?: string;
  bgType?: 'solid' | 'gradient' | 'image';
  bgGradient?: string;
  bgGradientFrom?: string;
  bgGradientTo?: string;
  bgGradientAngle?: number;
  bgImage?: string;
  bgSize?: 'cover' | 'contain' | 'auto';
  bgPosition?: string;
  bgRepeat?: 'no-repeat' | 'repeat';
  bgOverlayColor?: string;
  bgOverlayOpacity?: number;
  surfaceMode?: 'filled' | 'outline' | 'soft' | 'ghost';
  hoverBg?: string;
  hoverText?: string;
  hoverBorder?: string;
  hoverEffect?: ButtonHoverEffect;
  sizePreset?: 'compact' | 'default' | 'large' | 'custom';
  widthMode?: 'default' | 'full' | 'custom';
  maxWidth?: number;
  customWidth?: number;
  paddingX?: number;
  paddingY?: number;
  minHeight?: number;
  iconGap?: number;
  fontSize?: number;
  letterSpacing?: number;
  textTransform?: 'none' | 'uppercase' | 'capitalize';
  shadow?: 'none' | 'sm' | 'md' | 'lg';
  hoverOpacity?: number;
  pressedScale?: number;
  focusRingColor?: string;
}

/** Shared single-source-of-truth helper for resolving button solid / gradient / image background CSS. */
export function buildButtonBgCss(
  variant: Partial<ThemeButtonVariantStyle> | undefined,
  fallbackSolidBg: string,
  fallbackGradTo = '#1d4ed8',
): {
  backgroundColor: string;
  backgroundImage: string;
  backgroundSize: string;
  backgroundPosition: string;
  backgroundRepeat: string;
  hasCustomMedia: boolean;
} {
  const bgType = variant?.bgType || 'solid';
  if (bgType === 'gradient') {
    const raw = String(variant?.bgGradient || '')
      .trim()
      .replace(/^background(-image)?\s*:\s*/i, '')
      .replace(/;\s*$/, '')
      .trim();
    const grad =
      raw ||
      `linear-gradient(${variant?.bgGradientAngle ?? 90}deg, ${variant?.bgGradientFrom || fallbackSolidBg}, ${variant?.bgGradientTo || fallbackGradTo})`;
    return {
      backgroundColor: fallbackSolidBg,
      backgroundImage: grad,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
      backgroundRepeat: 'no-repeat',
      hasCustomMedia: true,
    };
  }
  if (bgType === 'image' && variant?.bgImage) {
    const opacity = Math.max(0, Math.min(90, Number(variant.bgOverlayOpacity ?? 35))) / 100;
    const overlayHex = variant.bgOverlayColor || '#0f172a';
    const imgUrl = `url("${variant.bgImage}")`;
    const layered =
      opacity > 0
        ? `linear-gradient(color-mix(in srgb, ${overlayHex} ${Math.round(opacity * 100)}%, transparent), color-mix(in srgb, ${overlayHex} ${Math.round(opacity * 100)}%, transparent)), ${imgUrl}`
        : imgUrl;
    return {
      backgroundColor: fallbackSolidBg,
      backgroundImage: layered,
      backgroundSize: variant.bgSize || 'cover',
      backgroundPosition: variant.bgPosition || 'center',
      backgroundRepeat: variant.bgRepeat || 'no-repeat',
      hasCustomMedia: true,
    };
  }
  return {
    backgroundColor: fallbackSolidBg,
    backgroundImage: 'none',
    backgroundSize: 'auto',
    backgroundPosition: 'center',
    backgroundRepeat: 'no-repeat',
    hasCustomMedia: false,
  };
}

export interface ResolvedButtonVariantTokens {
  surfaceMode: 'filled' | 'outline' | 'soft' | 'ghost';
  baseBg: string;
  bg: string;
  text: string;
  border: string;
  borderRadius: string;
  fontWeight: number;
  bgMedia: ReturnType<typeof buildButtonBgCss>;
  sizePreset: 'compact' | 'default' | 'large' | 'custom';
  widthMode: 'default' | 'full' | 'custom';
  maxWidth: number;
  customWidth: number;
  paddingX: number;
  paddingY: number;
  minHeight: number;
  iconGap: number;
  fontSize: number;
  letterSpacing: number;
  textTransform: 'none' | 'uppercase' | 'capitalize';
  shadow: 'none' | 'sm' | 'md' | 'lg';
  shadowCss: string;
  hoverEffect: ButtonHoverEffect;
  hoverBg: string;
  hoverText: string;
  hoverBorder: string;
  hoverOpacity: number;
  hoverShadowCss: string;
  pressedScale: number;
  focusRingColor: string;
}

const getStaticButtonShadowCss = (mode: 'none' | 'sm' | 'md' | 'lg'): string =>
  mode === 'sm'
    ? '0 2px 6px rgba(15, 23, 42, 0.08)'
    : mode === 'md'
      ? '0 6px 14px rgba(15, 23, 42, 0.12)'
      : mode === 'lg'
        ? '0 12px 24px rgba(15, 23, 42, 0.18)'
        : 'none';

/**
 * Strictly isolated per-variant button resolver.
 * Never leaks Primary edits into Secondary/Ghost or vice versa.
 */
export function resolveButtonVariantTokens(
  variantKey: 'primary' | 'secondary' | 'ghost',
  buttons: Partial<ThemeButtons> | undefined,
  palette: Partial<ThemeColorPalette> | undefined,
  typoButton?: { fontSize?: number; letterSpacing?: number },
): ResolvedButtonVariantTokens {
  const brandPrimary = palette?.brand?.primary || '#000000';
  const brandSecondary = palette?.brand?.secondary || '#1d4ed8';
  const textHeading = palette?.text?.heading || '#0f172a';
  const textInverse = palette?.text?.inverse || '#ffffff';
  const bgSurface = palette?.background?.surface || '#f4f4f5';
  const borderDefault = palette?.border?.border || '#cbd5e1';

  const staticDefaults =
    variantKey === 'primary'
      ? {
          surfaceMode: (buttons?.style || 'filled') as 'filled' | 'outline' | 'soft' | 'ghost',
          bg: brandPrimary,
          text: textInverse,
          border: `1px solid ${brandPrimary}`,
          hoverBg: brandSecondary,
          hoverText: textInverse,
          hoverBorder: 'transparent',
          hoverEffect: 'lift' as ButtonHoverEffect,
        }
      : variantKey === 'secondary'
        ? {
            surfaceMode: 'filled' as const,
            bg: '#ffffff',
            text: textHeading,
            border: `1px solid ${borderDefault}`,
            hoverBg: bgSurface,
            hoverText: textHeading,
            hoverBorder: borderDefault,
            hoverEffect: 'none' as ButtonHoverEffect,
          }
        : {
            surfaceMode: 'ghost' as const,
            bg: 'transparent',
            text: brandPrimary,
            border: '1px solid transparent',
            hoverBg: bgSurface,
            hoverText: textHeading,
            hoverBorder: 'transparent',
            hoverEffect: 'scale' as ButtonHoverEffect,
          };

  const raw: Partial<ThemeButtonVariantStyle> = (variantKey === 'ghost' ? buttons?.ghost : buttons?.[variantKey]) || {};
  const surfaceMode =
    raw.surfaceMode ||
    (variantKey === 'primary' ? buttons?.style || 'filled' : variantKey === 'ghost' ? 'ghost' : 'filled');

  const rawBg = !raw.bg || raw.bg === 'inherit' ? staticDefaults.bg : raw.bg;
  const rawText = !raw.text || raw.text === 'inherit' ? staticDefaults.text : raw.text;
  const bgMedia = buildButtonBgCss(raw, rawBg, brandSecondary);

  const isOutlineSurface = !bgMedia.hasCustomMedia && surfaceMode === 'outline';
  const isGhostSurface = !bgMedia.hasCustomMedia && surfaceMode === 'ghost';
  const isSoftSurface = !bgMedia.hasCustomMedia && surfaceMode === 'soft';

  const bg = isOutlineSurface || isGhostSurface
    ? 'transparent'
    : isSoftSurface
      ? `color-mix(in srgb, ${rawBg} 14%, transparent)`
      : rawBg;

  const text = isOutlineSurface || isGhostSurface || isSoftSurface
    ? (rawBg === 'transparent' ? rawText : rawBg)
    : rawText;

  const border = bgMedia.hasCustomMedia
    ? (raw.border || '1px solid transparent')
    : isGhostSurface
      ? '1px solid transparent'
      : isOutlineSurface
        ? (raw.border && raw.border !== 'none' && !raw.border.includes('transparent')
            ? raw.border
            : `1px solid ${rawBg === 'transparent' ? rawText : rawBg}`)
        : (raw.border || staticDefaults.border);

  const shadow = raw.shadow ?? 'none';
  const shadowCss = getStaticButtonShadowCss(shadow);
  const hoverEffect = raw.hoverEffect ?? staticDefaults.hoverEffect;
  const hoverBaseColor = rawBg === 'transparent' ? rawText : rawBg;
  const hoverShadowCss =
    hoverEffect === 'glow'
      ? `0 0 0 4px color-mix(in srgb, ${hoverBaseColor} 26%, transparent)`
      : hoverEffect === 'shadow-pop'
        ? `4px 4px 0px ${textHeading}`
        : hoverEffect === 'lift'
          ? '0 8px 18px rgba(15, 23, 42, 0.14)'
          : shadowCss;

  return {
    surfaceMode,
    baseBg: rawBg,
    bg,
    text,
    border,
    borderRadius: raw.borderRadius || '8px',
    fontWeight: raw.fontWeight ?? 600,
    bgMedia,
    sizePreset: raw.sizePreset ?? 'default',
    widthMode: raw.widthMode ?? 'default',
    maxWidth: raw.maxWidth ?? 420,
    customWidth: raw.customWidth ?? 220,
    paddingX: raw.paddingX ?? 22,
    paddingY: raw.paddingY ?? 12,
    minHeight: raw.minHeight ?? 0,
    iconGap: raw.iconGap ?? 8,
    fontSize: raw.fontSize ?? typoButton?.fontSize ?? 14,
    letterSpacing: raw.letterSpacing ?? typoButton?.letterSpacing ?? 0.2,
    textTransform: raw.textTransform ?? 'none',
    shadow,
    shadowCss,
    hoverEffect,
    hoverBg: raw.hoverBg || staticDefaults.hoverBg,
    hoverText: raw.hoverText || (isOutlineSurface || isGhostSurface || isSoftSurface ? text : staticDefaults.hoverText),
    hoverBorder: raw.hoverBorder && raw.hoverBorder !== 'transparent'
      ? `1px solid ${raw.hoverBorder}`
      : (isGhostSurface ? '1px solid transparent' : border),
    hoverOpacity: raw.hoverOpacity ?? 0.94,
    hoverShadowCss,
    pressedScale: raw.pressedScale ?? 0.98,
    focusRingColor: raw.focusRingColor || (variantKey === 'primary' ? buttons?.states?.focusRingColor : undefined) || brandPrimary,
  };
}

export interface ThemeInputsStyle {
  bg: string;
  text: string;
  placeholder: string;
  borderColor: string;
  borderWidth: number;
  borderStyle: 'all' | 'underline' | 'none';
  borderRadius: number;
  paddingX: number;
  paddingY: number;
  fontSize: number;
  focusBorderColor: string;
  focusRingColor: string;
  focusRingWidth: number;
  shadow: 'none' | 'soft' | 'inset';
}

export interface ThemeButtons {
  primary: ThemeButtonVariantStyle & { fontWeight: number };
  secondary: ThemeButtonVariantStyle;
  ghost?: ThemeButtonVariantStyle;
  inputs?: ThemeInputsStyle;
  states: {
    hoverOpacity: number;
    hoverLift: boolean;
    focusRingColor: string;
    pressedScale: number;
    disabledOpacity: number;
    hoverScale?: number;
  };
  style: 'filled' | 'outline' | 'ghost' | 'soft';
  shape: 'square' | 'rounded' | 'pill';
  sizing?: {
    sizePreset?: 'compact' | 'default' | 'large' | 'custom';
    widthMode?: 'default' | 'full' | 'custom';
    maxWidth?: number;
    customWidth?: number;
    paddingX: number;
    paddingY: number;
    fontSize: number;
    letterSpacing: number;
    textTransform: 'none' | 'uppercase' | 'capitalize';
    borderWidth: number;
    shadow: 'none' | 'sm' | 'md' | 'lg';
    iconGap: number;
  };
}

export interface ThemeEffects {
  borderRadius: string;
  shadow: string;
  transition: string;
  hoverBehavior: 'lift' | 'scale' | 'glow' | 'border' | 'none';
  animationStyle: 'smooth' | 'snappy' | 'fade' | 'slide-up' | 'zoom' | 'none';
  animationSpeed: 'fast' | 'normal' | 'slow';
  // Surface & Depth tokens
  shadowPreset?: 'none' | 'sm' | 'md' | 'lg' | 'xl' | 'pop';
  shadowIntensity?: number; // 0-100 (%)
  cardBorderWidth?: number; // 0-4 (px)
  cardBorderStyle?: 'none' | 'solid' | 'dashed';
  cardBorderColor?: string; // empty string = inherit --theme-border-border
  mediaRadius?: string; // CSS length e.g. '12px'
  badgeRadius?: string; // CSS length e.g. '9999px'
  surfaceStyle?: 'solid' | 'elevated' | 'bordered' | 'glass';
  glassBlur?: number; // 0-24 (px)
  glassOpacity?: number; // 20-98 (%)
  imageHoverEffect?: 'none' | 'zoom' | 'brighten' | 'lift';
  imageOverlayOpacity?: number; // 0-40 (%)
  // Motion & Scroll Reveal tokens
  scrollRevealStyle?: 'none' | 'fade' | 'slide-up' | 'zoom' | 'blur-in';
  scrollRevealDuration?: number; // 200-1000 (ms)
  scrollRevealDistance?: number; // 8-48 (px)
  scrollRevealStagger?: number; // 0-160 (ms)
  easingPreset?: 'smooth' | 'snappy' | 'ease-out' | 'spring';
  respectReducedMotion?: boolean;
}

export interface GlobalThemeData {
  presetName: string;
  category?: string;
  description: string;
  isCustomKit?: boolean;
  // Legacy backward compatibility
  colors: {
    primary: string;
    secondary: string;
    background: string;
    text: string;
    accent: string;
    border: string;
  };
  ui: {
    borderRadius: string;
    shadow: string;
    buttonHover: string;
    glassmorphism: boolean;
  };
  layout: {
    maxWidth: number;
    sectionSpacing?: number;
    gridGap?: number;
    cardRadius?: number;
    inputRadius?: number;
  };
  animation: {
    enableScrollReveal: boolean;
  };
  // Full Design System Tokens
  palette: ThemeColorPalette;
  customColors?: CustomThemeColor[];
  typography: ThemeTypography;
  uploadedFonts?: UploadedFontPack[];
  buttons: ThemeButtons;
  effects: ThemeEffects;
  loader?: ThemeLoaderConfig;
  customCss?: string;
}

export const DEFAULT_TYPOGRAPHY_STYLES: Required<ThemeTypography['styles']> = {
  h1: { fontSize: 44, fontWeight: 700, lineHeight: 1.15, letterSpacing: -1, textTransform: 'none', fontFamily: 'heading' },
  h2: { fontSize: 34, fontWeight: 700, lineHeight: 1.2, letterSpacing: -0.5, textTransform: 'none', fontFamily: 'heading' },
  h3: { fontSize: 26, fontWeight: 600, lineHeight: 1.25, letterSpacing: -0.3, textTransform: 'none', fontFamily: 'heading' },
  h4: { fontSize: 20, fontWeight: 600, lineHeight: 1.3, letterSpacing: 0, textTransform: 'none', fontFamily: 'heading' },
  h5: { fontSize: 17, fontWeight: 600, lineHeight: 1.35, letterSpacing: 0, textTransform: 'none', fontFamily: 'heading' },
  h6: { fontSize: 14, fontWeight: 600, lineHeight: 1.4, letterSpacing: 0.4, textTransform: 'uppercase', fontFamily: 'heading' },
  subheading: { fontSize: 18, fontWeight: 400, lineHeight: 1.55, letterSpacing: 0, textTransform: 'none', fontFamily: 'subheading' },
  body: { fontSize: 16, fontWeight: 400, lineHeight: 1.6, letterSpacing: 0, textTransform: 'none', fontFamily: 'body' },
  eyebrow: { fontSize: 12, fontWeight: 700, lineHeight: 1.2, letterSpacing: 1.2, textTransform: 'uppercase', fontFamily: 'accent' },
  small: { fontSize: 14, fontWeight: 400, lineHeight: 1.5, letterSpacing: 0, textTransform: 'none', fontFamily: 'body' },
  caption: { fontSize: 12, fontWeight: 400, lineHeight: 1.4, letterSpacing: 0.2, textTransform: 'none', fontFamily: 'body' },
  label: { fontSize: 13, fontWeight: 600, lineHeight: 1.2, letterSpacing: 0.4, textTransform: 'none', fontFamily: 'body' },
  navigation: { fontSize: 14, fontWeight: 500, lineHeight: 1.2, letterSpacing: 0.2, textTransform: 'none', fontFamily: 'body' },
  button: { fontSize: 14, fontWeight: 600, lineHeight: 1, letterSpacing: 0.3, textTransform: 'none', fontFamily: 'button' },
  quote: { fontSize: 18, fontWeight: 500, lineHeight: 1.55, letterSpacing: 0, textTransform: 'none', fontFamily: 'heading' },
};

const defaultTypographyStyles: ThemeTypography['styles'] = DEFAULT_TYPOGRAPHY_STYLES;

const defaultButtonSizing: NonNullable<ThemeButtons['sizing']> = {
  sizePreset: 'default',
  widthMode: 'default',
  maxWidth: 420,
  customWidth: 220,
  paddingX: 22,
  paddingY: 12,
  fontSize: 14,
  letterSpacing: 0.2,
  textTransform: 'none',
  borderWidth: 1,
  shadow: 'none',
  iconGap: 8,
};

interface KitSeed {
  presetName: string;
  category: string;
  description: string;
  isCustomKit?: boolean;
  primary: string;
  secondary: string;
  accent: string;
  link: string;
  background: string;
  surface: string;
  sectionBg: string;
  containerBg: string;
  footerBg: string;
  heading: string;
  subheading: string;
  body: string;
  muted: string;
  inverse: string;
  footerText: string;
  footerMuted: string;
  border: string;
  divider: string;
  footerBorder: string;
  brandFont?: string;
  headingFont: string;
  subheadingFont?: string;
  bodyFont: string;
  buttonFont?: string;
  accentFont?: string;
  baseSize?: number;
  headingScale?: number;
  bodyScale?: number;
  h1Size?: number;
  h2Size?: number;
  h1Weight?: number;
  h1LetterSpacing?: number;
  btnStyle?: ThemeButtons['style'];
  btnShape?: ThemeButtons['shape'];
  btnRadius?: string;
  btnSecondaryBg?: string;
  btnSecondaryText?: string;
  btnSecondaryBorder?: string;
  btnPrimaryText?: string;
  btnHoverBg?: string;
  btnHoverText?: string;
  btnTextTransform?: 'none' | 'uppercase' | 'capitalize';
  btnShadow?: 'none' | 'sm' | 'md' | 'lg';
  radius?: string;
  shadow?: string;
  hoverBehavior?: ThemeEffects['hoverBehavior'];
  animationStyle?: ThemeEffects['animationStyle'];
  animationSpeed?: ThemeEffects['animationSpeed'];
  glassmorphism?: boolean;
  maxWidth?: number;
  loaderStyle?: ThemeLoaderConfig['style'];
  loaderColor?: string;
}

function buildThemeKit(seed: KitSeed): GlobalThemeData {
  const radius = seed.radius ?? '8px';
  const btnRadius = seed.btnRadius ?? (seed.btnShape === 'pill' ? '9999px' : seed.btnShape === 'square' ? '0px' : '8px');
  const shadow = seed.shadow ?? '0 4px 12px rgba(0, 0, 0, 0.06)';
  const btnFont = seed.buttonFont ?? seed.bodyFont;
  const accentFont = seed.accentFont ?? seed.headingFont;

  return {
    presetName: seed.presetName,
    category: seed.category,
    description: seed.description,
    isCustomKit: seed.isCustomKit,
    colors: {
      primary: seed.primary,
      secondary: seed.secondary,
      background: seed.background,
      text: seed.body,
      accent: seed.accent,
      border: seed.border,
    },
    ui: {
      borderRadius: radius,
      shadow,
      buttonHover: seed.hoverBehavior ?? 'lift',
      glassmorphism: seed.glassmorphism ?? false,
    },
    layout: { maxWidth: seed.maxWidth ?? 1280 },
    animation: { enableScrollReveal: true },
    palette: {
      brand: {
        primary: seed.primary,
        secondary: seed.secondary,
        accent: seed.accent,
        link: seed.link,
      },
      background: {
        background: seed.background,
        surface: seed.surface,
        sectionBg: seed.sectionBg,
        containerBg: seed.containerBg,
        footerBg: seed.footerBg,
      },
      text: {
        heading: seed.heading,
        subheading: seed.subheading,
        body: seed.body,
        muted: seed.muted,
        inverse: seed.inverse,
        footerText: seed.footerText,
        footerMuted: seed.footerMuted,
      },
      border: {
        border: seed.border,
        divider: seed.divider,
        footerBorder: seed.footerBorder,
      },
      states: {
        success: '#16a34a',
        warning: '#d97706',
        error: '#dc2626',
        info: '#2563eb',
      },
    },
    customColors: [],
    uploadedFonts: [],
    typography: {
      brandFont: seed.brandFont ?? seed.headingFont,
      headingFont: seed.headingFont,
      subheadingFont: seed.subheadingFont ?? seed.bodyFont,
      bodyFont: seed.bodyFont,
      buttonFont: btnFont,
      accentFont,
      baseSize: seed.baseSize ?? 16,
      headingScale: seed.headingScale ?? 100,
      bodyScale: seed.bodyScale ?? 100,
      styles: {
        ...defaultTypographyStyles,
        h1: {
          ...defaultTypographyStyles.h1,
          fontSize: seed.h1Size ?? 44,
          fontWeight: seed.h1Weight ?? 700,
          letterSpacing: seed.h1LetterSpacing ?? -1,
        },
        h2: {
          ...defaultTypographyStyles.h2,
          fontSize: seed.h2Size ?? 34,
        },
      },
    },
    buttons: {
      primary: {
        bg: seed.primary,
        text: seed.btnPrimaryText ?? seed.inverse,
        border: `1px solid ${seed.primary}`,
        borderRadius: btnRadius,
        fontWeight: 600,
        hoverBg: seed.btnHoverBg ?? seed.secondary,
        hoverText: seed.btnHoverText ?? (seed.btnPrimaryText ?? seed.inverse),
        hoverBorder: seed.btnHoverBg ?? seed.secondary,
        hoverEffect: 'lift',
      },
      secondary: {
        bg: seed.btnSecondaryBg ?? 'transparent',
        text: seed.btnSecondaryText ?? seed.primary,
        border: `1px solid ${seed.btnSecondaryBorder ?? seed.border}`,
        borderRadius: btnRadius,
        fontWeight: 600,
        hoverBg: seed.surface,
        hoverText: seed.heading,
        hoverBorder: seed.primary,
        hoverEffect: 'lift',
      },
      ghost: {
        bg: 'transparent',
        text: seed.primary,
        border: '1px solid transparent',
        borderRadius: btnRadius,
        fontWeight: 600,
        hoverBg: seed.surface,
        hoverText: seed.heading,
        hoverBorder: 'transparent',
        hoverEffect: 'scale',
      },
      states: {
        hoverOpacity: 0.92,
        hoverLift: (seed.hoverBehavior ?? 'lift') === 'lift',
        focusRingColor: seed.accent,
        pressedScale: 0.98,
        disabledOpacity: 0.48,
        hoverScale: 1.01,
      },
      style: seed.btnStyle ?? 'filled',
      shape: seed.btnShape ?? 'rounded',
      sizing: {
        ...defaultButtonSizing,
        textTransform: seed.btnTextTransform ?? 'none',
        shadow: seed.btnShadow ?? 'none',
      },
    },
    effects: {
      borderRadius: radius,
      shadow,
      transition: 'all 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
      hoverBehavior: seed.hoverBehavior ?? 'lift',
      animationStyle: seed.animationStyle ?? 'smooth',
      animationSpeed: seed.animationSpeed ?? 'normal',
    },
    loader: {
      style: seed.loaderStyle ?? 'skeleton',
      size: 'medium',
      color: seed.loaderColor ?? seed.primary,
      bgMode: 'blur',
      customBg: seed.background,
      showLogo: true,
      showText: true,
      loadingText: 'Loading storefront...',
      speed: 'normal',
      skeletonLayout: 'storefront',
      skeletonAnimation: 'wave',
      skeletonBaseColor: '#e2e8f0',
      skeletonHighlightColor: '#f8fafc',
      skeletonRadius: 8,
      skeletonShowHeader: true,
    },
    customCss: '',
  };
}

// --- THEME KITS (Custom FIRST + 10 Professionally Designed Default Theme Kits) ---

export const themePresets: Record<string, GlobalThemeData> = {
  Custom: buildThemeKit({
    presetName: 'Custom',
    category: 'Blank Canvas',
    description: 'Clean black & white starter kit ready to customize from scratch',
    isCustomKit: true,
    primary: '#000000',
    secondary: '#262626',
    accent: '#52525b',
    link: '#000000',
    background: '#ffffff',
    surface: '#f4f4f5',
    sectionBg: '#ffffff',
    containerBg: '#ffffff',
    footerBg: '#09090b',
    heading: '#000000',
    subheading: '#27272a',
    body: '#18181b',
    muted: '#71717a',
    inverse: '#ffffff',
    footerText: '#ffffff',
    footerMuted: '#a1a1aa',
    border: '#e4e4e7',
    divider: '#f4f4f5',
    footerBorder: '#27272a',
    headingFont: 'Inter, sans-serif',
    bodyFont: 'Inter, sans-serif',
    buttonFont: 'Inter, sans-serif',
    accentFont: 'Inter, sans-serif',
    btnStyle: 'filled',
    btnShape: 'rounded',
    btnRadius: '8px',
    btnSecondaryBg: '#ffffff',
    btnSecondaryText: '#000000',
    btnSecondaryBorder: '#d4d4d8',
    btnHoverBg: '#27272a',
    radius: '8px',
    shadow: '0 2px 8px rgba(0, 0, 0, 0.06)',
    loaderStyle: 'spinner',
    loaderColor: '#000000',
  }),

  'Minimalist Studio': buildThemeKit({
    presetName: 'Minimalist Studio',
    category: 'Minimal',
    description: 'Architectural Scandinavian balance with warm stone surfaces',
    primary: '#18181b',
    secondary: '#3f3f46',
    accent: '#a16207',
    link: '#18181b',
    background: '#fafaf9',
    surface: '#f5f5f4',
    sectionBg: '#fafaf9',
    containerBg: '#ffffff',
    footerBg: '#1c1917',
    heading: '#0c0a09',
    subheading: '#44403c',
    body: '#292524',
    muted: '#78716c',
    inverse: '#fafaf9',
    footerText: '#fafaf9',
    footerMuted: '#a8a29e',
    border: '#e7e5e4',
    divider: '#f5f5f4',
    footerBorder: '#292524',
    headingFont: "'DM Sans', sans-serif",
    bodyFont: 'Inter, sans-serif',
    btnStyle: 'filled',
    btnShape: 'square',
    btnRadius: '2px',
    btnSecondaryBg: 'transparent',
    btnSecondaryText: '#18181b',
    btnSecondaryBorder: '#18181b',
    radius: '4px',
    shadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
    hoverBehavior: 'none',
    loaderStyle: 'progress',
  }),

  'Modern Commerce': buildThemeKit({
    presetName: 'Modern Commerce',
    category: 'Ecommerce',
    description: 'High-converting royal indigo & crisp slate for modern DTC brands',
    primary: '#2563eb',
    secondary: '#4f46e5',
    accent: '#f59e0b',
    link: '#2563eb',
    background: '#ffffff',
    surface: '#f8fafc',
    sectionBg: '#ffffff',
    containerBg: '#ffffff',
    footerBg: '#0f172a',
    heading: '#0f172a',
    subheading: '#334155',
    body: '#334155',
    muted: '#64748b',
    inverse: '#ffffff',
    footerText: '#f8fafc',
    footerMuted: '#94a3b8',
    border: '#e2e8f0',
    divider: '#f1f5f9',
    footerBorder: '#1e293b',
    headingFont: "'Plus Jakarta Sans', sans-serif",
    bodyFont: 'Inter, sans-serif',
    btnStyle: 'filled',
    btnShape: 'rounded',
    btnRadius: '10px',
    btnSecondaryBg: '#f1f5f9',
    btnSecondaryText: '#0f172a',
    btnSecondaryBorder: '#cbd5e1',
    btnShadow: 'sm',
    radius: '10px',
    shadow: '0 6px 20px rgba(15, 23, 42, 0.07)',
    loaderStyle: 'spinner',
  }),

  'Editorial Luxury': buildThemeKit({
    presetName: 'Editorial Luxury',
    category: 'Luxury',
    description: 'Obsidian espresso, brushed champagne gold & refined serif poise',
    primary: '#1c1917',
    secondary: '#b48a3e',
    accent: '#c5a059',
    link: '#9a732a',
    background: '#fdfbf7',
    surface: '#f6f1e9',
    sectionBg: '#fdfbf7',
    containerBg: '#ffffff',
    footerBg: '#0b0a09',
    heading: '#171412',
    subheading: '#57534e',
    body: '#292524',
    muted: '#78716c',
    inverse: '#fdfbf7',
    footerText: '#f5efe6',
    footerMuted: '#a8a29e',
    border: '#e6dfd3',
    divider: '#efe9df',
    footerBorder: '#292524',
    headingFont: "'Playfair Display', Georgia, serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    accentFont: 'Cinzel, Georgia, serif',
    h1Size: 50,
    h1Weight: 600,
    h1LetterSpacing: -0.5,
    btnStyle: 'filled',
    btnShape: 'square',
    btnRadius: '0px',
    btnTextTransform: 'uppercase',
    btnSecondaryBg: 'transparent',
    btnSecondaryText: '#1c1917',
    btnSecondaryBorder: '#b48a3e',
    radius: '2px',
    shadow: '0 8px 24px rgba(28, 25, 23, 0.08)',
    loaderStyle: 'ring',
    loaderColor: '#b48a3e',
  }),

  'Organic Earth': buildThemeKit({
    presetName: 'Organic Earth',
    category: 'Wellness & Food',
    description: 'Deep botanical sage, warm clay & natural artisan textures',
    primary: '#2d5a43',
    secondary: '#b45309',
    accent: '#d97706',
    link: '#2d5a43',
    background: '#fbf9f5',
    surface: '#f2ede4',
    sectionBg: '#fbf9f5',
    containerBg: '#ffffff',
    footerBg: '#1c2b23',
    heading: '#1a261f',
    subheading: '#4a5d52',
    body: '#2c3a32',
    muted: '#6b7a71',
    inverse: '#ffffff',
    footerText: '#f4f1ea',
    footerMuted: '#a3b3aa',
    border: '#e2d9cb',
    divider: '#ede6da',
    footerBorder: '#2f4238',
    headingFont: 'Fraunces, Georgia, serif',
    bodyFont: 'Lato, sans-serif',
    btnStyle: 'filled',
    btnShape: 'pill',
    btnRadius: '9999px',
    btnSecondaryBg: '#f2ede4',
    btnSecondaryText: '#2d5a43',
    btnSecondaryBorder: '#cbd5c0',
    radius: '14px',
    shadow: '0 6px 18px rgba(45, 90, 67, 0.08)',
    loaderStyle: 'dots',
  }),

  'Bold Streetwear': buildThemeKit({
    presetName: 'Bold Streetwear',
    category: 'Apparel & Drops',
    description: 'High-voltage crimson & carbon contrast built for limited drops',
    primary: '#ef4444',
    secondary: '#111827',
    accent: '#facc15',
    link: '#ef4444',
    background: '#ffffff',
    surface: '#f3f4f6',
    sectionBg: '#ffffff',
    containerBg: '#f9fafb',
    footerBg: '#09090b',
    heading: '#09090b',
    subheading: '#27272a',
    body: '#18181b',
    muted: '#52525b',
    inverse: '#ffffff',
    footerText: '#ffffff',
    footerMuted: '#a1a1aa',
    border: '#d4d4d8',
    divider: '#e4e4e7',
    footerBorder: '#27272a',
    headingFont: "'Space Grotesk', sans-serif",
    bodyFont: 'Inter, sans-serif',
    accentFont: "'Space Mono', monospace",
    h1Size: 52,
    h1Weight: 800,
    h1LetterSpacing: -1.5,
    btnStyle: 'filled',
    btnShape: 'square',
    btnRadius: '0px',
    btnTextTransform: 'uppercase',
    btnHoverBg: '#09090b',
    btnSecondaryBg: '#ffffff',
    btnSecondaryText: '#09090b',
    btnSecondaryBorder: '#09090b',
    radius: '0px',
    shadow: '4px 4px 0px #09090b',
    hoverBehavior: 'scale',
    animationStyle: 'snappy',
    loaderStyle: 'bars',
  }),

  'Coastal Calm': buildThemeKit({
    presetName: 'Coastal Calm',
    category: 'Lifestyle',
    description: 'Deep ocean teal, sea-glass mist & breezy rounded geometry',
    primary: '#0e7490',
    secondary: '#0284c7',
    accent: '#14b8a6',
    link: '#0e7490',
    background: '#f8fafc',
    surface: '#ecfeff',
    sectionBg: '#ffffff',
    containerBg: '#ffffff',
    footerBg: '#082f49',
    heading: '#0c4a6e',
    subheading: '#0369a1',
    body: '#334155',
    muted: '#64748b',
    inverse: '#ffffff',
    footerText: '#f0f9ff',
    footerMuted: '#7dd3fc',
    border: '#cffafe',
    divider: '#e0f2fe',
    footerBorder: '#0c4a6e',
    headingFont: 'Outfit, sans-serif',
    bodyFont: "'Open Sans', sans-serif",
    btnStyle: 'filled',
    btnShape: 'pill',
    btnRadius: '9999px',
    btnSecondaryBg: '#ecfeff',
    btnSecondaryText: '#0e7490',
    btnSecondaryBorder: '#a5f3fc',
    radius: '16px',
    shadow: '0 8px 24px rgba(14, 116, 144, 0.08)',
    loaderStyle: 'pulse',
  }),

  'Pastel Boutique': buildThemeKit({
    presetName: 'Pastel Boutique',
    category: 'Beauty & Gifts',
    description: 'Velvet plum, dusty rose & soft luminous cards for beauty stores',
    primary: '#9d174d',
    secondary: '#be185d',
    accent: '#f472b6',
    link: '#9d174d',
    background: '#fffbfc',
    surface: '#fdf2f8',
    sectionBg: '#fffbfc',
    containerBg: '#ffffff',
    footerBg: '#4c0519',
    heading: '#500724',
    subheading: '#831843',
    body: '#4a3540',
    muted: '#8c6d7c',
    inverse: '#ffffff',
    footerText: '#fff1f2',
    footerMuted: '#fda4af',
    border: '#fce7f3',
    divider: '#fdf2f8',
    footerBorder: '#831843',
    headingFont: "'Cormorant Garamond', Georgia, serif",
    bodyFont: 'Poppins, sans-serif',
    h1Size: 48,
    btnStyle: 'filled',
    btnShape: 'pill',
    btnRadius: '9999px',
    btnSecondaryBg: '#fdf2f8',
    btnSecondaryText: '#9d174d',
    btnSecondaryBorder: '#fbcfe8',
    radius: '14px',
    shadow: '0 6px 20px rgba(157, 23, 77, 0.07)',
    loaderStyle: 'dots',
  }),

  'Nordic Craft': buildThemeKit({
    presetName: 'Nordic Craft',
    category: 'Home & Furniture',
    description: 'Slate midnight navy with warm cognac accents and calm clarity',
    primary: '#1e3a5f',
    secondary: '#b45309',
    accent: '#d97706',
    link: '#1e3a5f',
    background: '#fcfcfd',
    surface: '#f1f5f9',
    sectionBg: '#ffffff',
    containerBg: '#ffffff',
    footerBg: '#0f172a',
    heading: '#0f172a',
    subheading: '#334155',
    body: '#334155',
    muted: '#64748b',
    inverse: '#ffffff',
    footerText: '#f8fafc',
    footerMuted: '#94a3b8',
    border: '#e2e8f0',
    divider: '#f1f5f9',
    footerBorder: '#1e293b',
    headingFont: "'Albert Sans', sans-serif",
    bodyFont: 'Inter, sans-serif',
    btnStyle: 'filled',
    btnShape: 'rounded',
    btnRadius: '6px',
    btnSecondaryBg: '#ffffff',
    btnSecondaryText: '#1e3a5f',
    btnSecondaryBorder: '#cbd5e1',
    radius: '8px',
    shadow: '0 4px 14px rgba(15, 23, 42, 0.06)',
    loaderStyle: 'spinner',
  }),

  'Tech Hardware': buildThemeKit({
    presetName: 'Tech Hardware',
    category: 'Electronics',
    description: 'Precision carbon graphite, electric cyan & crisp monospace specs',
    primary: '#0284c7',
    secondary: '#0f172a',
    accent: '#06b6d4',
    link: '#0284c7',
    background: '#ffffff',
    surface: '#f1f5f9',
    sectionBg: '#f8fafc',
    containerBg: '#ffffff',
    footerBg: '#020617',
    heading: '#020617',
    subheading: '#1e293b',
    body: '#334155',
    muted: '#64748b',
    inverse: '#ffffff',
    footerText: '#f8fafc',
    footerMuted: '#94a3b8',
    border: '#cbd5e1',
    divider: '#e2e8f0',
    footerBorder: '#1e293b',
    headingFont: 'Sora, sans-serif',
    bodyFont: 'Inter, sans-serif',
    accentFont: "'JetBrains Mono', monospace",
    btnStyle: 'filled',
    btnShape: 'rounded',
    btnRadius: '6px',
    btnHoverBg: '#0369a1',
    btnSecondaryBg: '#f1f5f9',
    btnSecondaryText: '#0f172a',
    btnSecondaryBorder: '#94a3b8',
    radius: '8px',
    shadow: '0 4px 16px rgba(2, 132, 199, 0.1)',
    animationStyle: 'snappy',
    loaderStyle: 'progress',
  }),

  'Vibrant Pop': buildThemeKit({
    presetName: 'Vibrant Pop',
    category: 'CPG & Creators',
    description: 'Energetic electric violet, tangerine coral & playful rounded UI',
    primary: '#7c3aed',
    secondary: '#f97316',
    accent: '#eab308',
    link: '#7c3aed',
    background: '#ffffff',
    surface: '#faf5ff',
    sectionBg: '#ffffff',
    containerBg: '#ffffff',
    footerBg: '#1e1b4b',
    heading: '#1e1b4b',
    subheading: '#4338ca',
    body: '#312e81',
    muted: '#6b7280',
    inverse: '#ffffff',
    footerText: '#ffffff',
    footerMuted: '#c4b5fd',
    border: '#e9d5ff',
    divider: '#f3e8ff',
    footerBorder: '#312e81',
    headingFont: 'Montserrat, sans-serif',
    bodyFont: "'Nunito Sans', sans-serif",
    btnStyle: 'filled',
    btnShape: 'pill',
    btnRadius: '9999px',
    btnShadow: 'md',
    btnSecondaryBg: '#fff7ed',
    btnSecondaryText: '#ea580c',
    btnSecondaryBorder: '#fed7aa',
    radius: '16px',
    shadow: '0 10px 25px rgba(124, 58, 237, 0.12)',
    hoverBehavior: 'lift',
    loaderStyle: 'dots',
  }),
};

const LEGACY_PRESET_ALIASES: Record<string, string> = {
  Modern: 'Modern Commerce',
  Minimal: 'Minimalist Studio',
  Luxury: 'Editorial Luxury',
  Ocean: 'Coastal Calm',
  Warm: 'Organic Earth',
  Corporate: 'Nordic Craft',
  Custom: 'Custom',
};

export function resolveThemeKitPreset(name?: string): GlobalThemeData {
  if (!name) return themePresets.Custom;
  if (themePresets[name]) return themePresets[name];
  const alias = LEGACY_PRESET_ALIASES[name];
  if (alias && themePresets[alias]) return themePresets[alias];
  return themePresets.Custom;
}

export const getDefaultTheme = (): GlobalThemeData =>
  JSON.parse(JSON.stringify(themePresets.Custom));
