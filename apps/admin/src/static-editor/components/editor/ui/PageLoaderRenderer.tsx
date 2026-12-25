// ============================================================
// SHARED PAGE LOADER RENDERER
// Single source of truth used by:
// - DesignRightPanels → Live Simulator & Fullscreen Test Portal
// - EditorCanvas → Live Storefront Preview Overlay
// Ensures 100% visual parity everywhere.
// ============================================================

import React, { useEffect, useState } from 'react';
import { StorefrontSkeletonPreview } from './StorefrontSkeletonPreview';

export type LoaderStyleType =
  | 'skeleton'
  | 'spinner'
  | 'ring'
  | 'dots'
  | 'bars'
  | 'pulse'
  | 'progress'
  | 'logo';

export type LoaderBackdropType = 'blur' | 'solid' | 'transparent';
export type LoaderLogoAnimType = 'none' | 'pulse' | 'float' | 'spin';
export type LoaderLogoShapeType = 'rounded' | 'square' | 'circle';
export type LoaderExitTransitionType = 'fade' | 'slide-up' | 'zoom-out' | 'none';

export interface PageLoaderSettings {
  loaderEnabled?: boolean;
  loaderStyle?: LoaderStyleType | string;
  loaderSize?: 'small' | 'medium' | 'large' | string;
  loaderColor?: string;
  loaderSpeed?: 'fast' | 'normal' | 'slow' | string;
  loaderBg?: LoaderBackdropType | string;
  loaderCustomBg?: string;
  loaderBlurPx?: number;
  loaderBgOpacity?: number;
  loaderShowLogo?: boolean;
  loaderLogoUrl?: string;
  loaderLogoShape?: LoaderLogoShapeType | string;
  loaderLogoAnimation?: LoaderLogoAnimType | string;
  loaderShowText?: boolean;
  loaderLoadingText?: string;
  loaderProgressHeight?: number;
  loaderProgressGlow?: boolean;
  loaderProgressPosition?: 'center' | 'top' | string;
  loaderShowPercent?: boolean;
  loaderExitTransition?: LoaderExitTransitionType | string;
  loaderExitDuration?: number;
  skeletonLayout?: 'storefront' | 'product' | 'catalog' | 'minimal' | string;
  skeletonAnimation?: 'wave' | 'pulse' | string;
  skeletonBaseColor?: string;
  skeletonHighlightColor?: string;
  skeletonRadius?: number;
  skeletonShowHeader?: boolean;
  storeName?: string;
}

