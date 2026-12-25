import React, { useState, useMemo, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Menu,
  X,
  ChevronDown,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useEditorContextStore } from '../../../store/editorContextStore';
import { useLandingEditorStore } from '../../../store/landingEditorStore';
import { useSiteStore } from '../../../store/siteStore';
import { getEditorPath } from '../utils/editorNavigation';
import type { HeaderRow, HeaderRowStyling, HeaderElement, HeaderSlotArrangement, ActionItemConfig } from '../engine/types';
import { getDefaultActionItems, renderActionIcon } from '../engine/actionIconLibraries';
import { createDefaultHeaderStack } from '../engine/headerPresets';
import { migrateHeaderRowBlocks } from '../engine/headerBlocks';
import { RenderedPlatformIcon } from '../ui/IconPickerControl';
import { getEffectsOverrideAttrs } from '../ui/EffectsMotionOverrideControls';
import styles from './HeaderSections.module.css';

interface NormalizedNavItem {
  id: string;
  label: string;
  href: string;
  children?: NormalizedNavItem[];
  hasDropdown?: boolean;
  hasMegaMenu?: boolean;
  megaMenu?: { columns?: Array<{ title?: string; items?: Array<{ label?: string; href?: string; url?: string }> }> };
  badge?: string;
}

const normalizeNavItems = (rawItems: any): NormalizedNavItem[] => {
  if (!Array.isArray(rawItems)) return [];

  return rawItems.map((item: any, index: number) => {
    const children = item.children || item.items || item.dropdownItems;
    return {
      id: String(item.id || `nav-item-${index}`),
      label: String(item.label || item.name || `Navigation item ${index + 1}`),
      href: String(item.href || item.url || item.link || '#'),
      children: Array.isArray(children) ? normalizeNavItems(children) : undefined,
      hasDropdown: Boolean(item.hasDropdown),
      hasMegaMenu: Boolean(item.hasMegaMenu || item.megaMenu || item.columns),
      megaMenu: item.megaMenu || (item.columns ? { columns: item.columns } : undefined),
      badge: item.badge,
    };
  });
};

interface HeaderNavbarSectionProps {
  props?: any;
  device?: string;
  isEditorInteractive?: boolean;
  useEditorModel?: boolean;
  isSideRail?: boolean;
  rowId?: string;
}

