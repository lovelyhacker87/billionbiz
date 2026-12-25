// ============================================================
// SHARED MOBILE BOTTOM BAR PREVIEW & RENDERER
// Single source of truth used by:
// - DesignRightPanels → Live Mobile Simulator (always visible)
// - PageRenderer → Live Mobile Storefront Bottom Bar
// Complete 12-icon catalog, 4 polished presets, active indicators,
// label modes, elevated center action tab, editable badges & blur.
// ============================================================

import React from 'react';
import { RenderedPlatformIcon } from './IconPickerControl';

export interface MobileBottomNavItem {
  id: string;
  icon: string;
  customIconUrl?: string;
  text: string;
  link: string;
  badge?: string;
  badgeMode?: 'none' | 'dot' | 'counter' | 'text';
  badgeColor?: string;
  badgeTextColor?: string;
  badgePulse?: boolean;
  openInNewTab?: boolean;
}

export const DEFAULT_MOBILE_BOTTOM_NAV: MobileBottomNavItem[] = [
  { id: '1', icon: 'Home', text: 'Home', link: '/' },
  { id: '2', icon: 'ShoppingBag', text: 'Shop', link: '/shop' },
  { id: '3', icon: 'ShoppingCart', text: 'Cart', link: '/cart', badge: '3' },
  { id: '4', icon: 'Heart', text: 'Saved', link: '/wishlist' },
  { id: '5', icon: 'User', text: 'Account', link: '/account' },
];

/** Single source of truth so sidebar live preview and actual mobile storefront render 100% identically. */
export function buildMobileBottomBarConfig(
  settings: Record<string, any>,
  theme?: { palette?: { brand?: { primary?: string } } }
): MobileBottomBarConfig {
  const brandPrimary = theme?.palette?.brand?.primary || '#2563eb';
  const rawStyle = settings?.bottomNavStyle || 'solid';
  const navStyle = rawStyle === 'pill' ? 'solid' : rawStyle;
  const position = rawStyle === 'pill' && !settings?.bottomNavPosition ? 'floating' : (settings?.bottomNavPosition || 'floating');
  const rawActive = settings?.bottomNavActiveColor;
  const activeColor =
    typeof rawActive === 'string' && rawActive.trim() && !rawActive.includes('var(')
      ? rawActive.trim()
      : brandPrimary;
  const items: MobileBottomNavItem[] =
    Array.isArray(settings?.bottomNavLinks) && settings.bottomNavLinks.length > 0
      ? settings.bottomNavLinks
      : DEFAULT_MOBILE_BOTTOM_NAV;

  return {
    items,
    style: navStyle,
    position,
    activeColor,
    inactiveColor: settings?.bottomNavInactiveColor || '#64748b',
    bgColor: settings?.bottomNavBgColor || '#ffffff',
    borderColor: settings?.bottomNavBorderColor || '',
    showBorder: settings?.bottomNavShowBorder !== false,
    badgeColor: settings?.bottomNavBadgeColor || '#ef4444',
    showBadges: settings?.bottomNavShowBadges !== false,
    indicator: settings?.bottomNavIndicator || 'soft-pill',
    labelMode: settings?.bottomNavLabelMode || 'always',
    centerAction: Boolean(settings?.bottomNavCenterAction),
    shadow: settings?.bottomNavShadow || 'soft',
    blurPx: Number(settings?.bottomNavBlurPx ?? 16),
    bgOpacity: Number(settings?.bottomNavBgOpacity ?? 82),
    floatingBottomOffset: Number(settings?.bottomNavFloatingOffset ?? 12),
    floatingSideOffset: Number(settings?.bottomNavFloatingSideOffset ?? 14),
    floatingRadius: Number(settings?.bottomNavFloatingRadius ?? (rawStyle === 'pill' ? 999 : 18)),
    iconSize: Number(settings?.bottomNavIconSize ?? 20),
    labelSize: Number(settings?.bottomNavLabelSize ?? 10),
    barHeight: Number(settings?.bottomNavHeight ?? 60),
    iconLabelGap: Number(settings?.bottomNavIconLabelGap ?? 2),
    paddingY: Number(settings?.bottomNavPaddingY ?? 9),
    tapFeedback: settings?.bottomNavTapFeedback || 'scale',
    respectSafeArea: settings?.bottomNavSafeArea !== false,
  };
}

