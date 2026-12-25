// ============================================================
// ANNOUNCEMENT BAR SECTION (Modern, Responsive, Theme-Inherited)
// Modes: single | carousel | marquee | split
// ZERO mock/default messages — renders ONLY content explicitly added.
// Shared resolver functions exported so HeaderUnifiedInspector and
// live preview stay 100% synchronized with zero drift.
// ============================================================

import React, { useState, useEffect, useMemo } from 'react';
import { ChevronLeft, ChevronRight, X, Check, Copy, ArrowRight } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getEditorPath } from '../utils/editorNavigation';
import { useEditorContextStore } from '../../../store/editorContextStore';
import { useLandingEditorStore } from '../../../store/landingEditorStore';
import { useSiteStore } from '../../../store/siteStore';
import { createDefaultHeaderStack } from '../engine/headerPresets';
import { RenderedPlatformIcon } from '../ui/IconPickerControl';
import { ensureGoogleFontLoaded } from '../theme/fontCatalog';
import type { HeaderRow } from '../engine/types';
import styles from './HeaderSections.module.css';

export type AnnouncementMode = 'single' | 'carousel' | 'marquee' | 'split';
export type AnnouncementBgMode = 'solid' | 'gradient' | 'image';

export interface AnnouncementMessageItem {
  id: string;
  text: string;
  link?: string;
  ctaText?: string;
  icon?: string;
  customIconUrl?: string;
  badge?: string;
  code?: string;
}

/** Single source of truth for resolving Announcement Bar mode. */
export function resolveAnnouncementMode(elProps: Record<string, any> = {}): AnnouncementMode {
  const raw = elProps.stylePreset || elProps.variant;
  if (raw === 'carousel' || raw === 'marquee' || raw === 'split' || raw === 'single') {
    return raw;
  }
  return 'single';
}

/** Single source of truth for resolving Announcement Bar background mode. */
export function resolveAnnouncementBgMode(
  row: HeaderRow | undefined,
  elProps: Record<string, any> = {},
): AnnouncementBgMode {
  const raw = elProps.bgMode || row?.styling?.bgType;
  if (raw === 'gradient' || raw === 'image') return raw;
  return 'solid';
}

/**
 * Single source of truth for reading Announcement Bar messages.
 * NEVER injects fake/mock default content. Returns [] when empty.
 */
export function resolveAnnouncementMessages(
  elProps: Record<string, any> = {},
): AnnouncementMessageItem[] {
  if (Array.isArray(elProps.announcements)) {
    return elProps.announcements
      .filter((m: any) => m && typeof m === 'object')
      .map((m: any, idx: number) => ({
        id: m.id || `ann-${idx}`,
        text: typeof m.text === 'string' ? m.text : '',
        link: m.link || m.url || '',
        ctaText: m.ctaText || '',
        icon: m.icon || '',
        customIconUrl: m.customIconUrl || '',
        badge: m.badge || '',
        code: m.code || '',
      }));
  }
  if (Array.isArray(elProps.messages)) {
    return elProps.messages
      .filter((m: any) => m && typeof m === 'object')
      .map((m: any, idx: number) => ({
        id: m.id || `ann-${idx}`,
        text: typeof m.text === 'string' ? m.text : '',
        link: m.link || m.url || '',
        ctaText: m.ctaText || '',
        icon: m.icon || '',
        customIconUrl: m.customIconUrl || '',
        badge: m.badge || '',
        code: m.code || '',
      }));
  }
  if (typeof elProps.text === 'string' && elProps.text.trim().length > 0) {
    return [
      {
        id: 'ann-0',
        text: elProps.text,
        link: elProps.link || elProps.ctaLink || '',
        ctaText: elProps.ctaText || '',
        icon: elProps.icon || '',
        customIconUrl: elProps.customIconUrl || '',
        badge: elProps.badge || '',
        code: elProps.couponCode || '',
      },
    ];
  }
  return [];
}