export const HeaderNavbarSection: React.FC<HeaderNavbarSectionProps> = ({
  props: passedProps,
  device: passedDevice,
  isEditorInteractive = false,
  useEditorModel = false,
  isSideRail: propIsSideRail = false,
  rowId: propRowId,
}) => {
  const navigate = useNavigate();
  const store = useEditorContextStore();
  const { activePanel, selectedPageId, isRightSidebarOpen, setRightSidebarOpen, navigateToPage, requestEditorSwitch } = useLandingEditorStore();
  const storeDevice = useLandingEditorStore((s) => s.device);
  const { theme, settings, pages } = useSiteStore();
  const storeName = settings?.storeName || 'BillionBiz';

  const device = passedDevice || storeDevice || 'desktop';
  const isEditingHeader = isEditorInteractive && activePanel === 'pages' && selectedPageId === 'header-global' && isRightSidebarOpen;

  // Transient 2.8s live feedback preview when switching "On Click / Submit" search behavior
  const [transientSearchPreview, setTransientSearchPreview] = useState<'dropdown' | 'drawer' | 'overlay' | 'page' | null>(null);
  const [searchPreviewNonce, setSearchPreviewNonce] = useState(0);
  const searchPreviewTimerRef = useRef<number | null>(null);
  useEffect(() => {
    const onPreviewBehavior = (ev: Event) => {
      const detail = (ev as CustomEvent<{ mode?: string }>).detail;
      const mode = detail?.mode;
      if (mode !== 'dropdown' && mode !== 'drawer' && mode !== 'overlay' && mode !== 'page') return;
      setTransientSearchPreview(mode);
      setSearchPreviewNonce((n) => n + 1);
      if (searchPreviewTimerRef.current) {
        window.clearTimeout(searchPreviewTimerRef.current);
      }
      searchPreviewTimerRef.current = window.setTimeout(() => {
        setTransientSearchPreview(null);
        searchPreviewTimerRef.current = null;
      }, 2800);
    };
    window.addEventListener('bb-preview-search-behavior', onPreviewBehavior as EventListener);
    return () => {
      window.removeEventListener('bb-preview-search-behavior', onPreviewBehavior as EventListener);
      if (searchPreviewTimerRef.current) {
        window.clearTimeout(searchPreviewTimerRef.current);
      }
    };
  }, []);

  // Derive effective rows & settings considering live variant/preset hover preview
  const isPresetPreviewActive = Boolean(
    store.presetPreview?.isActive && store.presetPreview?.editorType === 'header'
  );
  const persistedRows = (passedProps?._headerEditor?.rows || passedProps?._headerRows) as HeaderRow[] | undefined;
  const persistedSettings = passedProps?._headerEditor?.globalSettings || passedProps?._headerSettings;
  const effectiveRows = isPresetPreviewActive && store.presetPreview?.previewRows
    ? (store.presetPreview.previewRows as HeaderRow[])
    : (useEditorModel && store.headerRows.length > 0 ? store.headerRows : (persistedRows || store.headerRows));
  const effectiveSettings = isPresetPreviewActive && store.presetPreview?.previewSettings
    ? { ...store.headerSettings, ...store.presetPreview.previewSettings }
    : (useEditorModel ? store.headerSettings : (persistedSettings || store.headerSettings));

  // Find row data from store or fallback, automatically migrating legacy Action Containers
  const targetRowId = propRowId || passedProps?.rowId;
  const row: HeaderRow = useMemo(() => {
    const found = targetRowId
      ? effectiveRows.find((r) => r.id === targetRowId)
      : effectiveRows.find(
          (r) => r.type === 'primary-nav' || r.id === 'row-primary-nav' || r.id.includes('primary')
        );
    if (found) return migrateHeaderRowBlocks(found);
    const defaultStack = createDefaultHeaderStack();
    return migrateHeaderRowBlocks(defaultStack.find((r) => r.type === 'primary-nav') || defaultStack[0]);
  }, [effectiveRows, targetRowId]);

  const globalSettings = effectiveSettings;
  const variantId =
    device === 'mobile'
      ? (row.layout?.mobileVariantId || row.layout?.variantId || 'centered-logo')
      : device === 'tablet'
      ? (row.layout?.tabletVariantId || row.layout?.variantId || 'standard')
      : (row.layout?.desktopVariantId || row.layout?.variantId || 'standard');
  const isSideRail = propIsSideRail || variantId === 'side-rail';
  const isFloating = variantId === 'floating';
  const isTransparent = variantId === 'transparent';

  // Active state / Mobile drawer / Scroll tracking for Transparent Header blur/solid
  const headerRef = useRef<HTMLElement>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [pinnedDrawerOpen, setPinnedDrawerOpen] = useState(false);
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [rowHovered, setRowHovered] = useState(false);
  const [hoveredElementId, setHoveredElementId] = useState<string | null>(null);
  const [hoveredDrawerBlock, setHoveredDrawerBlock] = useState<string | null>(null);
  const [expandedDrawerItems, setExpandedDrawerItems] = useState<Record<string, boolean>>({});
  const [isScrolled, setIsScrolled] = useState(false);

  const isMenubarTargetSelected =
    isEditingHeader &&
    store.selectedTarget.type === 'element' &&
    store.selectedTarget.editorType === 'header' &&
    (store.selectedTarget.elementType === 'menubar' ||
      store.selectedTarget.elementType?.startsWith('menubar-') ||
      store.selectedTarget.elementId === 'el-menubar' ||
      store.selectedTarget.elementId?.startsWith('el-menubar-'));

  // Close pinned drawer when selecting Menu Icon directly, Header Navbar row, or leaving Header Editor
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && (mobileDrawerOpen || pinnedDrawerOpen)) {
        const mb = row.elements.find((el) => el.type === 'menubar');
        if (mb?.props?.drawerCloseOnEsc !== false) {
          setMobileDrawerOpen(false);
          setPinnedDrawerOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileDrawerOpen, pinnedDrawerOpen, row.elements]);

  useEffect(() => {
    if (!isEditingHeader) {
      setPinnedDrawerOpen(false);
      return;
    }
    if (
      store.selectedTarget.type === 'row' ||
      (store.selectedTarget.type === 'element' && store.selectedTarget.elementType === 'menu')
    ) {
      setPinnedDrawerOpen(false);
    }
  }, [isEditingHeader, store.selectedTarget]);

  useEffect(() => {
    const el = headerRef.current;
    const targets: EventTarget[] = [window];
    const previewScrollEl = document.getElementById('editor-preview-scroll-container');
    if (previewScrollEl && !targets.includes(previewScrollEl)) {
      targets.push(previewScrollEl);
    }
    let curr: HTMLElement | null = el?.parentElement || null;
    while (curr) {
      const style = window.getComputedStyle(curr);
      if (/(auto|scroll)/.test(style.overflowY || '') || /(auto|scroll)/.test(style.overflow || '')) {
        if (!targets.includes(curr)) targets.push(curr);
      }
      curr = curr.parentElement;
    }

    const handleScroll = () => {
      let scrollTop = window.scrollY || 0;
      for (const t of targets) {
        if (t !== window && 'scrollTop' in t) {
          scrollTop = Math.max(scrollTop, (t as HTMLElement).scrollTop || 0);
        }
      }
      setIsScrolled(scrollTop > 12);
    };

    targets.forEach((t) => t.addEventListener('scroll', handleScroll, { passive: true }));
    handleScroll();
    return () => {
      targets.forEach((t) => t.removeEventListener('scroll', handleScroll));
    };
  }, [variantId, row.id, row.layout?.overlayHero, row.styling?.transparentScrollBehavior]);

  if (!row.isVisible && !isSideRail) {
    return null;
  }
  if (device === 'desktop' && row.responsive?.showOnDesktop === false) return null;
  if (device === 'tablet' && row.responsive?.showOnTablet === false) return null;
  if (device === 'mobile' && row.responsive?.showOnMobile === false) return null;

  // Row selection
  const isRowSelected =
    isEditingHeader &&
    isRightSidebarOpen &&
    store.selectedTarget.type === 'row' &&
    store.selectedTarget.editorType === 'header' &&
    (store.selectedTarget.rowId === row.id ||
     store.selectedTarget.rowId === 'header-main' ||
     store.selectedTarget.rowId.includes('primary'));

  const handleRowClick = (e: React.MouseEvent) => {
    if (!isEditorInteractive) return;
    e.stopPropagation();
    const executeSelect = () => {
      if (selectedPageId !== 'header-global') {
        navigateToPage('header-global', 'header-main');
        navigate(getEditorPath('header-global', 'header-main'));
        useEditorContextStore.getState().setEditorType('header');
      }
      store.selectTarget({ type: 'row', editorType: 'header', rowId: row.id });
      useLandingEditorStore.getState().setSelectedSectionId('header-main');
      setRightSidebarOpen(true);
    };

    if (selectedPageId !== 'header-global') {
      requestEditorSwitch({
        targetPageId: 'header-global',
        targetSectionId: 'header-main',
        targetName: 'Header Editor',
        onConfirm: executeSelect,
      });
      return;
    }
    executeSelect();
  };

  const handleElementClick = (e: React.MouseEvent, el: HeaderElement) => {
    if (!isEditorInteractive) return;
    e.stopPropagation();
    const executeSelect = () => {
      if (selectedPageId !== 'header-global') {
        navigateToPage('header-global', 'header-main');
        navigate(getEditorPath('header-global', 'header-main'));
        useEditorContextStore.getState().setEditorType('header');
      }
      store.selectTarget({
        type: 'element',
        editorType: 'header',
        rowId: row.id,
        elementId: el.id,
        elementType: el.type,
      });
      useLandingEditorStore.getState().setSelectedSectionId('header-main');
      setRightSidebarOpen(true);
    };

    if (selectedPageId !== 'header-global') {
      requestEditorSwitch({
        targetPageId: 'header-global',
        targetSectionId: 'header-main',
        targetName: 'Header Editor',
        onConfirm: executeSelect,
      });
      return;
    }
    executeSelect();
  };

  // Find standard elements with robust fallbacks
  const logoEl = row.elements.find((e) => e.type === 'logo') || row.elements[0];
  const navEl = row.elements.find(
    (e) => e.type === 'navigation' || e.type === 'primary-nav' || e.type === 'navigation-menu'
  ) || {
    id: 'el-nav-default',
    type: 'navigation' as const,
    name: 'Navigation',
    isVisible: true,
    props: {
      links: [
        { id: 'nav-home', label: 'Home', url: '/' },
        { id: 'nav-shop', label: 'Shop', url: '/shop' },
        { id: 'nav-collections', label: 'Collections', url: '/collections' },
        { id: 'nav-about', label: 'About Us', url: '/about' },
        { id: 'nav-contact', label: 'Contact', url: '/contact' },
      ],
    },
  };
  const searchEl = row.elements.find((e) => e.type === 'search') || {
    id: 'el-search-default',
    type: 'search' as const,
    name: 'Search Bar',
    isVisible: true,
    props: {
      mode: 'large-inline',
      placeholder: 'Search products, collections, brands...',
      showCategoryFilter: true,
    },
  };
  const actionsEl = row.elements.find((e) => e.type === 'actions' || e.type === 'action-group');
  const menuEl = row.elements.find((e) => e.type === 'menu');
  const menubarEl = row.elements.find((e) => e.type === 'menubar');
  const ctaEl = row.elements.find((e) => e.type === 'cta');
  const cartEl = row.elements.find((e) => e.type === 'cart');

  const actionProps = actionsEl?.props || {};
  const rawNavItems = navEl?.props?.items || navEl?.props?.links;
  const normalizedNavItems = (() => {
    const normalized = normalizeNavItems(rawNavItems);
    return normalized.length > 0 ? normalized : [
      { id: 'home', label: 'Home', href: '/' },
      { id: 'shop', label: 'Shop', href: '/collections/all', hasMegaMenu: true },
      { id: 'categories', label: 'Categories', href: '/collections', children: [{ id: 'all-products', label: 'All Products', href: '/collections' }] },
      { id: 'about', label: 'About', href: '/about' },
      { id: 'contact', label: 'Contact', href: '/contact' },
    ];
  })();

  // Theme & unified overlay/scroll appearance calculation (before block renderers so all blocks inherit effective colors)
  const palette = theme?.palette || (theme as any)?.colors;
  const brandPrimary = palette?.brand?.primary || '#2563eb';
  const themeSurface = palette?.background?.surface || '#ffffff';
  const themeBorder = palette?.border?.border || '#e2e8f0';

  const activePageIdForHero =
    selectedPageId && !['header-global', 'footer-global', 'product-details-page'].includes(selectedPageId)
      ? selectedPageId
      : 'landing-page';
  const activePageSections =
    pages?.find((p) => p.id === activePageIdForHero)?.sections ||
    pages?.find((p) => p.id === 'landing-page')?.sections ||
    [];
  const firstBodyHero = activePageSections.find(
    (s) =>
      s &&
      !s.isHidden &&
      ![
        'Header',
        'AnnouncementBar',
        'UtilityBar',
        'CategoryBar',
        'CustomHeaderRow',
        'Footer',
        'FooterMain',
        'FooterBottom',
        'FooterTrust',
        'FooterNewsletter',
        'FooterSocial',
        'FooterApp',
        'FooterContact',
        'FooterPayment',
        'FooterSeo',
        'FooterCategoryLinks',
      ].includes(s.type)
  );
  const firstHeroExtend = Boolean(firstBodyHero?.props?.extendBehindHeader);
  const heroHasBackdrop = Boolean(
    firstBodyHero?.props?.bgImage ||
      (firstBodyHero?.props?.selectedLayout === 'full-bleed' && firstBodyHero?.props?.image) ||
      (firstBodyHero?.props?.layout === 'full-bleed' && firstBodyHero?.props?.image)
  );
  const isHexDark = (hex?: string): boolean => {
    if (!hex || typeof hex !== 'string') return false;
    const clean = hex.trim().replace('#', '');
    if (!/^[0-9a-fA-F]{3,6}$/.test(clean)) return false;
    const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
    const r = parseInt(full.slice(0, 2), 16);
    const g = parseInt(full.slice(2, 4), 16);
    const b = parseInt(full.slice(4, 6), 16);
    return 0.299 * r + 0.587 * g + 0.114 * b < 140;
  };
  const heroSurfaceColor =
    (firstBodyHero?.props?.bgColor && firstBodyHero.props.bgColor !== 'inherit'
      ? firstBodyHero.props.bgColor
      : undefined) ||
    firstBodyHero?.props?.backgroundColor ||
    palette?.background?.background;
  const heroIsDark = heroHasBackdrop || isHexDark(heroSurfaceColor);

  const activeStyling: HeaderRowStyling =
    device === 'mobile' && row.styling?.mobileOverrides
      ? { ...row.styling, ...row.styling.mobileOverrides }
      : row.styling;

  const isOverlayActive = !isSideRail && (isTransparent || Boolean(row.layout?.overlayHero) || firstHeroExtend);
  const transparentScrollBehavior = activeStyling?.transparentScrollBehavior || 'blur';
  const isStickyEnabled =
    device === 'mobile' && row.layout?.mobileSticky !== undefined
      ? row.layout.mobileSticky
      : globalSettings?.stickyHeader !== false;
  const isScrollPreviewActive = isScrolled || Boolean(activeStyling?.previewScrolled);
  const isOverlayScrolled = isOverlayActive && transparentScrollBehavior !== 'transparent' && isScrollPreviewActive;

  // On-scroll shrink & floating morphing
  const shrinkOnScrollEnabled = Boolean(activeStyling?.shrinkOnScroll ?? globalSettings?.shrinkOnScroll);
  const isShrunk = shrinkOnScrollEnabled && isScrollPreviewActive && isStickyEnabled && !isSideRail;
  const floatOnScrollEnabled = Boolean(activeStyling?.floatOnScroll) && !isFloating && !isSideRail && device !== 'mobile';
  const isEffectivelyFloating = !isSideRail && (isFloating || (floatOnScrollEnabled && isScrollPreviewActive && isStickyEnabled));
  const floatingTopOffset = Math.max(0, Math.min(48, Number(activeStyling?.floatingTopOffset ?? 16)));
  const floatingSideInset = Math.max(0, Math.min(64, Number(activeStyling?.floatingSideInset ?? 20)));
  const floatingRadius = Number(activeStyling?.floatingRadius ?? 9999);
  const isFloatingRounded = isEffectivelyFloating;

  // Container width honors user setting even when floating
  const activeHeaderContainer =
    device === 'mobile'
      ? (row.layout?.mobileContainer || row.layout?.container || 'full')
      : device === 'tablet'
      ? (row.layout?.tabletContainer || row.layout?.container || 'constrained')
      : (row.layout?.desktopContainer || row.layout?.container || 'constrained');
  const floatingOuterMaxWidth =
    activeHeaderContainer === 'full' || activeHeaderContainer === 'edge-to-edge'
      ? '100%'
      : activeHeaderContainer === 'boxed'
      ? '1120px'
      : '1280px';

  const baseBgColor = isEffectivelyFloating
    ? (activeStyling?.bgGlass ? 'rgba(255, 255, 255, 0.88)' : activeStyling?.bgColor || '#ffffff')
    : activeStyling?.bgColor && activeStyling.bgColor !== 'inherit' ? activeStyling.bgColor : themeSurface;
  const rawConfiguredText = activeStyling?.textColor;
  const baseTextColor = rawConfiguredText && rawConfiguredText !== 'inherit' ? rawConfiguredText : '#0f172a';
  const overlayInitialTextColor =
    activeStyling?.overlayTextColor && activeStyling.overlayTextColor !== 'inherit'
      ? activeStyling.overlayTextColor
      : heroIsDark
      ? '#ffffff'
      : baseTextColor;

  const defaultBlurBg = heroIsDark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.82)';
  const defaultBlurText = heroIsDark ? '#ffffff' : '#0f172a';
  const isNonOverlayScrolled = !isOverlayActive && isScrollPreviewActive && isStickyEnabled;
  const hasScrolledSurfaceOverride =
    Boolean(activeStyling?.scrolledBgColor) ||
    transparentScrollBehavior === 'blur' ||
    isNonOverlayScrolled;

  const effectiveBgColor = isOverlayActive
    ? !isScrollPreviewActive || transparentScrollBehavior === 'transparent'
      ? isEffectivelyFloating
        ? heroIsDark
          ? 'rgba(15, 23, 42, 0.42)'
          : 'rgba(255, 255, 255, 0.84)'
        : 'transparent'
      : transparentScrollBehavior === 'blur'
      ? (activeStyling?.scrolledBgColor || defaultBlurBg)
      : (activeStyling?.scrolledBgColor || '#ffffff')
    : isNonOverlayScrolled && hasScrolledSurfaceOverride
    ? transparentScrollBehavior === 'transparent'
      ? 'transparent'
      : transparentScrollBehavior === 'blur'
      ? (activeStyling?.scrolledBgColor || (isHexDark(baseBgColor) ? 'rgba(15, 23, 42, 0.78)' : 'rgba(255, 255, 255, 0.84)'))
      : (activeStyling?.scrolledBgColor || baseBgColor)
    : baseBgColor;

  const effectiveTextColor = isOverlayActive
    ? !isScrollPreviewActive || transparentScrollBehavior === 'transparent'
      ? overlayInitialTextColor
      : transparentScrollBehavior === 'solid'
      ? (activeStyling?.scrolledTextColor || '#0f172a')
      : (activeStyling?.scrolledTextColor || defaultBlurText)
    : isNonOverlayScrolled && activeStyling?.scrolledTextColor
    ? activeStyling.scrolledTextColor
    : baseTextColor;

  const bgColor = effectiveBgColor;
  const textColor = effectiveTextColor;
  const borderColor = activeStyling?.borderColor || themeBorder;
  const borderWidth = Math.max(1, Math.min(8, Number(activeStyling?.borderBottomWidth ?? 1)));
  const borderStyle = activeStyling?.borderBottomStyle || 'solid';
  const scrolledBorderColor =
    activeStyling?.scrolledBorderColor ||
    (transparentScrollBehavior === 'blur' && isOverlayScrolled ? 'rgba(255, 255, 255, 0.16)' : borderColor);
  const showScrolledBorder = activeStyling?.scrolledBorderBottom !== false;

  const resolveHeaderShadow = (preset?: string): string => {
    switch (preset) {
      case 'soft':
        return '0 2px 8px rgba(15, 23, 42, 0.06)';
      case 'medium':
        return '0 6px 18px rgba(15, 23, 42, 0.10)';
      case 'strong':
        return '0 12px 28px rgba(15, 23, 42, 0.16)';
      case 'none':
      default:
        return 'none';
    }
  };

  const effectiveBlur =
    (isOverlayScrolled || isNonOverlayScrolled) && transparentScrollBehavior === 'blur'
      ? `blur(${activeStyling?.scrolledBlurPx ?? 16}px)`
      : isOverlayActive && isEffectivelyFloating
      ? `blur(${activeStyling?.scrolledBlurPx ?? 12}px)`
      : isEffectivelyFloating || activeStyling?.bgGlass
      ? `blur(${activeStyling?.scrolledBlurPx ?? 16}px)`
      : undefined;

  const effectiveBorderBottom =
    isOverlayActive && (!isScrollPreviewActive || transparentScrollBehavior === 'transparent')
      ? (isEffectivelyFloating ? `${borderWidth}px ${borderStyle} rgba(255, 255, 255, 0.28)` : 'none')
      : isOverlayScrolled || isNonOverlayScrolled
      ? (showScrolledBorder ? `${borderWidth}px ${borderStyle} ${scrolledBorderColor}` : 'none')
      : activeStyling?.borderBottom !== false
      ? `${borderWidth}px ${borderStyle} ${borderColor}`
      : 'none';

  const floatingBorderSide = isEffectivelyFloating
    ? (isOverlayActive && !isScrollPreviewActive
        ? `${borderWidth}px ${borderStyle} rgba(255, 255, 255, 0.28)`
        : isOverlayScrolled || isNonOverlayScrolled
        ? (showScrolledBorder ? `${borderWidth}px ${borderStyle} ${scrolledBorderColor}` : 'none')
        : activeStyling?.borderBottom !== false
        ? `${borderWidth}px ${borderStyle} ${borderColor}`
        : 'none')
    : 'none';

  const effectiveBoxShadow =
    isOverlayScrolled || isNonOverlayScrolled
      ? (activeStyling?.scrolledShadow
          ? resolveHeaderShadow(activeStyling.scrolledShadow)
          : isEffectivelyFloating
          ? '0 14px 32px -6px rgba(15, 23, 42, 0.14), 0 4px 10px -2px rgba(15, 23, 42, 0.06)'
          : resolveHeaderShadow(isOverlayScrolled ? 'medium' : 'soft'))
      : activeStyling?.shadow && activeStyling.shadow !== 'none'
      ? resolveHeaderShadow(activeStyling.shadow)
      : isEffectivelyFloating
      ? '0 12px 28px -6px rgba(15, 23, 42, 0.12), 0 4px 10px -4px rgba(15, 23, 42, 0.06)'
      : 'none';

  const editableCls = isEditorInteractive ? styles.elementEditable : '';
  const handleHoverEnter = (id: string) => {
    if (isEditorInteractive) setHoveredElementId(id);
  };
  const handleHoverLeave = () => {
    if (isEditorInteractive) setHoveredElementId(null);
  };
  const rawHeaderGradient = String(activeStyling?.bgGradient || '')
    .trim()
    .replace(/^background(-image)?\s*:\s*/i, '')
    .replace(/;\s*$/, '')
    .trim();
  const computedHeaderGradient =
    activeStyling?.bgType === 'gradient'
      ? rawHeaderGradient ||
        `linear-gradient(${activeStyling.bgGradientAngle ?? 90}deg, ${activeStyling.bgGradientFrom || brandPrimary}, ${activeStyling.bgGradientTo || '#1e40af'})`
      : undefined;
  const backgroundImage = computedHeaderGradient
    ? computedHeaderGradient
    : activeStyling?.bgType === 'image' && activeStyling.bgImage
      ? `url("${activeStyling.bgImage}")`
      : undefined;
  const headerOverlayOpacity =
    activeStyling?.bgType === 'image' && activeStyling.bgImage
      ? Math.max(0, Math.min(95, Number(activeStyling.bgOverlayOpacity ?? 35))) / 100
      : 0;
  const interactionMode = globalSettings.navInteraction || 'hybrid';
  const openOnHover = interactionMode !== 'click';
  const menuType = globalSettings.mobileMenuType || 'drawer';
  const responsiveHeight = device === 'mobile'
    ? row.layout?.mobileHeight
    : device === 'tablet'
      ? row.layout?.tabletHeight
      : row.layout?.desktopHeight;
  const baseHeightPx = Number(responsiveHeight || row.layout?.height || 64);
  const configuredScrolledHeight = Number(
    activeStyling?.scrolledHeight ?? globalSettings?.scrolledHeight ?? Math.max(44, baseHeightPx - 16),
  );
  const effectiveHeightPx = isShrunk
    ? Math.max(38, Math.min(baseHeightPx, configuredScrolledHeight))
    : baseHeightPx;
  const height = `${effectiveHeightPx}px`;
  const horizontalPadding =
    device === 'mobile'
      ? (row.layout?.mobilePaddingX ?? row.layout?.responsivePadding?.mobile?.left ?? 12)
      : device === 'tablet'
      ? (row.layout?.tabletPaddingX ?? row.layout?.responsivePadding?.tablet?.left ?? 20)
      : (row.layout?.desktopPaddingX ?? row.layout?.responsivePadding?.desktop?.left ?? row.layout?.paddingX ?? 24);
  const effectiveHorizontalPadding = isEffectivelyFloating
    ? Math.max(16, horizontalPadding)
    : horizontalPadding;

  const renderSearch = (opts?: { forceBar?: boolean; forceFullWidth?: boolean; inMultiBlockSlot?: boolean }) => {
    if (!searchEl || searchEl.isVisible === false) return null;
    const isSelected =
      isEditingHeader &&
      store.selectedTarget.type === 'element' &&
      (store.selectedTarget.elementId === searchEl.id || store.selectedTarget.elementType === 'search');
    const isHovered = hoveredElementId === searchEl.id;
    const searchProps = searchEl.props || {};
    const mobileBehavior: 'icon' | 'below' | 'menubar' | 'hide' =
      searchProps.mobileBehavior === 'below' ||
      searchProps.mobileBehavior === 'menubar' ||
      searchProps.mobileBehavior === 'hide'
        ? searchProps.mobileBehavior
        : 'icon';

    // Mobile safeguard: keep header clean & never break layout
    if (device === 'mobile' && !opts?.forceBar) {
      if (mobileBehavior === 'below' || mobileBehavior === 'menubar' || mobileBehavior === 'hide') {
        return null;
      }
    }

    const responsiveArrangement = row.layout?.responsiveArrangement?.[device as 'desktop' | 'tablet' | 'mobile'];
    const isCenterSlot = Boolean(
      responsiveArrangement?.center?.includes('search') ||
        responsiveArrangement?.center?.includes(searchEl.id),
    );
    const hasExplicitMode = Boolean(searchProps.mode);
    const isBarModeActive =
      searchProps.mode === 'large-inline' ||
      searchProps.mode === 'inline' ||
      searchProps.mode === 'minimal' ||
      (!hasExplicitMode &&
        (isCenterSlot ||
          variantId === 'prominent-search' ||
          row.layout?.arrangementId === 'search-center' ||
          row.layout?.searchPosition === 'center'));
    const isLargeSearch = opts?.forceBar || (device !== 'mobile' && isBarModeActive);

    const resolvedIconSize = Number(searchProps.iconSize) || (isLargeSearch ? 16 : 20);
    const customIconClr =
      searchProps.iconColor && searchProps.iconColor !== 'inherit'
        ? searchProps.iconColor
        : isLargeSearch
        ? 'var(--theme-text-muted, #64748b)'
        : textColor;
    const searchIconNode = (
      <RenderedPlatformIcon
        iconType={searchProps.iconType || 'search'}
        customIconUrl={searchProps.customIconUrl}
        size={resolvedIconSize}
        color={customIconClr}
      />
    );

    if (isLargeSearch) {
      const activeBarStyleRaw =
        device === 'mobile' && searchProps.mobileBarStyle
          ? searchProps.mobileBarStyle
          : searchProps.barStyle;
      const barType: 'minimal' | 'underline' | 'action' =
        activeBarStyleRaw === 'underline'
          ? 'underline'
          : activeBarStyleRaw === 'action'
          ? 'action'
          : 'minimal';
      const isUnderline = barType === 'underline';
      const isActionBar = barType === 'action';
      const isMinimalBar = barType === 'minimal';
      const isPill = searchProps.barStyle === 'pill' || searchProps.radiusSource === 'pill';

      const barHeight = Number(searchProps.barHeight) || 40;
      const radiusSource = isPill
        ? 'pill'
        : searchProps.radiusSource === 'button' || searchProps.radiusSource === 'custom'
        ? searchProps.radiusSource
        : 'input';
      const barRadiusCss = isUnderline
        ? '0px'
        : radiusSource === 'pill'
        ? '999px'
        : radiusSource === 'button'
        ? 'var(--theme-btn-primary-radius, 8px)'
        : radiusSource === 'custom'
        ? `${Number(searchProps.radius ?? 8)}px`
        : 'var(--theme-input-radius, 8px)';
      const widthPreset =
        device === 'mobile' && searchProps.mobileBarWidth
          ? searchProps.mobileBarWidth
          : opts?.forceFullWidth
          ? 'full'
          : searchProps.barWidth || 'balanced';
      const targetWidth =
        widthPreset === 'full'
          ? '100%'
          : device === 'mobile'
          ? widthPreset === 'compact'
            ? '200px'
            : widthPreset === 'balanced'
            ? '260px'
            : widthPreset === 'wide'
            ? '320px'
            : `${Number(searchProps.customWidthPx) || 260}px`
          : widthPreset === 'compact'
          ? '200px'
          : widthPreset === 'balanced'
          ? '300px'
          : widthPreset === 'wide'
          ? (opts?.inMultiBlockSlot ? '360px' : '460px')
          : `${Number(searchProps.customWidthPx) || 300}px`;
      const expandToFullSlot = widthPreset === 'full';

      const isDarkHeaderBg = isHexDark(bgColor);
      const barBg =
        isUnderline
          ? 'transparent'
          : searchProps.barBgColor && searchProps.barBgColor !== 'inherit'
          ? searchProps.barBgColor
          : isDarkHeaderBg
          ? 'rgba(255, 255, 255, 0.10)'
          : 'color-mix(in srgb, var(--theme-bg-surface, #f8fafc) 88%, var(--theme-text-body, #0f172a) 4%)';
      const barText =
        searchProps.barTextColor && searchProps.barTextColor !== 'inherit'
          ? searchProps.barTextColor
          : isDarkHeaderBg
          ? 'rgba(255, 255, 255, 0.72)'
          : 'color-mix(in srgb, var(--theme-text-body, #334155) 68%, transparent)';
      const barBorder =
        searchProps.barBorderColor && searchProps.barBorderColor !== 'inherit'
          ? searchProps.barBorderColor
          : isUnderline
          ? isDarkHeaderBg
            ? 'rgba(255, 255, 255, 0.45)'
            : 'color-mix(in srgb, var(--theme-text-body, #0f172a) 38%, var(--theme-border-border, #94a3b8))'
          : isDarkHeaderBg
          ? 'rgba(255, 255, 255, 0.28)'
          : 'color-mix(in srgb, var(--theme-text-body, #0f172a) 22%, var(--theme-border-border, #94a3b8))';

      const iconBg =
        isMinimalBar && searchProps.iconBgColor && searchProps.iconBgColor !== 'inherit'
          ? searchProps.iconBgColor
          : 'transparent';
      const hasIconBg = isMinimalBar && iconBg !== 'transparent';
      const showSubmitBtn = isActionBar;
      const submitBg =
        searchProps.buttonBgColor && searchProps.buttonBgColor !== 'inherit'
          ? searchProps.buttonBgColor
          : 'var(--theme-btn-primary-bg, var(--theme-brand-primary, #0f172a))';
      const submitText =
        searchProps.buttonTextColor && searchProps.buttonTextColor !== 'inherit'
          ? searchProps.buttonTextColor
          : 'var(--theme-btn-primary-text, #ffffff)';
      const iconRight = isMinimalBar && searchProps.iconPosition === 'right';
      const iconBadgeNode = (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            ...(hasIconBg
              ? {
                  backgroundColor: iconBg,
                  width: `${Math.max(26, barHeight - 8)}px`,
                  height: `${Math.max(26, barHeight - 8)}px`,
                  borderRadius: isPill ? '999px' : `max(0px, calc(${barRadiusCss} - 2px))`,
                }
              : {}),
          }}
        >
          {searchIconNode}
        </div>
      );
      const previewOpen = Boolean(searchProps.previewOpen);
      const openBehavior: 'dropdown' | 'drawer' | 'overlay' | 'page' =
        searchProps.openBehavior || 'dropdown';
      const showTrending = searchProps.showTrending !== false;
      const showRecent = Boolean(searchProps.showRecent);
      const barBorderWidthPx = Number(searchProps.barBorderWidth ?? 1.5);
      const barFontSizePx = Number(searchProps.barFontSize ?? 13);
      const focusBorderClr =
        searchProps.focusBorderColor && searchProps.focusBorderColor !== 'inherit'
          ? searchProps.focusBorderColor
          : brandPrimary;
      const parsedTrendingChips = String(
        searchProps.trendingKeywords || 'New Arrivals, Bestsellers, Seasonal Sale',
      )
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const trendingChips = parsedTrendingChips.length > 0 ? parsedTrendingChips : ['New Arrivals', 'Bestsellers', 'Seasonal Sale'];

      return (
        <div
          id="header-search-element"
          className={`${editableCls} ${isSelected ? styles.elementSelected : isHovered ? styles.elementHovered : ''}`}
          onClick={(event) => handleElementClick(event, searchEl)}
          onMouseEnter={() => handleHoverEnter(searchEl.id)}
          onMouseLeave={handleHoverLeave}
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            width: expandToFullSlot ? '100%' : targetWidth,
            maxWidth: opts?.forceFullWidth ? '100%' : expandToFullSlot ? (opts?.inMultiBlockSlot ? '100%' : '680px') : targetWidth,
            minWidth: device === 'mobile' ? 0 : (widthPreset === 'compact' ? '140px' : '160px'),
            margin:
              device === 'mobile' && opts?.forceBar && !expandToFullSlot
                ? '0 auto'
                : !opts?.forceFullWidth && !opts?.inMultiBlockSlot && isCenterSlot
                ? '0 auto'
                : undefined,
            cursor: isEditorInteractive ? 'pointer' : 'default',
            flex: expandToFullSlot && opts?.inMultiBlockSlot ? '1 1 240px' : '0 1 auto',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              width: '100%',
              height: `${barHeight}px`,
              backgroundColor: barBg,
              border: isUnderline
                ? 'none'
                : `${barBorderWidthPx}px solid ${isSelected ? focusBorderClr : barBorder}`,
              borderBottom: `${barBorderWidthPx}px solid ${isSelected ? focusBorderClr : barBorder}`,
              borderRadius: barRadiusCss,
              padding: isUnderline
                ? '0 2px'
                : isActionBar
                ? '0 4px 0 12px'
                : hasIconBg
                ? iconRight ? '0 4px 0 12px' : '0 12px 0 4px'
                : '0 12px',
              gap: '8px',
              boxShadow: isSelected
                ? `0 0 0 3px color-mix(in srgb, ${focusBorderClr} 20%, transparent)`
                : isUnderline
                ? 'none'
                : '0 1px 2px rgba(0,0,0,0.04)',
              transition: 'all 0.15s ease',
              overflow: 'hidden',
              boxSizing: 'border-box',
            }}
          >
            {!iconRight && iconBadgeNode}

            <div
              style={{
                flex: 1,
                minWidth: 0,
                fontSize: `${barFontSizePx}px`,
                fontFamily: 'var(--theme-font-body)',
                color: barText,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {searchProps.placeholder || 'Search products...'}
            </div>

            {Boolean(searchProps.showShortcut) && device === 'desktop' && (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  fontSize: '10.5px',
                  fontWeight: 600,
                  color: 'var(--theme-text-muted, #94a3b8)',
                  padding: '2px 6px',
                  backgroundColor: '#ffffff',
                  border: '1px solid var(--theme-border-border, #e2e8f0)',
                  borderRadius: '4px',
                  flexShrink: 0,
                }}
              >
                ⌘K
              </span>
            )}

            {iconRight && iconBadgeNode}

            {showSubmitBtn && (
              <button
                type="button"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: '0 14px',
                  height: `${Math.max(26, barHeight - 8)}px`,
                  backgroundColor: submitBg,
                  color: submitText,
                  border: 'none',
                  borderRadius: isPill ? '999px' : `max(0px, calc(${barRadiusCss} - 2px))`,
                  fontFamily: 'var(--theme-font-button)',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: isEditorInteractive ? 'pointer' : 'default',
                  flexShrink: 0,
                  whiteSpace: 'nowrap',
                }}
              >
                {searchProps.submitLabel || 'Search'}
              </button>
            )}
          </div>

          {/* Live Preview Panel for Search Behavior (Live Dropdown) */}
          {((previewOpen && openBehavior === 'dropdown') || transientSearchPreview === 'dropdown') && (
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                right: 0,
                minWidth: '260px',
                backgroundColor: '#ffffff',
                border: '1px solid var(--theme-border-border, #e2e8f0)',
                borderRadius: '10px',
                boxShadow: '0 16px 36px rgba(15, 23, 42, 0.16)',
                padding: '12px',
                zIndex: 2000,
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                textAlign: 'left',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Live Dropdown Preview
                </span>
                <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>
                  {transientSearchPreview === 'dropdown' ? 'Preview · Auto-closes' : 'Esc to close'}
                </span>
              </div>
              {showTrending && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: '#475569' }}>Trending Searches</span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                    {trendingChips.map((term) => (
                      <span
                        key={term}
                        style={{
                          padding: '3px 9px',
                          borderRadius: '999px',
                          backgroundColor: '#f1f5f9',
                          fontSize: '11.5px',
                          color: '#334155',
                          fontWeight: 500,
                        }}
                      >
                        {term}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {showRecent && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', paddingTop: '4px', borderTop: '1px solid #f1f5f9' }}>
                  <span style={{ fontSize: '11px', fontWeight: 600, color: '#475569' }}>Recent</span>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>Minimalist Watch</span>
                  <span style={{ fontSize: '12px', color: '#64748b' }}>Canvas Tote Bag</span>
                </div>
              )}
            </div>
          )}
        </div>
      );
    }

    const triggerStyle = searchProps.triggerStyle || 'icon';
    const triggerLabel = searchProps.triggerLabel || (searchProps.showLabel ? searchProps.placeholder || 'Search' : '');
    const isTriggerPill = triggerStyle === 'pill';
    const isTriggerBordered = triggerStyle === 'bordered';

    return (
      <div
        id="header-search-element"
        className={`${editableCls} ${isSelected ? styles.elementSelected : isHovered ? styles.elementHovered : ''}`}
        onClick={(event) => handleElementClick(event, searchEl)}
        onMouseEnter={() => handleHoverEnter(searchEl.id)}
        onMouseLeave={handleHoverLeave}
        style={{
          display: 'flex',
          alignItems: 'center',
          minWidth: 0,
          cursor: isEditorInteractive ? 'pointer' : 'default',
        }}
      >
        <button
          type="button"
          className={styles.iconBtn}
          title="Search"
          aria-label="Search"
          style={{
            color: customIconClr === '#64748b' ? textColor : customIconClr,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            padding: isTriggerPill
              ? '5px 12px'
              : isTriggerBordered
              ? '5px 7px'
              : device === 'mobile'
              ? '3px 4px'
              : '4px 5px',
            borderRadius: isTriggerPill ? '999px' : '7px',
            border:
              isTriggerPill || isTriggerBordered
                ? `1px solid ${
                    searchProps.barBorderColor && searchProps.barBorderColor !== 'inherit'
                      ? searchProps.barBorderColor
                      : isHexDark(bgColor)
                      ? 'rgba(255, 255, 255, 0.32)'
                      : 'color-mix(in srgb, var(--theme-text-body, #0f172a) 22%, var(--theme-border-border, #94a3b8))'
                  }`
                : 'none',
            backgroundColor: isTriggerPill
              ? searchProps.barBgColor && searchProps.barBgColor !== 'inherit'
                ? searchProps.barBgColor
                : 'rgba(148, 163, 184, 0.12)'
              : 'transparent',
            fontSize: '12px',
            fontWeight: 500,
          }}
        >
          <RenderedPlatformIcon
            iconType={searchProps.iconType || 'search'}
            customIconUrl={searchProps.customIconUrl}
            size={Number(searchProps.iconSize) || (isTriggerPill ? 15 : 20)}
            color={
              searchProps.iconColor && searchProps.iconColor !== 'inherit'
                ? searchProps.iconColor
                : textColor
            }
          />
          {(isTriggerPill || Boolean(searchProps.showLabel)) && (
            <span style={{ whiteSpace: 'nowrap' }}>{triggerLabel || 'Search'}</span>
          )}
        </button>
      </div>
    );
  };

  const renderCta = () => {
    if (!ctaEl || ctaEl.isVisible === false) return null;
    const isSelected =
      isEditingHeader &&
      store.selectedTarget.type === 'element' &&
      (store.selectedTarget.elementId === ctaEl.id || store.selectedTarget.elementType === 'cta');
    const isHovered = hoveredElementId === ctaEl.id;
    const ctaProps = ctaEl.props || {};
    const isOutline = ctaProps.variant === 'outline';
    return (
      <button
        type="button"
        className={`${isOutline ? 'theme-btn-secondary' : 'theme-btn-primary'} ${editableCls} ${isSelected ? styles.elementSelected : isHovered ? styles.elementHovered : ''}`}
        onClick={(event) => { if (isEditorInteractive) { event.stopPropagation(); handleElementClick(event, ctaEl); } }}
        onMouseEnter={() => handleHoverEnter(ctaEl.id)}
        onMouseLeave={handleHoverLeave}
        style={{
          fontFamily: 'var(--theme-font-button)',
          borderRadius: ctaProps.radius !== undefined ? `${ctaProps.radius}px` : undefined,
          padding: '8px 14px',
          fontSize: ctaProps.fontSize ? `${ctaProps.fontSize}px` : '12px',
          width: 'auto',
          cursor: isEditorInteractive ? 'pointer' : 'default',
          whiteSpace: 'nowrap',
        }}
      >
        {ctaProps.text || ctaProps.label || 'Shop Now'}
      </button>
    );
  };

  // ── Render Logo ──
  const renderLogo = () => {
    if (!logoEl || logoEl.isVisible === false) return null;
    const isElSelected =
      isEditingHeader &&
      store.selectedTarget.type === 'element' &&
      store.selectedTarget.editorType === 'header' &&
      (store.selectedTarget.elementId === logoEl.id || store.selectedTarget.elementType === 'logo');
    const isElHovered = hoveredElementId === logoEl.id;

    const logoProps = logoEl.props || {};
    const logoType = logoProps.logoType || 'both';
    const isTwoLines = Boolean(logoProps.isTwoLines);
    const upperText = logoProps.upperText || logoProps.text || storeName || 'BILLION';
    const lowerText = logoProps.lowerText || 'BIZ COUTURE';
    const logoText = logoProps.text || storeName || 'BillionBiz';

    const logoHeight = logoProps.logoHeight || logoProps.height || 40;
    const logoWidth =
      device === 'mobile'
        ? logoProps.mobileWidth || 110
        : device === 'tablet'
        ? logoProps.tabletWidth || 130
        : logoProps.desktopWidth || 150;
    const imageUrl = logoProps.imageUrl || logoProps.image;

    // Logo shape and frame
    const shape = logoProps.shape || 'none';
    const borderRadius =
      shape === 'circle'
        ? '50%'
        : shape === 'pill'
        ? '9999px'
        : shape === 'rounded'
        ? `${logoProps.borderRadius ?? 8}px`
        : shape === 'square'
        ? '4px'
        : '0px';

    const border =
      logoProps.borderStyle && logoProps.borderStyle !== 'none'
        ? `${logoProps.borderWidth || 1}px ${logoProps.borderStyle} ${logoProps.borderColor || '#cbd5e1'}`
        : 'none';

    const shadow =
      logoProps.shadow === 'soft'
        ? '0 2px 8px rgba(0,0,0,0.06)'
        : logoProps.shadow === 'medium'
        ? '0 4px 14px rgba(0,0,0,0.12)'
        : logoProps.shadow === 'strong'
        ? '0 8px 24px rgba(0,0,0,0.18)'
        : 'none';

    const imagePadding = logoProps.imagePadding ? `${logoProps.imagePadding}px` : '0px';
    const imageBg = logoProps.imageBg || 'transparent';

    // Typography & Colors for Line 1
    const firstLineSize = logoProps.firstLineSize || logoProps.fontSize || 20;
    const firstLineWeight = logoProps.firstLineWeight || logoProps.fontWeight || 800;
    const firstLineColor = logoProps.firstLineColor || logoProps.textColor || logoProps.color || textColor;
    const firstLineSpacing = logoProps.firstLineSpacing || '-0.02em';

    // Typography & Colors for Line 2
    const secondLineSize =
      logoProps.secondLineSize || Math.max(10, Math.round(firstLineSize * 0.58));
    const secondLineWeight = logoProps.secondLineWeight || 600;
    const secondLineColor = logoProps.secondLineColor || logoProps.lowerTextColor || '#64748b';
    const secondLineSpacing = logoProps.secondLineSpacing || '0.08em';

    const logoGap = logoProps.logoGap !== undefined ? `${logoProps.logoGap}px` : '8px';

    return (
      <div
        id="header-logo-element"
        className={`${editableCls} ${
          isElSelected ? styles.elementSelected : isElHovered ? styles.elementHovered : ''
        }`}
        onClick={(e) => handleElementClick(e, logoEl)}
        onMouseEnter={() => handleHoverEnter(logoEl.id)}
        onMouseLeave={handleHoverLeave}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: logoGap,
          cursor: isEditorInteractive ? 'pointer' : 'default',
          flexShrink: 0,
        }}
      >
        {(logoType === 'image' || logoType === 'both') && imageUrl && (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: imagePadding,
              backgroundColor: imageBg,
              borderRadius,
              border,
              boxShadow: shadow,
              overflow: 'hidden',
            }}
          >
            <img
              src={imageUrl}
              alt={logoText}
              style={{
                maxWidth: `${logoWidth}px`,
                maxHeight: `${logoHeight}px`,
                height: `${logoHeight}px`,
                objectFit: logoProps.objectFit || 'contain',
                borderRadius: shape === 'circle' ? '50%' : 'inherit',
                display: 'block',
              }}
            />
          </div>
        )}
        {(logoType === 'text' || logoType === 'both' || !imageUrl) && (
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            {isTwoLines ? (
              <>
                <span
                  style={{
                    fontSize: `${firstLineSize}px`,
                    fontWeight: firstLineWeight,
                    color: firstLineColor,
                    letterSpacing: firstLineSpacing,
                    lineHeight: 1.15,
                    fontFamily: logoProps.fontFamily || 'var(--theme-font-brand, var(--theme-font-heading, inherit))',
                  }}
                >
                  {upperText}
                </span>
                <span
                  style={{
                    fontSize: `${secondLineSize}px`,
                    fontWeight: secondLineWeight,
                    color: secondLineColor,
                    letterSpacing: secondLineSpacing,
                    lineHeight: 1.2,
                    fontFamily: logoProps.fontFamily || 'var(--theme-font-subheading, var(--theme-font-body, inherit))',
                    textTransform: 'uppercase',
                  }}
                >
                  {lowerText}
                </span>
              </>
            ) : (
              <span
                style={{
                  fontSize: `${firstLineSize}px`,
                  fontWeight: firstLineWeight,
                  color: firstLineColor,
                  letterSpacing: firstLineSpacing,
                  lineHeight: 1.15,
                  fontFamily: logoProps.fontFamily || 'var(--theme-font-brand, var(--theme-font-heading, inherit))',
                }}
              >
                {logoText}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  // ── Render Navigation Links ──
  const renderNavigation = (customItems?: any[]) => {
    if (device === 'mobile') return null;
    const isElSelected =
      isEditingHeader &&
      store.selectedTarget.type === 'element' &&
      store.selectedTarget.editorType === 'header' &&
      (store.selectedTarget.elementId === navEl.id ||
       store.selectedTarget.elementType === 'navigation' ||
       store.selectedTarget.elementType === 'primary-nav' ||
       store.selectedTarget.elementType === 'navigation-menu');
    const isElHovered = hoveredElementId === navEl.id;

    const items = customItems || normalizedNavItems;
    const navProps = navEl?.props || {};
    const navFontFamily = navProps.fontFamily || 'var(--theme-nav-font, var(--theme-font-body))';
    const navFontSize: number | string = Number(navProps.fontSize) || row.styling?.fontSize || 'var(--theme-nav-size, 14px)';
    const navFontWeight: number | string = Number(navProps.fontWeight) || row.styling?.fontWeight || 'var(--theme-nav-weight, 600)';
    const navGap = Number(navProps.itemGap) || row.layout?.desktopGap || row.layout?.gap || 22;
    const navColor = navProps.color && navProps.color !== 'inherit' ? navProps.color : textColor;
    const navHoverColor = navProps.hoverColor && navProps.hoverColor !== 'inherit'
      ? navProps.hoverColor
      : 'var(--theme-brand-primary, #2563eb)';
    const navLetterSpacing = navProps.letterSpacing !== undefined ? `${navProps.letterSpacing}px` : 'var(--theme-nav-ls, 0px)';
    const navTextTransform = navProps.textTransform || 'var(--theme-nav-transform, none)';

    return (
      <nav
        id="header-nav-element"
        className={`${editableCls} ${
          isElSelected ? styles.elementSelected : isElHovered ? styles.elementHovered : ''
        }`}
        onClick={(e) => handleElementClick(e, navEl)}
        onMouseEnter={() => handleHoverEnter(navEl.id)}
        onMouseLeave={handleHoverLeave}
        style={{
          display: 'flex',
          alignItems: isSideRail ? 'flex-start' : 'center',
          flexDirection: isSideRail ? 'column' : 'row',
          gap: isSideRail ? '12px' : `${navGap}px`,
          padding: '4px 8px',
          width: isSideRail ? '100%' : 'auto',
          flexShrink: 0,
        }}
      >
        {items.map((item: any) => {
          const hasChildren = item.hasDropdown || item.hasMegaMenu || item.children?.length > 0;
          return (
            <div
              key={item.id || item.label}
              style={{ position: 'relative' }}
              onMouseEnter={() => openOnHover && hasChildren && setActiveDropdown(item.id)}
              onMouseLeave={() => setActiveDropdown(null)}
            >
              <a
                href={item.href || '#'}
                onMouseEnter={(e) => {
                  e.currentTarget.style.color = navHoverColor;
                  e.currentTarget.style.opacity = '1';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.color = navColor;
                  e.currentTarget.style.opacity = '0.92';
                }}
                onClick={(e) => {
                  if (isEditorInteractive) {
                    e.preventDefault();
                    handleElementClick(e, navEl);
                  } else if (hasChildren && interactionMode === 'click') {
                    e.preventDefault();
                    setActiveDropdown(activeDropdown === item.id ? null : item.id);
                  }
                }}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  fontFamily: navFontFamily,
                  fontSize: typeof navFontSize === 'number' ? `${navFontSize}px` : navFontSize,
                  fontWeight: navFontWeight,
                  letterSpacing: navLetterSpacing,
                  textTransform: navTextTransform as any,
                  color: navColor,
                  textDecoration: 'none',
                  padding: '6px 0',
                  opacity: 0.92,
                  transition: 'opacity 0.15s ease, color 0.15s ease',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>{item.label}</span>
                {hasChildren && <ChevronDown size={13} style={{ opacity: 0.6 }} />}
              </a>

              {/* Standard Dropdown Menu */}
              {activeDropdown === item.id && !item.hasMegaMenu && (
                <div className={styles.dropdownMenu}>
                  {(item.children || []).map((sub: NormalizedNavItem) => (
                    <a
                      key={sub.id}
                      href={sub.href || '#'}
                      onClick={(e) => isEditorInteractive && e.preventDefault()}
                      style={{
                        display: 'block',
                        padding: '8px 16px',
                        fontSize: '13px',
                        color: '#334155',
                        textDecoration: 'none',
                        transition: 'background 0.15s ease',
                      }}
                    >
                      {sub.label}
                    </a>
                  ))}
                </div>
              )}

              {/* Mega Menu Dropdown */}
              {activeDropdown === item.id && item.hasMegaMenu && (
                <div className={styles.megaMenuContainer}>
                  <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(4, Math.max(1, item.megaMenu?.columns?.length || 1))}, 1fr)`, gap: '24px' }}>
                    {(item.megaMenu?.columns?.length ? item.megaMenu.columns : [{ title: item.label, items: item.children || [] }]).map((column: any, columnIndex: number) => (
                      <div key={`${item.id}-column-${columnIndex}`}>
                        <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '12px' }}>
                          {column.title || `Collection ${columnIndex + 1}`}
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                          {(column.items || []).map((link: any, linkIndex: number) => (
                            <a
                              key={link.id || `${item.id}-link-${columnIndex}-${linkIndex}`}
                              href={link.href || link.url || '#'}
                              onClick={(e) => isEditorInteractive && e.preventDefault()}
                              style={{ fontSize: '13px', color: '#64748b', textDecoration: 'none' }}
                            >
                              {link.label || link.name || link.title || String(link)}
                            </a>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>
    );
  };

  // ── Render Actions ──
  const renderActions = () => {
    const isActionsSelected =
      isEditingHeader &&
      store.selectedTarget.type === 'element' &&
      actionsEl &&
      (store.selectedTarget.elementId === actionsEl.id ||
       store.selectedTarget.elementType === 'actions' ||
       store.selectedTarget.elementType === 'action-group');
    const isActionsHovered = actionsEl && hoveredElementId === actionsEl.id;

    const responsiveArrangement = row.layout?.responsiveArrangement?.[device as 'desktop' | 'tablet' | 'mobile'];
    const isSearchInActiveSlots = responsiveArrangement
      ? Boolean(
          responsiveArrangement.left?.includes('search') ||
          responsiveArrangement.center?.includes('search') ||
          responsiveArrangement.right?.includes('search')
        )
      : false;
    const isSearchInDisabled = Boolean(responsiveArrangement?.disabled?.includes('search'));
    const isSearchDisabled = responsiveArrangement
      ? (isSearchInDisabled || !isSearchInActiveSlots || !searchEl || searchEl.isVisible === false)
      : (!searchEl || searchEl.isVisible === false);

    const items: ActionItemConfig[] = getDefaultActionItems(actionProps);
    const activeItems = items.filter((it) => it.isEnabled !== false);

    const iconColor =
      actionProps.iconColorMode === 'custom' && actionProps.iconColor
        ? actionProps.iconColor
        : actionProps.iconColor || textColor;
    const iconSize = Number(actionProps.iconSize) || 18;
    const gapSpacing =
      actionProps.spacing !== undefined
        ? `${actionProps.spacing}px`
        : isSideRail
        ? '12px'
        : '14px';

    const cartCount =
      actionProps.cartItemCount !== undefined
        ? actionProps.cartItemCount
        : (cartEl?.props?.itemCount ?? 2);
    const showCartBadge = actionProps.showCartBadge !== false;
    const cartBadgeBg = actionProps.cartBadgeBg || brandPrimary;
    const cartBadgeColor = actionProps.cartBadgeColor || '#ffffff';
    const cartBadgeStyle = actionProps.cartBadgeStyle || 'pill';

    return (
      <div
        id="header-actions-element"
        className={`${editableCls} ${
          isActionsSelected ? styles.elementSelected : isActionsHovered ? styles.elementHovered : ''
        }`}
        onClick={(e) => actionsEl && handleElementClick(e, actionsEl)}
        onMouseEnter={() => actionsEl && handleHoverEnter(actionsEl.id)}
        onMouseLeave={handleHoverLeave}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: gapSpacing,
          flexDirection: isSideRail ? 'column' : 'row',
          padding: '4px 6px',
        }}
      >
        {activeItems.map((item) => {
          if (item.type === 'search' && !isSearchDisabled) {
            return null;
          }
          const isCart = item.type === 'cart';
          const itemIconColor =
            item.colorMode === 'custom' && item.color
              ? item.color
              : iconColor;

          return (
            <button
              key={item.id}
              type="button"
              className={styles.iconBtn}
              title={item.label}
              aria-label={item.label}
              onClick={(e) => {
                if (actionsEl) handleElementClick(e, actionsEl);
              }}
              style={{
                position: 'relative',
                color: itemIconColor,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              {renderActionIcon(item, iconSize, itemIconColor)}

              {isCart && showCartBadge && (
                <span
                  style={{
                    position: 'absolute',
                    top: '-5px',
                    right: '-6px',
                    background: cartBadgeBg,
                    color: cartBadgeColor,
                    fontSize: '10px',
                    fontWeight: 700,
                    borderRadius: cartBadgeStyle === 'dot' ? '50%' : cartBadgeStyle === 'square' ? '2px' : '9999px',
                    padding: cartBadgeStyle === 'dot' ? '3px' : '1px 5px',
                    minWidth: cartBadgeStyle === 'dot' ? '7px' : '16px',
                    height: cartBadgeStyle === 'dot' ? '7px' : 'auto',
                    textAlign: 'center',
                    lineHeight: cartBadgeStyle === 'dot' ? '0' : '1.3',
                  }}
                >
                  {cartBadgeStyle !== 'dot' ? cartCount : ''}
                </span>
              )}
            </button>
          );
        })}
      </div>
    );
  };

  const renderMenuTrigger = () => {
    if (!menuEl && variantId !== 'minimal-hamburger' && device !== 'mobile') return null;
    if (menuEl?.isVisible === false) return null;
    const mProps = menuEl?.props || {};
    const isMenuSelected = menuEl ? isElSelectedById(menuEl) : false;
    const isMenuHovered = menuEl ? hoveredElementId === menuEl.id : false;
    const mColor = mProps.colorMode === 'custom' && mProps.color ? mProps.color : textColor;

    return (
      <button
        type="button"
        className={`${styles.iconBtn} ${editableCls} ${
          isMenuSelected ? styles.elementSelected : isMenuHovered ? styles.elementHovered : ''
        }`}
        onClick={(event) => {
          event.stopPropagation();
          if (isEditorInteractive) {
            setPinnedDrawerOpen(false);
            setMobileDrawerOpen(false);
            if (menuEl) handleElementClick(event, menuEl);
            else handleRowClick(event);
          } else {
            setMobileDrawerOpen((prev) => !prev);
          }
        }}
        onMouseEnter={() => menuEl && handleHoverEnter(menuEl.id)}
        onMouseLeave={handleHoverLeave}
        title={mProps.label || 'Open Menu'}
        aria-label={mProps.label || 'Open Menu'}
        style={{
          color: mColor,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: device === 'mobile' ? '3px 4px' : '4px 5px',
          borderRadius: '7px',
        }}
      >
        <RenderedPlatformIcon
          iconType={mProps.iconType || 'menu'}
          customIconUrl={mProps.customIconUrl}
          size={Number(mProps.iconSize) || 20}
          color={mColor}
        />
        {mProps.showLabel && mProps.label && (
          <span style={{ fontSize: '12px', fontWeight: 600 }}>{mProps.label}</span>
        )}
      </button>
    );
  };

  const isElSelectedById = (el: HeaderElement) =>
    isEditingHeader &&
    store.selectedTarget.type === 'element' &&
    store.selectedTarget.editorType === 'header' &&
    store.selectedTarget.elementId === el.id;

  // ── Individual Icon Block Renderer (replaces monolithic Action Container) ──
  const renderIconBlock = (el: HeaderElement) => {
    if (el.isVisible === false) return null;
    const p = el.props || {};
    const isSel = isElSelectedById(el);
    const isHov = hoveredElementId === el.id;
    const fallbackIcon =
      el.type === 'icon-cart' || el.type === 'cart'
        ? 'shopping-bag'
        : el.type === 'icon-wishlist' || el.type === 'wishlist'
        ? 'heart'
        : el.type === 'icon-account' || el.type === 'account'
        ? 'user'
        : 'sparkles';
    const iconType = p.iconType || fallbackIcon;
    const iconSize = Number(p.iconSize) || 20;
    const iconColor = p.colorMode === 'custom' && p.color ? p.color : textColor;
    const showBadge = Boolean(p.showBadge && (p.badgeCount !== undefined && p.badgeCount !== ''));
    const badgeBg = p.badgeBgColor || brandPrimary;
    const badgeText = p.badgeTextColor || '#ffffff';

    return (
      <button
        key={el.id}
        type="button"
        className={`${styles.iconBtn} ${editableCls} ${
          isSel ? styles.elementSelected : isHov ? styles.elementHovered : ''
        }`}
        title={p.label || el.name}
        aria-label={p.label || el.name}
        onClick={(e) => handleElementClick(e, el)}
        onMouseEnter={() => handleHoverEnter(el.id)}
        onMouseLeave={handleHoverLeave}
        style={{
          position: 'relative',
          color: iconColor,
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          padding: device === 'mobile' ? '3px 4px' : '4px 5px',
          borderRadius: '7px',
          transition: 'transform 0.16s ease, opacity 0.16s ease, background-color 0.16s ease',
        }}
      >
        <RenderedPlatformIcon
          iconType={iconType}
          customIconUrl={p.customIconUrl}
          size={iconSize}
          color={iconColor}
        />
        {p.showLabel && p.label && (
          <span style={{ fontSize: '12px', fontWeight: 600, whiteSpace: 'nowrap' }}>
            {p.label}
          </span>
        )}
        {showBadge && (
          <span
            style={{
              position: 'absolute',
              top: '-2px',
              right: p.showLabel ? '-4px' : '-2px',
              background: badgeBg,
              color: badgeText,
              fontSize: '10px',
              fontWeight: 700,
              borderRadius: '9999px',
              padding: '1px 5px',
              minWidth: '16px',
              textAlign: 'center',
              lineHeight: 1.3,
            }}
          >
            {p.badgeCount}
          </span>
        )}
      </button>
    );
  };

  // ── Generic Block Renderer (supports recursive Group nesting + all block types) ──
  const renderDynamicElement = (el: HeaderElement, opts?: { inMultiBlockSlot?: boolean }): React.ReactNode => {
    if (!el || el.isVisible === false) return null;
    const p = el.props || {};
    const isSel = isElSelectedById(el);
    const isHov = hoveredElementId === el.id;

    switch (el.type) {
      case 'group': {
        return (
          <div
            key={el.id}
            className={`${editableCls} ${
              isSel ? styles.elementSelected : isHov ? styles.elementHovered : ''
            }`}
            onClick={(e) => handleElementClick(e, el)}
            onMouseEnter={() => handleHoverEnter(el.id)}
            onMouseLeave={handleHoverLeave}
            style={{
              display: 'flex',
              flexDirection: p.direction === 'column' ? 'column' : 'row',
              flexWrap: p.wrap ? 'wrap' : 'nowrap',
              alignItems: p.alignItems || 'center',
              justifyContent: p.justifyContent || 'flex-start',
              gap: `${p.gap ?? 12}px`,
              padding: `${p.paddingY ?? 4}px ${p.paddingX ?? 6}px`,
              backgroundColor: p.bgColor && p.bgColor !== 'transparent' ? p.bgColor : 'transparent',
              border: p.borderWidth ? `${p.borderWidth}px solid ${p.borderColor || borderColor}` : 'none',
              borderRadius: `${p.borderRadius ?? 8}px`,
              cursor: isEditorInteractive ? 'pointer' : 'default',
            }}
          >
            {(el.children || []).map((child) => renderDynamicElement(child))}
          </div>
        );
      }
      case 'logo':
        return <React.Fragment key={el.id}>{renderLogo()}</React.Fragment>;
      case 'navigation':
      case 'navigation-menu':
      case 'primary-nav':
        return <React.Fragment key={el.id}>{renderNavigation()}</React.Fragment>;
      case 'search':
        return <React.Fragment key={el.id}>{renderSearch({ inMultiBlockSlot: opts?.inMultiBlockSlot })}</React.Fragment>;
      case 'cta':
        return <React.Fragment key={el.id}>{renderCta()}</React.Fragment>;
      case 'menu':
        return <React.Fragment key={el.id}>{renderMenuTrigger()}</React.Fragment>;
      case 'icon-cart':
      case 'cart':
      case 'icon-account':
      case 'account':
      case 'icon-wishlist':
      case 'wishlist':
      case 'icon-custom':
        return renderIconBlock(el);
      case 'actions':
      case 'action-group':
        return <React.Fragment key={el.id}>{renderActions()}</React.Fragment>;
      case 'text':
      case 'promo-text':
        return (
          <div
            key={el.id}
            className={`${editableCls} ${
              isSel ? styles.elementSelected : isHov ? styles.elementHovered : ''
            }`}
            onClick={(e) => handleElementClick(e, el)}
            onMouseEnter={() => handleHoverEnter(el.id)}
            onMouseLeave={handleHoverLeave}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: `${p.fontSize || 13}px`,
              fontWeight: p.fontWeight || 500,
              color: p.color || textColor,
              padding: '3px 6px',
              cursor: isEditorInteractive ? 'pointer' : 'default',
              whiteSpace: 'nowrap',
            }}
          >
            {p.showIcon && (
              <RenderedPlatformIcon
                iconType={p.iconType || 'sparkles'}
                customIconUrl={p.customIconUrl}
                size={14}
                color={p.color || textColor}
              />
            )}
            <span>{p.text || 'Header Text'}</span>
          </div>
        );
      case 'localization':
        return (
          <div
            key={el.id}
            className={`${editableCls} ${
              isSel ? styles.elementSelected : isHov ? styles.elementHovered : ''
            }`}
            onClick={(e) => handleElementClick(e, el)}
            onMouseEnter={() => handleHoverEnter(el.id)}
            onMouseLeave={handleHoverLeave}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '12px',
              fontWeight: 600,
              color: textColor,
              padding: '4px 8px',
              borderRadius: '6px',
              border: `1px solid ${borderColor}`,
              cursor: isEditorInteractive ? 'pointer' : 'default',
              whiteSpace: 'nowrap',
            }}
          >
            <RenderedPlatformIcon iconType="globe" size={14} color={textColor} />
            <span>{p.defaultLanguage || 'EN'} · {p.defaultCurrency || 'USD'}</span>
          </div>
        );
      case 'social-links':
        return (
          <div
            key={el.id}
            className={`${editableCls} ${
              isSel ? styles.elementSelected : isHov ? styles.elementHovered : ''
            }`}
            onClick={(e) => handleElementClick(e, el)}
            onMouseEnter={() => handleHoverEnter(el.id)}
            onMouseLeave={handleHoverLeave}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: `${p.gap ?? 10}px`,
              padding: '4px 6px',
              cursor: isEditorInteractive ? 'pointer' : 'default',
            }}
          >
            {(p.platforms || ['instagram', 'tiktok']).map((plat: string) => (
              <span key={plat} style={{ fontSize: '11px', fontWeight: 600, color: textColor, textTransform: 'capitalize' }}>
                {plat}
              </span>
            ))}
          </div>
        );
      case 'divider':
        return (
          <div
            key={el.id}
            className={`${editableCls} ${
              isSel ? styles.elementSelected : isHov ? styles.elementHovered : ''
            }`}
            onClick={(e) => handleElementClick(e, el)}
            onMouseEnter={() => handleHoverEnter(el.id)}
            onMouseLeave={handleHoverLeave}
            style={{
              width: `${p.thickness || 1}px`,
              height: `${p.height || 18}px`,
              backgroundColor: p.color || borderColor,
              flexShrink: 0,
            }}
          />
        );
      case 'spacer':
        return (
          <div
            key={el.id}
            className={`${editableCls} ${
              isSel ? styles.elementSelected : isHov ? styles.elementHovered : ''
            }`}
            onClick={(e) => handleElementClick(e, el)}
            style={{
              flex: p.mode === 'flex' ? '1 1 auto' : undefined,
              width: p.mode === 'fixed' ? `${p.widthPx || 24}px` : undefined,
              minWidth: '8px',
              height: '16px',
            }}
          />
        );
      default:
        return null;
    }
  };

  // Determine whether primary navigation links are placed below the main navbar row
  const isNavBelow =
    row.type === 'primary-nav' &&
    device !== 'mobile' &&
    (row.layout?.navPlacement === 'below' || navEl?.props?.placement === 'below');

  // ── Render Dynamic Navbar Layout ──
  const renderNavbarLayout = () => {
    const gapVal = `${row.layout?.[`${device}Gap` as 'desktopGap' | 'tabletGap' | 'mobileGap'] || row.layout?.gap || 16}px`;
    const iconClusterGap = `${device === 'mobile' ? (row.layout?.mobileIconGap ?? 4) : (row.layout?.iconGap ?? 6)}px`;
    const activeContainer =
      device === 'mobile'
        ? (row.layout?.mobileContainer || row.layout?.container || 'full')
        : device === 'tablet'
        ? (row.layout?.tabletContainer || row.layout?.container || 'constrained')
        : (row.layout?.desktopContainer || row.layout?.container || 'constrained');
    const maxWidth =
      activeContainer === 'full' || activeContainer === 'edge-to-edge'
        ? '100%'
        : activeContainer === 'boxed'
        ? '1120px'
        : '1280px';

    // Custom Section renders Custom HTML Snippet cleanly with /editor/design inheritance
    if (row.type === 'custom-section') {
      const codeEl = row.elements.find((e) => e.type === 'custom-html');
      const customHtml =
        codeEl?.props?.html ??
        row.props?.customHtml ??
        '<div style="display:flex;align-items:center;justify-content:center;gap:12px;font-size:12.5px;font-weight:500;"><span><strong>Free Returns</strong> within 30 days</span><span style="opacity:0.35">•</span><span><strong>24/7</strong> Customer Support</span></div>';
      const customCss = codeEl?.props?.css ?? row.props?.customCss ?? '';
      const padY = Number(row.layout?.paddingY ?? 10);
      const padX = Number(row.layout?.paddingX ?? 20);
      const align = (row.layout as any)?.alignment || 'center';
      const minH = Number((row.layout as any)?.minHeight ?? 0);
      const csMaxWidth =
        activeContainer === 'full' || activeContainer === 'edge-to-edge'
          ? '100%'
          : activeContainer === 'boxed'
          ? '1120px'
          : 'var(--theme-max-width, 1280px)';
      return (
        <div
          style={{
            width: '100%',
            maxWidth: csMaxWidth,
            margin: '0 auto',
            padding: `${padY}px ${padX}px`,
            minHeight: minH > 0 ? `${minH}px` : undefined,
            display: 'flex',
            alignItems: 'center',
            justifyContent:
              align === 'left' ? 'flex-start' : align === 'right' ? 'flex-end' : 'center',
            textAlign: align,
            fontFamily: 'var(--theme-font-body)',
            color:
              row.styling?.textColor && row.styling.textColor !== 'inherit'
                ? row.styling.textColor
                : 'var(--theme-text-body)',
            boxSizing: 'border-box',
          }}
        >
          {customCss ? <style dangerouslySetInnerHTML={{ __html: customCss }} /> : null}
          <div
            id={`custom-header-${row.id}`}
            style={{ width: '100%' }}
            dangerouslySetInnerHTML={{ __html: customHtml }}
          />
        </div>
      );
    }

    // Legacy custom-row fallback
    if (row.type === 'custom-row' || row.type === 'header-row') {
      const leftEls = row.elements.filter((e) => (e.zone || 'left') === 'left' && e.isVisible !== false);
      const centerEls = row.elements.filter((e) => e.zone === 'center' && e.isVisible !== false);
      const rightEls = row.elements.filter((e) => e.zone === 'right' && e.isVisible !== false);
      return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: row.layout?.alignment || 'space-between',
            width: '100%',
            maxWidth,
            margin: '0 auto',
            gap: gapVal,
            flexWrap: 'wrap',
          }}
        >
          {leftEls.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: gapVal }}>
              {leftEls.map((el) => renderDynamicElement(el))}
            </div>
          )}
          {centerEls.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: gapVal, margin: '0 auto' }}>
              {centerEls.map((el) => renderDynamicElement(el))}
            </div>
          )}
          {rightEls.length > 0 && (
            <div style={{ display: 'flex', alignItems: 'center', gap: gapVal, marginLeft: 'auto' }}>
              {rightEls.map((el) => renderDynamicElement(el))}
            </div>
          )}
        </div>
      );
    }

    const responsiveArrangement = row.layout?.responsiveArrangement?.[device as 'desktop' | 'tablet' | 'mobile'];
    if (responsiveArrangement) {
      const resolveKeyElements = (key: string, inMultiBlockSlot = false): React.ReactNode => {
        // Direct match by element ID (new block architecture)
        const byId = row.elements.find((e) => e.id === key);
        if (byId) {
          if (isNavBelow && (byId.type === 'navigation' || byId.type === 'navigation-menu' || byId.type === 'primary-nav')) {
            return null;
          }
          return renderDynamicElement(byId, { inMultiBlockSlot });
        }
        // Fallback legacy string keys
        if (key === 'logo') return renderLogo();
        if (key === 'navigation') return isNavBelow ? null : renderNavigation();
        if (key === 'navigation-left') return isNavBelow ? null : renderNavigation(normalizedNavItems.slice(0, Math.ceil(normalizedNavItems.length / 2)));
        if (key === 'navigation-right') return isNavBelow ? null : renderNavigation(normalizedNavItems.slice(Math.ceil(normalizedNavItems.length / 2)));
        if (key === 'search') return renderSearch({ inMultiBlockSlot });
        if (key === 'cta') return renderCta();
        if (key === 'menu') return renderMenuTrigger();
        if (key === 'actions' || key === 'action-group') {
          const individualIcons = row.elements.filter(
            (e) => e.type === 'icon-cart' || e.type === 'icon-account' || e.type === 'icon-wishlist' || e.type === 'icon-custom'
          );
          if (individualIcons.length > 0) {
            return individualIcons.map((ic) => renderDynamicElement(ic));
          }
          return renderActions();
        }
        return null;
      };

      const leftKeys = responsiveArrangement.left || [];
      const centerKeys = (responsiveArrangement.center || []).filter(
        (k) => !(isNavBelow && (k === 'navigation' || k === 'el-nav-links'))
      );
      const rightKeys = responsiveArrangement.right || [];

      const hasLeft = leftKeys.length > 0;
      const hasCenter = centerKeys.length > 0;
      const hasRight = rightKeys.length > 0;

      const isCompactIconKey = (key: string) => {
        if (key === 'menu' || key === 'actions') return true;
        if (key === 'search') {
          return searchEl?.props?.mode !== 'large-inline' && searchEl?.props?.mode !== 'inline';
        }
        const found = row.elements.find((e) => e.id === key);
        if (!found) return false;
        if (found.type === 'search') {
          return found.props?.mode !== 'large-inline' && found.props?.mode !== 'inline';
        }
        return ['icon-cart', 'icon-account', 'icon-wishlist', 'icon-custom', 'menu', 'divider'].includes(found.type);
      };

      const renderSlot = (slot: keyof HeaderSlotArrangement, customJustify?: string, customStyle?: React.CSSProperties) => {
        const keys = slot === 'center' ? centerKeys : (responsiveArrangement[slot] || []);
        if (keys.length === 0) return null;
        const hasMostlyIcons = keys.every(isCompactIconKey);
        const isMulti = keys.length > 1;
        return (
          <div
            key={slot}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: customJustify || (slot === 'left' ? 'flex-start' : slot === 'right' ? 'flex-end' : 'center'),
              gap: hasMostlyIcons ? iconClusterGap : gapVal,
              minWidth: 0,
              flex: slot === 'center' && !customJustify ? 1 : '0 1 auto',
              flexWrap: 'nowrap',
              ...customStyle,
            }}
          >
            {keys.map((componentKey) => (
              <React.Fragment key={componentKey}>{resolveKeyElements(componentKey, isMulti)}</React.Fragment>
            ))}
          </div>
        );
      };

      const isSingleSearchCenter =
        centerKeys.length === 1 &&
        centerKeys.some((k) => {
          if (k === 'search') return true;
          const found = row.elements.find((e) => e.id === k);
          return found?.type === 'search';
        });

      // Case 1: Exactly 2 visible containers have child items
      if (hasLeft && hasRight && !hasCenter) {
        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth, margin: '0 auto', gap: gapVal }}>
            {renderSlot('left', 'flex-start', { flex: '1 1 auto', minWidth: 0 })}
            {renderSlot('right', 'flex-end', { flex: '0 0 auto' })}
          </div>
        );
      }

      if (!hasLeft && hasCenter && hasRight) {
        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth, margin: '0 auto', gap: gapVal }}>
            {renderSlot('center', isSingleSearchCenter ? 'center' : 'flex-start', { flex: '1 1 auto', minWidth: 0, maxWidth: isSingleSearchCenter ? '640px' : undefined, margin: isSingleSearchCenter ? '0 16px' : undefined })}
            {renderSlot('right', 'flex-end', { flex: '0 0 auto' })}
          </div>
        );
      }

      if (hasLeft && hasCenter && !hasRight) {
        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth, margin: '0 auto', gap: gapVal }}>
            {renderSlot('left', 'flex-start', { flex: '0 0 auto' })}
            {renderSlot('center', isSingleSearchCenter ? 'center' : 'flex-end', { flex: '1 1 auto', minWidth: 0, maxWidth: isSingleSearchCenter ? '640px' : undefined, margin: isSingleSearchCenter ? '0 16px' : undefined })}
          </div>
        );
      }

      // Case 2: Only 1 visible container has items
      if (hasLeft && !hasCenter && !hasRight) {
        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', width: '100%', maxWidth, margin: '0 auto', gap: gapVal }}>
            {renderSlot('left', 'flex-start')}
          </div>
        );
      }

      if (!hasLeft && hasCenter && !hasRight) {
        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', maxWidth, margin: '0 auto', gap: gapVal }}>
            {renderSlot('center', 'center')}
          </div>
        );
      }

      if (!hasLeft && !hasCenter && hasRight) {
        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', width: '100%', maxWidth, margin: '0 auto', gap: gapVal }}>
            {renderSlot('right', 'flex-end')}
          </div>
        );
      }

      // Case 3: All 3 visible containers have child items
      // 3A: Single Search in center container -> wide, expansive searchbar
      if (isSingleSearchCenter) {
        return (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth, margin: '0 auto', gap: gapVal }}>
            {renderSlot('left', 'flex-start', { flex: '0 0 auto' })}
            {renderSlot('center', 'center', { flex: '1 1 auto', width: '100%', maxWidth: '640px', margin: '0 16px' })}
            {renderSlot('right', 'flex-end', { flex: '0 0 auto' })}
          </div>
        );
      }

      // 3B: Centered brand masthead or mobile bar -> symmetrical 1fr-auto-1fr grid so logo is dead center
      const centerHasLogo =
        device === 'mobile' ||
        centerKeys.includes('logo') ||
        centerKeys.includes('el-logo') ||
        centerKeys.some((k) => row.elements.find((e) => e.id === k)?.type === 'logo');
      if (centerHasLogo) {
        return (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', width: '100%', maxWidth, margin: '0 auto', gap: device === 'mobile' ? '8px' : '20px' }}>
            {renderSlot('left', 'flex-start', { minWidth: 0 })}
            {renderSlot('center', 'center', { justifySelf: 'center' })}
            {renderSlot('right', 'flex-end', { minWidth: 0 })}
          </div>
        );
      }

      // 3C: Standard balanced navbar (Nav in Center) -> flex: 1 1 auto so navigation never gets squished
      return (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', maxWidth, margin: '0 auto', gap: gapVal }}>
          {renderSlot('left', 'flex-start', { flex: '0 0 auto' })}
          {renderSlot('center', 'center', { flex: '1 1 auto', minWidth: 0 })}
          {renderSlot('right', 'flex-end', { flex: '0 0 auto' })}
        </div>
      );
    }
    const logoPos = row.layout?.logoPosition || 'left';
    const navPos = row.layout?.navPosition || 'center';
    const allNavItems = normalizedNavItems;

    // Minimal Hamburger Variant
    if (variantId === 'minimal-hamburger') {
      return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            maxWidth: row.layout?.container === 'boxed' ? '1024px' : '1240px',
            margin: '0 auto',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
            <button
              type="button"
              className={styles.hamburgerBtn}
              onClick={(e) => {
                e.stopPropagation();
                setMobileDrawerOpen(true);
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '36px',
                height: '36px',
                borderRadius: '6px',
                border: `1px solid ${borderColor}`,
                background: 'transparent',
                color: textColor,
                cursor: 'pointer',
              }}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            {renderLogo()}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {renderActions()}
          </div>
        </div>
      );
    }

    // Split Nav: Logo Center with Nav split evenly left & right
    if (logoPos === 'center' && navPos === 'split') {
      const mid = Math.ceil(allNavItems.length / 2);
      const leftItems = allNavItems.slice(0, mid);
      const rightItems = allNavItems.slice(mid);

      return (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr',
            alignItems: 'center',
            width: '100%',
            maxWidth: row.layout?.container === 'boxed' ? '1024px' : '1240px',
            margin: '0 auto',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '20px' }}>
            {renderNavigation(leftItems)}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {renderLogo()}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '16px' }}>
            {renderNavigation(rightItems)}
            {renderActions()}
          </div>
        </div>
      );
    }

    // Centered Logo: Nav Left, Logo Center, Actions Right
    if (logoPos === 'center') {
      return (
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: '1fr auto 1fr',
            alignItems: 'center',
            width: '100%',
            maxWidth: row.layout?.container === 'boxed' ? '1024px' : '1240px',
            margin: '0 auto',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start', gap: '20px' }}>
            {navPos !== 'right' && renderNavigation()}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {renderLogo()}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '12px' }}>
            {navPos === 'right' && renderNavigation()}
            {renderActions()}
          </div>
        </div>
      );
    }

    // Logo Right: Actions Left, Nav Center, Logo Right
    if (logoPos === 'right') {
      return (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            width: '100%',
            maxWidth: row.layout?.container === 'boxed' ? '1024px' : '1240px',
            margin: '0 auto',
            gap: '16px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {renderActions()}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
            {renderNavigation()}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
            {renderLogo()}
          </div>
        </div>
      );
    }

    // Default: Logo Left, Nav Center / Left, Actions Right
    return (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          width: '100%',
          maxWidth: row.layout?.container === 'boxed' ? '1024px' : '1240px',
          margin: '0 auto',
          gap: '16px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '20px' }}>
          {renderLogo()}
          {navPos === 'left' && renderNavigation()}
        </div>

        {navPos !== 'left' && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>
            {renderNavigation()}
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          {renderActions()}
        </div>
      </div>
    );
  };

  // ── SIDE RAIL DESKTOP LAYOUT ──
  if (isSideRail) {
    return (
      <aside
        id={`header-row-${row.id}`}
        data-header-row-id={row.id}
        data-header-row-type="primary-nav"
          className={`${styles.headerRow} ${row.styling?.customClass || ''} ${globalSettings.customClasses || ''} ${isEditorInteractive ? styles.headerRowEditable : ''} ${
          isRowSelected && isEditingHeader ? styles.headerRowSelected : ''
        } ${rowHovered && !isRowSelected && isEditingHeader ? styles.headerRowHovered : ''}`}
        onClick={handleRowClick}
        onMouseEnter={() => isEditorInteractive && setRowHovered(true)}
        onMouseLeave={() => isEditorInteractive && setRowHovered(false)}
        style={{
          width: '240px',
          minWidth: '240px',
          height: '100vh',
          backgroundColor: bgColor,
          backgroundImage,
          backgroundSize: activeStyling?.bgSize || 'cover',
          backgroundPosition: activeStyling?.bgPosition || 'center',
          opacity: activeStyling?.bgOpacity ?? 1,
          color: textColor,
          borderRight: `1px solid ${borderColor}`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: '28px 20px',
          position: 'sticky',
          top: 0,
          zIndex: 40,
          boxSizing: 'border-box',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {renderLogo()}
          {renderNavigation()}
        </div>
        <div style={{ borderTop: `1px solid ${borderColor}`, paddingTop: '14px', display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '8px' }}>
          {row.elements
            .filter((e) => e.isVisible !== false && !['logo', 'navigation', 'navigation-menu', 'primary-nav', 'menu'].includes(e.type))
            .map((el) => renderDynamicElement(el))}
        </div>
      </aside>
    );
  }

  // ── STANDARD / FLOATING / TRANSPARENT NAVBAR (OR CUSTOM SECTION) ──
  const isCustomRow = row.type === 'custom-section' || row.type === 'custom-row' || row.type === 'header-row';
  const transitionCss =
    globalSettings.transitions === 'none'
      ? 'none'
      : `all ${globalSettings.transitionDuration || 220}ms ${globalSettings.transitionEasing || 'cubic-bezier(0.16, 1, 0.3, 1)'}`;

  return (
    <>
      <div
        style={{
          width: '100%',
          boxSizing: 'border-box',
          // Real top/bottom/side padding inside the sticky wrapper so floating headers NEVER collapse against top: 0
          paddingTop: isEffectivelyFloating ? `${floatingTopOffset}px` : 0,
          paddingBottom: isEffectivelyFloating ? `${Math.round(floatingTopOffset * 0.5)}px` : 0,
          paddingLeft: isEffectivelyFloating ? `${floatingSideInset}px` : 0,
          paddingRight: isEffectivelyFloating ? `${floatingSideInset}px` : 0,
          background: 'transparent',
          position: !isCustomRow && isStickyEnabled ? 'sticky' : 'relative',
          top: 0,
          zIndex: isCustomRow ? 34 : 45,
          transition: transitionCss,
          pointerEvents: 'none',
        }}
      >
        <header
          ref={headerRef}
          id={`header-row-${row.id}`}
          data-header-row-id={row.id}
          data-header-row-type={row.type}
          {...getEffectsOverrideAttrs(row.styling?.effectsOverride)}
          data-header-floating={isEffectivelyFloating ? 'true' : 'false'}
          data-header-shrunk={isShrunk ? 'true' : 'false'}
          className={`${styles.headerRow} ${isEditorInteractive ? styles.headerRowEditable : ''} ${
            isRowSelected && isEditingHeader ? styles.headerRowSelected : ''
          } ${rowHovered && !isRowSelected && isEditingHeader ? styles.headerRowHovered : ''}`}
          onClick={handleRowClick}
          onMouseEnter={() => isEditorInteractive && setRowHovered(true)}
          onMouseLeave={() => isEditorInteractive && setRowHovered(false)}
          style={{
            backgroundColor: effectiveBgColor,
            backgroundImage,
            backgroundSize: activeStyling?.bgSize || 'cover',
            backgroundPosition: activeStyling?.bgPosition || 'center',
            color: effectiveTextColor,
            minHeight: height,
            backdropFilter: effectiveBlur,
            WebkitBackdropFilter: effectiveBlur,
            borderBottom: effectiveBorderBottom,
            borderTop: floatingBorderSide,
            borderLeft: floatingBorderSide,
            borderRight: floatingBorderSide,
            borderRadius: isFloatingRounded ? `${floatingRadius}px` : activeStyling?.radius ? `${activeStyling.radius}px` : 0,
            boxShadow: effectiveBoxShadow,
            maxWidth: isEffectivelyFloating ? floatingOuterMaxWidth : '100%',
            width: '100%',
            margin: '0 auto',
            padding: `0 ${effectiveHorizontalPadding}px`,
            transition: transitionCss,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            pointerEvents: 'auto',
            overflow: 'visible',
          }}
        >
          {headerOverlayOpacity > 0 && (
            <div
              aria-hidden="true"
              style={{
                position: 'absolute',
                inset: 0,
                backgroundColor: activeStyling?.bgOverlayColor || '#0f172a',
                opacity: headerOverlayOpacity,
                borderRadius: isFloatingRounded ? `${floatingRadius}px` : activeStyling?.radius ? `${activeStyling.radius}px` : 0,
                pointerEvents: 'none',
                zIndex: 0,
              }}
            />
          )}
          <div style={{ width: '100%', minHeight: height, display: 'flex', alignItems: 'center', transition: transitionCss, position: 'relative', zIndex: 1, minWidth: 0, overflow: device === 'mobile' ? 'hidden' : 'visible' }}>
            {renderNavbarLayout()}
          </div>

          {/* Dedicated Responsive Mobile Search Row (when mobileBehavior === 'below') */}
          {device === 'mobile' &&
            searchEl &&
            searchEl.isVisible !== false &&
            searchEl.props?.mobileBehavior === 'below' && (
              <div
                style={{
                  width: '100%',
                  paddingTop: `${Number(searchEl.props?.belowPaddingTop ?? 0)}px`,
                  paddingBottom: `${Number(searchEl.props?.belowPaddingBottom ?? 10)}px`,
                  borderTop: searchEl.props?.belowShowDivider ? `1px solid ${borderColor}` : 'none',
                  position: 'relative',
                  zIndex: 1,
                }}
              >
                {renderSearch({ forceBar: true, forceFullWidth: true })}
              </div>
            )}

          {/* Navigation Row Positioned Below Main Navbar Strip */}
          {isNavBelow && navEl?.isVisible !== false && (() => {
            const showBelowDivider = Boolean(navEl?.props?.showBelowDivider);
            const belowDividerWidth = Math.max(1, Math.min(4, Number(navEl?.props?.belowDividerWidth ?? 1)));
            const belowDividerStyle = navEl?.props?.belowDividerStyle || 'solid';
            const belowDividerColor =
              navEl?.props?.belowDividerColor && navEl.props.belowDividerColor !== 'inherit'
                ? navEl.props.belowDividerColor
                : borderColor;
            return (
              <div
                style={{
                  width: '100%',
                  borderTop: showBelowDivider
                    ? `${belowDividerWidth}px ${belowDividerStyle} ${belowDividerColor}`
                    : 'none',
                  padding: isShrunk ? '4px 0' : '8px 0',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent:
                    navEl?.props?.alignment === 'left'
                      ? 'flex-start'
                      : navEl?.props?.alignment === 'right'
                      ? 'flex-end'
                      : 'center',
                  transition: transitionCss,
                }}
              >
                {renderNavigation()}
              </div>
            );
          })()}
        {row.styling?.customCss ? (
          <style id={`header-custom-css-${row.id}`} dangerouslySetInnerHTML={{ __html: row.styling.customCss }} />
        ) : null}
        </header>
      </div>

      {/* ── MOBILE DRAWER / MENUBAR NAVIGATION (BLOCK-BASED CLICKABLE + HOVER DOTTED OUTLINE) ── */}
      {(mobileDrawerOpen || isMenubarTargetSelected || pinnedDrawerOpen) && (() => {
        const mProps = menubarEl?.props || menuEl?.props || {};
        const drawerBg = mProps.drawerBgColor || '#ffffff';
        const drawerText = mProps.drawerTextColor || '#0f172a';
        const drawerLinkColor = mProps.drawerLinkColor || drawerText;
        const drawerBorderColor = mProps.drawerBorderColor || '#e2e8f0';
        const drawerFooterBg = mProps.drawerFooterBg || '#f8fafc';
        const drawerWidthPx = Number(mProps.drawerWidth) || 320;
        const drawerRadius = Number(mProps.drawerBorderRadius) || 0;
        const effectiveMenuMode = mProps.drawerMode || menuType || 'drawer';
        const backdropDim = (mProps.backdropOpacity ?? 55) / 100;
        const backdropBlurPx = mProps.backdropBlur ?? 4;

        const wishlistEl = row.elements.find((e) => e.type === 'icon-wishlist' || e.type === 'wishlist');
        const locEl = row.elements.find((e) => e.type === 'localization');
        const accountEl = row.elements.find((e) => e.type === 'icon-account' || e.type === 'account');
        const socialEl = row.elements.find((e) => e.type === 'social-links');

        // Independent virtual elements for Menubar Drawer blocks (matches ComponentTreePanel & HeaderUnifiedInspector)
        const menubarNavEl: HeaderElement = { id: 'el-menubar-nav', type: 'menubar-nav', name: 'Navigation', isVisible: true, props: mProps };
        const menubarAccountEl: HeaderElement = { id: 'el-menubar-account', type: 'menubar-account', name: 'Account', isVisible: true, props: mProps };
        const menubarWishlistEl: HeaderElement = { id: 'el-menubar-wishlist', type: 'menubar-wishlist', name: 'Wishlist', isVisible: true, props: mProps };
        const menubarCtaEl: HeaderElement = { id: 'el-menubar-cta', type: 'menubar-cta', name: 'Button', isVisible: true, props: mProps };

        const removedDrawerItems: string[] = Array.isArray(mProps.removedDrawerItems) ? mProps.removedDrawerItems : [];
        const drawerShowSearch = mProps.showSearchInDrawer !== false && !removedDrawerItems.includes('el-menubar-search');
        const drawerShowAccount = mProps.showAccountInDrawer !== false && !removedDrawerItems.includes('el-menubar-account');
        const drawerShowWishlist = mProps.showWishlistInDrawer !== false && !removedDrawerItems.includes('el-menubar-wishlist');
        const drawerShowCta = mProps.showCtaInDrawer !== false && !removedDrawerItems.includes('el-menubar-cta');
        const drawerShowNav = mProps.showNavInDrawer !== false && !removedDrawerItems.includes('el-menubar-nav');
        const drawerPad = Number(mProps.drawerPadding ?? 18);
        const drawerGlassBlurPx = Number(mProps.drawerGlassBlur ?? 18);
        const drawerGlassAlpha = Math.max(0.45, Math.min(0.98, Number(mProps.drawerGlassOpacity ?? 78) / 100));
        const drawerShadowCss =
          mProps.drawerShadow === 'none'
            ? 'none'
            : mProps.drawerShadow === 'soft'
            ? '0 10px 28px rgba(15, 23, 42, 0.12)'
            : '0 24px 48px rgba(15, 23, 42, 0.22)';
        const drawerAnimMs = mProps.drawerAnimSpeed === 'fast' ? 160 : mProps.drawerAnimSpeed === 'smooth' ? 380 : 250;
        const drawerDefaultOrder = ['el-menubar-search', 'el-menubar-nav', 'el-menubar-account', 'el-menubar-wishlist', 'el-menubar-cta'];
        const drawerBlockOrder: string[] = Array.isArray(mProps.drawerBlockOrder) && mProps.drawerBlockOrder.length > 0
          ? [...mProps.drawerBlockOrder, ...drawerDefaultOrder.filter((id) => !mProps.drawerBlockOrder.includes(id))]
          : drawerDefaultOrder;
        const blockOrderStyle = (blockId: string): React.CSSProperties => ({
          order: drawerBlockOrder.indexOf(blockId) === -1 ? 99 : drawerBlockOrder.indexOf(blockId),
        });
        const drawerLinkSize = Number(mProps.drawerLinkSize ?? 15);
        const drawerLinkWeight = Number(mProps.drawerLinkWeight ?? 600);
        const drawerLinkGap = Number(mProps.drawerLinkGap ?? 12);
        const drawerShowDividers = Boolean(mProps.drawerShowDividers);
        const drawerDividerColor = mProps.drawerDividerColor || drawerBorderColor;
        const drawerSubLinkColor = mProps.drawerSubLinkColor || '#64748b';
        const drawerShowSubmenus = mProps.drawerShowSubmenus !== false;
        const drawerSubmenuMode: 'expanded' | 'accordion' = mProps.drawerSubmenuMode === 'accordion' ? 'accordion' : 'expanded';
        const drawerNavItems: Array<any> =
          mProps.drawerNavSource === 'custom' && Array.isArray(mProps.drawerCustomLinks)
            ? mProps.drawerCustomLinks.map((c: any, idx: number) => ({
                id: c.id || `drawer-custom-${idx}`,
                label: c.label || 'Menu Item',
                href: c.url || c.href || '#',
                children: [],
                hasMegaMenu: false,
              }))
            : normalizedNavItems;

        const handleDrawerBlockClick = (e: React.MouseEvent, targetEl?: HeaderElement) => {
          e.stopPropagation();
          if (isEditorInteractive) {
            setPinnedDrawerOpen(true);
            if (targetEl) handleElementClick(e, targetEl);
          }
        };

        const blockOutlineStyle = (blockKey: string, el?: HeaderElement): React.CSSProperties => {
          const selected = el ? isElSelectedById(el) : false;
          const hovered = hoveredDrawerBlock === blockKey;
          return {
            borderRadius: '8px',
            transition: 'outline 0.12s ease, background-color 0.12s ease',
            outline: selected
              ? '2px solid #2563eb'
              : hovered && isEditorInteractive
              ? '1.5px dashed #2563eb'
              : '1.5px solid transparent',
            outlineOffset: '2px',
            cursor: isEditorInteractive ? 'pointer' : 'default',
          };
        };

        const portalTarget =
          (typeof document !== 'undefined' && (headerRef.current?.closest('.preview-theme-wrapper') || document.body)) || null;

        const drawerMarkup = (
          <div
            className={styles.mobileDrawerOverlay}
            onClick={() => {
              if (mProps.drawerCloseOnBackdrop !== false) {
                setMobileDrawerOpen(false);
                setPinnedDrawerOpen(false);
              }
            }}
            style={{
              justifyContent: mProps.drawerPosition === 'right' ? 'flex-end' : 'flex-start',
              backgroundColor: `rgba(15, 23, 42, ${backdropDim})`,
              backdropFilter: backdropBlurPx > 0 ? `blur(${backdropBlurPx}px)` : 'none',
              zIndex: 25000,
              transition: `opacity ${drawerAnimMs}ms ease`,
            }}
          >
            <div
              className={styles.mobileDrawerContent}
              onClick={(e) => {
                e.stopPropagation();
                if (isEditorInteractive && menubarEl) {
                  handleElementClick(e, menubarEl);
                }
              }}
              style={{
                backgroundColor:
                  effectiveMenuMode === 'glass'
                    ? `rgba(255, 255, 255, ${drawerGlassAlpha})`
                    : drawerBg,
                color: drawerText,
                backdropFilter: effectiveMenuMode === 'glass' ? `blur(${drawerGlassBlurPx}px) saturate(160%)` : undefined,
                WebkitBackdropFilter: effectiveMenuMode === 'glass' ? `blur(${drawerGlassBlurPx}px) saturate(160%)` : undefined,
                border:
                  effectiveMenuMode === 'floating-card'
                    ? `1px solid ${drawerBorderColor}`
                    : effectiveMenuMode === 'glass'
                    ? '1px solid rgba(255, 255, 255, 0.45)'
                    : undefined,
                boxShadow: drawerShadowCss,
                margin: effectiveMenuMode === 'floating-card' ? '14px' : undefined,
                transition: `transform ${drawerAnimMs}ms cubic-bezier(0.16, 1, 0.3, 1), opacity ${drawerAnimMs}ms ease`,
                borderRadius:
                  effectiveMenuMode === 'full-screen'
                    ? 0
                    : effectiveMenuMode === 'floating-card'
                    ? `${Math.max(12, drawerRadius || 16)}px`
                    : effectiveMenuMode === 'bottom-sheet'
                    ? '18px 18px 0 0'
                    : mProps.drawerPosition === 'right'
                    ? `${drawerRadius}px 0 0 ${drawerRadius}px`
                    : `0 ${drawerRadius}px ${drawerRadius}px 0`,
                ...(effectiveMenuMode === 'full-screen'
                  ? { width: '100%', height: '100%', maxWidth: 'none' }
                  : effectiveMenuMode === 'bottom-sheet'
                  ? { width: '100%', maxWidth: 'none', height: 'auto', maxHeight: '82%', alignSelf: 'flex-end' }
                  : effectiveMenuMode === 'floating-card'
                  ? { width: `${Math.min(drawerWidthPx, 360)}px`, height: 'calc(100% - 28px)' }
                  : { width: `${drawerWidthPx}px` }),
              }}
            >
              {mProps.showDrawerHeader !== false && (
                <div
                  onClick={(e) => handleDrawerBlockClick(e, menubarEl || menuEl)}
                  onMouseEnter={() => isEditorInteractive && setHoveredDrawerBlock('drawer-header')}
                  onMouseLeave={() => isEditorInteractive && setHoveredDrawerBlock(null)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: `14px ${drawerPad}px`,
                    borderBottom: mProps.drawerShowHeaderDivider !== false ? `1px solid ${drawerBorderColor}` : 'none',
                    ...blockOutlineStyle('drawer-header', menubarEl || menuEl),
                  }}
                >
                  <span style={{ fontWeight: 700, fontSize: '15px', color: drawerText }}>
                    {mProps.drawerTitle || logoEl?.props?.text || 'Menu'}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMobileDrawerOpen(false);
                      setPinnedDrawerOpen(false);
                    }}
                    style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: drawerText }}
                  >
                    <X size={20} />
                  </button>
                </div>
              )}

              {/* Reorderable Body Content */}
              <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflowY: 'auto' }}>

              {/* Dedicated Search Bar Block Inside Menubar Drawer (Full Shared Bar Types & Theme Tokens) */}
              {drawerShowSearch && (() => {
                const menubarSearchEl: HeaderElement = {
                  id: 'el-menubar-search',
                  type: 'menubar-search',
                  name: 'Search Bar',
                  isVisible: true,
                  props: mProps,
                };
                const dBarType: 'minimal' | 'underline' | 'action' =
                  mProps.searchStyle === 'underline'
                    ? 'underline'
                    : mProps.searchStyle === 'action' || mProps.searchShowSubmitBtn
                    ? 'action'
                    : 'minimal';
                const isDUnderline = dBarType === 'underline';
                const isDAction = dBarType === 'action';
                const isDMinimal = dBarType === 'minimal';
                const dRadiusSource: 'input' | 'button' | 'pill' | 'custom' =
                  mProps.searchRadiusSource === 'button' ||
                  mProps.searchRadiusSource === 'pill' ||
                  mProps.searchRadiusSource === 'custom'
                    ? mProps.searchRadiusSource
                    : mProps.searchStyle === 'pill'
                    ? 'pill'
                    : 'input';
                const dSearchRadiusCss = isDUnderline
                  ? '0px'
                  : dRadiusSource === 'pill'
                  ? '999px'
                  : dRadiusSource === 'button'
                  ? 'var(--theme-btn-primary-radius, 8px)'
                  : dRadiusSource === 'custom'
                  ? `${Number(mProps.searchRadius ?? 8)}px`
                  : 'var(--theme-input-radius, 8px)';
                const dSearchHeight = Number(mProps.searchHeight) || 40;
                const dIsDark = isHexDark(drawerBg);
                const dSearchBg = isDUnderline
                  ? 'transparent'
                  : mProps.searchBgColor && mProps.searchBgColor !== 'inherit'
                  ? mProps.searchBgColor
                  : dIsDark
                  ? 'rgba(255, 255, 255, 0.10)'
                  : 'color-mix(in srgb, var(--theme-bg-surface, #f8fafc) 88%, var(--theme-text-body, #0f172a) 4%)';
                const dSearchText =
                  mProps.searchTextColor && mProps.searchTextColor !== 'inherit'
                    ? mProps.searchTextColor
                    : dIsDark
                    ? 'rgba(255, 255, 255, 0.72)'
                    : 'color-mix(in srgb, var(--theme-text-body, #334155) 68%, transparent)';
                const dSearchBorder =
                  mProps.searchBorderColor && mProps.searchBorderColor !== 'inherit'
                    ? mProps.searchBorderColor
                    : isDUnderline
                    ? dIsDark
                      ? 'rgba(255, 255, 255, 0.45)'
                      : 'color-mix(in srgb, var(--theme-text-body, #0f172a) 38%, var(--theme-border-border, #94a3b8))'
                    : dIsDark
                    ? 'rgba(255, 255, 255, 0.28)'
                    : 'color-mix(in srgb, var(--theme-text-body, #0f172a) 22%, var(--theme-border-border, #94a3b8))';
                const dSearchIconColor =
                  mProps.searchIconColor && mProps.searchIconColor !== 'inherit'
                    ? mProps.searchIconColor
                    : 'var(--theme-text-muted, #64748b)';
                const dIconBg =
                  isDMinimal && mProps.searchIconBgColor && mProps.searchIconBgColor !== 'inherit'
                    ? mProps.searchIconBgColor
                    : 'transparent';
                const dHasIconBg = isDMinimal && dIconBg !== 'transparent';
                const dIconRight = isDMinimal && mProps.searchIconPosition === 'right';
                const dSubmitBg =
                  mProps.searchButtonBgColor && mProps.searchButtonBgColor !== 'inherit'
                    ? mProps.searchButtonBgColor
                    : 'var(--theme-btn-primary-bg, var(--theme-brand-primary, #0f172a))';
                const dSubmitText =
                  mProps.searchButtonTextColor && mProps.searchButtonTextColor !== 'inherit'
                    ? mProps.searchButtonTextColor
                    : 'var(--theme-btn-primary-text, #ffffff)';
                const dIconNode = (
                  <div
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                      ...(dHasIconBg
                        ? {
                            backgroundColor: dIconBg,
                            width: `${Math.max(26, dSearchHeight - 8)}px`,
                            height: `${Math.max(26, dSearchHeight - 8)}px`,
                            borderRadius: dRadiusSource === 'pill' ? '999px' : `max(0px, calc(${dSearchRadiusCss} - 2px))`,
                          }
                        : {}),
                    }}
                  >
                    <RenderedPlatformIcon
                      iconType={mProps.searchIconType || 'search'}
                      customIconUrl={mProps.searchCustomIconUrl}
                      size={Number(mProps.searchIconSize) || 16}
                      color={dSearchIconColor}
                    />
                  </div>
                );

                return (
                  <div style={{ padding: `12px ${drawerPad}px 4px`, ...blockOrderStyle('el-menubar-search') }}>
                    <div
                      onClick={(e) => handleDrawerBlockClick(e, menubarSearchEl)}
                      onMouseEnter={() => isEditorInteractive && setHoveredDrawerBlock('drawer-search')}
                      onMouseLeave={() => isEditorInteractive && setHoveredDrawerBlock(null)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        minHeight: `${dSearchHeight}px`,
                        padding: isDUnderline
                          ? '4px 2px'
                          : isDAction
                          ? '0 4px 0 12px'
                          : dHasIconBg
                          ? dIconRight ? '0 4px 0 12px' : '0 12px 0 4px'
                          : '0 12px',
                        border: isDUnderline ? 'none' : `${Number(mProps.searchBorderWidth ?? 1.5)}px solid ${dSearchBorder}`,
                        borderBottom: `${Number(mProps.searchBorderWidth ?? 1.5)}px solid ${dSearchBorder}`,
                        backgroundColor: dSearchBg,
                        fontSize: `${Number(mProps.searchFontSize ?? 13)}px`,
                        color: dSearchText,
                        overflow: 'hidden',
                        boxSizing: 'border-box',
                        ...blockOutlineStyle('drawer-search', menubarSearchEl),
                        borderRadius: dSearchRadiusCss,
                      }}
                    >
                      {!dIconRight && dIconNode}
                      <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {mProps.searchPlaceholder || 'Search products...'}
                      </span>
                      {dIconRight && dIconNode}
                      {isDAction && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '0 12px',
                            height: `${Math.max(26, dSearchHeight - 8)}px`,
                            backgroundColor: dSubmitBg,
                            color: dSubmitText,
                            fontSize: '11.5px',
                            fontWeight: 600,
                            borderRadius: dRadiusSource === 'pill' ? '999px' : `max(0px, calc(${dSearchRadiusCss} - 2px))`,
                            flexShrink: 0,
                          }}
                        >
                          {mProps.searchSubmitLabel || 'Search'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })()}

              {/* Independent Drawer Navigation Block Inside Menubar */}
              {drawerShowNav && (
                <div style={{ padding: `10px ${drawerPad}px`, ...blockOrderStyle('el-menubar-nav') }}>
                  <div
                    onClick={(e) => handleDrawerBlockClick(e, menubarNavEl)}
                    onMouseEnter={() => isEditorInteractive && setHoveredDrawerBlock('drawer-nav')}
                    onMouseLeave={() => isEditorInteractive && setHoveredDrawerBlock(null)}
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      gap: `${drawerLinkGap}px`,
                      padding: '6px',
                      ...blockOutlineStyle('drawer-nav', menubarNavEl),
                    }}
                  >
                    {drawerNavItems.map((item) => {
                      const hasNested = Boolean(
                        drawerShowSubmenus && (item.children?.length || (item.hasMegaMenu && item.megaMenu?.columns?.length))
                      );
                      const isExpanded =
                        drawerSubmenuMode === 'expanded' || Boolean(expandedDrawerItems[item.id]);

                      return (
                        <div
                          key={item.id}
                          style={{
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '6px',
                            borderBottom: drawerShowDividers ? `1px solid ${drawerDividerColor}` : 'none',
                            paddingBottom: drawerShowDividers ? `${Math.max(6, Math.round(drawerLinkGap * 0.7))}px` : '0px',
                          }}
                        >
                          <a
                            href={item.href}
                            onClick={(e) => {
                              if (isEditorInteractive) {
                                e.preventDefault();
                                handleDrawerBlockClick(e, menubarNavEl);
                                if (hasNested && drawerSubmenuMode === 'accordion') {
                                  setExpandedDrawerItems((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                                }
                              } else if (hasNested && drawerSubmenuMode === 'accordion') {
                                e.preventDefault();
                                setExpandedDrawerItems((prev) => ({ ...prev, [item.id]: !prev[item.id] }));
                              } else {
                                setMobileDrawerOpen(false);
                              }
                            }}
                            style={{
                              fontFamily: 'var(--theme-nav-font, var(--theme-font-body))',
                              fontSize: `${drawerLinkSize}px`,
                              fontWeight: drawerLinkWeight,
                              color: drawerLinkColor,
                              textDecoration: 'none',
                              padding: '3px 0',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                            }}
                          >
                            <span>{item.label}</span>
                            {hasNested ? (
                              <ChevronDown
                                size={14}
                                style={{
                                  opacity: 0.6,
                                  transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                                  transition: 'transform 0.16s ease',
                                }}
                              />
                            ) : null}
                          </a>

                          {hasNested && isExpanded && item.children?.map((child: any) => (
                            <a
                              key={child.id}
                              href={child.href}
                              onClick={(e) => {
                                if (isEditorInteractive) {
                                  e.preventDefault();
                                  handleDrawerBlockClick(e, menubarNavEl);
                                } else {
                                  setMobileDrawerOpen(false);
                                }
                              }}
                              style={{ fontSize: `${Math.max(12, drawerLinkSize - 2)}px`, color: drawerSubLinkColor, textDecoration: 'none', paddingLeft: '12px' }}
                            >
                              {child.label}
                            </a>
                          ))}

                          {hasNested && isExpanded && item.hasMegaMenu && item.megaMenu?.columns?.map((col: any, idx: number) => (
                            <div key={idx} style={{ paddingLeft: '12px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                              {col.title && <span style={{ fontSize: '11px', fontWeight: 700, color: drawerLinkColor, opacity: 0.78 }}>{col.title}</span>}
                              {(col.items || []).map((link: any, lIdx: number) => (
                                <a
                                  key={lIdx}
                                  href={link.url || link.href || '#'}
                                  onClick={(e) => {
                                    if (isEditorInteractive) {
                                      e.preventDefault();
                                      handleDrawerBlockClick(e, menubarNavEl);
                                    } else {
                                      setMobileDrawerOpen(false);
                                    }
                                  }}
                                  style={{ fontSize: `${Math.max(12, drawerLinkSize - 2.5)}px`, color: drawerSubLinkColor, textDecoration: 'none', paddingLeft: '8px' }}
                                >
                                  {link.label}
                                </a>
                              ))}
                            </div>
                          ))}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Reorderable Account, Wishlist, and Action Button Blocks */}
              {drawerShowAccount && (
                <div style={{ padding: `6px ${drawerPad}px`, ...blockOrderStyle('el-menubar-account') }}>
                  <a
                    href={mProps.drawerAccountUrl || '/account'}
                    onClick={(e) => {
                      if (isEditorInteractive) {
                        e.preventDefault();
                        handleDrawerBlockClick(e, menubarAccountEl);
                      } else if (mProps.drawerAutoCloseOnLink !== false) {
                        setMobileDrawerOpen(false);
                      }
                    }}
                    onMouseEnter={() => isEditorInteractive && setHoveredDrawerBlock('drawer-account')}
                    onMouseLeave={() => isEditorInteractive && setHoveredDrawerBlock(null)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 10px',
                      fontSize: '13px',
                      fontWeight: 600,
                      color: drawerText,
                      textDecoration: 'none',
                      backgroundColor: drawerFooterBg,
                      borderRadius: '8px',
                      ...blockOutlineStyle('drawer-account', menubarAccountEl),
                    }}
                  >
                    <RenderedPlatformIcon
                      iconType={accountEl?.props?.iconType || 'user'}
                      customIconUrl={accountEl?.props?.customIconUrl}
                      size={15}
                      color={drawerText}
                    />
                    <span>{mProps.drawerAccountLabel || accountEl?.props?.label || 'Account'}</span>
                  </a>
                </div>
              )}

              {drawerShowWishlist && (
                <div style={{ padding: `6px ${drawerPad}px`, ...blockOrderStyle('el-menubar-wishlist') }}>
                  <a
                    href={mProps.drawerWishlistUrl || '/wishlist'}
                    onClick={(e) => {
                      if (isEditorInteractive) {
                        e.preventDefault();
                        handleDrawerBlockClick(e, menubarWishlistEl);
                      } else if (mProps.drawerAutoCloseOnLink !== false) {
                        setMobileDrawerOpen(false);
                      }
                    }}
                    onMouseEnter={() => isEditorInteractive && setHoveredDrawerBlock('drawer-wishlist')}
                    onMouseLeave={() => isEditorInteractive && setHoveredDrawerBlock(null)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '8px 10px',
                      fontSize: '13px',
                      fontWeight: 600,
                      color: drawerText,
                      textDecoration: 'none',
                      backgroundColor: drawerFooterBg,
                      borderRadius: '8px',
                      ...blockOutlineStyle('drawer-wishlist', menubarWishlistEl),
                    }}
                  >
                    <RenderedPlatformIcon
                      iconType={wishlistEl?.props?.iconType || 'heart'}
                      customIconUrl={wishlistEl?.props?.customIconUrl}
                      size={15}
                      color={drawerText}
                    />
                    <span>{mProps.drawerWishlistLabel || wishlistEl?.props?.label || 'Saved Wishlist'}</span>
                  </a>
                </div>
              )}

              {drawerShowCta && (
                <div style={{ padding: `8px ${drawerPad}px 10px`, ...blockOrderStyle('el-menubar-cta') }}>
                  <a
                    href={mProps.drawerCtaLink || mProps.drawerCtaUrl || ctaEl?.props?.url || '/shop'}
                    onClick={(e) => {
                      if (isEditorInteractive) {
                        e.preventDefault();
                        handleDrawerBlockClick(e, menubarCtaEl);
                      } else if (mProps.drawerAutoCloseOnLink !== false) {
                        setMobileDrawerOpen(false);
                      }
                    }}
                    onMouseEnter={() => isEditorInteractive && setHoveredDrawerBlock('drawer-cta')}
                    onMouseLeave={() => isEditorInteractive && setHoveredDrawerBlock(null)}
                    className={mProps.drawerCtaVariant === 'outline' ? 'theme-btn-secondary' : 'theme-btn-primary'}
                    style={{
                      display: 'block',
                      width: '100%',
                      textAlign: 'center',
                      padding: '10px 14px',
                      fontFamily: 'var(--theme-font-button)',
                      fontSize: '13px',
                      fontWeight: 700,
                      textDecoration: 'none',
                      boxSizing: 'border-box',
                      ...blockOutlineStyle('drawer-cta', menubarCtaEl),
                      borderRadius: mProps.drawerCtaRadius !== undefined ? `${Number(mProps.drawerCtaRadius)}px` : 'var(--theme-btn-primary-radius, 8px)',
                    }}
                  >
                    {mProps.drawerCtaText || ctaEl?.props?.text || 'Shop All'}
                  </a>
                </div>
              )}

              {/* Footer Extras (Localization & Social) */}
              {(mProps.showLocalizationInDrawer || mProps.showSocialInDrawer) && (
                <div style={{ padding: `12px ${drawerPad}px`, borderTop: `1px solid ${drawerBorderColor}`, display: 'flex', flexDirection: 'column', gap: '6px', backgroundColor: drawerFooterBg, marginTop: 'auto', order: 999 }}>
                  {mProps.showLocalizationInDrawer && (
                    <div
                      onClick={(e) => handleDrawerBlockClick(e, locEl || menubarEl)}
                      onMouseEnter={() => isEditorInteractive && setHoveredDrawerBlock('drawer-localization')}
                      onMouseLeave={() => isEditorInteractive && setHoveredDrawerBlock(null)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '6px 8px',
                        fontSize: '12px',
                        color: '#475569',
                        ...blockOutlineStyle('drawer-localization', locEl || menubarEl),
                      }}
                    >
                      <RenderedPlatformIcon iconType="globe" size={14} color="#475569" />
                      <span>{locEl?.props?.defaultLanguage || 'English'} · {locEl?.props?.defaultCurrency || 'USD ($)'}</span>
                    </div>
                  )}

                  {mProps.showSocialInDrawer && socialEl && (
                    <div
                      onClick={(e) => handleDrawerBlockClick(e, socialEl)}
                      onMouseEnter={() => isEditorInteractive && setHoveredDrawerBlock('drawer-social')}
                      onMouseLeave={() => isEditorInteractive && setHoveredDrawerBlock(null)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '6px 8px',
                        fontSize: '11.5px',
                        fontWeight: 600,
                        color: '#475569',
                        ...blockOutlineStyle('drawer-social', socialEl),
                      }}
                    >
                      {(socialEl.props?.platforms || ['instagram', 'tiktok']).map((plat: string) => (
                        <span key={plat} style={{ textTransform: 'capitalize' }}>{plat}</span>
                      ))}
                    </div>
                  )}
                </div>
              )}
              </div>
            </div>
          </div>
        );

        return portalTarget ? createPortal(drawerMarkup, portalTarget) : drawerMarkup;
      })()}

      {/* ── TRANSIENT SEARCH BEHAVIOR PREVIEW (drawer / overlay / page / icon-dropdown) ── */}
      {transientSearchPreview && (() => {
        const sProps = searchEl?.props || {};
        const showTrending = sProps.showTrending !== false;
        const showRecent = Boolean(sProps.showRecent);
        const showPrices = sProps.showPrices !== false;
        const showVendor = Boolean(sProps.showVendor);
        const maxResults = Math.max(4, Math.min(8, Number(sProps.maxResults) || 4));
        const activeScopes: string[] = Array.isArray(sProps.searchScopes) && sProps.searchScopes.length > 0
          ? sProps.searchScopes
          : ['products', 'collections', 'journal'];
        const placeholderText = sProps.placeholder || 'Search products...';
        const customTrending = String(sProps.trendingKeywords || 'New Arrivals, Bestsellers, Seasonal Sale')
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean);
        const isIconSearch =
          device === 'mobile'
            ? (sProps.mobileBehavior || 'icon') === 'icon'
            : sProps.mode !== 'large-inline' && sProps.mode !== 'inline' && sProps.mode !== 'minimal';
        // Determine whether inline dropdown under the search bar is already showing
        const skipInlineOverlay = transientSearchPreview === 'dropdown' && !isIconSearch;

        const target =
          (typeof document !== 'undefined' && (headerRef.current?.closest('.preview-theme-wrapper') || document.body)) || null;

        const dismiss = () => {
          setTransientSearchPreview(null);
          if (searchPreviewTimerRef.current) {
            window.clearTimeout(searchPreviewTimerRef.current);
            searchPreviewTimerRef.current = null;
          }
        };

        const sampleChips = customTrending.length > 0 ? customTrending : ['New Arrivals', 'Bestsellers', 'Seasonal Sale'];
        const modeLabel =
          transientSearchPreview === 'drawer'
            ? 'Search Drawer'
            : transientSearchPreview === 'overlay'
            ? 'Full Overlay'
            : transientSearchPreview === 'page'
            ? 'Search Page'
            : 'Live Dropdown';

        const bottomToast = (
          <div
            key={`search-toast-${searchPreviewNonce}`}
            onClick={(e) => {
              e.stopPropagation();
              dismiss();
            }}
            style={{
              position: 'fixed',
              bottom: '20px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 99999,
              minWidth: '250px',
              maxWidth: '90vw',
              backgroundColor: '#0f172a',
              color: '#ffffff',
              borderRadius: '10px',
              boxShadow: '0 14px 32px rgba(15, 23, 42, 0.28)',
              overflow: 'hidden',
              cursor: 'pointer',
            }}
          >
            <style>{`@keyframes bbSearchPreviewShrink { from { width: 100%; } to { width: 0%; } }`}</style>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
                padding: '10px 14px',
                fontSize: '12px',
                fontWeight: 500,
              }}
            >
              <span>
                <strong>{modeLabel}</strong> preview · hides in 3s
              </span>
              <span style={{ fontSize: '10.5px', color: '#94a3b8', fontWeight: 600 }}>Dismiss</span>
            </div>
            <div style={{ width: '100%', height: '3px', backgroundColor: 'rgba(255,255,255,0.12)' }}>
              <div
                style={{
                  height: '100%',
                  backgroundColor: '#3b82f6',
                  animation: 'bbSearchPreviewShrink 2.8s linear forwards',
                }}
              />
            </div>
          </div>
        );

        let previewNode: React.ReactNode = null;
        if (skipInlineOverlay) {
          previewNode = null;
        } else if (transientSearchPreview === 'drawer') {
          previewNode = (
            <div
              onClick={dismiss}
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(15, 23, 42, 0.28)',
                zIndex: 99990,
                display: 'flex',
                justifyContent: 'flex-end',
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: device === 'mobile' ? '88%' : '360px',
                  maxWidth: '100%',
                  height: '100%',
                  backgroundColor: '#ffffff',
                  boxShadow: '-12px 0 36px rgba(15, 23, 42, 0.18)',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '16px',
                  boxSizing: 'border-box',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>Search Drawer Preview</span>
                  <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#2563eb', backgroundColor: '#eff6ff', padding: '2px 8px', borderRadius: '999px' }}>
                    Preview
                  </span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    height: '42px',
                    padding: '0 12px',
                    borderRadius: 'var(--theme-input-radius, 8px)',
                    border: '1.5px solid #94a3b8',
                    backgroundColor: '#f8fafc',
                    color: '#64748b',
                    fontSize: '13px',
                  }}
                >
                  <RenderedPlatformIcon iconType={sProps.iconType || 'search'} size={16} color="#64748b" />
                  <span>{placeholderText}</span>
                </div>
                {showTrending && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Trending</span>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                      {sampleChips.map((term) => (
                        <span key={term} style={{ padding: '5px 11px', borderRadius: '999px', backgroundColor: '#f1f5f9', fontSize: '12px', color: '#334155', fontWeight: 500 }}>
                          {term}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
                {showRecent && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', paddingTop: '8px', borderTop: '1px solid #f1f5f9' }}>
                    <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Recent</span>
                    <span style={{ fontSize: '12.5px', color: '#475569' }}>Minimalist Watch</span>
                    <span style={{ fontSize: '12.5px', color: '#475569' }}>Canvas Tote Bag</span>
                  </div>
                )}
              </div>
            </div>
          );
        } else if (transientSearchPreview === 'overlay') {
          previewNode = (
            <div
              onClick={dismiss}
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: 'rgba(15, 23, 42, 0.36)',
                zIndex: 99990,
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  width: '100%',
                  backgroundColor: '#ffffff',
                  boxShadow: '0 20px 44px rgba(15, 23, 42, 0.2)',
                  padding: device === 'mobile' ? '18px 16px' : '24px 32px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  gap: '14px',
                  boxSizing: 'border-box',
                }}
              >
                <div style={{ width: '100%', maxWidth: '640px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Full Overlay Search Preview
                  </span>
                  <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#64748b', backgroundColor: '#f1f5f9', padding: '2px 8px', borderRadius: '999px' }}>
                    Preview
                  </span>
                </div>
                <div
                  style={{
                    width: '100%',
                    maxWidth: '640px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '10px',
                    height: '48px',
                    padding: '0 16px',
                    borderRadius: 'var(--theme-input-radius, 10px)',
                    border: '1.5px solid #2563eb',
                    backgroundColor: '#f8fafc',
                    color: '#475569',
                    fontSize: '14px',
                    boxShadow: '0 0 0 3px rgba(37, 99, 235, 0.12)',
                    boxSizing: 'border-box',
                  }}
                >
                  <RenderedPlatformIcon iconType={sProps.iconType || 'search'} size={18} color="#2563eb" />
                  <span>{placeholderText}</span>
                </div>
                {showTrending && (
                  <div style={{ width: '100%', maxWidth: '640px', display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px' }}>
                    <span style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 600, marginRight: '4px' }}>Trending:</span>
                    {sampleChips.map((term) => (
                      <span key={term} style={{ padding: '4px 10px', borderRadius: '999px', backgroundColor: '#f1f5f9', fontSize: '11.5px', color: '#334155', fontWeight: 500 }}>
                        {term}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        } else if (transientSearchPreview === 'page') {
          const allSampleProducts = [
            { title: 'Minimalist Leather Tote', vendor: 'Atelier Studio', price: '$89.00', tag: 'Bestseller' },
            { title: 'Essential Cotton Tee', vendor: 'North Basics', price: '$32.00', tag: 'New' },
            { title: 'Ceramic Pour-Over Set', vendor: 'Kiln Goods', price: '$54.00', tag: 'Popular' },
            { title: 'Everyday Canvas Cap', vendor: 'Field Wear', price: '$26.00', tag: 'Sale' },
            { title: 'Matte Insulated Tumbler', vendor: 'Nomad Craft', price: '$38.00', tag: 'New' },
            { title: 'Woven Linen Throw', vendor: 'Calm Home', price: '$72.00', tag: 'Popular' },
            { title: 'Brushed Steel Watch', vendor: 'Meridian', price: '$149.00', tag: 'Limited' },
            { title: 'Organic Cotton Hoodie', vendor: 'North Basics', price: '$68.00', tag: 'Bestseller' },
          ];
          const sampleProducts = allSampleProducts.slice(0, maxResults);
          const scopeTabLabels: Record<string, string> = {
            products: `Products (${sampleProducts.length})`,
            collections: 'Collections (3)',
            pages: 'Pages (2)',
            journal: 'Journal (1)',
          };
          const scopeTabs = [
            `All (${sampleProducts.length + (activeScopes.includes('collections') ? 3 : 0) + (activeScopes.includes('pages') ? 2 : 0) + (activeScopes.includes('journal') ? 1 : 0)})`,
            ...activeScopes.filter((k) => scopeTabLabels[k]).map((k) => scopeTabLabels[k]),
          ];
          previewNode = (
            <div
              onClick={dismiss}
              style={{
                position: 'fixed',
                inset: 0,
                backgroundColor: '#ffffff',
                zIndex: 99990,
                display: 'flex',
                flexDirection: 'column',
                overflowY: 'auto',
                boxSizing: 'border-box',
              }}
            >
              {/* Full-width mock browser address bar */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '10px 18px', backgroundColor: '#f8fafc', borderBottom: '1px solid #e2e8f0', flexShrink: 0 }}>
                <div style={{ display: 'flex', gap: '6px' }}>
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#cbd5e1' }} />
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#cbd5e1' }} />
                  <span style={{ width: '10px', height: '10px', borderRadius: '50%', backgroundColor: '#cbd5e1' }} />
                </div>
                <div style={{ flex: 1, maxWidth: '520px', padding: '5px 12px', borderRadius: '7px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', fontSize: '12px', fontFamily: 'ui-monospace, monospace', color: '#475569' }}>
                  yourstore.com/search?q=minimal
                </div>
                <span style={{ marginLeft: 'auto', fontSize: '10.5px', fontWeight: 600, color: '#2563eb', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '3px 9px', borderRadius: '999px' }}>
                  Search Page Preview
                </span>
              </div>

              {/* Full-page Search Results body */}
              <div
                onClick={(e) => e.stopPropagation()}
                style={{
                  flex: 1,
                  width: '100%',
                  maxWidth: '1200px',
                  margin: '0 auto',
                  padding: device === 'mobile' ? '22px 16px 96px' : '40px 32px 104px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: device === 'mobile' ? '20px' : '28px',
                  boxSizing: 'border-box',
                }}
              >
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'center' }}>
                  <h3 style={{ margin: 0, fontSize: device === 'mobile' ? '22px' : '28px', fontWeight: 700, color: '#0f172a', fontFamily: 'var(--theme-font-heading)' }}>
                    Search Results
                  </h3>
                  <div style={{ width: '100%', maxWidth: '560px', display: 'flex', alignItems: 'center', gap: '10px', height: '46px', padding: '0 14px', borderRadius: 'var(--theme-input-radius, 8px)', border: '1.5px solid #94a3b8', backgroundColor: '#f8fafc', color: '#334155', fontSize: '14px', boxSizing: 'border-box' }}>
                    <RenderedPlatformIcon iconType={sProps.iconType || 'search'} size={17} color="#64748b" />
                    <span style={{ flex: 1 }}>minimal</span>
                    <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>12 results</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' }}>
                    {scopeTabs.map((tab, i) => (
                      <span
                        key={tab}
                        style={{
                          padding: '6px 13px',
                          borderRadius: '999px',
                          fontSize: '12px',
                          fontWeight: 600,
                          backgroundColor: i === 0 ? '#eff6ff' : '#f1f5f9',
                          color: i === 0 ? '#1d4ed8' : '#475569',
                          border: i === 0 ? '1px solid #bfdbfe' : '1px solid transparent',
                        }}
                      >
                        {tab}
                      </span>
                    ))}
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: device === 'mobile' ? 'repeat(2, 1fr)' : 'repeat(4, 1fr)', gap: device === 'mobile' ? '12px' : '18px' }}>
                  {sampleProducts.map((item) => (
                    <div key={item.title} style={{ border: '1px solid #e2e8f0', borderRadius: '12px', overflow: 'hidden', backgroundColor: '#ffffff' }}>
                      <div style={{ height: device === 'mobile' ? '120px' : '190px', background: 'linear-gradient(135deg, #f1f5f9 0%, #e2e8f0 100%)', position: 'relative' }}>
                        <span style={{ position: 'absolute', top: '10px', left: '10px', padding: '3px 8px', borderRadius: '5px', fontSize: '10px', fontWeight: 700, backgroundColor: '#ffffff', color: '#334155', boxShadow: '0 2px 6px rgba(15,23,42,0.06)' }}>
                          {item.tag}
                        </span>
                      </div>
                      <div style={{ padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
                        {showVendor && (
                          <span style={{ fontSize: '10px', fontWeight: 600, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            {item.vendor}
                          </span>
                        )}
                        <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {item.title}
                        </span>
                        {showPrices && (
                          <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#2563eb' }}>{item.price}</span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        } else if (transientSearchPreview === 'dropdown') {
          previewNode = (
            <div
              onClick={dismiss}
              style={{
                position: 'fixed',
                top: '72px',
                right: device === 'mobile' ? '12px' : '24px',
                width: device === 'mobile' ? 'calc(100% - 24px)' : '320px',
                zIndex: 99990,
                backgroundColor: '#ffffff',
                border: '1px solid var(--theme-border-border, #e2e8f0)',
                borderRadius: '12px',
                boxShadow: '0 16px 36px rgba(15, 23, 42, 0.18)',
                padding: '14px',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                boxSizing: 'border-box',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  Inline Dropdown Preview
                </span>
                <span style={{ fontSize: '10.5px', color: '#94a3b8' }}>Preview</span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', height: '38px', padding: '0 10px', borderRadius: '8px', border: '1px solid #cbd5e1', backgroundColor: '#f8fafc', fontSize: '12.5px', color: '#64748b' }}>
                <RenderedPlatformIcon iconType={sProps.iconType || 'search'} size={15} color="#64748b" />
                <span>{placeholderText}</span>
              </div>
              {showTrending && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                  {sampleChips.map((term) => (
                    <span key={term} style={{ padding: '3px 9px', borderRadius: '999px', backgroundColor: '#f1f5f9', fontSize: '11.5px', color: '#334155' }}>
                      {term}
                    </span>
                  ))}
                </div>
              )}
            </div>
          );
        }

        const combined = (
          <>
            {previewNode}
            {bottomToast}
          </>
        );
        return target ? createPortal(combined, target) : combined;
      })()}
    </>
  );
};

export default HeaderNavbarSection;