interface PageLoaderRendererProps {
  settings: PageLoaderSettings;
  mode?: 'compact' | 'canvas' | 'fullscreen';
  exiting?: boolean;
  deviceWidth?: 'mobile' | 'tablet' | 'desktop';
  onDismiss?: () => void;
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

function hexToRgba(hex: string, alpha: number): string {
  const safe = hex.trim();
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

export const PageLoaderRenderer: React.FC<PageLoaderRendererProps> = ({
  settings,
  mode = 'canvas',
  exiting = false,
  deviceWidth = 'desktop',
  onDismiss,
}) => {
  const style = (settings.loaderStyle || 'skeleton') as LoaderStyleType;
  const size = settings.loaderSize || 'medium';
  const color = settings.loaderColor || '#2563eb';
  const speed = settings.loaderSpeed || 'normal';
  const bg = (settings.loaderBg || 'blur') as LoaderBackdropType;
  const customBg = settings.loaderCustomBg || '#ffffff';
  const blurPx = settings.loaderBlurPx ?? 12;
  const bgOpacity = (settings.loaderBgOpacity ?? 86) / 100;
  const showLogo = Boolean(settings.loaderShowLogo) || style === 'logo';
  const logoUrl = (settings.loaderLogoUrl || '').trim();
  const logoShape = (settings.loaderLogoShape || 'rounded') as LoaderLogoShapeType;
  const logoAnim = (settings.loaderLogoAnimation || (style === 'logo' ? 'pulse' : 'none')) as LoaderLogoAnimType;
  const showText = settings.loaderShowText !== false;
  const text = settings.loaderLoadingText || 'Loading...';
  const progressHeight = settings.loaderProgressHeight ?? 5;
  const progressGlow = settings.loaderProgressGlow !== false;
  const progressPos = (settings.loaderProgressPosition || 'center') as 'center' | 'top';
  const showPercent = Boolean(settings.loaderShowPercent);
  const exitTransition = (settings.loaderExitTransition || 'fade') as LoaderExitTransitionType;
  const exitDuration = settings.loaderExitDuration ?? 320;
  const skeletonLayout = (settings.skeletonLayout || 'storefront') as 'storefront' | 'product' | 'catalog' | 'minimal';
  const skeletonAnimation = (settings.skeletonAnimation || 'wave') as 'wave' | 'pulse';
  const skeletonBase = settings.skeletonBaseColor || '#e2e8f0';
  const skeletonHighlight = settings.skeletonHighlightColor || '#f8fafc';
  const skeletonRadius = settings.skeletonRadius ?? 8;
  const skeletonShowHeader = settings.skeletonShowHeader !== false;
  const storeInitial = (settings.storeName || 'B').trim().charAt(0).toUpperCase() || 'B';

  const [percent, setPercent] = useState(12);
  useEffect(() => {
    if (!showPercent || style !== 'progress') return;
    setPercent(12);
    const stepMs = speed === 'fast' ? 60 : speed === 'slow' ? 140 : 95;
    const id = window.setInterval(() => {
      setPercent((prev) => (prev >= 96 ? 12 : Math.min(96, prev + Math.floor(Math.random() * 14 + 6))));
    }, stepMs);
    return () => window.clearInterval(id);
  }, [showPercent, style, speed]);

  const isCompact = mode === 'compact';
  const isFullscreen = mode === 'fullscreen';
  const speedSec = speed === 'fast' ? '0.5s' : speed === 'slow' ? '1.4s' : '0.85s';
  const skelSpeedSec = speed === 'fast' ? '0.8s' : speed === 'slow' ? '2s' : '1.3s';
  const indicatorPx =
    isCompact
      ? size === 'large' ? 40 : size === 'small' ? 22 : 30
      : size === 'large' ? 54 : size === 'small' ? 28 : 40;
  const logoPx =
    isCompact
      ? size === 'large' ? 40 : size === 'small' ? 26 : 32
      : size === 'large' ? 58 : size === 'small' ? 36 : 46;

  const isDarkBg = bg === 'solid' && isDarkHex(customBg);
  const textColor = isDarkBg ? '#f8fafc' : '#334155';
  const trackColor = isDarkBg ? 'rgba(255,255,255,0.2)' : '#e2e8f0';

  const backdropCss: React.CSSProperties =
    style === 'skeleton'
      ? {
          backgroundColor: '#ffffff',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
        }
      : bg === 'transparent'
      ? {
          background: isCompact
            ? 'repeating-conic-gradient(#f1f5f9 0% 25%, #ffffff 0% 50%) 50% / 12px 12px'
            : 'transparent',
          backdropFilter: 'none',
          WebkitBackdropFilter: 'none',
        }
      : bg === 'solid'
        ? {
            backgroundColor: customBg,
            backdropFilter: 'none',
            WebkitBackdropFilter: 'none',
          }
        : {
            backgroundColor: hexToRgba('#ffffff', bgOpacity),
            backdropFilter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
            WebkitBackdropFilter: blurPx > 0 ? `blur(${blurPx}px)` : 'none',
          };

  const exitStyle: React.CSSProperties =
    exitTransition === 'none'
      ? { opacity: exiting ? 0 : 1 }
      : {
          opacity: exiting ? 0 : 1,
          transform: exiting
            ? exitTransition === 'slide-up'
              ? 'translateY(-100%)'
              : exitTransition === 'zoom-out'
                ? 'scale(1.06)'
                : 'none'
            : 'none',
          transition: `opacity ${exitDuration}ms ease, transform ${exitDuration}ms cubic-bezier(0.16, 1, 0.3, 1)`,
        };

  const logoBorderRadius = logoShape === 'circle' ? '9999px' : logoShape === 'square' ? '2px' : '12px';
  const logoAnimationCss =
    logoAnim === 'pulse'
      ? `bbLoaderLogoPulse ${speedSec} ease-in-out infinite`
      : logoAnim === 'float'
        ? `bbLoaderLogoFloat ${speedSec === '0.5s' ? '0.9s' : '1.6s'} ease-in-out infinite`
        : logoAnim === 'spin'
          ? `bbLoaderSpin ${speedSec === '0.5s' ? '1s' : '1.8s'} linear infinite`
          : 'none';

  const isTopProgress = style === 'progress' && progressPos === 'top';

  const keyframes = (
    <style>{`
      @keyframes bbLoaderSpin { to { transform: rotate(360deg); } }
      @keyframes bbLoaderPulse { 0%, 100% { opacity: 0.3; transform: scale(0.84); } 50% { opacity: 1; transform: scale(1.14); } }
      @keyframes bbLoaderPing { 75%, 100% { transform: scale(1.55); opacity: 0; } }
      @keyframes bbLoaderIndeterminate { 0% { transform: translateX(-100%); } 100% { transform: translateX(220%); } }
      @keyframes bbLoaderLogoPulse { 0%, 100% { transform: scale(0.95); opacity: 0.85; } 50% { transform: scale(1.05); opacity: 1; } }
      @keyframes bbLoaderLogoFloat { 0%, 100% { transform: translateY(0px); } 50% { transform: translateY(-6px); } }
    `}</style>
  );

  if (isTopProgress) {
    return (
      <div
        onClick={onDismiss}
        style={{
          position: isFullscreen ? 'fixed' : 'absolute',
          inset: 0,
          zIndex: isFullscreen ? 1000000 : 99999,
          pointerEvents: isFullscreen ? 'auto' : 'none',
          ...exitStyle,
        }}
      >
        {keyframes}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            height: `${progressHeight}px`,
            backgroundColor: trackColor,
            overflow: 'hidden',
            boxShadow: progressGlow ? `0 2px 12px ${color}66` : 'none',
          }}
        >
          <div
            style={{
              width: showPercent ? `${percent}%` : '45%',
              height: '100%',
              backgroundColor: color,
              borderRadius: '999px',
              transition: showPercent ? 'width 0.14s ease' : undefined,
              animation: showPercent ? 'none' : `bbLoaderIndeterminate ${speedSec} ease-in-out infinite`,
            }}
          />
        </div>
        {(showPercent || showText) && (
          <div
            style={{
              position: 'absolute',
              top: `${progressHeight + 10}px`,
              right: '14px',
              padding: '4px 10px',
              borderRadius: '999px',
              backgroundColor: 'rgba(15, 23, 42, 0.82)',
              color: '#ffffff',
              fontSize: '11px',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            {showText && <span>{text}</span>}
            {showPercent && <span style={{ color: '#93c5fd' }}>{percent}%</span>}
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      onClick={onDismiss}
      style={{
        position: isCompact ? 'relative' : isFullscreen ? 'fixed' : 'absolute',
        inset: isCompact ? undefined : 0,
        width: '100%',
        height: isCompact ? '148px' : undefined,
        minHeight: isCompact ? '148px' : undefined,
        borderRadius: isCompact ? '9px' : 0,
        border: isCompact ? '1px solid #e2e8f0' : 'none',
        zIndex: isFullscreen ? 1000000 : isCompact ? 1 : 99999,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
        cursor: onDismiss ? 'pointer' : 'default',
        ...backdropCss,
        ...exitStyle,
      }}
    >
      {keyframes}

      {style === 'skeleton' ? (
        <div
          style={{
            width: '100%',
            height: isCompact ? '100%' : '100%',
            maxWidth: isFullscreen ? '920px' : '100%',
            display: 'flex',
            alignItems: isCompact ? 'center' : 'flex-start',
            overflow: 'hidden',
            position: 'relative',
          }}
        >
          <StorefrontSkeletonPreview
            layout={skeletonLayout}
            animation={skeletonAnimation}
            baseColor={skeletonBase}
            highlightColor={skeletonHighlight}
            radius={skeletonRadius}
            showHeader={skeletonShowHeader}
            speedSec={skelSpeedSec}
            compact={isCompact}
            fullWidth={!isCompact && !isFullscreen && deviceWidth === 'desktop'}
          />
        </div>
      ) : (
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: isCompact ? '10px' : '14px',
            padding: bg === 'transparent' && !isCompact ? '24px 32px' : '0',
            borderRadius: '16px',
            background: bg === 'transparent' && !isCompact ? 'rgba(255,255,255,0.92)' : 'transparent',
            boxShadow: bg === 'transparent' && !isCompact ? '0 12px 30px -6px rgba(15,23,42,0.14)' : 'none',
          }}
        >
          {showLogo && (
            <div
              style={{
                width: `${logoPx}px`,
                height: `${logoPx}px`,
                borderRadius: logoBorderRadius,
                background: logoUrl ? 'transparent' : `linear-gradient(135deg, ${color}, color-mix(in srgb, ${color} 68%, #0f172a))`,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#ffffff',
                fontWeight: 800,
                fontSize: `${Math.round(logoPx * 0.44)}px`,
                boxShadow: logoUrl ? 'none' : `0 6px 18px ${color}40`,
                overflow: 'hidden',
                animation: logoAnimationCss,
              }}
            >
              {logoUrl ? (
                <img src={logoUrl} alt="Brand logo" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              ) : (
                storeInitial
              )}
            </div>
          )}

          {style === 'spinner' && (
            <div
              style={{
                width: `${indicatorPx}px`,
                height: `${indicatorPx}px`,
                border: `3px solid ${trackColor}`,
                borderTopColor: color,
                borderRadius: '50%',
                animation: `bbLoaderSpin ${speedSec} linear infinite`,
              }}
            />
          )}

          {style === 'ring' && (
            <div
              style={{
                width: `${indicatorPx}px`,
                height: `${indicatorPx}px`,
                border: `2.5px solid ${color}33`,
                borderTopColor: color,
                borderBottomColor: color,
                borderRadius: '50%',
                animation: `bbLoaderSpin ${speedSec} linear infinite`,
              }}
            />
          )}

          {style === 'dots' && (
            <div style={{ display: 'flex', gap: isCompact ? '6px' : '8px', alignItems: 'center' }}>
              {[0, 0.16, 0.32].map((delay, i) => (
                <div
                  key={i}
                  style={{
                    width: isCompact ? '8px' : '11px',
                    height: isCompact ? '8px' : '11px',
                    borderRadius: '50%',
                    backgroundColor: color,
                    animation: `bbLoaderPulse ${speedSec} ease-in-out infinite ${delay}s`,
                  }}
                />
              ))}
            </div>
          )}

          {style === 'bars' && (
            <div style={{ display: 'flex', gap: '4px', alignItems: 'center', height: `${Math.round(indicatorPx * 0.72)}px` }}>
              {[0, 0.12, 0.24, 0.36].map((delay, i) => (
                <div
                  key={i}
                  style={{
                    width: isCompact ? '4px' : '5px',
                    height: `${Math.round(indicatorPx * 0.62)}px`,
                    borderRadius: '999px',
                    backgroundColor: color,
                    animation: `bbLoaderPulse ${speedSec} ease-in-out infinite ${delay}s`,
                  }}
                />
              ))}
            </div>
          )}

          {style === 'pulse' && (
            <div
              style={{
                width: `${indicatorPx}px`,
                height: `${indicatorPx}px`,
                borderRadius: '50%',
                backgroundColor: `${color}22`,
                border: `2.5px solid ${color}`,
                animation: `bbLoaderPing ${speedSec} cubic-bezier(0, 0, 0.2, 1) infinite`,
              }}
            />
          )}

          {style === 'progress' && (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '6px' }}>
              <div
                style={{
                  width: isCompact ? '140px' : '210px',
                  height: `${progressHeight}px`,
                  backgroundColor: trackColor,
                  borderRadius: '999px',
                  overflow: 'hidden',
                  boxShadow: progressGlow ? `0 0 12px ${color}55` : 'none',
                }}
              >
                <div
                  style={{
                    width: showPercent ? `${percent}%` : '48%',
                    height: '100%',
                    backgroundColor: color,
                    borderRadius: '999px',
                    transition: showPercent ? 'width 0.14s ease' : undefined,
                    animation: showPercent ? 'none' : `bbLoaderIndeterminate ${speedSec} ease-in-out infinite`,
                  }}
                />
              </div>
              {showPercent && (
                <span style={{ fontSize: '11px', fontWeight: 700, color, fontVariantNumeric: 'tabular-nums' }}>
                  {percent}%
                </span>
              )}
            </div>
          )}

          {showText && (
            <span
              style={{
                fontSize: isCompact ? '11.5px' : '13px',
                fontWeight: 600,
                color: bg === 'transparent' && !isCompact ? '#334155' : textColor,
                letterSpacing: '0.01em',
              }}
            >
              {text}
            </span>
          )}
        </div>
      )}

      {isFullscreen && onDismiss && (
        <span
          style={{
            position: 'absolute',
            bottom: '22px',
            padding: '5px 12px',
            borderRadius: '999px',
            backgroundColor: 'rgba(15, 23, 42, 0.72)',
            color: '#ffffff',
            fontSize: '11.5px',
            fontWeight: 500,
          }}
        >
          Click anywhere to dismiss preview
        </span>
      )}
    </div>
  );
};