export interface MobileBottomBarConfig {
  items: MobileBottomNavItem[];
  style?: 'solid' | 'blur' | 'minimal' | string;
  position?: 'floating' | 'docked' | string;
  activeColor?: string;
  inactiveColor?: string;
  bgColor?: string;
  borderColor?: string;
  showBorder?: boolean;
  badgeColor?: string;
  showBadges?: boolean;
  indicator?: 'none' | 'top-line' | 'soft-pill' | 'dot' | string;
  labelMode?: 'always' | 'active-only' | 'icons-only' | string;
  centerAction?: boolean;
  shadow?: 'none' | 'soft' | 'elevated' | string;
  blurPx?: number;
  bgOpacity?: number;
  floatingBottomOffset?: number;
  floatingSideOffset?: number;
  floatingRadius?: number;
  iconSize?: number;
  labelSize?: number;
  barHeight?: number;
  iconLabelGap?: number;
  paddingY?: number;
  tapFeedback?: 'none' | 'scale' | 'glow' | string;
  respectSafeArea?: boolean;
}

interface MobileBottomBarPreviewProps {
  config: MobileBottomBarConfig;
  activeIndex: number;
  onSelectIndex?: (index: number) => void;
  mode?: 'preview' | 'fixed';
  hiddenByScroll?: boolean;
  scrollState?: 'visible' | 'hidden' | 'dimmed';
}