function computeTimeLeft(targetIso?: string) {
  if (!targetIso) {
    return { d: 0, h: 0, m: 0, s: 0, expired: true, unset: true };
  }
  const diff = new Date(targetIso).getTime() - Date.now();
  if (!Number.isFinite(diff) || diff <= 0) {
    return { d: 0, h: 0, m: 0, s: 0, expired: true, unset: false };
  }
  return {
    d: Math.floor(diff / 86400000),
    h: Math.floor((diff / 3600000) % 24),
    m: Math.floor((diff / 60000) % 60),
    s: Math.floor((diff / 1000) % 60),
    expired: false,
    unset: false,
  };
}

const pad2 = (n: number) => String(n).padStart(2, '0');

interface AnnouncementBarSectionProps {
  props?: any;
  device?: string;
  isEditorInteractive?: boolean;
  useEditorModel?: boolean;
}

export const AnnouncementBarSection: React.FC<AnnouncementBarSectionProps> = ({
  props: passedProps,
  device: passedDevice,
  isEditorInteractive = false,
  useEditorModel = false,
}) => {
  const navigate = useNavigate();
  const store = useEditorContextStore();
  const headerRows = store.headerRows;
  const {
    selectedPageId,
    navigateToPage,
    setRightSidebarOpen,
    isRightSidebarOpen,
    requestEditorSwitch,
    device: editorDevice,
  } = useLandingEditorStore();
  const theme = useSiteStore((s) => s.theme);
  const effectiveDevice = passedDevice || editorDevice || 'desktop';
  const isMobile = effectiveDevice === 'mobile';
  const isEditingHeader = selectedPageId === 'header-global';

  const previewRows =
    store.presetPreview?.isActive && store.presetPreview.editorType === 'header'
      ? (store.presetPreview.previewRows as HeaderRow[] | undefined)
      : undefined;
  const persistedRows = (passedProps?._headerEditor?.rows || passedProps?._headerRows) as
    | HeaderRow[]
    | undefined;
  const effectiveRows =
    previewRows ||
    (useEditorModel || isEditingHeader || headerRows.length > 0
      ? headerRows
      : persistedRows || headerRows);

  const row: HeaderRow | undefined = useMemo(() => {
    const found = effectiveRows.find(
      (r) =>
        r.type === 'announcement' ||
        r.id === 'row-announcement' ||
        r.id.includes('announcement'),
    );
    if (found) return found;
    if (isEditorInteractive) return undefined;
    const stack = createDefaultHeaderStack();
    return stack.find((r) => r.type === 'announcement');
  }, [effectiveRows, isEditorInteractive]);

  const elProps = (row?.elements?.[0]?.props || passedProps || {}) as Record<string, any>;
  const mode = resolveAnnouncementMode(elProps);
  const bgMode = resolveAnnouncementBgMode(row, elProps);
  const customFontFamily =
    elProps.fontFamily && elProps.fontFamily !== 'inherit' ? String(elProps.fontFamily) : '';

  useEffect(() => {
    if (customFontFamily) ensureGoogleFontLoaded(customFontFamily);
  }, [customFontFamily]);

  // Only render messages that actually have text content
  const allMessages = useMemo(() => resolveAnnouncementMessages(elProps), [elProps]);
  const messages = useMemo(
    () => allMessages.filter((m) => m.text.trim().length > 0 || m.code || m.ctaText || m.badge),
    [allMessages],
  );

  const [hovered, setHovered] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [timeLeft, setTimeLeft] = useState(() => computeTimeLeft(elProps.countdownTarget));

  const safeIdx = messages.length > 0 ? activeIdx % messages.length : 0;
  const activeMsg = messages[safeIdx];

  const autoRotate = elProps.autoRotate !== false;
  const rotateMs = Math.max(2000, Math.min(12000, Number(elProps.rotateInterval ?? 4500)));
  const pauseOnHover = elProps.pauseOnHover !== false;
  const showArrows = mode === 'carousel' && elProps.showArrows !== false && messages.length > 1;
  const showDots = mode === 'carousel' && Boolean(elProps.showDots) && messages.length > 1;
  const showCountdown = Boolean(elProps.showCountdown) && !timeLeft.unset;
  const countdownStyle: 'pills' | 'compact' | 'minimal' =
    elProps.countdownStyle === 'compact' || elProps.countdownStyle === 'minimal'
      ? elProps.countdownStyle
      : 'pills';
  const countdownLabel = elProps.countdownLabel ?? 'Ends in';
  const isDismissible = Boolean(elProps.dismissible);
  const marqueeSpeed = Math.max(12, Math.min(60, Number(elProps.marqueeSpeed ?? 26)));
  const marqueeDirection: 'left' | 'right' = elProps.marqueeDirection === 'right' ? 'right' : 'left';
  const marqueeGap = Math.max(24, Math.min(96, Number(elProps.marqueeGap ?? 48)));
  const marqueeSeparator: 'dot' | 'star' | 'slash' | 'none' =
    elProps.marqueeSeparator === 'star' ||
    elProps.marqueeSeparator === 'slash' ||
    elProps.marqueeSeparator === 'none'
      ? elProps.marqueeSeparator
      : 'dot';

  useEffect(() => {
    if (mode !== 'carousel' || !autoRotate || messages.length <= 1) return;
    if (pauseOnHover && hovered) return;
    const id = window.setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % messages.length);
    }, rotateMs);
    return () => window.clearInterval(id);
  }, [mode, autoRotate, messages.length, pauseOnHover, hovered, rotateMs]);

  useEffect(() => {
    if (!elProps.showCountdown) return;
    setTimeLeft(computeTimeLeft(elProps.countdownTarget));
    const id = window.setInterval(() => {
      setTimeLeft(computeTimeLeft(elProps.countdownTarget));
    }, 1000);
    return () => window.clearInterval(id);
  }, [elProps.showCountdown, elProps.countdownTarget]);

  if (!row || !row.isVisible || (dismissed && !isEditorInteractive)) return null;
  if (effectiveDevice === 'desktop' && row.responsive?.showOnDesktop === false) return null;
  if (effectiveDevice === 'tablet' && row.responsive?.showOnTablet === false) return null;
  if (effectiveDevice === 'mobile' && row.responsive?.showOnMobile === false) return null;

  const isEmpty = messages.length === 0 && !showCountdown;
  if (isEmpty && !isEditorInteractive) return null;

  // Theme-inherited colors & typography (supports Solid, Gradient, and Image backgrounds)
  const brandPrimary = theme?.palette?.brand?.primary || '#0f172a';
  const brandSecondary = theme?.palette?.brand?.secondary || '#1d4ed8';
  const gradFrom = elProps.gradientFrom || row.styling?.bgGradientFrom || brandPrimary;
  const gradTo = elProps.gradientTo || row.styling?.bgGradientTo || brandSecondary;
  const gradAngle = Number(elProps.gradientAngle ?? row.styling?.bgGradientAngle ?? 90);
  const bgImageUrl = elProps.bgImage || row.styling?.bgImage || '';
  const overlayColor = elProps.bgOverlayColor || row.styling?.bgOverlayColor || '#0f172a';
  const overlayOpacity = Math.max(0, Math.min(95, Number(elProps.bgOverlayOpacity ?? row.styling?.bgOverlayOpacity ?? 45))) / 100;

  const solidBg =
    row.styling?.bgColor && row.styling.bgColor !== 'inherit'
      ? row.styling.bgColor
      : elProps.bgColor && elProps.bgColor !== 'inherit'
      ? elProps.bgColor
      : 'var(--theme-brand-primary, #0f172a)';

  const rawCustomGradient = String(elProps.bgGradient || row.styling?.bgGradient || '')
    .trim()
    .replace(/^background(-image)?\s*:\s*/i, '')
    .replace(/;\s*$/, '')
    .trim();

  const bgCss =
    bgMode === 'gradient'
      ? rawCustomGradient || `linear-gradient(${gradAngle}deg, ${gradFrom}, ${gradTo})`
      : bgMode === 'image' && bgImageUrl
      ? solidBg
      : solidBg;

  const textColor =
    row.styling?.textColor && row.styling.textColor !== 'inherit'
      ? row.styling.textColor
      : elProps.textColor && elProps.textColor !== 'inherit'
      ? elProps.textColor
      : 'var(--theme-text-inverse, #ffffff)';
  const accentColor = elProps.accentColor || 'rgba(255, 255, 255, 0.22)';
  const barHeight = Math.max(28, Math.min(72, Number(row.layout?.height ?? elProps.barHeight ?? 40)));
  const fontSize = Math.max(11, Math.min(16, Number(elProps.fontSize ?? (isMobile ? 12 : 12.5))));
  const fontWeight = Number(elProps.fontWeight ?? 500);
  const letterSpacing = Number(elProps.letterSpacing ?? 0.2);
  const textTransform = elProps.textTransform || 'none';
  const fontFamily = customFontFamily || 'var(--theme-font-body)';
  const containerMaxWidth =
    mode === 'marquee' || row.layout?.container === 'full'
      ? '100%'
      : 'var(--theme-max-width, 1280px)';
  const textAlign =
    elProps.alignment === 'left' || elProps.alignment === 'right'
      ? elProps.alignment
      : 'center';

  const isSelected =
    isEditingHeader &&
    isRightSidebarOpen &&
    store.selectedTarget.type === 'row' &&
    store.selectedTarget.editorType === 'header' &&
    (store.selectedTarget.rowId === row.id ||
      store.selectedTarget.rowId === 'announcement-bar' ||
      store.selectedTarget.rowId.includes('announcement'));

  const handleBarClick = (e: React.MouseEvent) => {
    if (!isEditorInteractive) return;
    e.stopPropagation();
    const executeSelect = () => {
      if (selectedPageId !== 'header-global') {
        navigateToPage('header-global', row.id);
        navigate(getEditorPath('header-global', row.id));
        useEditorContextStore.getState().setEditorType('header');
      }
      store.selectTarget({ type: 'row', editorType: 'header', rowId: row.id });
      useLandingEditorStore.getState().setSelectedSectionId(row.id);
      setRightSidebarOpen(true);
    };
    if (selectedPageId !== 'header-global') {
      requestEditorSwitch({
        targetPageId: 'header-global',
        targetSectionId: row.id,
        targetName: 'Header Editor',
        onConfirm: executeSelect,
      });
      return;
    }
    executeSelect();
  };

  const handleCopyCode = (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    window.setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 1800);
  };

  const renderCountdown = () => {
    if (!showCountdown) return null;
    if (countdownStyle === 'minimal') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '5px',
            fontVariantNumeric: 'tabular-nums',
            fontWeight: 700,
            fontSize: `${Math.max(11, fontSize - 0.5)}px`,
            opacity: 0.96,
            whiteSpace: 'nowrap',
          }}
        >
          {countdownLabel && <span style={{ opacity: 0.8, fontWeight: 500 }}>{countdownLabel}</span>}
          <span>
            {timeLeft.d > 0 ? `${timeLeft.d}d ` : ''}
            {pad2(timeLeft.h)}:{pad2(timeLeft.m)}:{pad2(timeLeft.s)}
          </span>
        </span>
      );
    }
    if (countdownStyle === 'compact') {
      return (
        <span
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '2px 8px',
            borderRadius: '999px',
            backgroundColor: accentColor,
            fontVariantNumeric: 'tabular-nums',
            fontWeight: 700,
            fontSize: `${Math.max(10.5, fontSize - 1)}px`,
            whiteSpace: 'nowrap',
          }}
        >
          {timeLeft.d > 0 ? `${timeLeft.d}d ` : ''}
          {pad2(timeLeft.h)}h {pad2(timeLeft.m)}m {pad2(timeLeft.s)}s
        </span>
      );
    }
    const parts = [
      ...(timeLeft.d > 0 ? [{ v: pad2(timeLeft.d), l: 'd' }] : []),
      { v: pad2(timeLeft.h), l: 'h' },
      { v: pad2(timeLeft.m), l: 'm' },
      { v: pad2(timeLeft.s), l: 's' },
    ];
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', whiteSpace: 'nowrap' }}>
        {countdownLabel && !isMobile && (
          <span style={{ fontSize: `${Math.max(10.5, fontSize - 1)}px`, opacity: 0.85, marginRight: '2px' }}>
            {countdownLabel}
          </span>
        )}
        {parts.map((pt, i) => (
          <span
            key={i}
            style={{
              display: 'inline-flex',
              alignItems: 'baseline',
              gap: '1px',
              padding: '2px 5px',
              borderRadius: '4px',
              backgroundColor: accentColor,
              fontSize: `${Math.max(10.5, fontSize - 1)}px`,
              fontWeight: 700,
              fontVariantNumeric: 'tabular-nums',
              lineHeight: 1.2,
            }}
          >
            {pt.v}
            <span style={{ opacity: 0.72, fontWeight: 500, fontSize: '0.82em' }}>{pt.l}</span>
          </span>
        ))}
      </span>
    );
  };

  const renderMessageContent = (msg: AnnouncementMessageItem) => (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent:
          mode === 'split'
            ? 'flex-start'
            : textAlign === 'left'
            ? 'flex-start'
            : textAlign === 'right'
            ? 'flex-end'
            : 'center',
        flexWrap: isMobile && mode !== 'marquee' ? 'wrap' : 'nowrap',
        gap: isMobile ? '6px' : '9px',
        lineHeight: 1.35,
      }}
    >
      {msg.badge && (
        <span
          style={{
            padding: '1px 7px',
            borderRadius: 'var(--theme-badge-radius, 999px)',
            backgroundColor: accentColor,
            fontSize: `${Math.max(9.5, fontSize - 2.5)}px`,
            fontWeight: 700,
            letterSpacing: '0.04em',
            textTransform: 'uppercase',
            whiteSpace: 'nowrap',
          }}
        >
          {msg.badge}
        </span>
      )}
      {(msg.customIconUrl || (msg.icon && msg.icon !== 'none')) && (
        <span style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0, opacity: 0.92 }}>
          <RenderedPlatformIcon
            iconType={msg.icon || 'sparkles'}
            customIconUrl={msg.customIconUrl}
            size={Math.max(13, fontSize + 1)}
            color="currentColor"
          />
        </span>
      )}
      {msg.text && (
        <span style={{ letterSpacing: `${letterSpacing}px`, textTransform: textTransform as any }}>
          {msg.text}
        </span>
      )}
      {msg.code && (
        <button
          type="button"
          onClick={(e) => handleCopyCode(e, msg.code!)}
          title="Click to copy promo code"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '4px',
            padding: '2px 7px',
            borderRadius: '4px',
            border: '1px dashed currentColor',
            backgroundColor: 'rgba(255, 255, 255, 0.14)',
            color: 'inherit',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: `${Math.max(10.5, fontSize - 1)}px`,
            fontWeight: 700,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            opacity: 0.95,
          }}
        >
          {copiedCode === msg.code ? <Check size={11} /> : <Copy size={11} />}
          <span>{copiedCode === msg.code ? 'Copied!' : msg.code}</span>
        </button>
      )}
      {msg.ctaText && (
        <a
          href={msg.link || '#'}
          onClick={(e) => {
            if (isEditorInteractive) {
              e.preventDefault();
              handleBarClick(e);
            }
          }}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '3px',
            color: 'inherit',
            fontFamily: 'var(--theme-font-button)',
            fontWeight: 700,
            fontSize: `${Math.max(11, fontSize - 0.5)}px`,
            textDecoration: elProps.ctaStyle === 'pill' ? 'none' : 'underline',
            textUnderlineOffset: '3px',
            padding: elProps.ctaStyle === 'pill' ? '2px 9px' : 0,
            borderRadius: elProps.ctaStyle === 'pill' ? 'var(--theme-btn-primary-radius, 999px)' : 0,
            backgroundColor: elProps.ctaStyle === 'pill' ? accentColor : 'transparent',
            whiteSpace: 'nowrap',
          }}
        >
          <span>{msg.ctaText}</span>
          <ArrowRight size={12} />
        </a>
      )}
    </span>
  );

  const sepGlyph =
    marqueeSeparator === 'star'
      ? '✦'
      : marqueeSeparator === 'slash'
      ? '/'
      : marqueeSeparator === 'dot'
      ? '•'
      : '';

  const showBorderBottom = Boolean(row.styling?.borderBottom);
  const borderColor = row.styling?.borderColor || 'rgba(255, 255, 255, 0.16)';

  return (
    <div
      id={`header-row-${row.id}`}
      data-header-row-id={row.id}
      data-header-row-type="announcement"
      className={`${styles.headerRow} ${isEditorInteractive ? styles.headerRowEditable : ''} ${
        isSelected ? styles.headerRowSelected : ''
      } ${hovered && !isSelected && isEditingHeader ? styles.headerRowHovered : ''}`}
      onClick={handleBarClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: bgCss,
        backgroundImage: bgMode === 'image' && bgImageUrl ? `url("${bgImageUrl}")` : undefined,
        backgroundSize: bgMode === 'image' ? 'cover' : undefined,
        backgroundPosition: bgMode === 'image' ? 'center' : undefined,
        color: textColor,
        fontFamily,
        fontSize: `${fontSize}px`,
        fontWeight,
        minHeight: `${barHeight}px`,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        position: 'relative',
        borderBottom: showBorderBottom ? `1px solid ${borderColor}` : 'none',
        overflow: 'hidden',
      }}
    >
      {bgMode === 'image' && bgImageUrl && overlayOpacity > 0 && (
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            backgroundColor: overlayColor,
            opacity: overlayOpacity,
            pointerEvents: 'none',
            zIndex: 0,
          }}
        />
      )}
      <div style={{ position: 'relative', zIndex: 1, width: '100%' }}>
      {isEmpty ? (
        <div
          style={{
            width: '100%',
            padding: '8px 16px',
            textAlign: 'center',
            fontSize: '12px',
            opacity: 0.72,
            letterSpacing: '0.01em',
          }}
        >
          Announcement Bar — add a message in the right panel
        </div>
      ) : mode === 'marquee' && messages.length > 0 ? (
        <div
          style={{
            width: '100%',
            overflow: 'hidden',
            padding: `${isMobile ? 7 : 8}px 0`,
            display: 'flex',
            alignItems: 'center',
            position: 'relative',
          }}
        >
          <div
            className={styles.marqueeTrack}
            style={{
              gap: `${marqueeGap}px`,
              paddingRight: `${marqueeGap}px`,
              animationDuration: `${marqueeSpeed}s`,
              animationDirection: marqueeDirection === 'right' ? 'reverse' : 'normal',
              animationPlayState: pauseOnHover && hovered ? 'paused' : 'running',
            }}
          >
            {[0, 1].map((dup) => (
              <div
                key={dup}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: `${marqueeGap}px`,
                  flexShrink: 0,
                }}
              >
                {[...messages, ...messages].map((msg, i) => (
                  <React.Fragment key={`${dup}-${i}`}>
                    {renderMessageContent(msg)}
                    {showCountdown && i === 0 && renderCountdown()}
                    {sepGlyph && (
                      <span aria-hidden="true" style={{ opacity: 0.45, fontSize: '0.85em' }}>
                        {sepGlyph}
                      </span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            ))}
          </div>
          {isDismissible && (
            <button
              type="button"
              aria-label="Dismiss announcement"
              onClick={(e) => {
                e.stopPropagation();
                setDismissed(true);
              }}
              style={{
                position: 'absolute',
                right: '8px',
                top: '50%',
                transform: 'translateY(-50%)',
                border: 'none',
                background: 'rgba(15, 23, 42, 0.22)',
                color: 'inherit',
                borderRadius: '50%',
                width: '22px',
                height: '22px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                backdropFilter: 'blur(4px)',
              }}
            >
              <X size={13} />
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            width: '100%',
            maxWidth: containerMaxWidth,
            margin: '0 auto',
            padding: `${isMobile ? 7 : 6}px ${isMobile ? 12 : 20}px`,
            display: 'flex',
            alignItems: 'center',
            justifyContent:
              mode === 'split'
                ? 'space-between'
                : textAlign === 'left'
                ? 'flex-start'
                : textAlign === 'right'
                ? 'flex-end'
                : 'center',
            flexWrap: mode === 'split' && isMobile ? 'wrap' : 'nowrap',
            gap: isMobile ? '8px' : '14px',
            boxSizing: 'border-box',
            position: 'relative',
          }}
        >
          {showArrows && (
            <button
              type="button"
              aria-label="Previous announcement"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIdx((prev) => (prev - 1 + messages.length) % messages.length);
              }}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'inherit',
                opacity: 0.78,
                cursor: 'pointer',
                padding: '3px',
                display: 'inline-flex',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <ChevronLeft size={15} />
            </button>
          )}

          <div
            key={activeMsg?.id || safeIdx}
            style={{
              flex: mode === 'split' ? '1 1 auto' : mode === 'carousel' ? '1 1 auto' : undefined,
              display: 'flex',
              alignItems: 'center',
              justifyContent:
                mode === 'split'
                  ? 'flex-start'
                  : textAlign === 'left'
                  ? 'flex-start'
                  : textAlign === 'right'
                  ? 'flex-end'
                  : 'center',
              flexWrap: 'wrap',
              gap: '10px',
              minWidth: 0,
              textAlign,
              transition: 'opacity var(--theme-motion-duration, 220ms) var(--theme-motion-ease, ease)',
            }}
          >
            {activeMsg && renderMessageContent(activeMsg)}
            {mode !== 'split' && showCountdown && renderCountdown()}
          </div>

          {mode === 'split' && showCountdown && (
            <div style={{ flexShrink: 0 }}>{renderCountdown()}</div>
          )}

          {showArrows && (
            <button
              type="button"
              aria-label="Next announcement"
              onClick={(e) => {
                e.stopPropagation();
                setActiveIdx((prev) => (prev + 1) % messages.length);
              }}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'inherit',
                opacity: 0.78,
                cursor: 'pointer',
                padding: '3px',
                display: 'inline-flex',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <ChevronRight size={15} />
            </button>
          )}

          {isDismissible && (
            <button
              type="button"
              aria-label="Dismiss announcement"
              onClick={(e) => {
                e.stopPropagation();
                setDismissed(true);
              }}
              style={{
                border: 'none',
                background: 'transparent',
                color: 'inherit',
                opacity: 0.78,
                cursor: 'pointer',
                padding: '3px',
                display: 'inline-flex',
                alignItems: 'center',
                flexShrink: 0,
              }}
            >
              <X size={14} />
            </button>
          )}
        </div>
      )}

      {showDots && (
        <div style={{ display: 'flex', justifyContent: 'center', gap: '5px', paddingBottom: '5px' }}>
          {messages.map((_, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Slide ${i + 1}`}
              onClick={(e) => {
                e.stopPropagation();
                setActiveIdx(i);
              }}
              style={{
                width: i === safeIdx ? '14px' : '5px',
                height: '5px',
                padding: 0,
                border: 'none',
                borderRadius: '999px',
                backgroundColor: 'currentColor',
                opacity: i === safeIdx ? 0.95 : 0.35,
                cursor: 'pointer',
                transition: 'all 0.18s ease',
              }}
            />
          ))}
        </div>
      )}
      </div>
    </div>
  );
};

export default AnnouncementBarSection;
