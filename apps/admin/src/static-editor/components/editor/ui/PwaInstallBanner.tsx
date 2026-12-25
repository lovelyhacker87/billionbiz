// ============================================================
// SHARED PWA INSTALL BANNER & MANIFEST BUILDER
// Single source of truth used by:
// - DesignRightPanels → Live Install Preview
// - PageRenderer → Live Mobile/Tablet Storefront Banner
// Auto-adapts text contrast on light/dark backgrounds and
// builds a real downloadable manifest.json configuration.
// ============================================================

import React from 'react';
import { X } from 'lucide-react';

export interface PwaBannerConfig {
  enabled: boolean;
  style: 'floating-card' | 'top-bar' | 'bottom-sheet';
  appName: string;
  shortName: string;
  subtitle: string;
  ctaLabel: string;
  themeColor: string;
  bgColor: string;
  iconUrl: string;
  radius: number;
  showDismiss: boolean;
  displayMode: 'standalone' | 'minimal-ui' | 'fullscreen';
  orientation: 'portrait' | 'any' | 'landscape';
  offlineSupport: boolean;
  showOnTablet: boolean;
}

function isDarkHex(hex?: string): boolean {
  if (!hex || !/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex.trim())) return false;
  let clean = hex.trim().slice(1);
  if (clean.length === 3) clean = clean.split('').map((c) => c + c).join('');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (r * 299 + g * 587 + b * 114) / 1000 < 140;
}

export function buildPwaConfig(
  settings: Record<string, any>,
  theme?: { palette?: { brand?: { primary?: string } } }
): PwaBannerConfig {
  const brandPrimary = theme?.palette?.brand?.primary || '#2563eb';
  const rawStyle = settings?.pwaBannerStyle;
  const style: PwaBannerConfig['style'] =
    rawStyle === 'top-bar' || rawStyle === 'bottom-sheet' ? rawStyle : 'floating-card';
  const offlineSupport = settings?.pwaOfflineSupport !== false;

  return {
    enabled: Boolean(settings?.appInstallBanner), // Default OFF
    style,
    appName: settings?.pwaAppName || settings?.storeName || 'Your Store',
    shortName: settings?.pwaShortName || settings?.storeName || 'Store',
    subtitle:
      settings?.pwaSubtitle !== undefined && settings?.pwaSubtitle !== ''
        ? settings.pwaSubtitle
        : offlineSupport
          ? 'Fast offline-ready storefront'
          : 'Add to your home screen',
    ctaLabel: settings?.pwaBannerCta || 'Install',
    themeColor: settings?.pwaThemeColor || brandPrimary,
    bgColor: settings?.pwaBgColor || '#ffffff',
    iconUrl: settings?.pwaIconUrl || '',
    radius: Number(settings?.pwaBannerRadius ?? 12),
    showDismiss: settings?.pwaShowDismiss !== false,
    displayMode:
      settings?.pwaDisplayMode === 'minimal-ui' || settings?.pwaDisplayMode === 'fullscreen'
        ? settings.pwaDisplayMode
        : 'standalone',
    orientation:
      settings?.pwaOrientation === 'any' || settings?.pwaOrientation === 'landscape'
        ? settings.pwaOrientation
        : 'portrait',
    offlineSupport,
    showOnTablet: Boolean(settings?.pwaShowOnTablet),
  };
}