function hexToRgba(hex: string, alpha: number): string {
  const safe = (hex || '#ffffff').trim();
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(safe)) {
    return `rgba(255, 255, 255, ${alpha})`;
  }
  let clean = safe.slice(1);
  if (clean.length === 3) clean = clean.split('').map((c) => c + c).join('');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export const MobileBottomBarPreview: React.FC<MobileBottomBarPreviewProps> = ({
  config,
  activeIndex,
  onSelectIndex,
  mode = 'fixed',
  hiddenByScroll = false,
  scrollState,
}) => {
  const items = config.items && config.items.length > 0 ? config.items : DEFAULT_MOBILE_BOTTOM_NAV;
  const navStyle = config.style || 'pill';
  const position = config.position || 'floating';
  const activeColor = config.activeColor || '#2563eb';
  const inactiveColor = config.inactiveColor || '#64748b';
  const baseBg = config.bgColor || '#ffffff';
  const badgeColor = config.badgeColor || '#ef4444';
  const showBadges = config.showBadges !== false;
  const indicator = config.indicator || 'soft-pill';
  const labelMode = config.labelMode || 'always';
  const centerAction = Boolean(config.centerAction);
  const shadow = config.shadow || 'soft';
  const blurPx = config.blurPx ?? 16;
  const bgOpacity = (config.bgOpacity ?? 82) / 100;
  const floatingOffset = config.floatingBottomOffset ?? 12;
  const floatingSideOffset = config.floatingSideOffset ?? 14;
  const floatingRadius = config.floatingRadius ?? 18;
  const showBorder = config.showBorder !== false;
  const borderColor = config.borderColor || 'rgba(148, 163, 184, 0.25)';
  const iconSize = config.iconSize ?? 20;
  const labelSize = config.labelSize ?? 10;
  const barHeight = config.barHeight ?? 60;
  const iconLabelGap = config.iconLabelGap ?? 2;
  const tapFeedback = config.tapFeedback || 'scale';
  const respectSafeArea = config.respectSafeArea !== false;
  const effectiveScrollState: 'visible' | 'hidden' | 'dimmed' =
    scrollState || (hiddenByScroll ? 'hidden' : 'visible');

  const isPreview = mode === 'preview';
  const isFloating = position === 'floating';
  const centerIdx = items.length >= 3 && items.length % 2 === 1 ? Math.floor(items.length / 2) : -1;

  const bgCss =
    navStyle === 'blur'
      ? hexToRgba(baseBg, bgOpacity)
      : navStyle === 'minimal'
        ? hexToRgba(baseBg, 0.94)
        : baseBg;

  const shadowCss =
    shadow === 'none'
      ? 'none'
      : shadow === 'elevated'
        ? '0 14px 36px rgba(15, 23, 42, 0.2), 0 4px 12px rgba(15, 23, 42, 0.08)'
        : isFloating
          ? '0 10px 28px rgba(15, 23, 42, 0.13)'
          : '0 -4px 18px rgba(15, 23, 42, 0.06)';

  const containerStyle: React.CSSProperties = {
    position: isPreview ? 'relative' : 'fixed',
    bottom: isPreview ? undefined : isFloating ? `${floatingOffset}px` : 0,
    left: isPreview ? undefined : isFloating ? `${floatingSideOffset}px` : 0,
    right: isPreview ? undefined : isFloating ? `${floatingSideOffset}px` : 0,
    width: isPreview ? '100%' : undefined,
    backgroundColor: bgCss,
    backdropFilter: navStyle === 'blur' ? `blur(${blurPx}px)` : undefined,
    WebkitBackdropFilter: navStyle === 'blur' ? `blur(${blurPx}px)` : undefined,
    border: isFloating ? (showBorder ? `1px solid ${borderColor}` : 'none') : 'none',
    borderTop: !isFloating ? (showBorder ? `1px solid ${borderColor}` : 'none') : undefined,
    borderRadius: isFloating ? `${floatingRadius}px` : '0px',
    display: 'flex',
    justifyContent: 'space-around',
    alignItems: 'center',
    minHeight: `${barHeight}px`,
    padding: isFloating
      ? '0 10px'
      : `0 10px ${isPreview || !respectSafeArea ? '0px' : 'env(safe-area-inset-bottom)'}`,
    boxShadow: shadowCss,
    zIndex: isPreview ? 1 : 500,
    boxSizing: 'border-box',
    fontFamily: 'var(--theme-font-body, Inter, system-ui, sans-serif)',
    lineHeight: 1.2,
    transform: effectiveScrollState === 'hidden' && !isPreview ? 'translateY(calc(100% + 28px))' : 'translateY(0)',
    opacity: isPreview ? 1 : effectiveScrollState === 'hidden' ? 0 : effectiveScrollState === 'dimmed' ? 0.55 : 1,
    transition: 'transform 0.26s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease, background-color 0.18s ease, border-radius 0.18s ease',
  };

  return (
    <nav aria-label="Mobile navigation bar" style={containerStyle}>
      <style>{`
        @keyframes bbNavBadgePulse {
          0%, 100% { box-shadow: 0 0 0 0 rgba(239, 68, 68, 0.5); transform: scale(1); }
          50% { box-shadow: 0 0 0 4px rgba(239, 68, 68, 0); transform: scale(1.06); }
        }
        ${tapFeedback === 'scale' ? `
        .bb-mob-nav-btn:active { transform: scale(0.9); }` : tapFeedback === 'glow' ? `
        .bb-mob-nav-btn:active { background-color: ${activeColor}22 !important; }` : ''}
      `}</style>
      {items.map((item, idx) => {
        const isActive = idx === activeIndex;
        const isCenter = centerAction && idx === centerIdx;
        const showLabel =
          labelMode === 'always' ||
          (labelMode === 'active-only' && isActive);
        const effectiveBadgeMode = item.badgeMode || (item.badge ? (/^\d+\+?$/.test(item.badge) ? 'counter' : 'text') : 'none');
        const hasBadge = showBadges && (effectiveBadgeMode === 'dot' || ((effectiveBadgeMode === 'text' || effectiveBadgeMode === 'counter') && Boolean(item.badge)));
        const itemBadgeBg = item.badgeColor || badgeColor;
        const itemBadgeText = item.badgeTextColor || '#ffffff';
        const badgePulseAnim = item.badgePulse ? 'bbNavBadgePulse 1.6s ease-in-out infinite' : undefined;

        if (isCenter) {
          return (
            <button
              key={item.id || idx}
              type="button"
              className="bb-mob-nav-btn"
              onClick={() => onSelectIndex?.(idx)}
              style={{
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                flex: 1,
                position: 'relative',
                padding: 0,
                fontFamily: 'inherit',
                minWidth: 0,
              }}
            >
              <div
                style={{
                  width: `${iconSize + 24}px`,
                  height: `${iconSize + 24}px`,
                  borderRadius: '999px',
                  backgroundColor: activeColor,
                  color: '#ffffff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: isPreview ? '-20px' : '-24px',
                  boxShadow: `0 8px 20px ${activeColor}55`,
                  border: `3px solid ${baseBg}`,
                  position: 'relative',
                  transition: 'transform 0.16s ease',
                }}
              >
                <RenderedPlatformIcon
                  iconType={item.icon}
                  customIconUrl={item.customIconUrl}
                  size={iconSize}
                  color="#ffffff"
                  strokeWidth={2.2}
                />
                {hasBadge && (
                  effectiveBadgeMode === 'dot' ? (
                    <span
                      style={{
                        position: 'absolute',
                        top: '2px',
                        right: '2px',
                        width: '9px',
                        height: '9px',
                        borderRadius: '50%',
                        backgroundColor: itemBadgeBg,
                        border: `1.5px solid ${baseBg}`,
                        animation: badgePulseAnim,
                      }}
                    />
                  ) : (
                    <span
                      style={{
                        position: 'absolute',
                        top: '-4px',
                        right: effectiveBadgeMode === 'counter' ? '-3px' : '-10px',
                        fontSize: '8.5px',
                        fontWeight: 700,
                        backgroundColor: itemBadgeBg,
                        color: itemBadgeText,
                        borderRadius: '999px',
                        padding: effectiveBadgeMode === 'counter' ? '1px 4.5px' : '1px 5px',
                        lineHeight: '11px',
                        minWidth: effectiveBadgeMode === 'counter' ? '15px' : undefined,
                        textAlign: 'center',
                        border: `1.5px solid ${baseBg}`,
                        animation: badgePulseAnim,
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {item.badge}
                    </span>
                  )
                )}
              </div>
              {labelMode === 'always' && (
                <span style={{ fontSize: `${labelSize}px`, fontWeight: 600, color: activeColor, marginTop: `${iconLabelGap}px`, lineHeight: 1.1 }}>
                  {item.text}
                </span>
              )}
            </button>
          );
        }

        return (
          <button
            key={item.id || idx}
            type="button"
            className="bb-mob-nav-btn"
            onClick={() => onSelectIndex?.(idx)}
            style={{
              border: 'none',
              background: isActive && indicator === 'soft-pill' ? `${activeColor}18` : 'transparent',
              borderRadius: '999px',
              padding: isActive && indicator === 'soft-pill' ? '5px 10px' : '4px 6px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: `${iconLabelGap}px`,
              color: isActive ? activeColor : inactiveColor,
              flex: 1,
              position: 'relative',
              cursor: 'pointer',
              minWidth: 0,
              fontFamily: 'inherit',
              transition: 'all 0.16s ease',
            }}
          >
            {isActive && indicator === 'top-line' && (
              <span
                style={{
                  position: 'absolute',
                  top: `-${Math.max(4, Math.round((barHeight - iconSize - (showLabel ? labelSize + iconLabelGap : 0)) / 2))}px`,
                  left: '26%',
                  right: '26%',
                  height: '2.5px',
                  borderRadius: '0 0 999px 999px',
                  backgroundColor: activeColor,
                }}
              />
            )}
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <RenderedPlatformIcon
                iconType={item.icon}
                customIconUrl={item.customIconUrl}
                size={iconSize}
                color={isActive ? activeColor : inactiveColor}
                strokeWidth={isActive ? 2.3 : 1.85}
              />
              {hasBadge && (
                effectiveBadgeMode === 'dot' ? (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-2px',
                      right: '-3px',
                      width: '7.5px',
                      height: '7.5px',
                      borderRadius: '50%',
                      backgroundColor: itemBadgeBg,
                      border: `1.5px solid ${baseBg}`,
                      animation: badgePulseAnim,
                    }}
                  />
                ) : (
                  <span
                    style={{
                      position: 'absolute',
                      top: '-6px',
                      right: effectiveBadgeMode === 'counter' ? '-9px' : '-14px',
                      fontSize: '8.5px',
                      fontWeight: 700,
                      backgroundColor: itemBadgeBg,
                      color: itemBadgeText,
                      borderRadius: '999px',
                      padding: effectiveBadgeMode === 'counter' ? '1px 4px' : '1px 5px',
                      lineHeight: '10px',
                      minWidth: effectiveBadgeMode === 'counter' ? '14px' : undefined,
                      textAlign: 'center',
                      border: `1.5px solid ${baseBg}`,
                      animation: badgePulseAnim,
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {item.badge}
                  </span>
                )
              )}
            </div>
            {showLabel && (
              <span
                style={{
                  fontSize: `${labelSize}px`,
                  fontWeight: isActive ? 700 : 500,
                  lineHeight: 1.15,
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '100%',
                }}
              >
                {item.text}
              </span>
            )}
            {isActive && indicator === 'dot' && (
              <span
                style={{
                  width: '4px',
                  height: '4px',
                  borderRadius: '50%',
                  backgroundColor: activeColor,
                  marginTop: '1px',
                }}
              />
            )}
          </button>
        );
      })}
    </nav>
  );
};
