import React, { useEffect, useRef, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { PageData, SectionData } from '../../store/siteStore';
import { SectionRenderer } from './SectionRenderer';
import { scrollPreviewToHeaderSection } from './utils/previewScroll';
import { useLandingEditorStore } from '../../store/landingEditorStore';
import { useSiteStore } from '../../store/siteStore';
import { getDefaultTheme, resolveButtonVariantTokens } from './theme/themePresets';
import { ensureGoogleFontLoaded, syncUploadedFontsToHead } from './theme/fontCatalog';
import {
  EASING_PRESET_MAP,
  SPEED_DURATION_MS,
  buildScaledShadowCss,
  inferShadowPreset,
} from './theme/panels/EffectsPanel';
import {
  getEffectsOverrideAttrs,
  getEffectsOverrideCss,
} from './ui/EffectsMotionOverrideControls';
import {
  MobileBottomBarPreview,
  buildMobileBottomBarConfig,
} from './ui/MobileBottomBarPreview';
import {
  PwaInstallBanner,
  buildPwaConfig,
} from './ui/PwaInstallBanner';
import {
  Plus,
  ArrowUp,
} from 'lucide-react';
import styles from '../../pages/editor/EditorLayout.module.css';
import { useEditorContextStore } from '../../store/editorContextStore';
import HeaderNavbarSection from './sections/HeaderNavbarSection';
import { FooterTreeRenderer } from './sections/FooterTreeRenderer';
import { getEditorPath } from './utils/editorNavigation';
import { SystemPageContentSection } from './sections/StorefrontSubPageSections';

const WhatsAppSvg: React.FC<{ size?: number }> = ({ size = 26 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91C2.13 13.66 2.59 15.36 3.45 16.86L2.05 22L7.3 20.62C8.75 21.41 10.38 21.83 12.04 21.83C17.5 21.83 21.95 17.38 21.95 11.92C21.95 9.27 20.92 6.78 19.05 4.91C17.18 3.03 14.69 2 12.04 2ZM12.04 20.15C10.56 20.15 9.11 19.76 7.85 19.01L7.55 18.83L4.43 19.65L5.26 16.61L5.06 16.29C4.24 14.99 3.8 13.47 3.8 11.91C3.8 7.37 7.5 3.67 12.05 3.67C14.25 3.67 16.32 4.53 17.87 6.09C19.42 7.65 20.28 9.72 20.28 11.92C20.28 16.46 16.58 20.15 12.04 20.15ZM16.56 14.39C16.31 14.26 15.09 13.66 14.86 13.58C14.63 13.5 14.47 13.46 14.31 13.71C14.15 13.95 13.69 14.5 13.55 14.66C13.41 14.82 13.27 14.84 13.02 14.72C12.77 14.59 11.98 14.33 11.04 13.49C10.3 12.84 9.8 12.03 9.66 11.78C9.52 11.54 9.64 11.4 9.77 11.28C9.88 11.17 10.02 10.99 10.14 10.84C10.27 10.7 10.31 10.59 10.39 10.43C10.47 10.27 10.43 10.13 10.37 10.01C10.31 9.89 9.83 8.7 9.62 8.21C9.43 7.73 9.23 7.79 9.07 7.78C8.93 7.78 8.76 7.77 8.6 7.77C8.44 7.77 8.17 7.83 7.95 8.07C7.72 8.32 7.09 8.91 7.09 10.11C7.09 11.32 7.97 12.48 8.09 12.64C8.21 12.8 9.82 15.28 12.28 16.34C12.87 16.59 13.32 16.74 13.68 16.85C14.27 17.04 14.81 17.01 15.24 16.95C15.72 16.88 16.71 16.35 16.92 15.76C17.12 15.17 17.12 14.66 17.06 14.56C17 14.45 16.82 14.39 16.56 14.39Z"
    />
  </svg>
);

interface PageRendererProps {
  page: PageData;
  overrideDevice?: string;
}

export const PageRenderer: React.FC<PageRendererProps> = ({ page, overrideDevice }) => {
  if (!page || !page.sections) {
    return null;
  }

  const navigate = useNavigate();
  const { 
    selectedSectionId, 
    setSelectedSectionId, 
    setAddSectionWidgetOpen, 
    setInsertIndex, 
    activePanel,
    selectedPageId,
    pagesNavLevel,
    navigateToPage,
    setRightSidebarOpen,
    isRightSidebarOpen,
    requestEditorSwitch
  } = useLandingEditorStore();
  const storeDevice = useLandingEditorStore(state => state.device);
  const device = overrideDevice || storeDevice;
  const { theme } = useSiteStore();
  const settings = useSiteStore(state => state.settings) || {};

  const defaultTheme = getDefaultTheme();
  const safeTheme = theme || defaultTheme;
  const p = safeTheme.palette || defaultTheme.palette;
  const t = safeTheme.typography || defaultTheme.typography;
  const b = safeTheme.buttons || defaultTheme.buttons;
  const e = safeTheme.effects || defaultTheme.effects;
  const stylesObj = t.styles || defaultTheme.typography.styles;

  useEffect(() => {
    ensureGoogleFontLoaded(t.brandFont || t.headingFont);
    ensureGoogleFontLoaded(t.headingFont);
    ensureGoogleFontLoaded(t.subheadingFont || t.bodyFont);
    ensureGoogleFontLoaded(t.bodyFont);
    ensureGoogleFontLoaded(t.buttonFont);
    ensureGoogleFontLoaded(t.accentFont);
    syncUploadedFontsToHead(safeTheme.uploadedFonts);
  }, [t.brandFont, t.headingFont, t.subheadingFont, t.bodyFont, t.buttonFont, t.accentFont, safeTheme.uploadedFonts]);

  const resolveStyleFontVar = (familyKey?: string, fallbackVar: string = 'var(--theme-font-heading)') => {
    if (familyKey === 'brand') return 'var(--theme-font-brand)';
    if (familyKey === 'subheading') return 'var(--theme-font-subheading)';
    if (familyKey === 'body') return 'var(--theme-font-body)';
    if (familyKey === 'button') return 'var(--theme-font-button)';
    if (familyKey === 'accent') return 'var(--theme-font-accent)';
    if (familyKey === 'heading') return 'var(--theme-font-heading)';
    return fallbackVar;
  };
  const hScale = Math.max(0.8, Math.min(1.4, (t.headingScale ?? 100) / 100));
  const bScale = Math.max(0.8, Math.min(1.3, (t.bodyScale ?? 100) / 100));
  const scaledH = (size: number) => Math.round(size * hScale * 10) / 10;
  const scaledB = (size: number) => Math.round(size * bScale * 10) / 10;

  const customColorVars = (safeTheme.customColors || [])
    .map((cc) => `--theme-custom-${cc.id}: ${cc.value};`)
    .join('\n      ');

  const primaryBtn = resolveButtonVariantTokens('primary', b, p, stylesObj.button);
  const secondaryBtn = resolveButtonVariantTokens('secondary', b, p, stylesObj.button);
  const ghostBtn = resolveButtonVariantTokens('ghost', b, p, stylesObj.button);

  const themeStyles = useMemo(() => `
    .preview-theme-wrapper {
      /* Palette: Brand */
      --theme-brand-primary: ${p.brand?.primary || safeTheme.colors?.primary || defaultTheme.palette.brand.primary};
      --theme-brand-secondary: ${p.brand?.secondary || safeTheme.colors?.secondary || defaultTheme.palette.brand.secondary};
      --theme-brand-accent: ${p.brand?.accent || safeTheme.colors?.accent || defaultTheme.palette.brand.accent};
      --theme-brand-link: ${p.brand?.link || safeTheme.colors?.primary || defaultTheme.palette.brand.link};

      /* Palette: Background */
      --theme-bg-background: ${p.background?.background || safeTheme.colors?.background || defaultTheme.palette.background.background};
      --theme-bg-surface: ${p.background?.surface || defaultTheme.palette.background.surface};
      --theme-bg-section: ${p.background?.sectionBg || defaultTheme.palette.background.sectionBg};
      --theme-bg-container: ${p.background?.containerBg || defaultTheme.palette.background.containerBg};
      --theme-bg-card: ${p.background?.surface || defaultTheme.palette.background.surface};
      --theme-surface: ${p.background?.surface || defaultTheme.palette.background.surface};

      /* Palette: Footer */
      --theme-footer-bg: ${p.background?.footerBg || '#09090b'};
      --theme-footer-text: ${p.text?.footerText || '#ffffff'};
      --theme-footer-muted: ${p.text?.footerMuted || '#a1a1aa'};
      --theme-footer-border: ${p.border?.footerBorder || 'rgba(255, 255, 255, 0.12)'};

      /* Palette: Text */
      --theme-text-heading: ${p.text?.heading || safeTheme.colors?.text || defaultTheme.palette.text.heading};
      --theme-text-subheading: ${p.text?.subheading || defaultTheme.palette.text.subheading};
      --theme-text-body: ${p.text?.body || safeTheme.colors?.text || defaultTheme.palette.text.body};
      --theme-text-muted: ${p.text?.muted || defaultTheme.palette.text.muted};
      --theme-text-inverse: ${p.text?.inverse || defaultTheme.palette.text.inverse};

      /* Palette: Border */
      --theme-border-border: ${p.border?.border || safeTheme.colors?.border || defaultTheme.palette.border.border};
      --theme-border-default: ${p.border?.border || safeTheme.colors?.border || defaultTheme.palette.border.border};
      --theme-border-divider: ${p.border?.divider || defaultTheme.palette.border.divider};

      /* Palette: States */
      --theme-state-success: ${p.states?.success || defaultTheme.palette.states.success};
      --theme-state-warning: ${p.states?.warning || defaultTheme.palette.states.warning};
      --theme-state-error: ${p.states?.error || defaultTheme.palette.states.error};
      --theme-state-info: ${p.states?.info || defaultTheme.palette.states.info};

      /* Custom Colors */
      ${customColorVars}

      /* Typography Tokens (6 semantic families + proportional scales) */
      --theme-font-brand: ${t.brandFont || t.headingFont || defaultTheme.typography.headingFont};
      --theme-font-heading: ${t.headingFont || defaultTheme.typography.headingFont};
      --theme-font-subheading: ${t.subheadingFont || t.bodyFont || defaultTheme.typography.bodyFont};
      --theme-font-body: ${t.bodyFont || defaultTheme.typography.bodyFont};
      --theme-font-button: ${t.buttonFont || t.bodyFont || defaultTheme.typography.buttonFont};
      --theme-font-accent: ${t.accentFont || t.headingFont || defaultTheme.typography.accentFont};
      --theme-base-size: ${t.baseSize ?? defaultTheme.typography.baseSize}px;
      --theme-heading-scale: ${hScale};
      --theme-body-scale: ${bScale};
      --theme-h1-font: ${resolveStyleFontVar(stylesObj.h1?.fontFamily, 'var(--theme-font-heading)')};
      --theme-h1-size: ${scaledH(stylesObj.h1?.fontSize ?? 44)}px;
      --theme-h1-weight: ${stylesObj.h1?.fontWeight ?? 700};
      --theme-h1-lh: ${stylesObj.h1?.lineHeight ?? 1.15};
      --theme-h1-ls: ${stylesObj.h1?.letterSpacing ?? -1}px;
      --theme-h1-transform: ${stylesObj.h1?.textTransform ?? 'none'};
      --theme-h2-font: ${resolveStyleFontVar(stylesObj.h2?.fontFamily, 'var(--theme-font-heading)')};
      --theme-h2-size: ${scaledH(stylesObj.h2?.fontSize ?? 34)}px;
      --theme-h2-weight: ${stylesObj.h2?.fontWeight ?? 700};
      --theme-h2-lh: ${stylesObj.h2?.lineHeight ?? 1.2};
      --theme-h2-ls: ${stylesObj.h2?.letterSpacing ?? -0.5}px;
      --theme-h2-transform: ${stylesObj.h2?.textTransform ?? 'none'};
      --theme-h3-font: ${resolveStyleFontVar(stylesObj.h3?.fontFamily, 'var(--theme-font-heading)')};
      --theme-h3-size: ${scaledH(stylesObj.h3?.fontSize ?? 26)}px;
      --theme-h3-weight: ${stylesObj.h3?.fontWeight ?? 600};
      --theme-h3-lh: ${stylesObj.h3?.lineHeight ?? 1.25};
      --theme-h3-ls: ${stylesObj.h3?.letterSpacing ?? -0.3}px;
      --theme-h3-transform: ${stylesObj.h3?.textTransform ?? 'none'};
      --theme-h4-font: ${resolveStyleFontVar(stylesObj.h4?.fontFamily, 'var(--theme-font-heading)')};
      --theme-h4-size: ${scaledH(stylesObj.h4?.fontSize ?? 20)}px;
      --theme-h4-weight: ${stylesObj.h4?.fontWeight ?? 600};
      --theme-h4-lh: ${stylesObj.h4?.lineHeight ?? 1.3};
      --theme-h4-ls: ${stylesObj.h4?.letterSpacing ?? 0}px;
      --theme-h4-transform: ${stylesObj.h4?.textTransform ?? 'none'};
      --theme-subheading-font: ${resolveStyleFontVar(stylesObj.subheading?.fontFamily, 'var(--theme-font-subheading)')};
      --theme-subheading-size: ${scaledB(stylesObj.subheading?.fontSize ?? 18)}px;
      --theme-subheading-weight: ${stylesObj.subheading?.fontWeight ?? 400};
      --theme-subheading-lh: ${stylesObj.subheading?.lineHeight ?? 1.55};
      --theme-subheading-ls: ${stylesObj.subheading?.letterSpacing ?? 0}px;
      --theme-subheading-transform: ${stylesObj.subheading?.textTransform ?? 'none'};
      --theme-body-font: ${resolveStyleFontVar(stylesObj.body?.fontFamily, 'var(--theme-font-body)')};
      --theme-body-size: ${scaledB(stylesObj.body?.fontSize ?? t.baseSize ?? 16)}px;
      --theme-body-weight: ${stylesObj.body?.fontWeight ?? 400};
      --theme-body-lh: ${stylesObj.body?.lineHeight ?? 1.6};
      --theme-body-ls: ${stylesObj.body?.letterSpacing ?? 0}px;
      --theme-body-transform: ${stylesObj.body?.textTransform ?? 'none'};
      --theme-eyebrow-font: ${resolveStyleFontVar(stylesObj.eyebrow?.fontFamily, 'var(--theme-font-accent)')};
      --theme-eyebrow-size: ${scaledB(stylesObj.eyebrow?.fontSize ?? 12)}px;
      --theme-eyebrow-weight: ${stylesObj.eyebrow?.fontWeight ?? 700};
      --theme-eyebrow-lh: ${stylesObj.eyebrow?.lineHeight ?? 1.2};
      --theme-eyebrow-ls: ${stylesObj.eyebrow?.letterSpacing ?? 1.2}px;
      --theme-eyebrow-transform: ${stylesObj.eyebrow?.textTransform ?? 'uppercase'};
      --theme-nav-font: ${resolveStyleFontVar(stylesObj.navigation?.fontFamily, 'var(--theme-font-body)')};
      --theme-nav-size: ${scaledB(stylesObj.navigation?.fontSize ?? 14)}px;
      --theme-nav-weight: ${stylesObj.navigation?.fontWeight ?? 500};
      --theme-nav-lh: ${stylesObj.navigation?.lineHeight ?? 1.2};
      --theme-nav-ls: ${stylesObj.navigation?.letterSpacing ?? 0.2}px;
      --theme-nav-transform: ${stylesObj.navigation?.textTransform ?? 'none'};
      --theme-h5-font: ${resolveStyleFontVar(stylesObj.h5?.fontFamily, 'var(--theme-font-heading)')};
      --theme-h5-size: ${scaledH(stylesObj.h5?.fontSize ?? 17)}px;
      --theme-h5-weight: ${stylesObj.h5?.fontWeight ?? 600};
      --theme-h5-lh: ${stylesObj.h5?.lineHeight ?? 1.35};
      --theme-h5-ls: ${stylesObj.h5?.letterSpacing ?? 0}px;
      --theme-h5-transform: ${stylesObj.h5?.textTransform ?? 'none'};
      --theme-h6-font: ${resolveStyleFontVar(stylesObj.h6?.fontFamily, 'var(--theme-font-heading)')};
      --theme-h6-size: ${scaledH(stylesObj.h6?.fontSize ?? 14)}px;
      --theme-h6-weight: ${stylesObj.h6?.fontWeight ?? 600};
      --theme-h6-lh: ${stylesObj.h6?.lineHeight ?? 1.4};
      --theme-h6-ls: ${stylesObj.h6?.letterSpacing ?? 0.4}px;
      --theme-h6-transform: ${stylesObj.h6?.textTransform ?? 'uppercase'};
      --theme-small-font: ${resolveStyleFontVar(stylesObj.small?.fontFamily, 'var(--theme-font-body)')};
      --theme-small-size: ${scaledB(stylesObj.small?.fontSize ?? 14)}px;
      --theme-small-weight: ${stylesObj.small?.fontWeight ?? 400};
      --theme-small-lh: ${stylesObj.small?.lineHeight ?? 1.5};
      --theme-small-ls: ${stylesObj.small?.letterSpacing ?? 0}px;
      --theme-small-transform: ${stylesObj.small?.textTransform ?? 'none'};
      --theme-caption-font: ${resolveStyleFontVar(stylesObj.caption?.fontFamily, 'var(--theme-font-body)')};
      --theme-caption-size: ${scaledB(stylesObj.caption?.fontSize ?? 12)}px;
      --theme-caption-weight: ${stylesObj.caption?.fontWeight ?? 400};
      --theme-caption-lh: ${stylesObj.caption?.lineHeight ?? 1.4};
      --theme-caption-ls: ${stylesObj.caption?.letterSpacing ?? 0.2}px;
      --theme-caption-transform: ${stylesObj.caption?.textTransform ?? 'none'};
      --theme-label-font: ${resolveStyleFontVar(stylesObj.label?.fontFamily, 'var(--theme-font-body)')};
      --theme-label-size: ${scaledB(stylesObj.label?.fontSize ?? 13)}px;
      --theme-label-weight: ${stylesObj.label?.fontWeight ?? 600};
      --theme-label-lh: ${stylesObj.label?.lineHeight ?? 1.2};
      --theme-label-ls: ${stylesObj.label?.letterSpacing ?? 0.4}px;
      --theme-label-transform: ${stylesObj.label?.textTransform ?? 'none'};
      --theme-quote-font: ${resolveStyleFontVar(stylesObj.quote?.fontFamily, 'var(--theme-font-heading)')};
      --theme-quote-size: ${scaledH(stylesObj.quote?.fontSize ?? 18)}px;
      --theme-quote-weight: ${stylesObj.quote?.fontWeight ?? 500};
      --theme-quote-lh: ${stylesObj.quote?.lineHeight ?? 1.55};
      --theme-quote-ls: ${stylesObj.quote?.letterSpacing ?? 0}px;
      --theme-quote-transform: ${stylesObj.quote?.textTransform ?? 'none'};
      --theme-container-max-width: ${safeTheme.layout?.maxWidth ?? defaultTheme.layout.maxWidth}px;
      --theme-section-pad-y: ${safeTheme.layout?.sectionSpacing ?? 64}px;
      --theme-gap: ${safeTheme.layout?.gridGap ?? 24}px;

      /* Strictly Isolated Per-Variant Button Tokens */
      --theme-btn-primary-bg: ${primaryBtn.bg};
      --theme-btn-primary-bg-image: ${primaryBtn.bgMedia.backgroundImage};
      --theme-btn-primary-bg-size: ${primaryBtn.bgMedia.backgroundSize};
      --theme-btn-primary-bg-position: ${primaryBtn.bgMedia.backgroundPosition};
      --theme-btn-primary-bg-repeat: ${primaryBtn.bgMedia.backgroundRepeat};
      --theme-btn-primary-min-height: ${primaryBtn.minHeight ? `${primaryBtn.minHeight}px` : '0px'};
      --theme-btn-primary-icon-gap: ${primaryBtn.iconGap}px;
      --theme-btn-primary-shadow: ${primaryBtn.shadowCss};
      --theme-btn-primary-text: ${primaryBtn.text};
      --theme-btn-primary-border: ${primaryBtn.border};
      --theme-btn-primary-radius: ${primaryBtn.borderRadius};
      --theme-btn-primary-weight: ${primaryBtn.fontWeight};
      --theme-btn-primary-hover-bg: ${primaryBtn.hoverBg};
      --theme-btn-primary-hover-text: ${primaryBtn.hoverText};
      --theme-btn-primary-hover-border: ${primaryBtn.hoverBorder};
      --theme-btn-hover-bg: var(--theme-btn-primary-hover-bg);
      --theme-btn-hover-text: var(--theme-btn-primary-hover-text);

      --theme-btn-secondary-bg: ${secondaryBtn.bg};
      --theme-btn-secondary-bg-image: ${secondaryBtn.bgMedia.backgroundImage};
      --theme-btn-secondary-bg-size: ${secondaryBtn.bgMedia.backgroundSize};
      --theme-btn-secondary-bg-position: ${secondaryBtn.bgMedia.backgroundPosition};
      --theme-btn-secondary-bg-repeat: ${secondaryBtn.bgMedia.backgroundRepeat};
      --theme-btn-secondary-min-height: ${secondaryBtn.minHeight ? `${secondaryBtn.minHeight}px` : '0px'};
      --theme-btn-secondary-icon-gap: ${secondaryBtn.iconGap}px;
      --theme-btn-secondary-shadow: ${secondaryBtn.shadowCss};
      --theme-btn-secondary-text: ${secondaryBtn.text};
      --theme-btn-secondary-border: ${secondaryBtn.border};
      --theme-btn-secondary-radius: ${secondaryBtn.borderRadius};
      --theme-btn-secondary-weight: ${secondaryBtn.fontWeight};
      --theme-btn-secondary-hover-bg: ${secondaryBtn.hoverBg};
      --theme-btn-secondary-hover-text: ${secondaryBtn.hoverText};
      --theme-btn-secondary-hover-border: ${secondaryBtn.hoverBorder};

      --theme-btn-ghost-bg: ${ghostBtn.bg};
      --theme-btn-ghost-bg-image: ${ghostBtn.bgMedia.backgroundImage};
      --theme-btn-ghost-bg-size: ${ghostBtn.bgMedia.backgroundSize};
      --theme-btn-ghost-bg-position: ${ghostBtn.bgMedia.backgroundPosition};
      --theme-btn-ghost-bg-repeat: ${ghostBtn.bgMedia.backgroundRepeat};
      --theme-btn-ghost-min-height: ${ghostBtn.minHeight ? `${ghostBtn.minHeight}px` : '0px'};
      --theme-btn-ghost-icon-gap: ${ghostBtn.iconGap}px;
      --theme-btn-ghost-shadow: ${ghostBtn.shadowCss};
      --theme-btn-ghost-text: ${ghostBtn.text};
      --theme-btn-ghost-border: ${ghostBtn.border};
      --theme-btn-ghost-radius: ${ghostBtn.borderRadius};
      --theme-btn-ghost-weight: ${ghostBtn.fontWeight};
      --theme-btn-ghost-hover-bg: ${ghostBtn.hoverBg};
      --theme-btn-ghost-hover-text: ${ghostBtn.hoverText};
      --theme-btn-ghost-hover-border: ${ghostBtn.hoverBorder};

      /* Strictly independent per-variant sizing (zero cross-variant leakage) */
      --theme-btn-width: ${primaryBtn.widthMode === 'full' ? '100%' : primaryBtn.widthMode === 'custom' ? `${primaryBtn.customWidth}px` : 'auto'};
      --theme-btn-max-width: ${primaryBtn.widthMode === 'full' && primaryBtn.maxWidth ? `${primaryBtn.maxWidth}px` : 'none'};
      --theme-btn-primary-px: ${primaryBtn.paddingX}px;
      --theme-btn-primary-py: ${primaryBtn.paddingY}px;
      --theme-btn-primary-font-size: ${primaryBtn.fontSize}px;
      --theme-btn-secondary-width: ${secondaryBtn.widthMode === 'full' ? '100%' : secondaryBtn.widthMode === 'custom' ? `${secondaryBtn.customWidth}px` : 'auto'};
      --theme-btn-secondary-max-width: ${secondaryBtn.widthMode === 'full' && secondaryBtn.maxWidth ? `${secondaryBtn.maxWidth}px` : 'none'};
      --theme-btn-secondary-px: ${secondaryBtn.paddingX}px;
      --theme-btn-secondary-py: ${secondaryBtn.paddingY}px;
      --theme-btn-secondary-font-size: ${secondaryBtn.fontSize}px;
      --theme-btn-ghost-width: ${ghostBtn.widthMode === 'full' ? '100%' : ghostBtn.widthMode === 'custom' ? `${ghostBtn.customWidth}px` : 'auto'};
      --theme-btn-ghost-max-width: ${ghostBtn.widthMode === 'full' && ghostBtn.maxWidth ? `${ghostBtn.maxWidth}px` : 'none'};
      --theme-btn-ghost-px: ${ghostBtn.paddingX}px;
      --theme-btn-ghost-py: ${ghostBtn.paddingY}px;
      --theme-btn-ghost-font-size: ${ghostBtn.fontSize}px;

      --theme-btn-padding-x: ${primaryBtn.paddingX}px;
      --theme-btn-padding-y: ${primaryBtn.paddingY}px;
      --theme-btn-font-size: ${primaryBtn.fontSize}px;
      --theme-btn-letter-spacing: ${primaryBtn.letterSpacing}px;
      --theme-btn-text-transform: ${primaryBtn.textTransform};
      --theme-btn-shadow: ${primaryBtn.shadowCss};
      --theme-btn-icon-gap: ${primaryBtn.iconGap}px;
      --theme-btn-hover-opacity: ${primaryBtn.hoverOpacity};
      --theme-btn-pressed-scale: ${primaryBtn.pressedScale};
      --theme-btn-focus-ring: ${primaryBtn.focusRingColor};

      /* Effects & Compound Layout Tokens */
      --theme-radius: ${e.borderRadius || safeTheme.ui?.borderRadius || defaultTheme.effects.borderRadius};
      --theme-radius-md: ${e.borderRadius || safeTheme.ui?.borderRadius || defaultTheme.effects.borderRadius};
      --theme-radius-lg: calc(${parseInt(String(e.borderRadius || safeTheme.ui?.borderRadius || '8'), 10) || 8}px + 4px);
      --theme-card-radius: ${e.borderRadius || `${safeTheme.layout?.cardRadius ?? 8}px`};
      --theme-media-radius: ${e.mediaRadius || e.borderRadius || defaultTheme.effects.borderRadius};
      --theme-badge-radius: ${e.badgeRadius || '9999px'};
      --theme-input-radius: ${safeTheme.layout?.inputRadius ?? 8}px;
      --theme-section-spacing: ${safeTheme.layout?.sectionSpacing ?? 64}px;
      --theme-grid-gap: ${safeTheme.layout?.gridGap ?? 24}px;
      --theme-shadow: ${(() => {
        const sp = e.shadowPreset ?? inferShadowPreset(e.shadow || safeTheme.ui?.shadow);
        return buildScaledShadowCss(sp, e.shadowIntensity ?? 100);
      })()};
      --theme-motion-duration: ${SPEED_DURATION_MS[e.animationSpeed || 'normal'] ?? 220}ms;
      --theme-motion-ease: ${EASING_PRESET_MAP[e.easingPreset || 'smooth']?.bezier || EASING_PRESET_MAP.smooth.bezier};
      --theme-transition: ${e.transition || `all ${SPEED_DURATION_MS[e.animationSpeed || 'normal'] ?? 220}ms ${EASING_PRESET_MAP[e.easingPreset || 'smooth']?.bezier || EASING_PRESET_MAP.smooth.bezier}`};
      --theme-reveal-duration: ${e.scrollRevealDuration ?? 520}ms;
      --theme-reveal-distance: ${e.scrollRevealDistance ?? 22}px;
      --theme-reveal-stagger: ${e.scrollRevealStagger ?? 70}ms;
      --theme-surface-glass-blur: ${e.glassBlur ?? 14}px;
      --theme-surface-glass-opacity: ${(e.glassOpacity ?? 78) / 100};

      /* Legacy compatibility aliases */
      --theme-primary: var(--theme-brand-primary);
      --theme-secondary: var(--theme-brand-secondary);
      --theme-background: var(--theme-bg-background);
      --theme-text: var(--theme-text-body);
      --theme-accent: var(--theme-brand-accent);
      --theme-border: var(--theme-border-border);
      --theme-max-width: ${safeTheme.layout?.maxWidth ?? defaultTheme.layout.maxWidth}px;

      font-family: var(--theme-font-body);
      font-size: var(--theme-base-size);
      color: var(--theme-text-body);
      background-color: var(--theme-bg-background);
    }
    
    .preview-theme-wrapper h1 {
      font-family: ${resolveStyleFontVar(stylesObj.h1?.fontFamily, 'var(--theme-font-heading)')};
      font-size: ${scaledH(stylesObj.h1?.fontSize ?? 44)}px;
      font-weight: ${stylesObj.h1?.fontWeight ?? 700};
      line-height: ${stylesObj.h1?.lineHeight ?? 1.15};
      letter-spacing: ${stylesObj.h1?.letterSpacing ?? -1}px;
      text-transform: ${stylesObj.h1?.textTransform ?? 'none'};
      color: var(--theme-text-heading);
    }
    .preview-theme-wrapper h2 {
      font-family: ${resolveStyleFontVar(stylesObj.h2?.fontFamily, 'var(--theme-font-heading)')};
      font-size: ${scaledH(stylesObj.h2?.fontSize ?? 34)}px;
      font-weight: ${stylesObj.h2?.fontWeight ?? 700};
      line-height: ${stylesObj.h2?.lineHeight ?? 1.2};
      letter-spacing: ${stylesObj.h2?.letterSpacing ?? -0.5}px;
      text-transform: ${stylesObj.h2?.textTransform ?? 'none'};
      color: var(--theme-text-heading);
    }
    .preview-theme-wrapper h3 {
      font-family: ${resolveStyleFontVar(stylesObj.h3?.fontFamily, 'var(--theme-font-heading)')};
      font-size: ${scaledH(stylesObj.h3?.fontSize ?? 26)}px;
      font-weight: ${stylesObj.h3?.fontWeight ?? 600};
      line-height: ${stylesObj.h3?.lineHeight ?? 1.25};
      letter-spacing: ${stylesObj.h3?.letterSpacing ?? -0.3}px;
      text-transform: ${stylesObj.h3?.textTransform ?? 'none'};
      color: var(--theme-text-heading);
    }
    .preview-theme-wrapper h4 {
      font-family: ${resolveStyleFontVar(stylesObj.h4?.fontFamily, 'var(--theme-font-heading)')};
      font-size: ${scaledH(stylesObj.h4?.fontSize ?? 20)}px;
      font-weight: ${stylesObj.h4?.fontWeight ?? 600};
      line-height: ${stylesObj.h4?.lineHeight ?? 1.3};
      letter-spacing: ${stylesObj.h4?.letterSpacing ?? 0}px;
      text-transform: ${stylesObj.h4?.textTransform ?? 'none'};
      color: var(--theme-text-heading);
    }
    .preview-theme-wrapper h5 {
      font-family: ${resolveStyleFontVar(stylesObj.h5?.fontFamily, 'var(--theme-font-heading)')};
      font-size: ${scaledH(stylesObj.h5?.fontSize ?? 17)}px;
      font-weight: ${stylesObj.h5?.fontWeight ?? 600};
      line-height: ${stylesObj.h5?.lineHeight ?? 1.35};
      letter-spacing: ${stylesObj.h5?.letterSpacing ?? 0}px;
      text-transform: ${stylesObj.h5?.textTransform ?? 'none'};
      color: var(--theme-text-heading);
    }
    .preview-theme-wrapper h6 {
      font-family: ${resolveStyleFontVar(stylesObj.h6?.fontFamily, 'var(--theme-font-heading)')};
      font-size: ${scaledH(stylesObj.h6?.fontSize ?? 14)}px;
      font-weight: ${stylesObj.h6?.fontWeight ?? 600};
      line-height: ${stylesObj.h6?.lineHeight ?? 1.4};
      letter-spacing: ${stylesObj.h6?.letterSpacing ?? 0.4}px;
      text-transform: ${stylesObj.h6?.textTransform ?? 'uppercase'};
      color: var(--theme-text-heading);
    }
    .preview-theme-wrapper .theme-subheading {
      font-family: ${resolveStyleFontVar(stylesObj.subheading?.fontFamily, 'var(--theme-font-subheading)')};
      font-size: ${scaledB(stylesObj.subheading?.fontSize ?? 18)}px;
      font-weight: ${stylesObj.subheading?.fontWeight ?? 400};
      line-height: ${stylesObj.subheading?.lineHeight ?? 1.55};
      letter-spacing: ${stylesObj.subheading?.letterSpacing ?? 0}px;
      text-transform: ${stylesObj.subheading?.textTransform ?? 'none'};
    }
    .preview-theme-wrapper p {
      font-family: ${resolveStyleFontVar(stylesObj.body?.fontFamily, 'var(--theme-font-body)')};
      font-size: ${scaledB(stylesObj.body?.fontSize ?? t.baseSize ?? 16)}px;
      font-weight: ${stylesObj.body?.fontWeight ?? 400};
      line-height: ${stylesObj.body?.lineHeight ?? 1.6};
      letter-spacing: ${stylesObj.body?.letterSpacing ?? 0}px;
      text-transform: ${stylesObj.body?.textTransform ?? 'none'};
      color: var(--theme-text-body);
    }
    .preview-theme-wrapper .theme-eyebrow {
      font-family: ${resolveStyleFontVar(stylesObj.eyebrow?.fontFamily, 'var(--theme-font-accent)')};
      font-size: ${scaledB(stylesObj.eyebrow?.fontSize ?? 12)}px;
      font-weight: ${stylesObj.eyebrow?.fontWeight ?? 700};
      line-height: ${stylesObj.eyebrow?.lineHeight ?? 1.2};
      letter-spacing: ${stylesObj.eyebrow?.letterSpacing ?? 1.2}px;
      text-transform: ${stylesObj.eyebrow?.textTransform ?? 'uppercase'};
    }
    .preview-theme-wrapper .theme-brand-name {
      font-family: var(--theme-font-brand, var(--theme-font-heading));
    }
    .preview-theme-wrapper small {
      font-family: ${resolveStyleFontVar(stylesObj.small?.fontFamily, 'var(--theme-font-body)')};
      font-size: ${scaledB(stylesObj.small?.fontSize ?? 14)}px;
      font-weight: ${stylesObj.small?.fontWeight ?? 400};
      line-height: ${stylesObj.small?.lineHeight ?? 1.5};
      letter-spacing: ${stylesObj.small?.letterSpacing ?? 0}px;
      text-transform: ${stylesObj.small?.textTransform ?? 'none'};
    }
    .preview-theme-wrapper .theme-caption {
      font-family: ${resolveStyleFontVar(stylesObj.caption?.fontFamily, 'var(--theme-font-body)')};
      font-size: ${scaledB(stylesObj.caption?.fontSize ?? 12)}px;
      font-weight: ${stylesObj.caption?.fontWeight ?? 400};
      line-height: ${stylesObj.caption?.lineHeight ?? 1.4};
      letter-spacing: ${stylesObj.caption?.letterSpacing ?? 0.2}px;
      text-transform: ${stylesObj.caption?.textTransform ?? 'none'};
    }
    .preview-theme-wrapper .theme-label {
      font-family: ${resolveStyleFontVar(stylesObj.label?.fontFamily, 'var(--theme-font-body)')};
      font-size: ${scaledB(stylesObj.label?.fontSize ?? 13)}px;
      font-weight: ${stylesObj.label?.fontWeight ?? 600};
      line-height: ${stylesObj.label?.lineHeight ?? 1.2};
      letter-spacing: ${stylesObj.label?.letterSpacing ?? 0.4}px;
      text-transform: ${stylesObj.label?.textTransform ?? 'none'};
    }
    .preview-theme-wrapper .theme-nav-link {
      font-family: ${resolveStyleFontVar(stylesObj.navigation?.fontFamily, 'var(--theme-font-body)')};
      font-size: ${scaledB(stylesObj.navigation?.fontSize ?? 14)}px;
      font-weight: ${stylesObj.navigation?.fontWeight ?? 500};
      line-height: ${stylesObj.navigation?.lineHeight ?? 1.2};
      letter-spacing: ${stylesObj.navigation?.letterSpacing ?? 0.2}px;
      text-transform: ${stylesObj.navigation?.textTransform ?? 'none'};
    }
    .preview-theme-wrapper blockquote,
    .preview-theme-wrapper .theme-quote {
      font-family: ${resolveStyleFontVar(stylesObj.quote?.fontFamily, 'var(--theme-font-heading)')};
      font-size: ${scaledH(stylesObj.quote?.fontSize ?? 18)}px;
      font-weight: ${stylesObj.quote?.fontWeight ?? 500};
      line-height: ${stylesObj.quote?.lineHeight ?? 1.55};
      letter-spacing: ${stylesObj.quote?.letterSpacing ?? 0}px;
      text-transform: ${stylesObj.quote?.textTransform ?? 'none'};
    }
    .preview-theme-wrapper .theme-btn-primary {
      font-family: var(--theme-font-button);
      background: var(--theme-btn-primary-bg);
      ${primaryBtn.bgMedia.hasCustomMedia
        ? `background-image: ${primaryBtn.bgMedia.backgroundImage}; background-size: ${primaryBtn.bgMedia.backgroundSize}; background-position: ${primaryBtn.bgMedia.backgroundPosition}; background-repeat: ${primaryBtn.bgMedia.backgroundRepeat};`
        : ''}
      color: var(--theme-btn-primary-text);
      border: var(--theme-btn-primary-border);
      border-radius: var(--theme-btn-primary-radius);
      font-weight: var(--theme-btn-primary-weight);
      font-size: var(--theme-btn-primary-font-size);
      letter-spacing: ${primaryBtn.letterSpacing}px;
      text-transform: ${primaryBtn.textTransform};
      padding: var(--theme-btn-primary-py) var(--theme-btn-primary-px);
      ${primaryBtn.minHeight ? `min-height: ${primaryBtn.minHeight}px;` : ''}
      width: var(--theme-btn-width);
      max-width: var(--theme-btn-max-width);
      box-shadow: var(--theme-btn-primary-shadow);
      gap: ${primaryBtn.iconGap}px;
      transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.18s ease, filter 0.18s ease, color 0.18s ease, border-color 0.18s ease, opacity 0.18s ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .preview-theme-wrapper .theme-btn-primary:hover {
      ${primaryBtn.bgMedia.hasCustomMedia
        ? `background-image: ${primaryBtn.bgMedia.backgroundImage} !important; background-size: ${primaryBtn.bgMedia.backgroundSize} !important; background-position: ${primaryBtn.bgMedia.backgroundPosition} !important; background-repeat: ${primaryBtn.bgMedia.backgroundRepeat} !important; filter: brightness(0.94);`
        : `background: var(--theme-btn-primary-hover-bg) !important;`}
      color: var(--theme-btn-primary-hover-text) !important;
      border: var(--theme-btn-primary-hover-border) !important;
      opacity: ${primaryBtn.hoverOpacity};
      transform: ${primaryBtn.hoverEffect === 'lift' ? 'translateY(-2px)' : primaryBtn.hoverEffect === 'scale' ? 'scale(1.03)' : primaryBtn.hoverEffect === 'shadow-pop' ? 'translate(-1px, -2px)' : 'none'} !important;
      box-shadow: ${primaryBtn.hoverShadowCss} !important;
    }
    .preview-theme-wrapper .theme-btn-primary:active {
      transform: scale(${primaryBtn.pressedScale}) !important;
    }
    .preview-theme-wrapper .theme-btn-primary:focus-visible {
      outline: 2px solid ${primaryBtn.focusRingColor};
      outline-offset: 2px;
    }
    .preview-theme-wrapper .theme-btn-secondary {
      font-family: var(--theme-font-button);
      background: var(--theme-btn-secondary-bg);
      ${secondaryBtn.bgMedia.hasCustomMedia
        ? `background-image: ${secondaryBtn.bgMedia.backgroundImage}; background-size: ${secondaryBtn.bgMedia.backgroundSize}; background-position: ${secondaryBtn.bgMedia.backgroundPosition}; background-repeat: ${secondaryBtn.bgMedia.backgroundRepeat};`
        : ''}
      color: var(--theme-btn-secondary-text);
      border: var(--theme-btn-secondary-border);
      border-radius: var(--theme-btn-secondary-radius);
      font-weight: var(--theme-btn-secondary-weight);
      font-size: var(--theme-btn-secondary-font-size);
      letter-spacing: ${secondaryBtn.letterSpacing}px;
      text-transform: ${secondaryBtn.textTransform};
      padding: var(--theme-btn-secondary-py) var(--theme-btn-secondary-px);
      ${secondaryBtn.minHeight ? `min-height: ${secondaryBtn.minHeight}px;` : ''}
      width: var(--theme-btn-secondary-width);
      max-width: var(--theme-btn-secondary-max-width);
      box-shadow: var(--theme-btn-secondary-shadow);
      gap: ${secondaryBtn.iconGap}px;
      transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.18s ease, filter 0.18s ease, color 0.18s ease, border-color 0.18s ease, opacity 0.18s ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .preview-theme-wrapper .theme-btn-secondary:hover {
      ${secondaryBtn.bgMedia.hasCustomMedia
        ? `background-image: ${secondaryBtn.bgMedia.backgroundImage} !important; background-size: ${secondaryBtn.bgMedia.backgroundSize} !important; background-position: ${secondaryBtn.bgMedia.backgroundPosition} !important; background-repeat: ${secondaryBtn.bgMedia.backgroundRepeat} !important; filter: brightness(0.95);`
        : `background: var(--theme-btn-secondary-hover-bg) !important;`}
      color: var(--theme-btn-secondary-hover-text) !important;
      border: var(--theme-btn-secondary-hover-border) !important;
      opacity: ${secondaryBtn.hoverOpacity};
      transform: ${secondaryBtn.hoverEffect === 'lift' ? 'translateY(-2px)' : secondaryBtn.hoverEffect === 'scale' ? 'scale(1.03)' : secondaryBtn.hoverEffect === 'shadow-pop' ? 'translate(-1px, -2px)' : 'none'} !important;
      box-shadow: ${secondaryBtn.hoverShadowCss} !important;
    }
    .preview-theme-wrapper .theme-btn-secondary:active {
      transform: scale(${secondaryBtn.pressedScale}) !important;
    }
    .preview-theme-wrapper .theme-btn-secondary:focus-visible {
      outline: 2px solid ${secondaryBtn.focusRingColor};
      outline-offset: 2px;
    }
    .preview-theme-wrapper .theme-btn-ghost {
      font-family: var(--theme-font-button);
      background: var(--theme-btn-ghost-bg);
      ${ghostBtn.bgMedia.hasCustomMedia
        ? `background-image: ${ghostBtn.bgMedia.backgroundImage}; background-size: ${ghostBtn.bgMedia.backgroundSize}; background-position: ${ghostBtn.bgMedia.backgroundPosition}; background-repeat: ${ghostBtn.bgMedia.backgroundRepeat};`
        : ''}
      color: var(--theme-btn-ghost-text);
      border: var(--theme-btn-ghost-border);
      border-radius: var(--theme-btn-ghost-radius);
      font-weight: var(--theme-btn-ghost-weight);
      font-size: var(--theme-btn-ghost-font-size);
      letter-spacing: ${ghostBtn.letterSpacing}px;
      text-transform: ${ghostBtn.textTransform};
      padding: var(--theme-btn-ghost-py) var(--theme-btn-ghost-px);
      ${ghostBtn.minHeight ? `min-height: ${ghostBtn.minHeight}px;` : ''}
      width: var(--theme-btn-ghost-width);
      max-width: var(--theme-btn-ghost-max-width);
      box-shadow: var(--theme-btn-ghost-shadow);
      gap: ${ghostBtn.iconGap}px;
      transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.18s ease, filter 0.18s ease, color 0.18s ease, opacity 0.18s ease;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .preview-theme-wrapper .theme-btn-ghost:hover {
      ${ghostBtn.bgMedia.hasCustomMedia
        ? `background-image: ${ghostBtn.bgMedia.backgroundImage} !important; background-size: ${ghostBtn.bgMedia.backgroundSize} !important; background-position: ${ghostBtn.bgMedia.backgroundPosition} !important; background-repeat: ${ghostBtn.bgMedia.backgroundRepeat} !important; filter: brightness(0.95);`
        : `background: var(--theme-btn-ghost-hover-bg) !important;`}
      color: var(--theme-btn-ghost-hover-text) !important;
      border: var(--theme-btn-ghost-hover-border) !important;
      opacity: ${ghostBtn.hoverOpacity};
      transform: ${ghostBtn.hoverEffect === 'lift' ? 'translateY(-2px)' : ghostBtn.hoverEffect === 'scale' ? 'scale(1.03)' : ghostBtn.hoverEffect === 'shadow-pop' ? 'translate(-1px, -2px)' : 'none'} !important;
      box-shadow: ${ghostBtn.hoverShadowCss} !important;
    }
    .preview-theme-wrapper .theme-btn-ghost:active {
      transform: scale(${ghostBtn.pressedScale}) !important;
    }
    .preview-theme-wrapper .theme-btn-ghost:focus-visible {
      outline: 2px solid ${ghostBtn.focusRingColor};
      outline-offset: 2px;
    }
    /* Global Inputs Design Tokens (synced from Buttons & Inputs -> Inputs tab) */
    ${(() => {
      const inp = {
        bg: '#ffffff',
        text: p.text?.body || '#0f172a',
        placeholder: '#94a3b8',
        borderColor: p.border?.border || '#cbd5e1',
        borderWidth: 1,
        borderStyle: 'all' as const,
        borderRadius: safeTheme.layout?.inputRadius ?? 8,
        paddingX: 12,
        paddingY: 10,
        fontSize: 14,
        focusBorderColor: b.states?.focusRingColor || p.brand?.primary || '#2563eb',
        focusRingColor: 'rgba(37, 99, 235, 0.2)',
        focusRingWidth: 3,
        shadow: 'none' as const,
        ...(b.inputs || {}),
      };
      const baseShadow = inp.shadow === 'soft'
        ? '0 1px 3px rgba(15,23,42,0.08)'
        : inp.shadow === 'inset'
          ? 'inset 0 1px 2px rgba(15,23,42,0.08)'
          : 'none';
      const borderRule = inp.borderStyle === 'none'
        ? 'border: none;'
        : inp.borderStyle === 'underline'
          ? `border: none; border-bottom: ${Math.max(1, inp.borderWidth)}px solid ${inp.borderColor}; border-radius: 0px;`
          : `border: ${inp.borderWidth}px solid ${inp.borderColor}; border-radius: ${inp.borderRadius}px;`;
      return `
    .preview-theme-wrapper input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([data-bb-input-raw]),
    .preview-theme-wrapper select:not([data-bb-input-raw]),
    .preview-theme-wrapper textarea:not([data-bb-input-raw]) {
      background-color: ${inp.bg};
      color: ${inp.text};
      ${borderRule}
      padding: ${inp.paddingY}px ${inp.paddingX}px;
      font-size: ${inp.fontSize}px;
      font-family: var(--theme-font-body);
      box-shadow: ${baseShadow};
      transition: border-color 0.14s ease, box-shadow 0.14s ease;
    }
    .preview-theme-wrapper input:not([data-bb-input-raw])::placeholder,
    .preview-theme-wrapper textarea:not([data-bb-input-raw])::placeholder {
      color: ${inp.placeholder};
    }
    .preview-theme-wrapper input:not([type="checkbox"]):not([type="radio"]):not([type="range"]):not([type="color"]):not([data-bb-input-raw]):focus,
    .preview-theme-wrapper select:not([data-bb-input-raw]):focus,
    .preview-theme-wrapper textarea:not([data-bb-input-raw]):focus {
      outline: none;
      border-color: ${inp.focusBorderColor};
      box-shadow: ${inp.focusRingWidth > 0 ? `0 0 0 ${inp.focusRingWidth}px ${inp.focusRingColor}` : baseShadow};
    }`;
    })()}
    /* Universal interactive button & link hover polish across storefront preview */
    .preview-theme-wrapper button {
      transition: transform var(--theme-motion-duration) var(--theme-motion-ease), box-shadow var(--theme-motion-duration) var(--theme-motion-ease), opacity var(--theme-motion-duration) var(--theme-motion-ease), filter var(--theme-motion-duration) var(--theme-motion-ease), background-color var(--theme-motion-duration) var(--theme-motion-ease), color var(--theme-motion-duration) var(--theme-motion-ease);
    }
    .preview-theme-wrapper button:not(:disabled):not(.theme-btn-primary):not(.theme-btn-secondary):not(.theme-btn-ghost):not(.bb-mob-nav-btn):hover {
      filter: brightness(0.95);
    }
    .preview-theme-wrapper a {
      transition: opacity var(--theme-motion-duration) var(--theme-motion-ease), color var(--theme-motion-duration) var(--theme-motion-ease);
    }
    .preview-theme-wrapper a:hover {
      opacity: 0.85;
    }

    /* ── Global Effects & Surface Tokens (wired from /editor/design → Effects & Motion) ── */
    ${(() => {
      const sp = e.shadowPreset ?? inferShadowPreset(e.shadow || safeTheme.ui?.shadow);
      const isGlass = (e.surfaceStyle ?? (safeTheme.ui?.glassmorphism ? 'glass' : 'elevated')) === 'glass';
      const bw = e.cardBorderStyle === 'none'
        ? 0
        : e.cardBorderWidth ?? (e.surfaceStyle === 'bordered' || isGlass ? 1 : 0);
      const bs = e.cardBorderStyle === 'none' ? 'none' : (e.cardBorderStyle || 'solid');
      const bc = e.cardBorderColor || 'var(--theme-border-border, #e2e8f0)';
      const cardBorderCss = bw > 0 && bs !== 'none' ? `${bw}px ${bs} ${bc}` : 'none';
      const cardHoverTransform =
        e.hoverBehavior === 'lift'
          ? 'translateY(-4px)'
          : e.hoverBehavior === 'scale'
            ? 'scale(1.025)'
            : 'none';
      const cardHoverShadow =
        e.hoverBehavior === 'glow'
          ? `0 0 0 3px color-mix(in srgb, ${p.brand?.primary || '#2563eb'} 28%, transparent), 0 10px 24px -6px rgba(15, 23, 42, 0.14)`
          : e.hoverBehavior === 'lift'
            ? '0 18px 34px -8px rgba(15, 23, 42, 0.18), 0 6px 14px -4px rgba(15, 23, 42, 0.08)'
            : sp === 'pop'
              ? '7px 7px 0px rgba(15, 23, 42, 0.9)'
              : 'var(--theme-shadow)';
      const imgHoverRule =
        e.imageHoverEffect === 'none'
          ? 'none'
          : e.imageHoverEffect === 'brighten'
            ? 'filter: brightness(1.09);'
            : e.imageHoverEffect === 'lift'
              ? 'transform: translateY(-4px);'
              : 'transform: scale(1.06);';
      const overlayAlpha = (e.imageOverlayOpacity ?? 0) / 100;
      const revealStyle = e.scrollRevealStyle ?? (safeTheme.animation?.enableScrollReveal === false ? 'none' : 'slide-up');
      const revealEnabled = safeTheme.animation?.enableScrollReveal !== false && revealStyle !== 'none';
      const revealKeyframes =
        revealStyle === 'fade'
          ? 'bbStoreRevealFade'
          : revealStyle === 'zoom'
            ? 'bbStoreRevealZoom'
            : revealStyle === 'blur-in'
              ? 'bbStoreRevealBlur'
              : 'bbStoreRevealSlideUp';
      const revealDist = e.scrollRevealDistance ?? 22;
      const revealDur = e.scrollRevealDuration ?? 520;
      const revealStagger = e.scrollRevealStagger ?? 70;
      const easeBezier = EASING_PRESET_MAP[e.easingPreset || 'smooth']?.bezier || EASING_PRESET_MAP.smooth.bezier;
      const reducedMotion = e.respectReducedMotion !== false;

      return `
    .preview-theme-wrapper .bb-surface-card {
      border-radius: min(28px, var(--theme-card-radius)) !important;
      box-shadow: var(--theme-shadow);
      border: ${cardBorderCss === 'none' ? '1px solid transparent' : cardBorderCss} !important;
      ${isGlass ? `
      background-color: rgba(255, 255, 255, ${(e.glassOpacity ?? 78) / 100}) !important;
      backdrop-filter: blur(${e.glassBlur ?? 14}px);
      -webkit-backdrop-filter: blur(${e.glassBlur ?? 14}px);` : ''}
      transition: transform var(--theme-motion-duration) var(--theme-motion-ease), box-shadow var(--theme-motion-duration) var(--theme-motion-ease), border-color var(--theme-motion-duration) var(--theme-motion-ease), background-color var(--theme-motion-duration) var(--theme-motion-ease);
    }
    .preview-theme-wrapper .bb-surface-card:hover {
      ${cardHoverTransform !== 'none' ? `transform: ${cardHoverTransform};` : ''}
      box-shadow: ${cardHoverShadow};
      ${e.hoverBehavior === 'border' ? `border-color: var(--theme-brand-primary, #2563eb) !important;` : ''}
    }
    .preview-theme-wrapper .bb-media-frame {
      position: relative;
      overflow: hidden !important;
      border-radius: min(28px, var(--theme-media-radius)) !important;
    }
    .preview-theme-wrapper .bb-media-frame img {
      transition: transform var(--theme-motion-duration) var(--theme-motion-ease), filter var(--theme-motion-duration) var(--theme-motion-ease);
    }
    .preview-theme-wrapper .bb-media-frame:hover img,
    .preview-theme-wrapper .bb-surface-card:hover .bb-media-frame img {
      ${imgHoverRule === 'none' ? '' : imgHoverRule}
    }
    ${overlayAlpha > 0 ? `
    .preview-theme-wrapper .bb-media-frame::after {
      content: '';
      position: absolute;
      inset: 0;
      pointer-events: none;
      background-color: rgba(15, 23, 42, ${overlayAlpha});
      opacity: 0;
      transition: opacity var(--theme-motion-duration) var(--theme-motion-ease);
    }
    .preview-theme-wrapper .bb-media-frame:hover::after,
    .preview-theme-wrapper .bb-surface-card:hover .bb-media-frame::after {
      opacity: 1;
    }` : ''}
    .preview-theme-wrapper .bb-badge {
      border-radius: var(--theme-badge-radius) !important;
    }
    @keyframes bbStoreRevealFade {
      from { opacity: 0; }
      to { opacity: 1; }
    }
    @keyframes bbStoreRevealSlideUp {
      from { opacity: 0; transform: translateY(${revealDist}px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes bbStoreRevealZoom {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes bbStoreRevealBlur {
      from { opacity: 0; filter: blur(6px); transform: translateY(${Math.round(revealDist * 0.45)}px); }
      to { opacity: 1; filter: blur(0); transform: translateY(0); }
    }
    ${revealEnabled ? `
    .preview-theme-wrapper section.bb-reveal-active {
      animation: ${revealKeyframes} ${revealDur}ms ${easeBezier} both;
    }
    .preview-theme-wrapper section.bb-reveal-active .bb-surface-card:nth-child(2) {
      animation: ${revealKeyframes} ${revealDur}ms ${easeBezier} ${revealStagger}ms both;
    }
    .preview-theme-wrapper section.bb-reveal-active .bb-surface-card:nth-child(3) {
      animation: ${revealKeyframes} ${revealDur}ms ${easeBezier} ${revealStagger * 2}ms both;
    }
    .preview-theme-wrapper section.bb-reveal-active .bb-surface-card:nth-child(4) {
      animation: ${revealKeyframes} ${revealDur}ms ${easeBezier} ${revealStagger * 3}ms both;
    }` : ''}
    ${reducedMotion ? `
    @media (prefers-reduced-motion: reduce) {
      .preview-theme-wrapper *,
      .preview-theme-wrapper *::before,
      .preview-theme-wrapper *::after {
        animation-duration: 0.01ms !important;
        animation-iteration-count: 1 !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
      .preview-theme-wrapper .bb-surface-card:hover,
      .preview-theme-wrapper .bb-media-frame:hover img {
        transform: none !important;
      }
    }` : ''}
    ${getEffectsOverrideCss('.preview-theme-wrapper')}`;
    })()}
  `, [p, t, b, e, stylesObj, safeTheme, defaultTheme, customColorVars, primaryBtn, secondaryBtn, ghostBtn]);

  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const sectionRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [scrollPercent, setScrollPercent] = useState(0);
  const [navScrollState, setNavScrollState] = useState<'visible' | 'hidden' | 'dimmed'>('visible');
  const [activeBottomTabIdx, setActiveBottomTabIdx] = useState(0);
  const lastScrollTopRef = useRef(0);

  const navScrollMode: 'always' | 'hide-on-scroll' | 'dim-on-scroll' | 'reveal-on-scroll' =
    (settings as any).bottomNavScrollMode || ((settings as any).bottomNavHideOnScroll ? 'hide-on-scroll' : 'always');
  const navScrollSensitivity = (settings as any).bottomNavScrollSensitivity || 'balanced';
  const navScrollThreshold = Number((settings as any).bottomNavScrollThreshold ?? 80);
  const navShowAtBottom = (settings as any).bottomNavShowAtBottom !== false;
  const navShowOnTablet = Boolean((settings as any).bottomNavShowOnTablet);
  const navTapScrollToTop = (settings as any).bottomNavTapScrollToTop !== false;

  // Real-time 60fps scroll progress & bottom bar scroll behavior tracker
  useEffect(() => {
    const scrollContainer =
      (wrapperRef.current?.closest('[data-preview-scroll-container="true"]') as HTMLElement | null) ||
      (document.querySelector('[data-preview-scroll-container="true"]') as HTMLElement | null);
    const deltaThreshold =
      navScrollSensitivity === 'responsive' ? 3 : navScrollSensitivity === 'gentle' ? 20 : 9;
    let rafId = 0;
    const computeProgress = (isInitial = false) => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const useContainer = Boolean(scrollContainer && scrollContainer.scrollHeight > scrollContainer.clientHeight + 4);
        const currentTop = useContainer ? scrollContainer!.scrollTop : window.scrollY;
        const maxScroll = useContainer
          ? Math.max(1, scrollContainer!.scrollHeight - scrollContainer!.clientHeight)
          : Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        setScrollPercent(Math.max(0, Math.min(100, (currentTop / maxScroll) * 100)));

        const nearBottom = maxScroll - currentTop <= 48;
        if (navScrollMode === 'always') {
          setNavScrollState('visible');
        } else if (navScrollMode === 'reveal-on-scroll') {
          setNavScrollState(currentTop >= navScrollThreshold ? 'visible' : 'hidden');
        } else if (navShowAtBottom && nearBottom) {
          setNavScrollState('visible');
        } else if (!isInitial) {
          const delta = currentTop - lastScrollTopRef.current;
          if (currentTop > navScrollThreshold && delta > deltaThreshold) {
            setNavScrollState(navScrollMode === 'dim-on-scroll' ? 'dimmed' : 'hidden');
          } else if (delta < -deltaThreshold || currentTop <= Math.max(24, navScrollThreshold * 0.4)) {
            setNavScrollState('visible');
          }
        }
        lastScrollTopRef.current = currentTop;
      });
    };
    const onScroll = () => computeProgress(false);
    const onResize = () => computeProgress(true);
    computeProgress(true);
    scrollContainer?.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onResize, { passive: true });
    return () => {
      cancelAnimationFrame(rafId);
      scrollContainer?.removeEventListener('scroll', onScroll);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [page.id, page.sections?.length, device, navScrollMode, navScrollSensitivity, navScrollThreshold, navShowAtBottom]);

  // Live Scroll Reveal observer (triggers reveal animations as sections enter view & replays when settings change)
  const sectionRevealKey = (page.sections || [])
    .map((s: any) => `${s?.id}:${s?.props?.effectsOverride?.revealStyle || 'inherit'}`)
    .join('|');
  const revealStyleKey = `${safeTheme.animation?.enableScrollReveal !== false}:${e.scrollRevealStyle ?? 'slide-up'}:${e.scrollRevealDuration ?? 520}:${e.scrollRevealDistance ?? 22}:${e.scrollRevealStagger ?? 70}:${sectionRevealKey}`;
  useEffect(() => {
    const root = wrapperRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll('section, [data-bb-reveal]'));
    targets.forEach((el) => el.classList.remove('bb-reveal-active'));
    const globalEnabled = safeTheme.animation?.enableScrollReveal !== false && (e.scrollRevealStyle ?? 'slide-up') !== 'none';
    const eligible = targets.filter((el) => {
      if (el.closest('[data-bb-reveal="none"]')) return false;
      const override = el.getAttribute('data-bb-reveal');
      if (override === 'none') return false;
      if (override && override !== 'inherit') return true;
      return el.tagName === 'SECTION' && globalEnabled;
    });
    if (eligible.length === 0) return;

    if (typeof IntersectionObserver === 'undefined') {
      eligible.forEach((el) => el.classList.add('bb-reveal-active'));
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('bb-reveal-active');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px -20px 0px' }
    );
    eligible.forEach((el) => observer.observe(el));
    const raf = requestAnimationFrame(() => {
      eligible.forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top < window.innerHeight + 120) {
          el.classList.add('bb-reveal-active');
        }
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      observer.disconnect();
    };
  }, [revealStyleKey, page.id, page.sections?.length]);

  const isSectionHidden = (section: any) => {
    if (!section || section.isHidden) return true;
    if (section.props?.visibility) {
      if (device === 'desktop' && section.props.visibility.desktop === false) return true;
      if (device === 'tablet' && section.props.visibility.tablet === false) return true;
      if (device === 'mobile' && section.props.visibility.mobile === false) return true;
    }
    return false;
  };

  useEffect(() => {
    if (selectedSectionId && sectionRefs.current[selectedSectionId]) {
      sectionRefs.current[selectedSectionId]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedSectionId, overrideDevice, device]);

  const headerSection = (page.sections || []).find(s => s && s.type === 'Header');
  const hasHeader = !!headerSection;
  const showBottomNav = (settings as any).showBottomNav !== false;
  const showBackToTop = (settings as any).showBackToTop !== false;
  const backToTopPosition = (settings as any).backToTopPosition || 'bottom-right';
  const backToTopShape = (settings as any).backToTopShape || 'circle';
  const mobileBarConfig = buildMobileBottomBarConfig(settings, safeTheme);
  const bottomNavLinks = mobileBarConfig.items;

  const selectedTarget = useEditorContextStore((s) => s.selectedTarget);
  const headerRows = useEditorContextStore((s) => s.headerRows);
  const presetPreview = useEditorContextStore((s) => s.presetPreview);
  const isPresetPreviewActive = Boolean(presetPreview?.isActive && presetPreview.editorType === 'header');
  const currentHeaderRows = isPresetPreviewActive && presetPreview?.previewRows
    ? (presetPreview.previewRows as any[])
    : (headerRows && headerRows.length > 0) ? headerRows : [];
  const editorHeaderRows = currentHeaderRows;
  const isSideRailActive =
    device !== 'mobile' &&
    editorHeaderRows.some((r) => {
      if (r.isVisible === false || r.type !== 'primary-nav') return false;
      const v =
        device === 'tablet'
          ? (r.layout?.tabletVariantId || r.layout?.variantId)
          : (r.layout?.desktopVariantId || r.layout?.variantId);
      return v === 'side-rail';
    });



  const headerTypes = ['AnnouncementBar', 'UtilityBar', 'Header', 'CategoryBar', 'CustomHeaderRow'];
  const footerTypes = [
    'FooterTrust',
    'FooterNewsletter',
    'FooterMain',
    'FooterSocial',
    'FooterBottom',
    'Footer',
    'FooterMenu',
    'FooterText',
    'FooterApp',
    'FooterContact',
    'FooterPayment',
    'FooterSeo',
    'FooterCategoryLinks',
  ];

  const validSections = (page.sections || []).filter(Boolean);
  const rawHeaderSections = validSections.filter(s => headerTypes.includes(s.type));
  // Map header row types to section types
  const headerSectionTypeByRow: Record<string, string> = {
    announcement: 'AnnouncementBar',
    utility: 'UtilityBar',
    'primary-nav': 'Header',
    'secondary-nav': 'CategoryBar',
    'custom-section': 'CustomHeaderRow',
    'custom-row': 'CustomHeaderRow',
    'header-row': 'CustomHeaderRow',
  };

  // Derive header sections from currentHeaderRows across all editors and previews
  const headerSections: SectionData[] = currentHeaderRows
    .filter((row) => Boolean(headerSectionTypeByRow[row.type]) && row.isVisible !== false)
    .map((row) => {
      const sectionType = headerSectionTypeByRow[row.type];
      const sourceSection = sectionType === 'CustomHeaderRow'
        ? undefined
        : rawHeaderSections.find((section) => section.type === sectionType);
      return {
        id: sourceSection?.id || row.id,
        type: sectionType,
        name: sourceSection?.name || row.name,
        props: { ...(sourceSection?.props || row.props || {}), rowId: row.id },
        isHidden: row.isVisible === false,
      } as SectionData;
    });

  if (!headerSections.some((s) => s.type === 'Header')) {
    headerSections.push({
      id: 'header-main',
      type: 'Header',
      name: 'Header Navbar',
      props: {},
      isHidden: false,
    });
  }

  const footerSections: SectionData[] = [
    {
      id: 'footer-main',
      type: 'FooterMain',
      name: 'Footer',
      props: {},
      isHidden: false,
    },
  ];

  const bodySections = validSections.filter(
    (s) =>
      !headerTypes.includes(s.type) &&
      !footerTypes.includes(s.type) &&
      (!s.id?.startsWith('footer-') || s.type === 'Newsletter')
  );

  const primaryHeaderRow = editorHeaderRows.find((r) => r.type === 'primary-nav');
  const activeHeaderVariant =
    device === 'mobile'
      ? (primaryHeaderRow?.layout?.mobileVariantId || primaryHeaderRow?.layout?.variantId)
      : device === 'tablet'
      ? (primaryHeaderRow?.layout?.tabletVariantId || primaryHeaderRow?.layout?.variantId)
      : (primaryHeaderRow?.layout?.desktopVariantId || primaryHeaderRow?.layout?.variantId);
  const firstHeroExtend = Boolean(
    validSections.find((s) => !headerTypes.includes(s.type) && !footerTypes.includes(s.type))?.props?.extendBehindHeader
  );
  const isStickyHeaderEnabled = useEditorContextStore((s) => s.headerSettings?.stickyHeader !== false);
  const announcementHeaderRow = editorHeaderRows.find((r) => r.type === 'announcement' && r.isVisible !== false);
  const isAnnouncementSticky = Boolean(announcementHeaderRow?.layout?.sticky);
  const stickyAnnouncementHeight = isAnnouncementSticky
    ? Math.max(28, Number(announcementHeaderRow?.layout?.height ?? 40))
    : 0;
  const floatingTopOffsetPx = Math.max(0, Math.min(48, Number(primaryHeaderRow?.styling?.floatingTopOffset ?? 16)));
  const isTransparentOverlayHeader =
    !isSideRailActive &&
    (activeHeaderVariant === 'transparent' || Boolean(primaryHeaderRow?.layout?.overlayHero) || firstHeroExtend);
  const transparentHeaderHeight =
    (device === 'mobile'
      ? (primaryHeaderRow?.layout?.mobileHeight ?? 56)
      : device === 'tablet'
      ? (primaryHeaderRow?.layout?.tabletHeight ?? 62)
      : (primaryHeaderRow?.layout?.desktopHeight ?? primaryHeaderRow?.layout?.height ?? 68)) +
    (activeHeaderVariant === 'floating' ? floatingTopOffsetPx + Math.round(floatingTopOffsetPx * 0.5) : 0);

  const orderedSections = [...headerSections, ...bodySections, ...footerSections];

  // For default/sub-pages, render header & footer components from global header and global footer
  const effectiveHeaderSections = [...headerSections];
  const effectiveFooterSections = [...footerSections];

  const isHomepage = page.id === 'landing-page';
  const isHomepageEditing = selectedPageId === 'landing-page';
  const isPages = activePanel === 'pages';
  // Only the Homepage in pages tab has individual draggable/addable/removable sections
  const isEditable = isPages && pagesNavLevel === 'page-detail' && isHomepageEditing;

  const selectHeaderSection = (section: any) => {
    const targetRow = currentHeaderRows.find(r =>
      (section.type === 'AnnouncementBar' && (r.type === 'announcement' || r.id.includes('announcement'))) ||
      (section.type === 'UtilityBar' && (r.type === 'utility' || r.id.includes('utility'))) ||
      (section.type === 'CategoryBar' && (r.type === 'secondary-nav' || r.id.includes('secondary') || r.id.includes('category'))) ||
      (section.type === 'CustomHeaderRow' && (r.id === section.id || r.id === section.props?.rowId)) ||
      (section.type === 'Header' && (r.type === 'primary-nav' || r.id.includes('primary') || r.id === 'row-primary-nav'))
    );
    const rowId = targetRow ? targetRow.id : (
      section.props?.rowId ||
      (section.type === 'AnnouncementBar' ? 'row-announcement' :
      section.type === 'UtilityBar' ? 'row-utility' :
      section.type === 'CategoryBar' ? 'row-secondary-nav' : 'row-primary-nav')
    );

    setSelectedSectionId(section.id);
    useEditorContextStore.getState().selectTarget({
      type: 'row',
      editorType: 'header',
      rowId,
    });
    setRightSidebarOpen(true);
    scrollPreviewToHeaderSection(rowId);
  };

  const handleHeaderSectionClick = (section: any) => {
    if (!isPages) return;
    const executeSwitch = () => {
      if (selectedPageId !== 'header-global') {
        navigateToPage('header-global', section.id);
        navigate(getEditorPath('header-global', section.id));
        useEditorContextStore.getState().setEditorType('header');
      }
      selectHeaderSection(section);
      if (section?.id && sectionRefs.current[section.id]) {
        sectionRefs.current[section.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };

    if (selectedPageId !== 'header-global' && pagesNavLevel === 'page-detail') {
      requestEditorSwitch({
        targetPageId: 'header-global',
        targetSectionId: section?.id || 'header-main',
        targetName: 'Header Editor',
        onConfirm: executeSwitch,
      });
      return;
    }
    executeSwitch();
  };

  const handleFooterSectionClick = (section: any) => {
    if (!isPages) return;
    const executeSwitch = () => {
      if (selectedPageId !== 'footer-global') {
        navigateToPage('footer-global', section?.id || 'footer-main');
        navigate(getEditorPath('footer-global', section?.id || 'footer-main'));
        useEditorContextStore.getState().setEditorType('footer');
      }
      setSelectedSectionId(section?.id || 'footer-main');
      useEditorContextStore.getState().selectFooterNode(null);
      useEditorContextStore.getState().selectTarget({
        type: 'row',
        editorType: 'footer',
        rowId: section?.id || 'footer-main',
      });
      setRightSidebarOpen(true);
    };

    if (selectedPageId !== 'footer-global' && pagesNavLevel === 'page-detail') {
      requestEditorSwitch({
        targetPageId: 'footer-global',
        targetSectionId: section?.id || 'footer-main',
        targetName: 'Footer Editor',
        onConfirm: executeSwitch,
      });
      return;
    }
    executeSwitch();
  };

  const handleBodySectionClick = (section: any) => {
    if (!isPages) return;

    const targetPageId = isHomepage ? 'landing-page' : page.id;
    const executeSelect = () => {
      if (selectedPageId !== targetPageId || pagesNavLevel !== 'page-detail') {
        navigateToPage(targetPageId, section.id);
        navigate(getEditorPath(targetPageId, section.id));
        useEditorContextStore.getState().setEditorType('page');
      } else {
        navigate(getEditorPath(targetPageId, section.id), { replace: true });
      }
      setSelectedSectionId(section.id);
      useEditorContextStore.getState().selectTarget({ type: 'none' });
      setRightSidebarOpen(true);

      if (section?.id && sectionRefs.current[section.id]) {
        sectionRefs.current[section.id]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    };

    if (selectedPageId !== targetPageId && pagesNavLevel === 'page-detail') {
      requestEditorSwitch({
        targetPageId,
        targetSectionId: section?.id,
        targetName: targetPageId === 'landing-page' ? 'Landing Page Editor' : page.name,
        onConfirm: executeSelect,
      });
      return;
    }
    executeSelect();
  };

  const showBottomBarOnDevice =
    (device === 'mobile' || (device === 'tablet' && navShowOnTablet)) &&
    showBottomNav &&
    bottomNavLinks.length > 0;
  const bottomBarClearancePx =
    showBottomBarOnDevice && navScrollState !== 'hidden'
      ? (mobileBarConfig.barHeight ?? 60) + (mobileBarConfig.position === 'floating' ? (mobileBarConfig.floatingBottomOffset ?? 12) + 12 : 12)
      : 0;

  return (
    <div 
      ref={wrapperRef}
      className={`${styles.previewPage} preview-theme-wrapper`}
      onClickCapture={!isPages ? (ev) => {
        const target = ev.target as HTMLElement | null;
        if (target?.closest('a[href]')) {
          ev.preventDefault();
        }
      } : undefined}
      style={{ 
        display: isSideRailActive ? 'flex' : 'block',
        minHeight: '100vh',
        paddingBottom: showBottomBarOnDevice && hasHeader ? `${Math.max(72, bottomBarClearancePx + 12)}px` : '0',
        fontSize: device === 'mobile' && settings.mobileFontScale ? `${(settings.mobileFontScale / 100) * (t.baseSize ?? 16)}px` : undefined,
      }}
    >
      <style>{themeStyles}</style>
      {safeTheme.customCss ? (
        <style id="custom-theme-css" dangerouslySetInnerHTML={{ __html: safeTheme.customCss }} />
      ) : null}

      {/* Real Live Reading Progress Bar (Top placement — sits at true top of viewport!) */}
      {settings.showReadingProgressBar && (settings.readingProgressPosition || 'top') === 'top' && (() => {
        const rpHeight = Number(settings.readingProgressHeight ?? 3);
        const rpColor = settings.readingProgressColor || p.brand?.primary || '#2563eb';
        const rpGrad = Boolean(settings.readingProgressGradient);
        const rpEnd = settings.readingProgressGradientEnd || p.brand?.accent || '#7c3aed';
        const rpGlow = Boolean(settings.readingProgressGlow);
        const rpTrack = settings.readingProgressTrack === 'transparent' ? 'transparent' : 'rgba(15, 23, 42, 0.08)';
        const rpPercent = Math.round(scrollPercent);
        return (
          <div
            aria-hidden="true"
            style={{
              position: 'sticky',
              top: 0,
              left: 0,
              right: 0,
              height: `${rpHeight}px`,
              backgroundColor: rpTrack,
              zIndex: 9995,
              pointerEvents: 'none',
              width: '100%',
            }}
          >
            <div
              style={{
                width: `${scrollPercent}%`,
                height: '100%',
                background: rpGrad ? `linear-gradient(90deg, ${rpColor}, ${rpEnd})` : rpColor,
                borderRadius: '0 999px 999px 0',
                boxShadow: rpGlow ? `0 0 10px ${rpColor}88` : 'none',
                transition: 'width 0.08s linear',
              }}
            />
            {settings.readingProgressShowPercent && (
              <span
                style={{
                  position: 'absolute',
                  top: `${rpHeight + 6}px`,
                  right: '12px',
                  padding: '2px 7px',
                  borderRadius: '999px',
                  backgroundColor: 'rgba(15, 23, 42, 0.8)',
                  color: '#ffffff',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {rpPercent}%
              </span>
            )}
          </div>
        );
      })()}

      {/* Docked Full-Height Side Rail Header on Left */}
      {isSideRailActive && (
        <aside
          id="editor-section-side-rail"
          data-section-id="header-main"
          data-section-type="Header"
          className={isPages ? styles.previewSectionWrapper : styles.previewSectionStatic}
          style={{
            width: '240px',
            minWidth: '240px',
            maxWidth: '240px',
            flexShrink: 0,
            minHeight: '100vh',
            height: '100vh',
            position: 'sticky',
            top: 0,
            alignSelf: 'flex-start',
            zIndex: 40,
            backgroundColor: 'transparent',
            cursor: isPages ? 'pointer' : 'default',
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
          }}
          onClick={isPages ? () => {
            const headerSec = orderedSections.find(s => s.type === 'Header') || { id: 'header-main', type: 'Header', name: 'Header' };
            handleHeaderSectionClick(headerSec);
          } : undefined}
        >
          <HeaderNavbarSection
            device={device as 'desktop' | 'tablet' | 'mobile'}
            isEditorInteractive={isPages}
            useEditorModel={true}
            isSideRail={true}
          />
        </aside>
      )}

      {/* Main Page Content Area */}
      <div style={{ flex: 1, minWidth: 0, minHeight: '100%' }}>
        {isHomepage ? (
          orderedSections.map((section, index) => {
            if (isSectionHidden(section)) return null;
            if (isSideRailActive && section.type === 'Header') return null;

            const isHeader = headerTypes.includes(section.type);

            const storeIndex = page.sections.findIndex(s => s && s.id === section.id);
            const isFooter = footerTypes.includes(section.type) || (section.id?.startsWith('footer-') && section.type !== 'Newsletter');
            const isBody = !isHeader && !isFooter;

            let isCurrentlyActive = false;
            if (isPages && isRightSidebarOpen) {
              if (selectedPageId === 'header-global') {
                if (isHeader) {
                  const targetRowId = selectedTarget && 'rowId' in selectedTarget ? (selectedTarget as any).rowId : null;
                  if (targetRowId) {
                    if (section.type === 'AnnouncementBar' && (targetRowId === 'row-announcement' || targetRowId === 'announcement-bar' || targetRowId.includes('announcement'))) {
                      isCurrentlyActive = true;
                    } else if (section.type === 'UtilityBar' && (targetRowId === 'row-utility' || targetRowId === 'utility-bar' || targetRowId.includes('utility'))) {
                      isCurrentlyActive = true;
                    } else if (section.type === 'CategoryBar' && (targetRowId === 'row-secondary-nav' || targetRowId === 'category-bar' || targetRowId.includes('secondary') || targetRowId.includes('category'))) {
                      isCurrentlyActive = true;
                    } else if (section.type === 'CustomHeaderRow' && (targetRowId === section.id || targetRowId === section.props?.rowId)) {
                      isCurrentlyActive = true;
                    } else if (section.type === 'Header' && (targetRowId === 'row-primary-nav' || targetRowId === 'header-main' || targetRowId.includes('primary'))) {
                      isCurrentlyActive = true;
                    }
                  } else {
                    isCurrentlyActive = selectedSectionId === section.id;
                  }
                }
              } else if (selectedPageId === 'footer-global') {
                if (isFooter) {
                  isCurrentlyActive = selectedSectionId === section.id || (Boolean(selectedTarget && 'rowId' in selectedTarget && (selectedTarget as any).rowId === section.id));
                }
              } else {
                isCurrentlyActive = selectedSectionId === section.id && !isHeader && !isFooter;
              }
            }

            const isHeaderEditor = isPages && selectedPageId === 'header-global';
            const isSectionInteractive = isPages;

            const handleClick = isSectionInteractive ? () => {
              if (isHeader) {
                handleHeaderSectionClick(section);
              } else if (isFooter) {
                handleFooterSectionClick(section);
              } else {
                handleBodySectionClick(section);
              }
            } : undefined;

            return (
              <div 
                key={section.id || `${section.type}-${index}`} 
                ref={(el) => { 
                  if (section?.id) {
                    sectionRefs.current[section.id] = el; 
                  }
                }}
                id={section.id ? `editor-section-${section.id}` : undefined}
                data-section-id={section.id}
                data-section-type={section.type}
                className={`${isSectionInteractive ? styles.previewSectionWrapper : styles.previewSectionStatic} ${isCurrentlyActive ? styles.activeSectionBorder : ''} ${section.type === 'Header' && isStickyHeaderEnabled ? styles.previewSectionStickyHeader : ''}`}
                onClick={handleClick}
                style={{
                  cursor: isSectionInteractive ? 'pointer' : 'default',
                  ...(section.type === 'AnnouncementBar' && isAnnouncementSticky
                    ? {
                        position: 'sticky',
                        top: 0,
                        zIndex: 1450,
                      }
                    : {}),
                  ...(section.type === 'Header' && isStickyHeaderEnabled
                    ? {
                        top: isAnnouncementSticky ? `${stickyAnnouncementHeight}px` : 0,
                      }
                    : {}),
                  ...(section.type === 'Header' && isTransparentOverlayHeader
                    ? {
                        position: isStickyHeaderEnabled ? 'sticky' : 'relative',
                        top: isAnnouncementSticky ? `${stickyAnnouncementHeight}px` : 0,
                        zIndex: 1400,
                        marginBottom: `-${transparentHeaderHeight}px`,
                      }
                    : {}),
                }}
              >
              {isEditable && storeIndex !== -1 && isBody && (
                <button 
                  type="button"
                  className={`${styles.hoverAddBtn} ${styles.hoverAddBtnTop}`}
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    setInsertIndex(storeIndex); 
                    setAddSectionWidgetOpen(true); 
                  }}
                  title="Add section above"
                  aria-label="Add section above"
                >
                  <Plus size={14} />
                </button>
              )}
              
              <SectionRenderer
                section={
                  isTransparentOverlayHeader && isBody && storeIndex === validSections.findIndex((s) => !headerTypes.includes(s.type) && !footerTypes.includes(s.type))
                    ? {
                        ...section,
                        props: {
                          ...section.props,
                          _transparentHeaderOverlap: true,
                          _transparentHeaderHeight: transparentHeaderHeight,
                        },
                      }
                    : section
                }
                overrideDevice={overrideDevice}
                isEditorInteractive={isPages}
                useEditorModel={isHeader || isHeaderEditor}
              />
              
              {isEditable && storeIndex !== -1 && isBody && (
                <button 
                  type="button"
                  className={`${styles.hoverAddBtn} ${styles.hoverAddBtnBottom}`}
                  onClick={(e) => { 
                    e.stopPropagation(); 
                    setInsertIndex(storeIndex + 1); 
                    setAddSectionWidgetOpen(true); 
                  }}
                  title="Add section below"
                  aria-label="Add section below"
                >
                  <Plus size={14} />
                </button>
              )}
            </div>
          );
        })
      ) : (
        /* For Default Pages (Shop, Cart, Product Details, Legal, FAQ, etc.): Single Full Page Preview Wrapper! */
        <>
          {/* Header Sections for Subpages */}
          {effectiveHeaderSections.map((section, index) => {
            if (isSectionHidden(section)) return null;
            if (isSideRailActive && section.type === 'Header') return null;
            const isHeaderInteractive = isPages;
            return (
              <div 
                key={section.id || `header-${index}`}
                id={section.id ? `editor-section-${section.id}` : undefined}
                data-section-id={section.id}
                data-section-type={section.type}
                className={`${isHeaderInteractive ? styles.previewSectionClickable : styles.previewSectionStatic} ${section.type === 'Header' && isStickyHeaderEnabled ? styles.previewSectionStickyHeader : ''}`}
                onClick={isHeaderInteractive ? () => handleHeaderSectionClick(section) : undefined}
                style={{
                  cursor: isHeaderInteractive ? 'pointer' : 'default',
                  ...(section.type === 'AnnouncementBar' && isAnnouncementSticky
                    ? {
                        position: 'sticky',
                        top: 0,
                        zIndex: 1450,
                      }
                    : {}),
                  ...(section.type === 'Header' && isStickyHeaderEnabled
                    ? {
                        top: isAnnouncementSticky ? `${stickyAnnouncementHeight}px` : 0,
                      }
                    : {}),
                  ...(section.type === 'Header' && isTransparentOverlayHeader
                    ? {
                        position: isStickyHeaderEnabled ? 'sticky' : 'relative',
                        top: isAnnouncementSticky ? `${stickyAnnouncementHeight}px` : 0,
                        zIndex: 1400,
                        marginBottom: `-${transparentHeaderHeight}px`,
                      }
                    : {}),
                }}
              >
                <SectionRenderer
                  section={section}
                  overrideDevice={overrideDevice}
                  isEditorInteractive={isPages}
                  useEditorModel={true}
                />
              </div>
            );
          })}

          {/* Full Page Body Wrapper */}
          {page.id === 'product-details-page' ? (
            <div style={{ width: '100%', minHeight: '400px' }}>
              {(() => {
                const pdpSection = bodySections.find(s => s.type === 'ProductDetails') || {
                  id: 'product-details-live',
                  type: 'ProductDetails',
                  name: 'Product Details',
                  props: {},
                  isHidden: false,
                };
                return (
                  <SectionRenderer
                    key={pdpSection.id}
                    section={pdpSection}
                    overrideDevice={overrideDevice}
                  />
                );
              })()}
            </div>
          ) : (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              width: '100%',
              backgroundColor: page.pageProps?.backgroundColor && page.pageProps.backgroundColor !== 'inherit' ? page.pageProps.backgroundColor : undefined,
              paddingTop: page.pageProps?._padding?.[device]?.top ? `${page.pageProps._padding[device].top}px` : undefined,
              paddingBottom: page.pageProps?._padding?.[device]?.bottom ? `${page.pageProps._padding[device].bottom}px` : undefined,
            }}>
              {bodySections.length === 0 ? (
                <SystemPageContentSection props={{ device, pageType: page.type, pageProps: page.pageProps, name: page.name }} />
              ) : (
                bodySections.map((section, index) => {
                  if (isSectionHidden(section)) return null;
                  const isSelected = selectedSectionId === section.id && selectedPageId === page.id;
                  const storeIndex = page.sections.findIndex(s => s && s.id === section.id);
                  return (
                    <div
                      key={section.id || `body-${section.type}-${index}`}
                      ref={(el) => {
                        if (section.id) sectionRefs.current[section.id] = el;
                      }}
                      data-section-id={section.id}
                      data-section-type={section.type}
                      {...getEffectsOverrideAttrs(section.props?.effectsOverride)}
                      className={isPages ? (isSelected ? `${styles.previewSectionWrapper} ${styles.activeSectionBorder}` : styles.previewSectionWrapper) : styles.previewSectionStatic}
                      onClick={isPages ? () => handleBodySectionClick(section) : undefined}
                      style={{ cursor: isPages ? 'pointer' : 'default', position: 'relative' }}
                    >
                      {isPages && storeIndex !== -1 && (
                        <button
                          type="button"
                          className={`${styles.hoverAddBtn} ${styles.hoverAddBtnTop}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setInsertIndex(storeIndex);
                            setAddSectionWidgetOpen(true);
                          }}
                          title="Add section above"
                          aria-label="Add section above"
                        >
                          <Plus size={14} />
                        </button>
                      )}
                      <SectionRenderer section={section} overrideDevice={overrideDevice} pageProps={page.pageProps} />
                      {isPages && storeIndex !== -1 && (
                        <button
                          type="button"
                          className={`${styles.hoverAddBtn} ${styles.hoverAddBtnBottom}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setInsertIndex(storeIndex + 1);
                            setAddSectionWidgetOpen(true);
                          }}
                          title="Add section below"
                          aria-label="Add section below"
                        >
                          <Plus size={14} />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Footer Sections */}
          {isPages && selectedPageId === 'footer-global' ? (
            <FooterTreeRenderer
              isEditorInteractive={isPages}
              device={(overrideDevice || device) as any}
            />
          ) : (
            effectiveFooterSections.map((section, index) => {
              if (isSectionHidden(section)) return null;
              const isFooterInteractive = isPages;
              return (
                <div 
                  key={section.id || `footer-${index}`}
                  className={isFooterInteractive ? styles.previewSectionClickable : styles.previewSectionStatic}
                  onClick={isFooterInteractive ? () => handleFooterSectionClick(section) : undefined}
                  style={{ cursor: isFooterInteractive ? 'pointer' : 'default' }}
                >
                  <SectionRenderer
                    section={section}
                    overrideDevice={overrideDevice}
                    isEditorInteractive={isPages}
                    useEditorModel={true}
                  />
                </div>
              );
            })
          )}
        </>
      )}
      </div>
      
      {(device === 'mobile' || (device === 'tablet' && navShowOnTablet)) && showBottomNav && bottomNavLinks.length > 0 && (
        <MobileBottomBarPreview
          mode="fixed"
          activeIndex={Math.min(activeBottomTabIdx, Math.max(0, bottomNavLinks.length - 1))}
          onSelectIndex={(idx) => {
            if (idx === activeBottomTabIdx && navTapScrollToTop) {
              const behavior: ScrollBehavior = (settings as any).smoothScroll !== false ? 'smooth' : 'auto';
              const sc = wrapperRef.current?.closest('[data-preview-scroll-container="true"]') as HTMLElement | null;
              if (sc) sc.scrollTo({ top: 0, behavior });
              window.scrollTo({ top: 0, behavior });
            } else {
              setActiveBottomTabIdx(idx);
            }
          }}
          scrollState={navScrollState}
          config={mobileBarConfig}
        />
      )}

      {/* Live Back to Top Button (with solid, progress-ring, outline & glass styles) */}
      {showBackToTop && (() => {
        const bttStyle = (settings as any).backToTopStyle || 'solid';
        const bttSize = (settings as any).backToTopSize || 'medium';
        const bttDim = bttSize === 'small' ? 36 : bttSize === 'large' ? 48 : 42;
        const bttOffset = Number((settings as any).backToTopOffset ?? 24);
        const bttBg = (settings as any).backToTopBgColor || p.brand?.primary || '#0f172a';
        const bttIcon = (settings as any).backToTopIconColor || p.text?.inverse || '#ffffff';
        const bttLabel = (settings as any).backToTopLabel || 'Top';
        const ringSize = bttDim;
        const ringStroke = 2.5;
        const ringR = (ringSize - ringStroke * 2) / 2;
        const ringC = 2 * Math.PI * ringR;
        const ringDash = ringC - (scrollPercent / 100) * ringC;
        const isGlass = bttStyle === 'glass';
        const isOutline = bttStyle === 'outline';
        const isRing = bttStyle === 'progress-ring';

        return (
          <button
            type="button"
            onClick={() => {
              const behavior: ScrollBehavior = (settings as any).smoothScroll !== false ? 'smooth' : 'auto';
              const sc = document.querySelector('[data-preview-scroll-container="true"]') as HTMLElement | null;
              if (sc) sc.scrollTo({ top: 0, behavior });
              window.scrollTo({ top: 0, behavior });
            }}
            style={{
              position: 'fixed',
              [backToTopPosition.includes('left') ? 'left' : 'right']: `${bttOffset}px`,
              bottom: bottomBarClearancePx > 0 ? `${bttOffset + bottomBarClearancePx}px` : `${bttOffset}px`,
              width: backToTopShape === 'pill' ? 'auto' : `${bttDim}px`,
              height: `${bttDim}px`,
              padding: backToTopShape === 'pill' ? '0 14px' : '0',
              borderRadius: backToTopShape === 'circle' || isRing ? '50%' : (backToTopShape === 'pill' ? '999px' : '10px'),
              backgroundColor: isGlass
                ? 'rgba(255, 255, 255, 0.82)'
                : isOutline
                  ? '#ffffff'
                  : bttBg,
              color: isGlass || isOutline ? bttBg : bttIcon,
              border: isOutline ? `1.5px solid ${bttBg}` : isGlass ? '1px solid rgba(15, 23, 42, 0.12)' : 'none',
              backdropFilter: isGlass ? 'blur(10px)' : undefined,
              WebkitBackdropFilter: isGlass ? 'blur(10px)' : undefined,
              boxShadow: '0 6px 18px rgba(15, 23, 42, 0.18)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              cursor: 'pointer',
              zIndex: 490,
              transition: 'transform 0.2s ease, opacity 0.2s ease, box-shadow 0.2s ease',
            }}
            title="Scroll to top"
          >
            {isRing && backToTopShape !== 'pill' && (
              <svg
                width={ringSize}
                height={ringSize}
                style={{ position: 'absolute', inset: 0, transform: 'rotate(-90deg)', pointerEvents: 'none' }}
              >
                <circle cx={ringSize / 2} cy={ringSize / 2} r={ringR} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth={ringStroke} />
                <circle cx={ringSize / 2} cy={ringSize / 2} r={ringR} fill="none" stroke={bttIcon} strokeWidth={ringStroke} strokeDasharray={ringC} strokeDashoffset={ringDash} strokeLinecap="round" />
              </svg>
            )}
            <ArrowUp size={bttSize === 'small' ? 15 : bttSize === 'large' ? 20 : 18} />
            {backToTopShape === 'pill' && <span style={{ fontSize: '12px', fontWeight: 700 }}>{bttLabel}</span>}
          </button>
        );
      })()}

      {/* Live Floating WhatsApp Button with Exact Official Icon and Variants */}
      {(() => {
        const whatsappPhone = settings.whatsappWidgetPhone || settings.whatsappNumber;
        const showWhatsApp = settings.whatsappWidgetEnabled !== false && Boolean(whatsappPhone);
        if (!showWhatsApp) return null;

        const whatsappPosition = settings.whatsappWidgetPosition || 'right';
        const whatsappVertical = settings.whatsappVerticalPosition || 'bottom';
        const whatsappOffset = settings.whatsappPixelOffset || 24;
        const whatsappVariant = settings.whatsappWidgetVariant || 'round';

        return (
          <div
            style={{
              position: 'fixed',
              [whatsappPosition === 'left' ? 'left' : 'right']: `${whatsappOffset}px`,
              [whatsappVertical === 'middle' ? 'top' : 'bottom']: whatsappVertical === 'middle'
                ? '50%'
                : bottomBarClearancePx > 0
                  ? `${whatsappOffset + bottomBarClearancePx}px`
                  : `${whatsappOffset}px`,
              transform: whatsappVertical === 'middle' ? 'translateY(-50%)' : 'none',
              zIndex: 495,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
            title={`Chat on WhatsApp with ${settings.storeName || 'Shoum'}`}
          >
            {whatsappVariant === 'pill' ? (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  background: '#25D366',
                  color: '#ffffff',
                  padding: '10px 18px',
                  borderRadius: '999px',
                  boxShadow: '0 4px 16px rgba(37, 211, 102, 0.45)',
                  fontWeight: 600,
                  fontSize: '13px',
                  userSelect: 'none',
                }}
              >
                <WhatsAppSvg size={20} />
                <span>{settings.whatsappPillText || 'Chat on WhatsApp'}</span>
              </div>
            ) : whatsappVariant === 'glow' ? (
              <div style={{ position: 'relative' }}>
                <div style={{
                  position: 'absolute',
                  inset: '-6px',
                  borderRadius: '50%',
                  background: 'rgba(37, 211, 102, 0.35)',
                  animation: 'waRadarPulse 2s infinite',
                  pointerEvents: 'none',
                }} />
                <div
                  style={{
                    width: '54px',
                    height: '54px',
                    borderRadius: '50%',
                    background: '#25D366',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 6px 20px rgba(37, 211, 102, 0.5)',
                    position: 'relative',
                    zIndex: 1,
                  }}
                >
                  <WhatsAppSvg size={28} />
                </div>
              </div>
            ) : whatsappVariant === 'badge' ? (
              <div style={{ position: 'relative' }}>
                <div
                  style={{
                    width: '52px',
                    height: '52px',
                    borderRadius: '14px',
                    background: '#25D366',
                    color: '#ffffff',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    boxShadow: '0 4px 16px rgba(37, 211, 102, 0.4)',
                  }}
                >
                  <WhatsAppSvg size={26} />
                </div>
                <span
                  style={{
                    position: 'absolute',
                    top: '-2px',
                    right: '-2px',
                    width: '12px',
                    height: '12px',
                    borderRadius: '50%',
                    backgroundColor: '#10b981',
                    border: '2px solid #ffffff',
                  }}
                />
              </div>
            ) : (
              <div
                style={{
                  width: '54px',
                  height: '54px',
                  borderRadius: '50%',
                  background: '#25D366',
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  boxShadow: '0 6px 20px rgba(37, 211, 102, 0.45)',
                  transition: 'transform 0.15s ease',
                }}
              >
                <WhatsAppSvg size={28} />
              </div>
            )}

            <style>{`
              @keyframes waRadarPulse {
                0% { transform: scale(0.95); opacity: 0.8; }
                70% { transform: scale(1.35); opacity: 0; }
                100% { transform: scale(1.35); opacity: 0; }
              }
            `}</style>
          </div>
        );
      })()}




      <style>{`
        @keyframes modalSlideIn {
          from { opacity: 0; transform: scale(0.95) translateY(4px); }
          to { opacity: 1; transform: scale(1) translateY(0); }
        }
        ${(() => {
          const rawW = parseInt(String(settings.scrollbarWidth ?? 6), 10);
          const sbWidth = settings.scrollbarPreset === 'hidden' ? 0 : (Number.isFinite(rawW) ? rawW : 6);
          const rawR = parseInt(String(settings.scrollbarRadius ?? 999), 10);
          const sbRadius = Number.isFinite(rawR) ? rawR : 999;
          const sbThumb = settings.scrollbarThumbColor || p.brand?.primary || '#94a3b8';
          const sbHover = settings.scrollbarHoverColor || p.brand?.primary || '#475569';
          const sbTrack = settings.scrollbarTrackColor || 'transparent';
          const smoothCss = settings.smoothScroll !== false ? 'smooth' : 'auto';
          const customScrollbar = settings.scrollbarPreset && settings.scrollbarPreset !== 'default';
          return `
            [data-preview-scroll-container="true"] {
              scroll-behavior: ${smoothCss} !important;
              ${customScrollbar ? (settings.scrollbarPreset === 'hidden'
                ? 'scrollbar-width: none; -ms-overflow-style: none;'
                : `scrollbar-width: ${sbWidth <= 6 ? 'thin' : 'auto'}; scrollbar-color: ${sbThumb} ${sbTrack};`) : ''}
            }
            ${customScrollbar ? `
            [data-preview-scroll-container="true"]::-webkit-scrollbar {
              width: ${sbWidth}px;
              height: ${sbWidth}px;
              ${settings.scrollbarPreset === 'hidden' ? 'display: none;' : ''}
            }
            [data-preview-scroll-container="true"]::-webkit-scrollbar-track {
              background: ${sbTrack};
            }
            [data-preview-scroll-container="true"]::-webkit-scrollbar-thumb {
              background: ${sbThumb};
              border-radius: ${sbRadius}px;
            }
            [data-preview-scroll-container="true"]::-webkit-scrollbar-thumb:hover {
              background: ${sbHover};
            }` : ''}
          `;
        })()}
      `}</style>

      {/* Bottom Reading Progress Bar (only when placement === 'bottom') */}
      {settings.showReadingProgressBar && settings.readingProgressPosition === 'bottom' && (() => {
        const rpHeight = Number(settings.readingProgressHeight ?? 3);
        const rpColor = settings.readingProgressColor || p.brand?.primary || '#2563eb';
        const rpGrad = Boolean(settings.readingProgressGradient);
        const rpEnd = settings.readingProgressGradientEnd || p.brand?.accent || '#7c3aed';
        const rpGlow = Boolean(settings.readingProgressGlow);
        const rpTrack = settings.readingProgressTrack === 'transparent' ? 'transparent' : 'rgba(15, 23, 42, 0.08)';
        return (
          <div
            aria-hidden="true"
            style={{
              position: 'sticky',
              bottom: 0,
              left: 0,
              right: 0,
              height: `${rpHeight}px`,
              backgroundColor: rpTrack,
              zIndex: 9995,
              pointerEvents: 'none',
              width: '100%',
            }}
          >
            <div
              style={{
                width: `${scrollPercent}%`,
                height: '100%',
                background: rpGrad ? `linear-gradient(90deg, ${rpColor}, ${rpEnd})` : rpColor,
                borderRadius: '0 999px 999px 0',
                boxShadow: rpGlow ? `0 0 10px ${rpColor}88` : 'none',
                transition: 'width 0.08s linear',
              }}
            />
          </div>
        );
      })()}

      {/* Live PWA Install Banner Preview (defaults OFF; auto-contrast & shared renderer) */}
      {(() => {
        const pwaCfg = buildPwaConfig(settings, safeTheme);
        if (!pwaCfg.enabled) return null;
        const showOnDevice = device === 'mobile' || (device === 'tablet' && pwaCfg.showOnTablet);
        if (!showOnDevice) return null;
        const bottomClearance = bottomBarClearancePx > 0 ? bottomBarClearancePx : 12;
        return (
          <PwaInstallBanner
            config={pwaCfg}
            mode="overlay"
            bottomOffset={bottomClearance}
          />
        );
      })()}
    </div>
  );
};