export function buildManifestJson(config: PwaBannerConfig): Record<string, any> {
  return {
    name: config.appName,
    short_name: config.shortName.slice(0, 12),
    description: config.subtitle,
    start_url: '/',
    display: config.displayMode,
    orientation: config.orientation,
    theme_color: config.themeColor,
    background_color: config.bgColor,
    icons: config.iconUrl
      ? [
          { src: config.iconUrl, sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: config.iconUrl, sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ]
      : [],
  };
}

interface PwaInstallBannerProps {
  config: PwaBannerConfig;
  mode?: 'preview' | 'overlay';
  bottomOffset?: number;
  onDismiss?: () => void;
}

export const PwaInstallBanner: React.FC<PwaInstallBannerProps> = ({
  config,
  mode = 'overlay',
  bottomOffset = 12,
  onDismiss,
}) => {
  const isPreview = mode === 'preview';
  const dark = isDarkHex(config.bgColor);
  const textColor = dark ? '#f8fafc' : '#0f172a';
  const mutedColor = dark ? 'rgba(248, 250, 252, 0.72)' : '#64748b';
  const borderColor = dark ? 'rgba(255, 255, 255, 0.14)' : '#e2e8f0';
  const ctaDark = isDarkHex(config.themeColor);
  const ctaTextColor = ctaDark ? '#ffffff' : '#0f172a';
  const isTopBar = config.style === 'top-bar';
  const isSheet = config.style === 'bottom-sheet';

  const wrapperStyle: React.CSSProperties = isPreview
    ? {
        position: 'relative',
        width: '100%',
        borderRadius: isTopBar ? '6px' : isSheet ? '14px 14px 0 0' : `${config.radius}px`,
        padding: isTopBar ? '8px 10px' : '11px 12px',
        backgroundColor: config.bgColor,
        border: `1px solid ${borderColor}`,
        boxShadow: isTopBar ? '0 2px 8px rgba(15, 23, 42, 0.08)' : '0 8px 24px rgba(15, 23, 42, 0.12)',
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        boxSizing: 'border-box',
      }
    : isTopBar
      ? {
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          padding: '9px 12px',
          backgroundColor: config.bgColor,
          borderBottom: `1px solid ${borderColor}`,
          boxShadow: '0 4px 14px rgba(15, 23, 42, 0.12)',
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          zIndex: 9910,
          boxSizing: 'border-box',
        }
      : isSheet
        ? {
            position: 'fixed',
            bottom: `${Math.max(0, bottomOffset - 12)}px`,
            left: 0,
            right: 0,
            borderRadius: '18px 18px 0 0',
            padding: '14px 16px',
            backgroundColor: config.bgColor,
            borderTop: `1px solid ${borderColor}`,
            boxShadow: '0 -10px 30px rgba(15, 23, 42, 0.18)',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            zIndex: 9910,
            boxSizing: 'border-box',
          }
        : {
            position: 'fixed',
            bottom: `${bottomOffset}px`,
            left: '12px',
            right: '12px',
            borderRadius: `${config.radius}px`,
            padding: '10px 12px',
            backgroundColor: config.bgColor,
            border: `1px solid ${borderColor}`,
            boxShadow: '0 10px 28px rgba(15, 23, 42, 0.18)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
            zIndex: 9910,
            boxSizing: 'border-box',
          };

  const iconDim = isTopBar ? 30 : 38;

  return (
    <div style={wrapperStyle}>
      {config.showDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss install banner"
          style={{
            border: 'none',
            background: 'transparent',
            color: mutedColor,
            padding: '2px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            cursor: 'pointer',
            flexShrink: 0,
          }}
        >
          <X size={14} />
        </button>
      )}
      <div
        style={{
          width: `${iconDim}px`,
          height: `${iconDim}px`,
          borderRadius: isTopBar ? '7px' : '9px',
          backgroundColor: config.iconUrl ? 'transparent' : config.themeColor,
          color: ctaTextColor,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 800,
          fontSize: isTopBar ? '12px' : '14px',
          overflow: 'hidden',
          flexShrink: 0,
        }}
      >
        {config.iconUrl ? (
          <img src={config.iconUrl} alt={config.appName} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        ) : (
          config.shortName.slice(0, 2).toUpperCase()
        )}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: isTopBar ? '12px' : '12.5px',
            fontWeight: 700,
            color: textColor,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {config.appName}
        </div>
        <div
          style={{
            fontSize: '10.5px',
            color: mutedColor,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {config.subtitle}
        </div>
      </div>
      <button
        type="button"
        style={{
          border: 'none',
          padding: isTopBar ? '5px 10px' : '6px 12px',
          borderRadius: '7px',
          backgroundColor: config.themeColor,
          color: ctaTextColor,
          fontSize: '11px',
          fontWeight: 700,
          flexShrink: 0,
          cursor: 'pointer',
        }}
      >
        {config.ctaLabel}
      </button>
    </div>
  );
};
