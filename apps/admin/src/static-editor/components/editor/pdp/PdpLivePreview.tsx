// ============================================================
// PDP BUILDER — LIVE PRODUCT DETAIL PAGE PREVIEW (CENTER PANEL)
// Dynamic product rendering, interactive components, responsive modes,
// click-to-select, and dynamic content-based layout reflow
// ============================================================

import React, { useState, useEffect } from 'react';
import {
  ChevronDown,
  Star,
  CheckCircle2,
  RotateCcw,
  Plus,
  Minus,
  ChevronRight,
  ChevronLeft,
  MapPin,
  Check,
  X,
  Ruler,
  Folder,
  Share2,
  CreditCard,
  Copy,
  Clock,
  Flame,
  Lock,
} from 'lucide-react';
import { usePdpStore } from './pdpStore';
import { useLandingEditorStore } from '../../../store/landingEditorStore';
import { useSiteStore } from '../../../store/siteStore';
import type { PdpBlock } from './types/pdpBlockTypes';
import { resolveBlockZone, isProductInfoBlock, isTemplateSection } from './pdpBlockRegistry';
import { evaluateBlockVisibility } from './pdpVisibilityEngine';
import { RenderedPlatformIcon } from '../ui/IconPickerControl';
import { getEffectsOverrideAttrs, getEffectsOverrideCss } from '../ui/EffectsMotionOverrideControls';
import styles from './pdp.module.css';

const COLOR_HEX_MAP: Record<string, string> = {
  black: '#111827',
  white: '#ffffff',
  slate: '#475569',
  gray: '#6b7280',
  grey: '#6b7280',
  silver: '#cbd5e1',
  blue: '#2563eb',
  navy: '#1e3a8a',
  red: '#dc2626',
  burgundy: '#881337',
  green: '#16a34a',
  emerald: '#059669',
  olive: '#556b2f',
  yellow: '#eab308',
  gold: '#d97706',
  orange: '#ea580c',
  purple: '#9333ea',
  pink: '#ec4899',
  rose: '#f43f5e',
  rosegold: '#b76e79',
  'rose gold': '#b76e79',
  brown: '#78350f',
  tan: '#d2b48c',
  beige: '#f5f5dc',
  cream: '#fffdd0',
  cyan: '#06b6d4',
  teal: '#0d9488',
};

const resolveColorHex = (colorName: string): string => {
  const clean = colorName.toLowerCase().trim();
  if (COLOR_HEX_MAP[clean]) return COLOR_HEX_MAP[clean];
  for (const [k, v] of Object.entries(COLOR_HEX_MAP)) {
    if (clean.includes(k)) return v;
  }
  return '#cbd5e1';
};

interface PdpLivePreviewProps {
  overrideDevice?: string;
}

export const PdpLivePreview: React.FC<PdpLivePreviewProps> = ({ overrideDevice }) => {
  const {
    getActiveTemplate,
    getSelectedProduct,
    selectedBlockId: rawSelectedBlockId,
    setPreviewDevice,
    selectBlock,
    products,
    selectProduct,
    openComponentLibrary,
  } = usePdpStore();

  const storeDevice = useLandingEditorStore(state => state.device);
  const activePanel = useLandingEditorStore(state => state.activePanel);
  const selectedPageId = useLandingEditorStore(state => state.selectedPageId);
  const isRightSidebarOpen = useLandingEditorStore(state => state.isRightSidebarOpen);
  const isFullPageMode = useLandingEditorStore(state => state.isFullPageMode);
  const setRightSidebarOpen = useLandingEditorStore(state => state.setRightSidebarOpen);
  const isInEditorMode = activePanel === 'pages' && selectedPageId === 'product-details-page' && !isFullPageMode;
  const selectedBlockId =
    activePanel === 'pages' && selectedPageId === 'product-details-page' && isRightSidebarOpen
      ? rawSelectedBlockId
      : null;
  const currentDevice = ((overrideDevice || (storeDevice === 'all' ? 'desktop' : storeDevice) || 'desktop')) as 'desktop' | 'tablet' | 'mobile';

  // Synchronize preview device with topbar device selector
  useEffect(() => {
    if (['desktop', 'tablet', 'mobile'].includes(currentDevice)) {
      setPreviewDevice(currentDevice);
    }
  }, [currentDevice, setPreviewDevice]);

  const activeTemplate = getActiveTemplate();
  const product = getSelectedProduct();

  // Interactive component states inside the preview
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });
  const [lensCoords, setLensCoords] = useState<{ x: number; y: number; w: number; h: number } | null>(null);
  const touchStartXRef = React.useRef<number | null>(null);
  const [isLightboxOpen, setIsLightboxOpen] = useState(false);
  const [selectedVariants, setSelectedVariants] = useState<Record<string, string>>({});
  const [quantity, setQuantity] = useState(1);
  const [isDescriptionExpanded, setIsDescriptionExpanded] = useState(false);
  const [expandedFaqs, setExpandedFaqs] = useState<Record<number, boolean>>({ 0: true });
  const [deliveryZip, setDeliveryZip] = useState('');
  const [deliveryResult, setDeliveryResult] = useState<string | null>(null);
  const [isSizeGuideOpen, setIsSizeGuideOpen] = useState(false);

  const handleBlockClick = (blockId: string, e?: React.MouseEvent) => {
    const landingStore = useLandingEditorStore.getState();
    if (landingStore.activePanel !== 'pages') return;
    if (e) e.stopPropagation();
    const executeSelect = () => {
      if (landingStore.selectedPageId !== 'product-details-page') {
        landingStore.navigateToPage('product-details-page');
      }
      selectBlock(blockId);
      landingStore.setRightSidebarOpen(true);
    };

    if (landingStore.selectedPageId !== 'product-details-page' && landingStore.pagesNavLevel === 'page-detail') {
      landingStore.requestEditorSwitch({
        targetPageId: 'product-details-page',
        targetName: 'Product Detail Page Builder',
        onConfirm: executeSelect,
      });
      return;
    }
    executeSelect();
  };

  // Handle variant selection
  const handleVariantSelect = (variantId: string, option: string) => {
    setSelectedVariants(prev => ({ ...prev, [variantId]: option }));
  };

  // Handle postal code delivery test
  const handleCheckDelivery = () => {
    if (!deliveryZip.trim()) return;
    setDeliveryResult(`Estimated delivery by this Thursday to ${deliveryZip.trim()}`);
  };

  // Compute effective price delta from currently selected variants
  const activeVariantPriceDelta = (product.variants || []).reduce((sum, v) => {
    const chosen = selectedVariants[v.id] || v.selectedOption || v.options[0];
    const optDelta = v.optionPriceDeltas?.[chosen] ?? v.priceDelta ?? 0;
    return sum + optDelta;
  }, 0);

  // Merge base design with active viewport responsive overrides
  const getEffectiveDesign = (block: PdpBlock) => {
    const base = block.design || {};
    const ov = base.responsive?.[currentDevice] || {};
    return {
      ...base,
      ...ov,
      padding: ov.padding || base.padding,
      margin: ov.margin || base.margin,
    };
  };

  // ────────────────────────────────────────────────────────────
  // RENDER INDIVIDUAL BLOCKS
  // ────────────────────────────────────────────────────────────
  const renderBlockContent = (block: PdpBlock) => {
    const c = block.content || {};
    const d = getEffectiveDesign(block);

    switch (block.type) {
      // ── 1. PRODUCT MEDIA ──
      case 'media_gallery': {
        const images = product.images || [];
        const desktopLayout = activeTemplate.desktopMediaLayout || (c.thumbnailPosition === 'left' ? 'thumbnails-left' : 'thumbnails-bottom');
        const mobileLayout = activeTemplate.mobileMediaLayout || 'carousel';
        // Block-level zoomMode takes priority over legacy template imageZoom
        const effectiveZoomMode: 'none' | 'hover' | 'cursor' | 'lens' =
          c.zoomMode ||
          (c.enableZoom === false
            ? 'none'
            : activeTemplate.imageZoom === 'hover'
            ? 'hover'
            : c.enableZoom
            ? 'cursor'
            : 'none');
        const zoomScale = Math.max(1.25, Math.min(4, Number(c.zoomLevel) || 2));
        const ratio = c.aspectRatio || '1:1';
        const isContain = c.imageFit === 'contain';
        const stageBg = isContain ? (c.imageBgColor || '#f8fafc') : '#f8fafc';
        const stagePadding = isContain ? '16px' : '0px';
        const thumbShapeRadius = c.thumbnailShape === 'sharp' ? '0px' : c.thumbnailShape === 'soft' ? '16px' : '8px';
        const activeThumbStyle: 'border' | 'fade' | 'scale' = c.activeThumbStyle || 'border';
        const arrowStyle: 'light' | 'dark' | 'minimal' | 'off' =
          c.arrowStyle || (c.showNavArrows === false ? 'off' : 'light');
        const showArrows = arrowStyle !== 'off' && images.length > 1;
        const showCounter = c.showCounter !== false && images.length > 1;
        const currentImg = images[selectedImageIdx] || images[0] || 'https://via.placeholder.com/600';

        const ratioStyle: React.CSSProperties = {
          aspectRatio:
            ratio === '1:1'
              ? '1 / 1'
              : ratio === '3:4'
              ? '3 / 4'
              : ratio === '2:3'
              ? '2 / 3'
              : ratio === '4:3'
              ? '4 / 3'
              : ratio === '16:9'
              ? '16 / 9'
              : 'auto',
          ...(ratio === 'auto' ? { maxHeight: '620px' } : {}),
        };

        const arrowBtnVisual: React.CSSProperties =
          arrowStyle === 'dark'
            ? { background: 'rgba(15, 23, 42, 0.82)', color: '#ffffff', border: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.22)' }
            : arrowStyle === 'minimal'
            ? { background: 'transparent', color: '#0f172a', border: 'none', boxShadow: 'none' }
            : { background: 'rgba(255, 255, 255, 0.92)', color: '#0f172a', border: 'none', boxShadow: '0 2px 8px rgba(0,0,0,0.16)' };

        const thumbSizePx = c.thumbnailSize === 'small' ? 52 : c.thumbnailSize === 'large' ? 84 : 68;

        const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
          if (effectiveZoomMode !== 'cursor' && effectiveZoomMode !== 'lens') return;
          const rect = e.currentTarget.getBoundingClientRect();
          const xPx = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
          const yPx = Math.max(0, Math.min(rect.height, e.clientY - rect.top));
          const xPct = rect.width > 0 ? (xPx / rect.width) * 100 : 50;
          const yPct = rect.height > 0 ? (yPx / rect.height) * 100 : 50;
          setZoomOrigin({ x: xPct, y: yPct });
          if (effectiveZoomMode === 'lens') {
            setLensCoords({ x: xPx, y: yPx, w: rect.width, h: rect.height });
          }
        };

        const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
          if (c.mobileSwipe === false) return;
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        };

        const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
          if (c.mobileSwipe === false || touchStartXRef.current === null || images.length <= 1) return;
          const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
          const delta = endX - touchStartXRef.current;
          touchStartXRef.current = null;
          if (Math.abs(delta) > 40) {
            if (delta < 0) {
              setSelectedImageIdx((prev) => (prev === images.length - 1 ? 0 : prev + 1));
            } else {
              setSelectedImageIdx((prev) => (prev === 0 ? images.length - 1 : prev - 1));
            }
          }
        };

        const getImgTransformStyle = (): React.CSSProperties => {
          if (effectiveZoomMode === 'hover' && isZoomed) {
            return { transform: `scale(${zoomScale})`, transformOrigin: 'center center', transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)' };
          }
          if (effectiveZoomMode === 'cursor' && isZoomed) {
            return { transform: `scale(${zoomScale})`, transformOrigin: `${zoomOrigin.x}% ${zoomOrigin.y}%`, transition: 'transform 0.12s ease-out' };
          }
          return { transform: 'scale(1)', transformOrigin: 'center center', transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)' };
        };

        // ── Mobile layout handling ──
        if (currentDevice === 'mobile') {
          if (mobileLayout === 'stacked') {
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {images.map((imgUrl, idx) => (
                  <div
                    key={idx}
                    style={{
                      borderRadius: `${d.borderRadius || 12}px`,
                      overflow: 'hidden',
                      background: stageBg,
                      padding: stagePadding,
                      boxSizing: 'border-box',
                      border: d.border || '1px solid #e2e8f0',
                      ...ratioStyle,
                    }}
                  >
                    <img
                      src={imgUrl}
                      alt={`${product.name} ${idx + 1}`}
                      style={{ width: '100%', height: '100%', objectFit: isContain ? 'contain' : 'cover', display: 'block' }}
                    />
                  </div>
                ))}
              </div>
            );
          }

          // Mobile Carousel with real touch swipe / dot indicator
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                style={{
                  position: 'relative',
                  borderRadius: `${d.borderRadius || 12}px`,
                  overflow: 'hidden',
                  background: stageBg,
                  padding: stagePadding,
                  boxSizing: 'border-box',
                  border: d.border || '1px solid #e2e8f0',
                  ...ratioStyle,
                }}
              >
                <img
                  src={currentImg}
                  alt={product.name}
                  style={{ width: '100%', height: '100%', objectFit: c.imageFit || 'cover' }}
                />

                {images.length > 1 && (
                  <>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedImageIdx(prev => (prev === 0 ? images.length - 1 : prev - 1));
                      }}
                      style={{
                        position: 'absolute',
                        left: '8px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '30px',
                        height: '30px',
                        borderRadius: '50%',
                        background: 'rgba(255, 255, 255, 0.9)',
                        border: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                      }}
                    >
                      <ChevronLeft size={16} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedImageIdx(prev => (prev === images.length - 1 ? 0 : prev + 1));
                      }}
                      style={{
                        position: 'absolute',
                        right: '8px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        width: '30px',
                        height: '30px',
                        borderRadius: '50%',
                        background: 'rgba(255, 255, 255, 0.9)',
                        border: 'none',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                      }}
                    >
                      <ChevronRight size={16} />
                    </button>
                  </>
                )}
              </div>

              {images.length > 1 && (
                <div style={{ display: 'flex', justifyContent: 'center', gap: '6px', padding: '4px 0' }}>
                  {images.map((_, dotIdx) => (
                    <button
                      key={dotIdx}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedImageIdx(dotIdx);
                      }}
                      style={{
                        width: selectedImageIdx === dotIdx ? '18px' : '6px',
                        height: '6px',
                        borderRadius: '999px',
                        border: 'none',
                        background: selectedImageIdx === dotIdx ? 'var(--theme-brand-primary, #000000)' : 'var(--theme-border-border, #cbd5e1)',
                        padding: 0,
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                      }}
                    />
                  ))}
                </div>
              )}
            </div>
          );
        }

        // ── Desktop / Tablet layouts ──
        // Determine effective thumbnail position: block's own thumbnailPosition takes priority
        // whenever template layout is a thumbnail layout (or unset); grid-2 / stacked / carousel
        // are respected when explicitly chosen at the template level.
        const rawThumbPos = (c.thumbnailPosition as 'top' | 'bottom' | 'left' | 'right' | undefined);
        const isTemplateOverrideLayout =
          desktopLayout === 'stacked' || desktopLayout === 'grid-2' || desktopLayout === 'carousel';
        const effectiveThumbPos: 'top' | 'bottom' | 'left' | 'right' =
          rawThumbPos ||
          (desktopLayout === 'thumbnails-left'
            ? 'left'
            : desktopLayout === 'thumbnails-right'
            ? 'right'
            : desktopLayout === 'thumbnails-top'
            ? 'top'
            : 'bottom');
        const effectiveAlign: 'left' | 'center' | 'right' = c.thumbnailAlignment || 'center';
        const effectivePlacement: 'inner' | 'outer' = c.thumbnailPlacement || 'outer';
        const thumbGap = typeof c.gap === 'number' ? c.gap : 12;
        const maxVisibleThumbs = Math.max(1, Number(c.visibleThumbnails) || images.length || 5);
        const displayedThumbs = images.slice(0, maxVisibleThumbs);
        const overflowCount = Math.max(0, images.length - maxVisibleThumbs);
        // Never hijack editor clicks with the fullscreen lightbox modal while editing.
        const canOpenLightbox = !isInEditorMode && c.enableLightbox !== false && (effectiveZoomMode !== 'none' || c.enableLightbox === true);

        const isVerticalThumbs = effectiveThumbPos === 'left' || effectiveThumbPos === 'right';
        const isInnerFloating = effectivePlacement === 'inner';
        const axisJustify =
          effectiveAlign === 'left'
            ? 'flex-start'
            : effectiveAlign === 'right'
            ? 'flex-end'
            : 'center';
        const horizontalJustify = axisJustify;

        if (!isTemplateOverrideLayout || desktopLayout === 'carousel') {
          if (desktopLayout === 'carousel') {
            return (
              <div style={{ display: 'flex', flexDirection: 'column', gap: `${thumbGap}px` }}>
                <div
                  style={{
                    position: 'relative',
                    borderRadius: `${d.borderRadius || 12}px`,
                    overflow: 'hidden',
                    background: stageBg,
                    padding: stagePadding,
                    boxSizing: 'border-box',
                    border: d.border || '1px solid #e2e8f0',
                    ...ratioStyle,
                    cursor: effectiveZoomMode === 'lens' ? 'crosshair' : effectiveZoomMode === 'cursor' ? 'zoom-in' : canOpenLightbox ? 'zoom-in' : 'default',
                  }}
                  onMouseEnter={() => effectiveZoomMode !== 'none' && setIsZoomed(true)}
                  onMouseMove={handleStageMouseMove}
                  onMouseLeave={() => {
                    setIsZoomed(false);
                    setLensCoords(null);
                  }}
                  onClick={() => canOpenLightbox && setIsLightboxOpen(true)}
                >
                  <img
                    src={currentImg}
                    alt={product.name}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: isContain ? 'contain' : 'cover',
                      display: 'block',
                      ...getImgTransformStyle(),
                    }}
                  />
                  {effectiveZoomMode === 'lens' && lensCoords && (
                    <div
                      aria-hidden="true"
                      style={{
                        position: 'absolute',
                        left: `${lensCoords.x - 68}px`,
                        top: `${lensCoords.y - 68}px`,
                        width: '136px',
                        height: '136px',
                        borderRadius: '50%',
                        border: '2px solid rgba(255,255,255,0.95)',
                        boxShadow: '0 6px 20px rgba(15,23,42,0.28)',
                        backgroundImage: `url("${currentImg}")`,
                        backgroundRepeat: 'no-repeat',
                        backgroundSize: `${lensCoords.w * zoomScale}px ${lensCoords.h * zoomScale}px`,
                        backgroundPosition: `${-(lensCoords.x * zoomScale - 68)}px ${-(lensCoords.y * zoomScale - 68)}px`,
                        pointerEvents: 'none',
                        zIndex: 8,
                      }}
                    />
                  )}
                  {showCounter && (
                    <div style={{
                      position: 'absolute', bottom: '12px', right: '12px', zIndex: 7,
                      padding: '4px 10px', borderRadius: '999px',
                      background: 'rgba(15, 23, 42, 0.72)', color: '#ffffff',
                      fontSize: '11.5px', fontWeight: 600, backdropFilter: 'blur(4px)',
                    }}>
                      {selectedImageIdx + 1} / {images.length}
                    </div>
                  )}
                  {showArrows && (
                    <>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedImageIdx((prev) => (prev === 0 ? images.length - 1 : prev - 1));
                        }}
                        style={{
                          position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)',
                          width: '36px', height: '36px', borderRadius: '50%',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          cursor: 'pointer', zIndex: 7, ...arrowBtnVisual,
                        }}
                      >
                        <ChevronLeft size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedImageIdx((prev) => (prev === images.length - 1 ? 0 : prev + 1));
                        }}
                        style={{
                          position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)',
                          width: '36px', height: '36px', borderRadius: '50%',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                          cursor: 'pointer', zIndex: 7, ...arrowBtnVisual,
                        }}
                      >
                        <ChevronRight size={18} />
                      </button>
                    </>
                  )}
                </div>
                {c.showPagination !== false && images.length > 1 && (
                  <div style={{ display: 'flex', justifyContent: horizontalJustify, gap: '7px', padding: '2px 0' }}>
                    {images.map((_, dotIdx) => (
                      <button
                        key={dotIdx}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedImageIdx(dotIdx);
                        }}
                        style={{
                          width: selectedImageIdx === dotIdx ? '22px' : '7px',
                          height: '7px',
                          borderRadius: '999px',
                          border: 'none',
                          background: selectedImageIdx === dotIdx ? 'var(--theme-brand-primary, #0f172a)' : '#cbd5e1',
                          padding: 0,
                          cursor: 'pointer',
                          transition: 'all 0.2s ease',
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          }

          const thumbnailsList = (
            <div
              data-thumb-position={effectiveThumbPos}
              data-thumb-alignment={effectiveAlign}
              data-thumb-placement={effectivePlacement}
              style={{
                display: 'flex',
                flexDirection: isVerticalThumbs ? 'column' : 'row',
                justifyContent: axisJustify,
                alignItems: 'center',
                gap: '8px',
                overflowX: isVerticalThumbs ? 'hidden' : 'auto',
                overflowY: isVerticalThumbs ? 'auto' : 'hidden',
                padding: isInnerFloating ? '6px' : '4px',
                maxHeight: isVerticalThumbs ? (isInnerFloating ? 'calc(100% - 20px)' : '520px') : undefined,
                maxWidth: !isVerticalThumbs && isInnerFloating ? 'calc(100% - 20px)' : undefined,
                ...(isVerticalThumbs && !isInnerFloating ? { alignSelf: 'stretch' } : {}),
                ...(isInnerFloating
                  ? {
                      position: 'absolute' as const,
                      ...(isVerticalThumbs
                        ? {
                            [effectiveThumbPos === 'left' ? 'left' : 'right']: '10px',
                            top: effectiveAlign === 'left' ? '10px' : effectiveAlign === 'right' ? undefined : '50%',
                            bottom: effectiveAlign === 'right' ? '10px' : undefined,
                            transform: effectiveAlign === 'center' ? 'translateY(-50%)' : undefined,
                          }
                        : {
                            [effectiveThumbPos === 'top' ? 'top' : 'bottom']: '10px',
                            left: effectiveAlign === 'left' ? '10px' : effectiveAlign === 'right' ? undefined : '50%',
                            right: effectiveAlign === 'right' ? '10px' : undefined,
                            transform: effectiveAlign === 'center' ? 'translateX(-50%)' : undefined,
                          }),
                      zIndex: 5,
                      borderRadius: '10px',
                      backgroundColor: 'rgba(255, 255, 255, 0.8)',
                      backdropFilter: 'blur(8px)',
                      boxShadow: '0 4px 14px rgba(15, 23, 42, 0.14)',
                    }
                  : {}),
              }}
            >
              {displayedThumbs.map((imgUrl, idx) => {
                const isActiveThumb = selectedImageIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedImageIdx(idx);
                    }}
                    style={{
                      width: `${thumbSizePx}px`,
                      height: `${thumbSizePx}px`,
                      flexShrink: 0,
                      borderRadius: thumbShapeRadius,
                      border:
                        activeThumbStyle === 'border'
                          ? isActiveThumb
                            ? '2px solid var(--theme-brand-primary, #0f172a)'
                            : '1px solid var(--theme-border-border, #e2e8f0)'
                          : '1px solid var(--theme-border-border, #e2e8f0)',
                      opacity: activeThumbStyle === 'fade' ? (isActiveThumb ? 1 : 0.45) : 1,
                      transform: activeThumbStyle === 'scale' && isActiveThumb ? 'scale(1.07)' : 'scale(1)',
                      boxShadow: activeThumbStyle === 'scale' && isActiveThumb ? '0 4px 12px rgba(15, 23, 42, 0.18)' : 'none',
                      padding: '2px',
                      background: '#ffffff',
                      cursor: 'pointer',
                      overflow: 'hidden',
                      transition: 'all 0.15s ease',
                    }}
                  >
                    <img
                      src={imgUrl}
                      alt={`Thumbnail ${idx + 1}`}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: isContain ? 'contain' : 'cover',
                        borderRadius: c.thumbnailShape === 'sharp' ? '0px' : c.thumbnailShape === 'soft' ? '14px' : '6px',
                        display: 'block',
                      }}
                    />
                  </button>
                );
              })}
              {overflowCount > 0 && (
                <button
                  type="button"
                  title={`View all ${images.length} images`}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (canOpenLightbox) {
                      setSelectedImageIdx(maxVisibleThumbs);
                      setIsLightboxOpen(true);
                    }
                  }}
                  style={{
                    width: `${thumbSizePx}px`,
                    height: `${thumbSizePx}px`,
                    flexShrink: 0,
                    borderRadius: '8px',
                    border: '1px solid #cbd5e1',
                    background: '#f1f5f9',
                    color: '#334155',
                    fontSize: '13px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  +{overflowCount}
                </button>
              )}
            </div>
          );

          const mainStage = (
            <div
              style={{
                flex: 1,
                minWidth: 0,
                position: 'relative',
                borderRadius: `${d.borderRadius || 12}px`,
                overflow: 'hidden',
                background: stageBg,
                padding: stagePadding,
                boxSizing: 'border-box',
                border: d.border || '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                ...ratioStyle,
                cursor: effectiveZoomMode === 'lens' ? 'crosshair' : effectiveZoomMode === 'cursor' ? 'zoom-in' : canOpenLightbox ? 'zoom-in' : 'default',
              }}
              onMouseEnter={() => effectiveZoomMode !== 'none' && setIsZoomed(true)}
              onMouseMove={handleStageMouseMove}
              onMouseLeave={() => {
                setIsZoomed(false);
                setLensCoords(null);
              }}
              onClick={() => {
                if (canOpenLightbox) {
                  setIsLightboxOpen(true);
                }
              }}
            >
              <img
                src={currentImg}
                alt={product.name}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: isContain ? 'contain' : 'cover',
                  display: 'block',
                  ...getImgTransformStyle(),
                }}
              />

              {/* Floating Magnifying Lens when zoomMode === 'lens' */}
              {effectiveZoomMode === 'lens' && lensCoords && (
                <div
                  aria-hidden="true"
                  style={{
                    position: 'absolute',
                    left: `${lensCoords.x - 68}px`,
                    top: `${lensCoords.y - 68}px`,
                    width: '136px',
                    height: '136px',
                    borderRadius: '50%',
                    border: '2px solid rgba(255,255,255,0.95)',
                    boxShadow: '0 6px 20px rgba(15,23,42,0.28)',
                    backgroundImage: `url("${currentImg}")`,
                    backgroundRepeat: 'no-repeat',
                    backgroundSize: `${lensCoords.w * zoomScale}px ${lensCoords.h * zoomScale}px`,
                    backgroundPosition: `${-(lensCoords.x * zoomScale - 68)}px ${-(lensCoords.y * zoomScale - 68)}px`,
                    pointerEvents: 'none',
                    zIndex: 8,
                  }}
                />
              )}

              {/* Image Counter Badge */}
              {showCounter && (
                <div
                  style={{
                    position: 'absolute',
                    bottom: isInnerFloating && effectiveThumbPos === 'bottom' ? `${thumbSizePx + 30}px` : '12px',
                    right: isInnerFloating && effectiveThumbPos === 'right' ? `${thumbSizePx + 30}px` : '12px',
                    zIndex: 7,
                    padding: '4px 10px',
                    borderRadius: '999px',
                    background: 'rgba(15, 23, 42, 0.72)',
                    color: '#ffffff',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    backdropFilter: 'blur(4px)',
                    pointerEvents: 'none',
                  }}
                >
                  {selectedImageIdx + 1} / {images.length}
                </div>
              )}

              {/* Inner Floating Thumbnails when placement === 'inner' */}
              {isInnerFloating && thumbnailsList}

              {/* Navigation Arrows */}
              {showArrows && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedImageIdx((prev) => (prev === 0 ? images.length - 1 : prev - 1));
                    }}
                    style={{
                      position: 'absolute',
                      left: isInnerFloating && effectiveThumbPos === 'left' ? `${thumbSizePx + 28}px` : '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 6,
                      ...arrowBtnVisual,
                    }}
                  >
                    <ChevronLeft size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedImageIdx((prev) => (prev === images.length - 1 ? 0 : prev + 1));
                    }}
                    style={{
                      position: 'absolute',
                      right: isInnerFloating && effectiveThumbPos === 'right' ? `${thumbSizePx + 28}px` : '10px',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 6,
                      ...arrowBtnVisual,
                    }}
                  >
                    <ChevronRight size={16} />
                  </button>
                </>
              )}
            </div>
          );

          return (
            <div
              style={{
                display: 'flex',
                flexDirection:
                  effectiveThumbPos === 'left' && !isInnerFloating
                    ? 'row'
                    : effectiveThumbPos === 'right' && !isInnerFloating
                    ? 'row'
                    : effectiveThumbPos === 'top'
                    ? 'column'
                    : 'column',
                gap: `${thumbGap}px`,
                alignItems: 'stretch',
              }}
            >
              {((effectiveThumbPos === 'left' && !isInnerFloating) || (effectiveThumbPos === 'top' && !isInnerFloating)) && thumbnailsList}
              {mainStage}
              {((effectiveThumbPos === 'right' && !isInnerFloating) || (effectiveThumbPos === 'bottom' && !isInnerFloating)) && thumbnailsList}
            </div>
          );
        }

        if (desktopLayout === 'stacked') {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: `${thumbGap}px` }}>
              {images.map((imgUrl, idx) => (
                <div
                  key={idx}
                  style={{
                    borderRadius: `${d.borderRadius || 12}px`,
                    overflow: 'hidden',
                    background: stageBg,
                    padding: stagePadding,
                    boxSizing: 'border-box',
                    border: d.border || '1px solid #e2e8f0',
                    ...ratioStyle,
                    cursor: canOpenLightbox ? 'zoom-in' : 'default',
                  }}
                  onClick={() => {
                    if (canOpenLightbox) {
                      setSelectedImageIdx(idx);
                      setIsLightboxOpen(true);
                    }
                  }}
                >
                  <img
                    src={imgUrl}
                    alt={`${product.name} ${idx + 1}`}
                    style={{ width: '100%', height: '100%', objectFit: isContain ? 'contain' : 'cover', display: 'block' }}
                  />
                </div>
              ))}
            </div>
          );
        }

        if (desktopLayout === 'grid-2') {
          return (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: `${thumbGap}px` }}>
              {images.map((imgUrl, idx) => (
                <div
                  key={idx}
                  style={{
                    borderRadius: `${d.borderRadius || 12}px`,
                    overflow: 'hidden',
                    background: stageBg,
                    padding: stagePadding,
                    boxSizing: 'border-box',
                    border: d.border || '1px solid #e2e8f0',
                    ...ratioStyle,
                    gridColumn: idx === 0 && images.length % 2 === 1 ? 'span 2' : undefined,
                    cursor: canOpenLightbox ? 'zoom-in' : 'default',
                  }}
                  onClick={() => {
                    if (canOpenLightbox) {
                      setSelectedImageIdx(idx);
                      setIsLightboxOpen(true);
                    }
                  }}
                >
                  <img
                    src={imgUrl}
                    alt={`${product.name} ${idx + 1}`}
                    style={{ width: '100%', height: '100%', objectFit: isContain ? 'contain' : 'cover', display: 'block' }}
                  />
                </div>
              ))}
            </div>
          );
        }

        return null;
      }

      case 'media_video': {
        if (!product.videoUrl) return null;
        return (
          <div style={{ borderRadius: '12px', overflow: 'hidden', background: '#000000' }}>
            <video
              src={product.videoUrl}
              controls={c.controls !== false}
              autoPlay={c.autoplay === true}
              loop={c.loop === true}
              muted={c.muted !== false}
              style={{ width: '100%', maxHeight: '420px', display: 'block' }}
            />
            {c.caption && (
              <div style={{ padding: '8px 12px', fontSize: '12px', color: '#94a3b8', textAlign: 'center' }}>
                {c.caption}
              </div>
            )}
          </div>
        );
      }

      // ── 2. PRODUCT INFORMATION ──
      case 'info_title': {
        const titleText = `${c.prefix || ''}${product.name}${c.suffix || ''}`;
        const Tag = (c.htmlTag || 'h1') as keyof React.JSX.IntrinsicElements;
        return (
          <Tag
            style={{
              margin: 0,
              fontFamily: 'var(--theme-h1-font, var(--theme-font-heading)), sans-serif',
              fontSize: d.fontSize ? `${d.fontSize}px` : 'var(--theme-h1-size, 32px)',
              fontWeight: d.fontWeight || 'var(--theme-h1-weight, 700)',
              color: d.headingColor || d.textColor || 'var(--theme-text-heading, #0f172a)',
              textTransform: c.textTransform || ('var(--theme-h1-transform, none)' as any),
              textAlign: d.textAlign || 'left',
              lineHeight: 'var(--theme-h1-lh, 1.25)',
              letterSpacing: 'var(--theme-h1-ls, 0px)',
            }}
          >
            {titleText}
          </Tag>
        );
      }

      case 'info_subtitle': {
        if (!product.subtitle) return null;
        return (
          <div style={{ fontSize: `${d.fontSize || 15}px`, color: d.textColor || '#64748b', lineHeight: 1.4 }}>
            {product.subtitle}
          </div>
        );
      }

      case 'info_vendor': {
        if (!product.vendor) return null;
        return (
          <div style={{ fontSize: `${d.fontSize || 12}px`, fontWeight: 600, color: d.textColor || 'var(--theme-brand-primary, #000000)', letterSpacing: '0.05em' }}>
            {c.showLabel && <span style={{ color: '#64748b', marginRight: '4px' }}>{c.labelText || 'Brand:'}</span>}
            {c.linkToVendor ? (
              <a
                href={`/collections/${encodeURIComponent(product.vendor.toLowerCase().replace(/\s+/g, '-'))}`}
                onClick={(e) => e.preventDefault()}
                style={{ color: 'inherit', textDecoration: 'underline', cursor: 'pointer' }}
              >
                {product.vendor}
              </a>
            ) : (
              <span>{product.vendor}</span>
            )}
          </div>
        );
      }

      case 'info_category': {
        if (!product.category) return null;
        const catStyle = c.displayStyle || 'badge';
        return (
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
            <span
              style={
                catStyle === 'text'
                  ? { fontSize: '12px', fontWeight: 600, color: '#64748b' }
                  : catStyle === 'link'
                  ? { fontSize: '12px', fontWeight: 600, color: 'var(--theme-brand-primary, #2563eb)', textDecoration: 'underline', cursor: 'pointer' }
                  : {
                      fontSize: '11px',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                      background: '#f1f5f9',
                      color: '#475569',
                      padding: catStyle === 'pill' ? '3px 11px' : '2px 8px',
                      borderRadius: catStyle === 'pill' ? '999px' : '4px',
                    }
              }
            >
              {product.category}
            </span>
          </div>
        );
      }

      case 'info_sku': {
        if (!product.sku) return null;
        return (
          <div style={{ fontSize: '12px', color: '#94a3b8' }}>
            {c.showLabel && <span style={{ marginRight: '4px' }}>{c.labelText || 'SKU:'}</span>}
            <span style={{ fontFamily: 'monospace' }}>{product.sku}</span>
          </div>
        );
      }

      case 'info_rating': {
        if (!product.rating) return null;
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <div style={{ display: 'flex', color: c.starColor || '#f59e0b' }}>
              {[1, 2, 3, 4, 5].map(star => (
                <Star
                  key={star}
                  size={c.starSize || 15}
                  fill={star <= Math.round(product.rating || 5) ? (c.starColor || '#f59e0b') : 'none'}
                />
              ))}
            </div>
            {c.showScoreNumber && (
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                {product.rating.toFixed(1)}
              </span>
            )}
            {c.showReviewCount && product.reviewCount && (
              <span style={{ fontSize: '12px', color: '#64748b' }}>
                ({product.reviewCount} customer reviews)
              </span>
            )}
          </div>
        );
      }

      case 'info_review_count': {
        if (!product.reviewCount) return null;
        return (
          <div style={{ fontSize: '12.5px', color: d.textColor || 'var(--theme-text-muted, #64748b)' }}>
            {c.format === 'short' ? `(${product.reviewCount})` : `${product.reviewCount} Verified Reviews`}
          </div>
        );
      }

      case 'info_badges': {
        const badges = product.badges || [];
        if (badges.length === 0) return null;
        return (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
            {badges.map((badge, i) => (
              <span
                key={i}
                style={{
                  fontSize: '11px',
                  fontWeight: 700,
                  padding: '3px 9px',
                  borderRadius: '999px',
                  backgroundColor: c.badgeStyle === 'filled' ? 'var(--theme-brand-primary, #0f172a)' : c.badgeStyle === 'outline' ? 'transparent' : 'var(--theme-bg-surface, #f1f5f9)',
                  color: c.badgeStyle === 'filled' ? 'var(--theme-text-inverse, #ffffff)' : 'var(--theme-brand-primary, #0f172a)',
                  border: c.badgeStyle === 'outline' ? '1px solid var(--theme-brand-primary, #0f172a)' : '1px solid transparent',
                }}
              >
                {badge}
              </span>
            ))}
          </div>
        );
      }

      case 'info_stock_status': {
        // CRITICAL SPEC REQUIREMENT: Stock = 0 is VALID data, MUST NOT BE HIDDEN!
        const stockCount = typeof product.stock === 'number' ? product.stock : 10;
        const isOutOfStock = stockCount <= 0;
        const isLowStock = !isOutOfStock && stockCount <= (c.lowStockThreshold || 10);

        const statusColor = isOutOfStock ? '#dc2626' : isLowStock ? '#d97706' : '#16a34a';
        const statusBg = isOutOfStock ? '#fef2f2' : isLowStock ? '#fffbeb' : '#f0fdf4';
        const baseStatusText = isOutOfStock
          ? c.outOfStockText || 'Currently Sold Out'
          : isLowStock
          ? (c.lowStockText || 'Only {count} left in stock - order soon').replace('{count}', String(stockCount))
          : c.inStockText || 'In Stock - Ready to Ship';
        const statusText =
          !isOutOfStock && c.showExactUnits && !baseStatusText.includes(String(stockCount))
            ? `${baseStatusText} (${stockCount} available)`
            : baseStatusText;

        return (
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              padding: '4px 10px',
              borderRadius: '6px',
              background: statusBg,
              color: statusColor,
              fontSize: '12.5px',
              fontWeight: 600,
            }}
          >
            {c.showPulseDot && (
              <span
                style={{
                  width: '8px',
                  height: '8px',
                  borderRadius: '50%',
                  background: statusColor,
                  display: 'inline-block',
                }}
              />
            )}
            <span>{statusText}</span>
          </div>
        );
      }

      // ── 3. PRICING & OFFERS ──
      case 'price_display': {
        const symbol = c.currencySymbol || '$';
        const price = (product.price || 0) + activeVariantPriceDelta;
        const compareAt = product.compareAtPrice;
        const hasDiscount = typeof compareAt === 'number' && compareAt > price;
        const discountPct = hasDiscount ? Math.round(((compareAt - price) / compareAt) * 100) : 0;

        const saleColor = (c.salePriceColor as string) || '#dc2626';
        const showTaxNotice = !!c.showTaxNotice;
        const showInstallments = c.showInstallments !== false;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', textAlign: d.textAlign || 'left' }}>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px', flexWrap: 'wrap', justifyContent: d.textAlign === 'center' ? 'center' : d.textAlign === 'right' ? 'flex-end' : 'flex-start' }}>
              <span
                style={{
                  fontSize: `${d.fontSize || 26}px`,
                  fontWeight: 700,
                  color: hasDiscount ? saleColor : (d.textColor || 'var(--theme-text-heading, #0f172a)'),
                }}
              >
                {symbol}{price.toFixed(2)}
              </span>

              {c.showCompareAtPrice && hasDiscount && (
                <span style={{ fontSize: '16px', color: 'var(--theme-text-muted, #94a3b8)', textDecoration: 'line-through' }}>
                  {symbol}{compareAt.toFixed(2)}
                </span>
              )}

              {c.showDiscountBadge && hasDiscount && (
                <span
                  style={{
                    fontSize: '12px',
                    fontWeight: 700,
                    background: '#fef2f2',
                    color: saleColor,
                    padding: '2px 8px',
                    borderRadius: '4px',
                    border: '1px solid #fee2e2',
                  }}
                >
                  Save {discountPct}%
                </span>
              )}
            </div>

            {showTaxNotice && (
              <div style={{ fontSize: '11.5px', color: 'var(--theme-text-muted, #64748b)' }}>
                Tax included. Free shipping calculated at checkout.
              </div>
            )}

            {showInstallments && price > 20 && (
              <div style={{ fontSize: '12px', color: 'var(--theme-text-body, #475569)', display: 'flex', alignItems: 'center', gap: '4px', justifyContent: d.textAlign === 'center' ? 'center' : d.textAlign === 'right' ? 'flex-end' : 'flex-start' }}>
                <span>or 4 interest-free payments of <strong>{symbol}{(price / 4).toFixed(2)}</strong> with</span>
                <span style={{ fontWeight: 700, color: '#ec4899' }}>Klarna</span>
              </div>
            )}
          </div>
        );
      }

      case 'price_compare': {
        if (!product.compareAtPrice || product.compareAtPrice <= product.price) return null;
        return (
          <div style={{ fontSize: '14px', color: 'var(--theme-text-muted, #94a3b8)', textDecoration: 'line-through' }}>
            {c.prefix || 'Reg: '}${product.compareAtPrice.toFixed(2)}
          </div>
        );
      }

      case 'price_discount': {
        if (!product.compareAtPrice || product.compareAtPrice <= product.price) return null;
        const pct = Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100);
        return (
          <span style={{
            display: 'inline-block',
            fontSize: '11.5px',
            fontWeight: 700,
            backgroundColor: c.badgeColor || '#dc2626',
            color: c.textColor || '#ffffff',
            padding: '3px 9px',
            borderRadius: '999px',
          }}>
            {(c.format || 'Save {percent}%').replace('{percent}', String(pct))}
          </span>
        );
      }

      case 'price_savings_info': {
        if (!product.compareAtPrice || product.compareAtPrice <= product.price) return null;
        const amt = (product.compareAtPrice - product.price).toFixed(2);
        const pct = Math.round(((product.compareAtPrice - product.price) / product.compareAtPrice) * 100);
        return (
          <div style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--theme-state-success, #16a34a)' }}>
            {(c.format || 'You save ${amount} ({percent}%)').replace('${amount}', `$${amt}`).replace('{percent}', String(pct))}
          </div>
        );
      }

      case 'price_unit_price': {
        if (!product.unitPrice) return null;
        return (
          <div style={{ fontSize: '12.5px', color: 'var(--theme-text-muted, #64748b)', fontWeight: 500 }}>
            {c.prefix || 'Unit Price: '}{product.unitPrice}
          </div>
        );
      }

      case 'price_total_calculator': {
        const unitPrice = (product.price || 0) + activeVariantPriceDelta;
        return (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '10px 14px',
            borderRadius: '8px',
            backgroundColor: 'var(--theme-bg-surface, #f8fafc)',
            border: '1px solid var(--theme-border-border, #e2e8f0)',
          }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-body, #334155)' }}>
              {c.label || 'Estimated Total:'} ({quantity}×)
            </span>
            <span style={{ fontSize: '16px', fontWeight: 700, color: c.highlightColor || 'var(--theme-brand-primary, #0f172a)' }}>
              ${(unitPrice * quantity).toFixed(2)}
            </span>
          </div>
        );
      }

      case 'price_variant_selector': {
        const variants = product.variants || [];
        if (variants.length === 0) return null;

        const swatchShape = (c.swatchShape as string) || 'circle';
        const swatchSize = (c.swatchSize as string) || 'medium';
        const pillRadius = (c.pillRadius as string) || 'rounded';
        const showSelectedLabel = c.showSelectedLabel !== false;
        const outOfStockStyle = (c.outOfStockStyle as string) || 'diagonal-slash';
        const showSizeGuide = c.showSizeGuide !== false;
        const sizeGuideLabel = (c.sizeGuideLabel as string) || 'Size guide';
        const activeBorderColor = (c.activeBorderColor as string) || 'var(--theme-brand-primary, #0f172a)';

        const getPillBorderRadius = () => {
          if (pillRadius === 'pill') return '9999px';
          if (pillRadius === 'square') return '2px';
          return '6px';
        };

        const getSwatchDimensions = () => {
          if (swatchSize === 'small') return { width: 28, height: 28, fontSize: 11 };
          if (swatchSize === 'large') return { width: 44, height: 44, fontSize: 14 };
          return { width: 36, height: 36, fontSize: 12 };
        };

        const getSwatchBorderRadius = () => {
          if (swatchShape === 'circle') return '50%';
          if (swatchShape === 'square') return '3px';
          return '8px';
        };

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: `${c.variantGap ?? 14}px` }}>
            {variants.map(v => {
              const currentChoice = selectedVariants[v.id] || v.selectedOption || v.options[0];
              // Inherit selection style directly from the product's variant configuration!
              const isColorNamed = v.name.toLowerCase().includes('color') || v.name.toLowerCase().includes('colour');
              const presentation = v.presentation || (isColorNamed ? 'swatches' : 'buttons');
              const isSizeOption = v.name.toLowerCase().includes('size') || v.id.includes('size');

              return (
                <div key={v.id} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--theme-text-heading, #1e293b)' }}>
                      <span>{v.name}</span>
                      {showSelectedLabel && (
                        <>
                          <span style={{ margin: '0 4px', color: 'var(--theme-text-muted, #94a3b8)' }}>:</span>
                          <span style={{ fontWeight: 500, color: 'var(--theme-text-muted, #64748b)' }}>{currentChoice}</span>
                        </>
                      )}
                    </div>

                    {showSizeGuide && isSizeOption && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setIsSizeGuideOpen(true);
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--theme-brand-link, var(--theme-brand-primary, #000000))',
                          fontSize: '12px',
                          fontWeight: 500,
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          padding: 0,
                          textDecoration: 'underline',
                        }}
                      >
                        <Ruler size={13} />
                        <span>{sizeGuideLabel}</span>
                      </button>
                    )}
                  </div>

                  {/* 1. DROPDOWN (Product-configured) */}
                  {presentation === 'dropdown' ? (
                    <div style={{ position: 'relative', width: '100%', maxWidth: '320px' }}>
                      <select
                        value={currentChoice}
                        onChange={(e) => handleVariantSelect(v.id, e.target.value)}
                        style={{
                          width: '100%',
                          padding: '9px 12px',
                          borderRadius: getPillBorderRadius(),
                          border: '1px solid var(--theme-border-border, #cbd5e1)',
                          backgroundColor: 'var(--theme-bg-background, #ffffff)',
                          fontSize: '13px',
                          color: 'var(--theme-text-body, #0f172a)',
                          fontWeight: 500,
                          cursor: 'pointer',
                          outline: 'none',
                        }}
                      >
                        {v.options.map(opt => {
                          const oos = v.optionAvailability?.[opt] === false || opt.includes('(Sold Out)') || opt.includes('(Unavailable)');
                          if (oos && outOfStockStyle === 'hide') return null;
                          return (
                            <option key={opt} value={opt} disabled={oos}>
                              {opt}{oos ? ' (Sold Out)' : ''}
                            </option>
                          );
                        })}
                      </select>
                    </div>
                  ) : presentation === 'swatches' ? (
                    /* 2. COLOR SWATCHES (Product-configured) */
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center' }}>
                      {v.options.map(opt => {
                        const isSelected = currentChoice === opt;
                        const hex = v.swatchColors?.[opt] || resolveColorHex(opt);
                        const isLight = hex.toLowerCase() === '#ffffff' || hex.toLowerCase() === '#fffdd0' || hex.toLowerCase() === '#f5f5dc';
                        const dims = getSwatchDimensions();
                        const isOutOfStock = v.optionAvailability?.[opt] === false || opt.includes('(Sold Out)') || opt.includes('(Unavailable)');
                        if (isOutOfStock && outOfStockStyle === 'hide') return null;

                        return (
                          <button
                            key={opt}
                            type="button"
                            title={opt}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isOutOfStock) handleVariantSelect(v.id, opt);
                            }}
                            style={{
                              width: `${dims.width}px`,
                              height: `${dims.height}px`,
                              borderRadius: getSwatchBorderRadius(),
                              backgroundColor: hex,
                              border: isLight ? '1px solid #cbd5e1' : '1px solid rgba(0,0,0,0.12)',
                              cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              position: 'relative',
                              padding: 0,
                              outline: 'none',
                              opacity: isOutOfStock ? (outOfStockStyle === 'dimmed' ? 0.4 : 0.6) : 1,
                              boxShadow: isSelected
                                ? `0 0 0 2px #ffffff, 0 0 0 4px ${activeBorderColor}`
                                : '0 1px 2px rgba(0,0,0,0.06)',
                              transition: 'all 0.15s ease',
                              transform: isSelected ? 'scale(1.06)' : 'scale(1)',
                            }}
                          >
                            {isSelected && (
                              <Check size={dims.fontSize} color={isLight ? '#0f172a' : '#ffffff'} strokeWidth={2.5} />
                            )}
                            {isOutOfStock && outOfStockStyle === 'diagonal-slash' && (
                              <div
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  background: 'linear-gradient(to top right, transparent calc(50% - 1px), #ef4444, transparent calc(50% + 1px))',
                                  borderRadius: getSwatchBorderRadius(),
                                  pointerEvents: 'none',
                                }}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  ) : (
                    /* 3. BUTTONS / PILLS (Product-configured) */
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                      {v.options.map(opt => {
                        const isSelected = currentChoice === opt;
                        const isOutOfStock = v.optionAvailability?.[opt] === false || opt.includes('(Sold Out)') || opt.includes('(Unavailable)');
                        if (isOutOfStock && outOfStockStyle === 'hide') return null;

                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!isOutOfStock) handleVariantSelect(v.id, opt);
                            }}
                            style={{
                              padding: '7px 16px',
                              borderRadius: presentation === 'pills' ? '9999px' : getPillBorderRadius(),
                              border: isSelected ? `2px solid ${activeBorderColor}` : '1px solid var(--theme-border-border, #cbd5e1)',
                              background: isSelected ? 'var(--theme-bg-surface, #f8fafc)' : 'var(--theme-bg-background, #ffffff)',
                              color: isSelected ? activeBorderColor : 'var(--theme-text-body, #0f172a)',
                              fontWeight: isSelected ? 700 : 500,
                              fontSize: '13px',
                              cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                              transition: 'all 0.12s ease',
                              opacity: isOutOfStock ? (outOfStockStyle === 'dimmed' ? 0.45 : 0.65) : 1,
                              textDecoration: isOutOfStock && outOfStockStyle === 'diagonal-slash' ? 'line-through' : 'none',
                            }}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        );
      }

      case 'price_measurement_qty': {
        if (!product.measurementConfig) return null;
        const cfg = product.measurementConfig;
        return (
          <div style={{ padding: '10px 14px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
            <div style={{ fontSize: '12px', fontWeight: 600, color: '#475569' }}>
              Custom {cfg.unit}:
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '6px' }}>
              <span style={{ fontSize: '13px', color: '#0f172a' }}>Units ({cfg.min} - {cfg.max}):</span>
              <span style={{ fontWeight: 700, color: '#198754' }}>{cfg.step} {cfg.unit} per selection</span>
            </div>
          </div>
        );
      }

      case 'price_bulk_discounts': {
        const tiers = product.bulkDiscounts || [];
        if (tiers.length === 0) return null;

        return (
          <div style={{ padding: '12px', background: '#f8fafc', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
              {c.title || 'Volume Savings'}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: '8px' }}>
              {tiers.map((t, i) => (
                <div key={i} style={{ padding: '8px', background: '#ffffff', borderRadius: '6px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                  <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>Buy {t.minQty}+</div>
                  <div style={{ fontSize: '11px', color: '#15803d', fontWeight: 600 }}>Save {t.discountPercent}%</div>
                </div>
              ))}
            </div>
          </div>
        );
      }

      // ── 4. PURCHASE ACTIONS ──
      case 'action_quantity': {
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>{c.label || 'Quantity'}:</span>
            <div style={{ display: 'flex', alignItems: 'center', border: '1px solid #cbd5e1', borderRadius: '6px', background: '#ffffff' }}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setQuantity(q => Math.max(1, q - 1));
                }}
                style={{ width: '32px', height: '32px', border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Minus size={14} />
              </button>
              <span style={{ width: '36px', textAlign: 'center', fontWeight: 600, fontSize: '13px' }}>
                {quantity}
              </span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setQuantity(q => q + 1);
                }}
                style={{ width: '32px', height: '32px', border: 'none', background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
              >
                <Plus size={14} />
              </button>
            </div>
          </div>
        );
      }

      case 'action_add_to_cart': {
        const isSoldOut = product.stock <= 0;
        const rawBg = (c.buttonBgColor as string) || d.bgColor || '';
        const rawText = (c.buttonTextColor as string) || d.textColor || '';
        const rawHoverBg = (c.hoverBgColor as string) || '';
        const btnBg = rawBg && rawBg !== 'inherit' ? rawBg : 'var(--theme-btn-primary-bg, #111827)';
        const btnText = rawText && rawText !== 'inherit' ? rawText : 'var(--theme-btn-primary-text, #ffffff)';
        const shape = (c.buttonShape as string) || 'theme';
        const radius =
          shape === 'pill'
            ? '9999px'
            : shape === 'square'
            ? '2px'
            : shape === 'rounded'
            ? '8px'
            : 'var(--theme-btn-primary-radius, 8px)';
        const styleVariant = (c.buttonStyle as string) || 'theme';
        const sizePreset = (c.sizePreset as string) || (c.fullWidth === false ? 'theme' : 'full');
        const customWidthPx = Number(c.customWidth) || 240;
        const fullMaxWidthPx = Number(c.maxWidth) || 0;
        const hoverEffect = (c.hoverEffect as string) || 'theme';
        const themePrimaryBtn = useSiteStore.getState().theme?.buttons?.primary as any;
        const effectiveHover = hoverEffect === 'theme' ? (themePrimaryBtn?.hoverEffect || 'lift') : hoverEffect;
        const iconPos = (c.iconPosition as string) || 'left';
        const iconSize = c.iconSize ?? 16;
        const iconGap = c.iconGap ?? 8;
        const iconAlign = (c.iconAlign as string) || 'center';

        const inheritPrimaryMedia = !isSoldOut && styleVariant === 'theme' && (!rawBg || rawBg === 'inherit');
        const bg = isSoldOut
          ? '#cbd5e1'
          : styleVariant === 'outline'
          ? 'transparent'
          : styleVariant === 'gradient'
          ? `linear-gradient(135deg, ${btnBg} 0%, var(--theme-brand-secondary, #262626) 100%)`
          : btnBg;

        const border =
          styleVariant === 'outline'
            ? `2px solid ${btnBg}`
            : 'var(--theme-btn-primary-border, 1px solid transparent)';
        const color = isSoldOut ? '#64748b' : styleVariant === 'outline' ? btnBg : btnText;
        const flexDir = iconPos === 'top' ? 'column' : iconPos === 'right' ? 'row-reverse' : 'row';
        const justify = iconAlign === 'left' ? 'flex-start' : iconAlign === 'right' ? 'flex-end' : 'center';

        const btnWidth =
          sizePreset === 'full'
            ? '100%'
            : sizePreset === 'custom'
            ? `${customWidthPx}px`
            : sizePreset === 'theme'
            ? 'var(--theme-btn-width, 100%)'
            : 'auto';
        const btnMaxWidth =
          sizePreset === 'full' && fullMaxWidthPx > 0
            ? `${fullMaxWidthPx}px`
            : sizePreset === 'theme'
            ? 'var(--theme-btn-max-width, 100%)'
            : '100%';
        const btnPadding =
          sizePreset === 'compact'
            ? '9px 16px'
            : sizePreset === 'large'
            ? '15px 28px'
            : 'var(--theme-btn-padding-y, 12px) var(--theme-btn-padding-x, 22px)';
        const btnFontSize =
          sizePreset === 'compact'
            ? '13px'
            : sizePreset === 'large'
            ? '15px'
            : 'var(--theme-btn-font-size, 14px)';

        return (
          <div style={{ display: 'flex', justifyContent: sizePreset === 'full' ? 'center' : justify, width: '100%' }}>
            <button
              disabled={isSoldOut}
              className={`pdp-cta-btn ${!isSoldOut ? `pdp-hover-${effectiveHover}` : ''}`}
              style={{
                width: btnWidth,
                maxWidth: btnMaxWidth,
                minHeight: 'max(44px, var(--theme-btn-primary-min-height, 44px))',
                padding: btnPadding,
                borderRadius: radius,
                border,
                background: bg,
                ...(inheritPrimaryMedia
                  ? {
                      backgroundImage: 'var(--theme-btn-primary-bg-image, none)',
                      backgroundSize: 'var(--theme-btn-primary-bg-size, auto)',
                      backgroundPosition: 'var(--theme-btn-primary-bg-position, center)',
                      backgroundRepeat: 'var(--theme-btn-primary-bg-repeat, no-repeat)',
                    }
                  : {}),
                color,
                fontFamily: 'var(--theme-font-button), sans-serif',
                fontSize: btnFontSize,
                fontWeight: 'var(--theme-btn-primary-weight, 600)' as any,
                letterSpacing: 'var(--theme-btn-letter-spacing, 0.2px)',
                textTransform: 'var(--theme-btn-text-transform, none)' as any,
                cursor: isSoldOut ? 'not-allowed' : 'pointer',
                display: 'inline-flex',
                flexDirection: flexDir,
                alignItems: 'center',
                justifyContent: justify,
                gap: `${iconGap}px`,
                boxShadow: isSoldOut ? 'none' : 'var(--theme-btn-primary-shadow, var(--theme-btn-shadow, 0 2px 8px rgba(0, 0, 0, 0.08)))',
                boxSizing: 'border-box',
                ['--pdp-btn-hover-bg' as any]: rawHoverBg || (styleVariant === 'outline' ? btnBg : 'var(--theme-btn-hover-bg, #1f2937)'),
                ['--pdp-btn-hover-text' as any]: styleVariant === 'outline' ? '#ffffff' : `var(--theme-btn-hover-text, ${btnText})`,
              }}
            >
              {c.showIcon === true && (
                <RenderedPlatformIcon
                  iconType={c.iconType || 'shopping-bag'}
                  customIconUrl={c.customIconUrl}
                  size={iconSize}
                />
              )}
              {iconPos !== 'icon-only' && (
                <span>{isSoldOut ? (c.soldOutText || 'Sold Out') : (c.buttonText || 'Add to Cart')}</span>
              )}
            </button>
          </div>
        );
      }

      case 'action_buy_now': {
        const isSoldOut = product.stock <= 0;
        if (isSoldOut) return null;
        const rawBg = (c.buttonBgColor as string) || d.bgColor || '';
        const rawText = (c.buttonTextColor as string) || d.textColor || '';
        const rawHoverBg = (c.hoverBgColor as string) || '';
        const btnBg =
          rawBg && rawBg !== 'inherit' && rawBg !== 'transparent'
            ? rawBg
            : 'var(--theme-btn-secondary-bg, #ffffff)';
        const btnText =
          rawText && rawText !== 'inherit'
            ? rawText
            : 'var(--theme-btn-secondary-text, var(--theme-text-heading, #0f172a))';
        const shape = (c.buttonShape as string) || 'theme';
        const radius =
          shape === 'pill'
            ? '9999px'
            : shape === 'square'
            ? '2px'
            : shape === 'rounded'
            ? '8px'
            : 'var(--theme-btn-secondary-radius, var(--theme-btn-primary-radius, 8px))';
        const styleVariant = (c.buttonStyle as string) || 'theme';
        const sizePreset = (c.sizePreset as string) || (c.fullWidth === false ? 'theme' : 'full');
        const customWidthPx = Number(c.customWidth) || 240;
        const fullMaxWidthPx = Number(c.maxWidth) || 0;
        const hoverEffect = (c.hoverEffect as string) || 'theme';
        const themeSecondaryBtn = useSiteStore.getState().theme?.buttons?.secondary as any;
        const effectiveHover = hoverEffect === 'theme' ? (themeSecondaryBtn?.hoverEffect || 'lift') : hoverEffect;
        const iconPos = (c.iconPosition as string) || 'left';
        const iconSize = c.iconSize ?? 16;
        const iconGap = c.iconGap ?? 8;
        const iconAlign = (c.iconAlign as string) || 'center';
        const flexDir = iconPos === 'top' ? 'column' : iconPos === 'right' ? 'row-reverse' : 'row';
        const justify = iconAlign === 'left' ? 'flex-start' : iconAlign === 'right' ? 'flex-end' : 'center';

        const inheritSecondaryMedia = styleVariant === 'theme' && (!rawBg || rawBg === 'inherit' || rawBg === 'transparent');
        const bg =
          styleVariant === 'outline'
            ? 'transparent'
            : styleVariant === 'gradient'
            ? `linear-gradient(135deg, ${btnBg} 0%, var(--theme-brand-accent, #2563eb) 100%)`
            : btnBg;
        const border =
          styleVariant === 'outline'
            ? `2px solid ${btnText}`
            : 'var(--theme-btn-secondary-border, 1.5px solid var(--theme-border-border, #cbd5e1))';

        const btnWidth =
          sizePreset === 'full'
            ? '100%'
            : sizePreset === 'custom'
            ? `${customWidthPx}px`
            : sizePreset === 'theme'
            ? 'var(--theme-btn-width, 100%)'
            : 'auto';
        const btnMaxWidth =
          sizePreset === 'full' && fullMaxWidthPx > 0
            ? `${fullMaxWidthPx}px`
            : sizePreset === 'theme'
            ? 'var(--theme-btn-max-width, 100%)'
            : '100%';
        const btnPadding =
          sizePreset === 'compact'
            ? '9px 16px'
            : sizePreset === 'large'
            ? '15px 28px'
            : 'var(--theme-btn-padding-y, 12px) var(--theme-btn-padding-x, 22px)';
        const btnFontSize =
          sizePreset === 'compact'
            ? '13px'
            : sizePreset === 'large'
            ? '15px'
            : 'var(--theme-btn-font-size, 14px)';

        return (
          <div style={{ display: 'flex', justifyContent: sizePreset === 'full' ? 'center' : justify, width: '100%' }}>
            <button
              className={`pdp-cta-btn pdp-cta-secondary pdp-hover-${effectiveHover}`}
              style={{
                width: btnWidth,
                maxWidth: btnMaxWidth,
                minHeight: 'max(44px, var(--theme-btn-secondary-min-height, 44px))',
                padding: btnPadding,
                borderRadius: radius,
                border,
                background: bg,
                ...(inheritSecondaryMedia
                  ? {
                      backgroundImage: 'var(--theme-btn-secondary-bg-image, none)',
                      backgroundSize: 'var(--theme-btn-secondary-bg-size, auto)',
                      backgroundPosition: 'var(--theme-btn-secondary-bg-position, center)',
                      backgroundRepeat: 'var(--theme-btn-secondary-bg-repeat, no-repeat)',
                    }
                  : {}),
                color: btnText,
                fontFamily: 'var(--theme-font-button), sans-serif',
                fontSize: btnFontSize,
                fontWeight: 'var(--theme-btn-secondary-weight, 600)' as any,
                letterSpacing: 'var(--theme-btn-letter-spacing, 0.2px)',
                textTransform: 'var(--theme-btn-text-transform, none)' as any,
                cursor: 'pointer',
                display: 'inline-flex',
                flexDirection: flexDir,
                alignItems: 'center',
                justifyContent: justify,
                gap: `${iconGap}px`,
                boxShadow: 'var(--theme-btn-secondary-shadow, var(--theme-btn-shadow, 0 2px 6px rgba(0, 0, 0, 0.05)))',
                boxSizing: 'border-box',
                ['--pdp-btn-hover-bg' as any]: rawHoverBg || 'var(--theme-btn-secondary-hover-bg, var(--theme-bg-surface, #f8fafc))',
                ['--pdp-btn-hover-text' as any]: `var(--theme-btn-secondary-hover-text, ${btnText})`,
              }}
            >
              {c.showIcon === true && (
                <RenderedPlatformIcon
                  iconType={c.iconType || 'zap'}
                  customIconUrl={c.customIconUrl}
                  size={iconSize}
                />
              )}
              {iconPos !== 'icon-only' && (
                <span>{c.buttonText || 'Buy Now'}</span>
              )}
            </button>
          </div>
        );
      }

      case 'action_wishlist': {
        const iconPos = (c.iconPosition as string) || 'left';
        const iconSize = c.iconSize ?? 15;
        const iconGap = c.iconGap ?? 6;
        const iconAlign = (c.iconAlign as string) || 'center';
        const flexDir = iconPos === 'top' ? 'column' : iconPos === 'right' ? 'row-reverse' : 'row';
        const justify = iconAlign === 'left' ? 'flex-start' : iconAlign === 'right' ? 'flex-end' : 'center';

        return (
          <button
            style={{
              display: 'inline-flex',
              flexDirection: flexDir,
              alignItems: 'center',
              justifyContent: justify,
              gap: `${iconGap}px`,
              border: '1px solid var(--theme-border-border, #cbd5e1)',
              background: 'var(--theme-bg-background, #ffffff)',
              borderRadius: 'var(--theme-radius, 8px)',
              padding: '8px 14px',
              fontSize: '13px',
              fontWeight: 500,
              color: 'var(--theme-text-body, #475569)',
              cursor: 'pointer',
            }}
          >
            {c.showIcon !== false && (
              <RenderedPlatformIcon
                iconType={c.iconType || 'heart'}
                customIconUrl={c.customIconUrl}
                size={iconSize}
                color="#ec4899"
              />
            )}
            {c.showLabel !== false && iconPos !== 'icon-only' && (
              <span>{c.labelText || 'Save to Wishlist'}</span>
            )}
          </button>
        );
      }

      case 'action_share': {
        return (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
            <span style={{ fontSize: '12.5px', fontWeight: 600, color: 'var(--theme-text-muted, #64748b)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
              <Share2 size={14} /> {c.title || 'Share this product:'}
            </span>
            {['WhatsApp', 'X', 'Facebook', 'Copy Link'].map((net) => (
              <button
                key={net}
                type="button"
                style={{
                  padding: '4px 10px',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  borderRadius: '999px',
                  border: '1px solid var(--theme-border-border, #e2e8f0)',
                  background: 'var(--theme-bg-surface, #f8fafc)',
                  color: 'var(--theme-text-body, #334155)',
                  cursor: 'pointer',
                }}
              >
                {net}
              </button>
            ))}
          </div>
        );
      }

      case 'action_compare': {
        return (
          <button
            type="button"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '7px 12px',
              borderRadius: '6px',
              border: '1px solid var(--theme-border-border, #cbd5e1)',
              background: 'transparent',
              fontSize: '12.5px',
              fontWeight: 600,
              color: 'var(--theme-text-body, #334155)',
              cursor: 'pointer',
            }}
          >
            <Copy size={14} />
            <span>{c.label || 'Compare with similar items'}</span>
          </button>
        );
      }

      // ── 5. PRODUCT DETAILS ──
      case 'detail_short_description': {
        if (!product.shortDescription) return null;
        return (
          <div style={{ fontSize: `${d.fontSize || 15}px`, color: d.textColor || '#475569', lineHeight: 1.5 }}>
            {product.shortDescription}
          </div>
        );
      }

      case 'detail_full_description': {
        if (!product.description) return null;
        const layoutStyle = (c.layoutStyle as string) || 'collapsible';
        const isCard = layoutStyle === 'card';
        const isCollapsible = layoutStyle === 'collapsible';
        const collapsedPx = Number(c.collapsedHeight) || 160;
        const shouldClip = isCollapsible && !isDescriptionExpanded;

        return (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '10px',
              padding: isCard ? (currentDevice === 'mobile' ? '14px' : '22px') : '0px',
              background: isCard ? (d.bgColor || 'var(--theme-bg-surface, #f8fafc)') : (d.bgColor || 'transparent'),
              borderRadius: isCard ? `${d.borderRadius || 12}px` : '0px',
              border: isCard ? '1px solid var(--theme-border-border, #e2e8f0)' : 'none',
              boxShadow: isCard ? '0 2px 8px rgba(0,0,0,0.04)' : 'none',
            }}
          >
            {c.showTitle !== false && (
              <h3 style={{
                margin: 0,
                fontSize: currentDevice === 'mobile' ? '16px' : '18px',
                fontWeight: 700,
                color: 'var(--theme-text-heading, #0f172a)',
                fontFamily: 'var(--theme-font-heading), sans-serif',
              }}>
                {c.title || 'Product Overview'}
              </h3>
            )}
            <div style={{ position: 'relative' }}>
              <div
                style={{
                  fontSize: `${d.fontSize || 15}px`,
                  color: d.textColor || 'var(--theme-text-body, #334155)',
                  lineHeight: d.lineHeight || 1.65,
                  maxHeight: shouldClip ? `${collapsedPx}px` : 'none',
                  overflow: shouldClip ? 'hidden' : 'visible',
                  whiteSpace: 'pre-line',
                  transition: 'max-height 0.25s ease',
                }}
              >
                {product.description}
              </div>
              {shouldClip && (
                <div
                  style={{
                    position: 'absolute',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    height: '44px',
                    background: 'linear-gradient(to bottom, transparent, var(--theme-bg-background, #ffffff))',
                    pointerEvents: 'none',
                  }}
                />
              )}
            </div>

            {isCollapsible && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsDescriptionExpanded((prev) => !prev);
                }}
                style={{
                  alignSelf: 'flex-start',
                  border: '1px solid var(--theme-border-border, #cbd5e1)',
                  background: 'var(--theme-bg-surface, #f8fafc)',
                  color: 'var(--theme-brand-primary, #0f172a)',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  padding: '5px 12px',
                  borderRadius: '6px',
                  marginTop: '2px',
                }}
              >
                {isDescriptionExpanded ? 'Read Less ↑' : 'Read More ↓'}
              </button>
            )}
          </div>
        );
      }

      case 'detail_key_features': {
        const features = product.keyFeatures || [];
        if (features.length === 0) return null;

        const isGrid2 = c.layout === 'grid-2';
        const isGrid3 = c.layout === 'grid-3';

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {c.showTitle !== false && (
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
                {c.title || 'Key Features & Highlights'}
              </h3>
            )}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: isGrid3 ? 'repeat(3, 1fr)' : isGrid2 ? 'repeat(2, 1fr)' : '1fr',
                gap: '10px',
              }}
            >
              {features.map((feat, idx) => (
                <div
                  key={idx}
                  style={{
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '8px',
                    fontSize: '13.5px',
                    color: '#334155',
                    lineHeight: 1.4,
                  }}
                >
                  {c.iconType !== 'none' && (
                    c.iconType === 'star' ? (
                      <Star size={15} color={c.iconColor || 'var(--theme-brand-primary, #000000)'} fill={c.iconColor || 'var(--theme-brand-primary, #000000)'} style={{ flexShrink: 0, marginTop: '2px' }} />
                    ) : c.iconType === 'dot' ? (
                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: c.iconColor || 'var(--theme-brand-primary, #000000)', flexShrink: 0, marginTop: '7px' }} />
                    ) : c.iconType === 'arrow' ? (
                      <ChevronRight size={15} color={c.iconColor || 'var(--theme-brand-primary, #000000)'} style={{ flexShrink: 0, marginTop: '2px' }} />
                    ) : (
                      <CheckCircle2 size={16} color={c.iconColor || 'var(--theme-brand-primary, #000000)'} style={{ flexShrink: 0, marginTop: '2px' }} />
                    )
                  )}
                  <span>{feat}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'detail_specifications': {
        const specs = product.specifications || {};
        const entries = Object.entries(specs);
        if (entries.length === 0) return null;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {c.showTitle !== false && (
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
                {c.title || 'Technical Specifications'}
              </h3>
            )}
            <div style={{ border: c.tableStyle === 'clean' ? 'none' : '1px solid #e2e8f0', borderRadius: '8px', overflow: 'hidden' }}>
              {entries.map(([key, val], idx) => (
                <div
                  key={key}
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    padding: c.compactRows ? '6px 10px' : '10px 14px',
                    background: c.tableStyle === 'bordered' || c.tableStyle === 'clean' ? '#ffffff' : idx % 2 === 0 ? '#f8fafc' : '#ffffff',
                    borderBottom: idx === entries.length - 1 ? 'none' : '1px solid #f1f5f9',
                    fontSize: c.compactRows ? '12.5px' : '13px',
                  }}
                >
                  <span style={{ fontWeight: 600, color: '#475569', width: '40%' }}>{key}</span>
                  <span style={{ color: '#0f172a', width: '60%' }}>{val}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'detail_ingredients': {
        const ings = product.ingredients || [];
        if (ings.length === 0) return null;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
              {c.title || 'Ingredients'}
            </h4>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {ings.map((ing, idx) => (
                <span
                  key={idx}
                  style={{
                    fontSize: '12px',
                    background: '#f0fdf4',
                    color: '#166534',
                    border: '1px solid #dcfce7',
                    padding: '3px 10px',
                    borderRadius: '999px',
                    fontWeight: 500,
                  }}
                >
                  {ing}
                </span>
              ))}
            </div>
          </div>
        );
      }

      case 'detail_benefits': {
        const benefits = product.benefits || [];
        if (benefits.length === 0) return null;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)' }}>
              {c.title || 'Key Benefits'}
            </h4>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {benefits.map((bItem, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13.5px', color: 'var(--theme-text-body, #334155)' }}>
                  <CheckCircle2 size={15} color="var(--theme-state-success, #16a34a)" />
                  <span>{bItem}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'detail_care_instructions': {
        if (!product.careInstructions) return null;
        return (
          <div style={{ padding: '12px 14px', borderRadius: '8px', background: 'var(--theme-bg-surface, #f8fafc)', border: '1px solid var(--theme-border-border, #e2e8f0)' }}>
            <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)', marginBottom: '4px' }}>
              {c.title || 'Care Instructions'}
            </div>
            <div style={{ fontSize: '13px', color: 'var(--theme-text-body, #475569)', lineHeight: 1.5 }}>
              {product.careInstructions}
            </div>
          </div>
        );
      }

      case 'detail_size_chart': {
        const chart = product.sizeChart;
        if (!chart || !chart.rows || chart.rows.length === 0) return null;
        const isButtonMode = c.displayMode === 'button' || c.displayMode === 'modal';

        if (isButtonMode) {
          return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsSizeGuideOpen((prev) => !prev);
                }}
                style={{
                  display: 'inline-flex', alignItems: 'center', gap: '6px', width: 'fit-content',
                  padding: '8px 14px', borderRadius: '6px', border: '1px solid #cbd5e1',
                  background: '#ffffff', color: '#0f172a', fontSize: '13px', fontWeight: 600, cursor: 'pointer',
                }}
              >
                <Ruler size={15} />
                <span>{c.buttonLabel || 'View Size Guide'}</span>
              </button>
              {isSizeGuideOpen && (
                <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                    <thead>
                      <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                        {chart.columns.map(col => (
                          <th key={col} style={{ padding: '8px 12px', fontWeight: 600, color: '#475569' }}>{col}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {chart.rows.map((row, idx) => (
                        <tr key={idx} style={{ borderBottom: idx === chart.rows.length - 1 ? 'none' : '1px solid #f1f5f9' }}>
                          {chart.columns.map(col => (
                            <td key={col} style={{ padding: '8px 12px', color: '#0f172a' }}>{row[col] || '-'}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          );
        }

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h4 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                {chart.title || 'Size Chart & Measurements'}
              </h4>
            </div>

            <div style={{ border: '1px solid #e2e8f0', borderRadius: '8px', overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                    {chart.columns.map(col => (
                      <th key={col} style={{ padding: '8px 12px', fontWeight: 600, color: '#475569' }}>
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {chart.rows.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: idx === chart.rows.length - 1 ? 'none' : '1px solid #f1f5f9' }}>
                      {chart.columns.map(col => (
                        <td key={col} style={{ padding: '8px 12px', color: '#0f172a' }}>
                          {row[col] || '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        );
      }

      case 'detail_faq': {
        const faqs = product.faqs || [];
        if (faqs.length === 0) return null;

        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {c.showTitle !== false && (
              <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
                {c.title || 'Frequently Asked Questions'}
              </h3>
            )}

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: c.faqStyle === '2-col' && currentDevice !== 'mobile' ? '1fr 1fr' : '1fr',
                gap: '8px',
              }}
            >
              {faqs.map((faq, idx) => {
                const isOpen = !!expandedFaqs[idx] || (idx === 0 && c.firstOpenByDefault);
                if (c.faqStyle === 'cards') {
                  return (
                    <div
                      key={idx}
                      style={{
                        border: '1px solid #e2e8f0',
                        borderRadius: '8px',
                        padding: '16px',
                        background: '#ffffff',
                        boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                      }}
                    >
                      <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
                        {faq.question}
                      </div>
                      <div style={{ fontSize: '13px', color: '#475569', lineHeight: 1.5 }}>
                        {faq.answer}
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={idx}
                    style={{
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      overflow: 'hidden',
                      background: '#ffffff',
                    }}
                  >
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setExpandedFaqs(prev => ({ ...prev, [idx]: !isOpen }));
                      }}
                      style={{
                        width: '100%',
                        padding: '12px 14px',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        border: 'none',
                        background: '#f8fafc',
                        cursor: 'pointer',
                        textAlign: 'left',
                        fontSize: '13.5px',
                        fontWeight: 600,
                        color: '#0f172a',
                      }}
                    >
                      <span>{faq.question}</span>
                      <ChevronDown
                        size={16}
                        style={{
                          transform: isOpen ? 'rotate(180deg)' : 'none',
                          transition: 'transform 0.15s ease',
                          color: '#64748b',
                        }}
                      />
                    </button>
                    {isOpen && (
                      <div style={{ padding: '12px 14px', fontSize: '13px', color: '#475569', lineHeight: 1.5, background: '#ffffff' }}>
                        {faq.answer}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      // ── 6. SHIPPING, PROMO & TRUST ──
      case 'trust_delivery_checker': {
        const accent = (c.accentColor as string) || 'var(--theme-brand-primary, #0f172a)';
        return (
          <div style={{ padding: currentDevice === 'mobile' ? '12px' : '14px', background: d.bgColor || 'var(--theme-bg-surface, #f8fafc)', borderRadius: '8px', border: '1px solid var(--theme-border-border, #e2e8f0)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: d.textColor || 'var(--theme-text-heading, #0f172a)' }}>
              <MapPin size={16} color={accent} />
              <span>{c.title || 'Check Delivery & Availability'}</span>
            </div>

            <div style={{ display: 'flex', gap: '8px', marginTop: '8px' }}>
              <input
                type="text"
                placeholder={c.placeholder || 'Enter ZIP / Postal Code'}
                value={deliveryZip}
                onChange={(e) => setDeliveryZip(e.target.value)}
                style={{ flex: 1, minWidth: 0, padding: '7px 10px', fontSize: '13px', border: '1px solid var(--theme-border-border, #cbd5e1)', borderRadius: '6px', background: '#ffffff' }}
              />
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleCheckDelivery();
                }}
                style={{ padding: '7px 14px', background: accent, color: '#ffffff', border: 'none', borderRadius: '6px', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer', flexShrink: 0 }}
              >
                {c.buttonText || 'Check'}
              </button>
            </div>

            {deliveryResult && (
              <div style={{ marginTop: '8px', fontSize: '12px', color: '#15803d', display: 'flex', alignItems: 'center', gap: '4px' }}>
                <Check size={14} />
                <span>{deliveryResult}</span>
              </div>
            )}
          </div>
        );
      }

      case 'trust_shipping_info': {
        const si = product.shippingInfo;
        const accent = (c.accentColor as string) || 'var(--theme-brand-primary, #0f172a)';
        const title = c.title || si?.carrier || 'Fast Express Shipping';
        const subtitle =
          c.subtitle ||
          (si ? `${si.time}${typeof si.freeThreshold === 'number' && si.freeThreshold > 0 ? ` • Free over $${si.freeThreshold}` : ''}` : 'Dispatches within 24h');
        return (
          <div style={{
            padding: '12px 14px',
            borderRadius: '8px',
            backgroundColor: d.bgColor || 'var(--theme-bg-surface, #f8fafc)',
            border: '1px solid var(--theme-border-border, #e2e8f0)',
            display: 'flex',
            alignItems: 'center',
            gap: '10px',
          }}>
            {c.showIcon !== false && (
              <RenderedPlatformIcon
                iconType={c.iconType || 'truck'}
                customIconUrl={c.customIconUrl}
                size={18}
                color={accent}
              />
            )}
            <div style={{ fontSize: '12.5px', color: d.textColor || 'var(--theme-text-body, #334155)', lineHeight: 1.45 }}>
              <strong style={{ color: 'var(--theme-text-heading, #0f172a)' }}>{title}: </strong>
              {subtitle}
            </div>
          </div>
        );
      }

      case 'trust_shipping_benefits': {
        const accent = (c.iconColor as string) || 'var(--theme-brand-primary, #0f172a)';
        const benefits: Array<{ id?: string; text: string; iconType?: string; customIconUrl?: string }> =
          Array.isArray(c.benefits) && c.benefits.length > 0
            ? c.benefits
            : [
                { id: 'ben-1', text: 'Free express shipping on qualifying orders', iconType: 'truck' },
                { id: 'ben-2', text: '100% authentic quality inspection', iconType: 'check' },
                { id: 'ben-3', text: 'Eco-friendly recyclable packaging', iconType: 'sparkles' },
              ];
        return (
          <div style={{
            padding: '12px 14px',
            borderRadius: '8px',
            backgroundColor: d.bgColor || 'var(--theme-bg-surface, #f8fafc)',
            border: '1px solid var(--theme-border-border, #e2e8f0)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}>
            {c.title && (
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: d.textColor || 'var(--theme-text-heading, #0f172a)' }}>
                {c.title}
              </div>
            )}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {benefits.map((item, idx) => (
                <div key={item.id || idx} style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '12.5px', color: d.textColor || 'var(--theme-text-body, #334155)' }}>
                  <RenderedPlatformIcon iconType={item.iconType || 'check'} customIconUrl={item.customIconUrl} size={15} color={accent} />
                  <span>{item.text}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }

      case 'trust_return_policy': {
        const accent = (c.accentColor as string) || 'var(--theme-brand-primary, #0f172a)';
        const title = c.badgeText || c.title || '30-Day Easy Returns';
        const policyText = c.descriptionText || product.returnPolicy || 'No-questions-asked returns & instant exchanges';
        return (
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', padding: '10px 12px', borderRadius: '8px', background: d.bgColor || 'var(--theme-bg-surface, #f8fafc)', border: '1px solid var(--theme-border-border, #e2e8f0)' }}>
            {c.showBadge !== false && (
              <RotateCcw size={16} color={accent} style={{ flexShrink: 0, marginTop: '2px' }} />
            )}
            <div style={{ fontSize: '12.5px', color: d.textColor || 'var(--theme-text-body, #475569)', lineHeight: 1.45 }}>
              <strong style={{ color: 'var(--theme-text-heading, #0f172a)' }}>{title}: </strong>
              {policyText}
            </div>
          </div>
        );
      }

      case 'trust_payment_icons': {
        const methods: Array<{ id?: string; label: string }> =
          Array.isArray(c.methods) && c.methods.length > 0
            ? c.methods
            : [
                { id: 'pm-1', label: 'VISA' },
                { id: 'pm-2', label: 'Mastercard' },
                { id: 'pm-3', label: 'Amex' },
                { id: 'pm-4', label: 'Apple Pay' },
                { id: 'pm-5', label: 'PayPal' },
              ];
        const sizePad = c.iconSize === 'large' ? '6px 11px' : c.iconSize === 'small' ? '3px 7px' : '4px 9px';
        const sizeFont = c.iconSize === 'large' ? '11.5px' : c.iconSize === 'small' ? '10px' : '10.5px';
        const headingText = c.title || c.label || 'Guaranteed Safe & Secure Checkout';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            {c.showLabel !== false && (
              <span style={{ fontSize: '11.5px', fontWeight: 600, color: d.textColor || 'var(--theme-text-muted, #64748b)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                <Lock size={12} /> {headingText}
              </span>
            )}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {methods.map((m, idx) => (
                <span key={m.id || idx} style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: sizePad,
                  borderRadius: '5px',
                  border: '1px solid var(--theme-border-border, #e2e8f0)',
                  background: (c.badgeBgColor as string) || '#ffffff',
                  fontSize: sizeFont,
                  fontWeight: 700,
                  color: 'var(--theme-text-heading, #334155)',
                }}>
                  <CreditCard size={11} /> {m.label}
                </span>
              ))}
            </div>
          </div>
        );
      }

      case 'trust_badges': {
        const badgeIconColor = (c.iconColor as string) || 'var(--theme-brand-primary, #0f172a)';
        const badgeCardBg = (c.cardBgColor as string) || d.bgColor || 'var(--theme-bg-surface, #f8fafc)';
        const layout = (c.layout as string) || 'row';
        const defaultBadges = [
          { id: 'badge-1', text: 'Authentic Guaranteed', iconType: 'shield-check', customIconUrl: '' },
          { id: 'badge-2', text: 'Fast Tracked Courier', iconType: 'truck', customIconUrl: '' },
          { id: 'badge-3', text: '30-Day Easy Returns', iconType: 'rotate-ccw', customIconUrl: '' },
        ];
        const badgesList: Array<{ id?: string; text: string; iconType?: string; customIconUrl?: string }> =
          Array.isArray(c.badges) ? c.badges : defaultBadges;

        if (badgesList.length === 0) return null;

        const gridTemplateColumns =
          layout === 'list'
            ? '1fr'
            : layout === 'grid'
            ? 'repeat(2, minmax(0, 1fr))'
            : currentDevice === 'mobile'
            ? 'repeat(2, minmax(0, 1fr))'
            : `repeat(${Math.min(4, badgesList.length)}, minmax(0, 1fr))`;

        return (
          <div style={{ display: 'grid', gridTemplateColumns, gap: '8px', width: '100%' }}>
            {badgesList.map((b, idx) => (
              <div
                key={b.id || idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '8px 10px',
                  borderRadius: '8px',
                  background: badgeCardBg,
                  border: '1px solid var(--theme-border-border, #e2e8f0)',
                  fontSize: '12px',
                  fontWeight: 500,
                  color: d.textColor || 'var(--theme-text-body, #334155)',
                  minWidth: 0,
                }}
              >
                <RenderedPlatformIcon
                  iconType={b.iconType || 'shield-check'}
                  customIconUrl={b.customIconUrl}
                  size={16}
                  color={badgeIconColor}
                />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{b.text}</span>
              </div>
            ))}
          </div>
        );
      }

      case 'trust_estimated_delivery': {
        const accent = (c.accentColor as string) || 'var(--theme-brand-primary, #0f172a)';
        const daysToAdd = Number(c.daysToAdd) || 3;
        const estDate = new Date(Date.now() + daysToAdd * 86400000);
        const dateLabel = estDate.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
        return (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 12px',
            borderRadius: '8px',
            backgroundColor: d.bgColor || 'var(--theme-bg-surface, #f8fafc)',
            border: '1px solid var(--theme-border-border, #e2e8f0)',
            fontSize: '12.5px',
            color: d.textColor || 'var(--theme-text-body, #334155)',
          }}>
            <Clock size={15} color={accent} style={{ flexShrink: 0 }} />
            <span>
              {c.showCountdown !== false && (
                <>
                  {c.prefixText || 'Order within'}{' '}
                  <strong style={{ color: accent }}>{c.countdownText || '3h 18m'}</strong> —{' '}
                </>
              )}
              {c.deliveryLabel || 'Get it by'} <strong style={{ color: 'var(--theme-text-heading, #0f172a)' }}>{dateLabel}</strong>
            </span>
          </div>
        );
      }

      case 'trust_warranty_card': {
        const accent = (c.accentColor as string) || 'var(--theme-brand-primary, #0f172a)';
        const cardBg = (c.cardBgColor as string) || d.bgColor || 'var(--theme-bg-surface, #f8fafc)';
        return (
          <div style={{
            padding: '12px 14px',
            borderRadius: '10px',
            backgroundColor: cardBg,
            border: '1px solid var(--theme-border-border, #e2e8f0)',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
          }}>
            {c.showIcon !== false && (
              <RenderedPlatformIcon
                iconType={c.iconType || 'shield-check'}
                customIconUrl={c.customIconUrl}
                size={20}
                color={accent}
                style={{ marginTop: '2px' }}
              />
            )}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '13px', fontWeight: 700, color: d.textColor || 'var(--theme-text-heading, #0f172a)' }}>
                  {c.title || '2-Year Manufacturer Warranty Included'}
                </span>
                {c.badgeText && (
                  <span style={{ fontSize: '10px', fontWeight: 700, padding: '2px 7px', borderRadius: '9999px', backgroundColor: accent, color: '#ffffff' }}>
                    {c.badgeText}
                  </span>
                )}
              </div>
              {c.subtitle && (
                <p style={{ margin: '3px 0 0', fontSize: '12px', color: 'var(--theme-text-muted, #64748b)', lineHeight: 1.45 }}>
                  {c.subtitle}
                </p>
              )}
            </div>
          </div>
        );
      }

      case 'promo_free_shipping': {
        const accent = (c.accentColor as string) || 'var(--theme-brand-primary, #0f172a)';
        const cardBg = (c.cardBgColor as string) || d.bgColor || 'var(--theme-bg-surface, #f8fafc)';
        const pct = Math.max(10, Math.min(100, Number(c.progressPercent) || 100));
        return (
          <div style={{
            padding: '12px 14px',
            borderRadius: '10px',
            backgroundColor: cardBg,
            border: '1px solid var(--theme-border-border, #e2e8f0)',
            display: 'flex',
            flexDirection: 'column',
            gap: '8px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              {c.showIcon !== false && (
                <RenderedPlatformIcon
                  iconType={c.iconType || 'truck'}
                  customIconUrl={c.customIconUrl}
                  size={17}
                  color={accent}
                />
              )}
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: d.textColor || 'var(--theme-text-heading, #0f172a)' }}>
                {c.title || 'Free Express Shipping Unlocked!'}
              </div>
            </div>
            {c.showProgressBar !== false && (
              <div style={{ width: '100%', height: '6px', borderRadius: '9999px', backgroundColor: 'var(--theme-border-border, #e2e8f0)', overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', borderRadius: '9999px', backgroundColor: accent, transition: 'width 0.25s ease' }} />
              </div>
            )}
            {c.subtitle && (
              <div style={{ fontSize: '11.5px', color: 'var(--theme-text-muted, #64748b)' }}>{c.subtitle}</div>
            )}
          </div>
        );
      }

      case 'promo_countdown': {
        const accent = (c.accentColor as string) || '#dc2626';
        const cardBg = (c.cardBgColor as string) || d.bgColor || '#fef2f2';
        return (
          <div style={{
            padding: '10px 12px',
            borderRadius: '9px',
            backgroundColor: cardBg,
            border: `1px solid ${accent}33`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '10px',
            flexWrap: 'wrap',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', minWidth: 0 }}>
              <Flame size={15} color={accent} style={{ flexShrink: 0 }} />
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {c.badgeText && (
                  <span style={{ fontSize: '9.5px', fontWeight: 800, letterSpacing: '0.06em', color: accent }}>
                    {c.badgeText}
                  </span>
                )}
                <span style={{ fontSize: '12px', fontWeight: 700, color: d.textColor || '#0f172a' }}>
                  {c.title || 'Limited-Time Launch Offer Ends In'}
                </span>
              </div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
              {[c.hours || '04', c.minutes || '38', c.seconds || '19'].map((val, i) => (
                <React.Fragment key={i}>
                  <span style={{
                    minWidth: '28px',
                    padding: '4px 6px',
                    borderRadius: '6px',
                    backgroundColor: accent,
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 700,
                    textAlign: 'center',
                    fontVariantNumeric: 'tabular-nums',
                  }}>
                    {val}
                  </span>
                  {i < 2 && <span style={{ fontWeight: 700, color: accent }}>:</span>}
                </React.Fragment>
              ))}
            </div>
          </div>
        );
      }

      // ── 7. RECOMMENDATIONS ──
      case 'rec_related':
      case 'rec_frequently_bought':
      case 'rec_recently_viewed':
      case 'rec_recommended': {
        const defaultTitle =
          block.type === 'rec_recently_viewed' ? 'Recently Viewed'
            : block.type === 'rec_frequently_bought' ? 'Frequently Bought Together'
            : block.type === 'rec_recommended' ? 'Recommended For You'
            : 'You May Also Like';
        const isRowLayout = c.layout === 'carousel' || c.layout === 'row' || c.layout === 'horizontal';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
              <h3 style={{ margin: 0, fontSize: '18px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)', fontFamily: 'var(--theme-font-heading), sans-serif' }}>
                {c.heading || c.title || defaultTitle}
              </h3>
              {block.type === 'rec_frequently_bought' && c.bundleDiscount && (
                <span style={{ fontSize: '11px', fontWeight: 700, color: '#15803d', background: '#dcfce7', padding: '3px 9px', borderRadius: '999px' }}>
                  Save {c.bundleDiscount} as bundle
                </span>
              )}
            </div>
            <div
              style={
                isRowLayout
                  ? { display: 'flex', gap: '12px', overflowX: 'auto', paddingBottom: '6px' }
                  : { display: 'grid', gridTemplateColumns: currentDevice === 'mobile' ? 'repeat(2, 1fr)' : 'repeat(auto-fit, minmax(160px, 1fr))', gap: '12px' }
              }
            >
              {products.filter(p => p.id !== product.id).slice(0, c.count || 4).map(p => (
                <div
                  key={p.id}
                  style={{
                    border: '1px solid var(--theme-border-border, #e2e8f0)',
                    borderRadius: 'var(--theme-radius, 8px)',
                    padding: '10px',
                    background: 'var(--theme-bg-background, #ffffff)',
                    cursor: 'pointer',
                    ...(isRowLayout ? { minWidth: '175px', flexShrink: 0 } : {}),
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectProduct(p.id);
                  }}
                >
                  <img
                    src={p.images[0] || 'https://via.placeholder.com/150'}
                    alt={p.name}
                    style={{ width: '100%', height: '120px', objectFit: 'cover', borderRadius: '6px' }}
                  />
                  <div style={{ marginTop: '8px', fontSize: '12.5px', fontWeight: 600, color: 'var(--theme-text-heading, #0f172a)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {p.name}
                  </div>
                  {c.showPrice !== false && (
                    <div style={{ fontSize: '13px', fontWeight: 700, color: 'var(--theme-brand-primary, #198754)', marginTop: '2px' }}>
                      ${p.price.toFixed(2)}
                    </div>
                  )}
                  {c.showRating !== false && p.rating && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '3px', fontSize: '11.5px', color: '#f59e0b', marginTop: '2px' }}>
                      <span>★</span>
                      <span style={{ fontWeight: 600 }}>{p.rating.toFixed(1)}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      }

      // ── 8. CUSTOM CONTENT ──
      case 'custom_heading': {
        const HeadingTag = (c.tag || 'h3') as keyof React.JSX.IntrinsicElements;
        return (
          <HeadingTag style={{
            margin: 0,
            fontFamily: 'var(--theme-font-heading), sans-serif',
            fontSize: `${d.fontSize || 22}px`,
            fontWeight: d.fontWeight || 700,
            color: d.headingColor || d.textColor || 'var(--theme-text-heading, #0f172a)',
            textAlign: d.textAlign || c.align || 'left',
          }}>
            {c.text || 'Custom Section Heading'}
          </HeadingTag>
        );
      }

      case 'custom_text': {
        return (
          <div style={{
            fontSize: `${d.fontSize || 14}px`,
            color: d.textColor || 'var(--theme-text-body, #334155)',
            textAlign: d.textAlign || 'left',
            lineHeight: 1.6,
          }}>
            {c.text || 'Add custom product details, warranty terms, or storytelling copy here.'}
          </div>
        );
      }

      case 'custom_image': {
        const imgEl = (
          <img
            src={c.imageUrl || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=900&h=500&fit=crop'}
            alt={c.altText || c.alt || 'Product feature'}
            style={{ width: '100%', maxHeight: c.maxHeight ? `${c.maxHeight}px` : '360px', objectFit: c.objectFit || 'cover', display: 'block' }}
          />
        );
        return (
          <div style={{ width: '100%', borderRadius: `${d.borderRadius || 10}px`, overflow: 'hidden' }}>
            {c.linkUrl ? (
              <a href={c.linkUrl} onClick={(e) => e.preventDefault()} style={{ display: 'block' }}>
                {imgEl}
              </a>
            ) : (
              imgEl
            )}
          </div>
        );
      }

      case 'custom_video': {
        return (
          <div style={{ width: '100%', borderRadius: `${d.borderRadius || 10}px`, overflow: 'hidden', background: '#0f172a' }}>
            <video
              src={c.videoUrl || 'https://www.w3schools.com/html/mov_bbb.mp4'}
              controls
              muted
              style={{ width: '100%', maxHeight: '360px', display: 'block' }}
            />
          </div>
        );
      }

      case 'custom_icon_text': {
        const iconPos = (c.iconPosition as string) || 'left';
        const iconSize = c.iconSize ?? 20;
        const iconGap = c.iconGap ?? 10;
        return (
          <div style={{
            display: 'flex',
            flexDirection: iconPos === 'top' ? 'column' : iconPos === 'right' ? 'row-reverse' : 'row',
            alignItems: iconPos === 'top' ? (c.iconAlign === 'center' ? 'center' : 'flex-start') : 'flex-start',
            gap: `${iconGap}px`,
            padding: '10px 12px',
            borderRadius: '8px',
            background: d.bgColor || 'var(--theme-bg-surface, #f8fafc)',
            border: '1px solid var(--theme-border-border, #e2e8f0)',
          }}>
            {c.showIcon !== false && (
              <div style={{ marginTop: iconPos === 'top' ? 0 : '2px' }}>
                <RenderedPlatformIcon
                  iconType={c.iconType || c.icon || 'shield-check'}
                  customIconUrl={c.customIconUrl}
                  size={iconSize}
                  color={d.textColor || 'var(--theme-brand-primary, #0f172a)'}
                />
              </div>
            )}
            <div style={{ textAlign: iconPos === 'top' && c.iconAlign === 'center' ? 'center' : 'left' }}>
              <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)' }}>
                {c.headline || 'Authenticity Guaranteed'}
              </div>
              {c.text && (
                <div style={{ fontSize: '12.5px', color: 'var(--theme-text-body, #475569)', marginTop: '2px', lineHeight: 1.4 }}>
                  {c.text}
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'custom_info_section': {
        return (
          <div style={{
            padding: '14px 16px',
            borderRadius: '8px',
            borderLeft: '4px solid var(--theme-brand-primary, #2563eb)',
            background: 'var(--theme-bg-surface, #f8fafc)',
          }}>
            <div style={{ fontSize: '13.5px', fontWeight: 700, color: 'var(--theme-text-heading, #0f172a)' }}>
              {c.title || 'Important Notice'}
            </div>
            <div style={{ fontSize: '12.5px', color: 'var(--theme-text-body, #475569)', marginTop: '4px', lineHeight: 1.5 }}>
              {c.body || ''}
            </div>
          </div>
        );
      }

      case 'custom_divider': {
        return (
          <hr
            style={{
              margin: '12px 0',
              border: 'none',
              borderTop: `${c.thickness || 1}px ${c.style || 'solid'} ${c.color || '#e2e8f0'}`,
            }}
          />
        );
      }

      case 'custom_spacer': {
        return <div style={{ height: `${c.height || 32}px` }} />;
      }

      case 'custom_banner': {
        return (
          <div
            style={{
              padding: '14px 18px',
              borderRadius: '8px',
              background: c.bgColor || '#f0fdf4',
              color: c.textColor || '#166534',
              border: '1px solid #bbf7d0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '12px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontSize: '14px', fontWeight: 700 }}>{c.headline || 'Promotional Notice'}</div>
              {c.subheadline && <div style={{ fontSize: '12.5px', marginTop: '2px' }}>{c.subheadline}</div>}
            </div>
            {c.buttonText && (
              <span
                style={{
                  padding: '6px 12px',
                  borderRadius: '6px',
                  background: c.textColor || '#166534',
                  color: '#ffffff',
                  fontSize: '12px',
                  fontWeight: 600,
                  whiteSpace: 'nowrap',
                }}
              >
                {c.buttonText}
              </span>
            )}
          </div>
        );
      }

      case 'custom_html': {
        return <div dangerouslySetInnerHTML={{ __html: c.html || '' }} />;
      }

      case 'group': {
        const children = block.children || [];
        const l = block.layout || {};
        const respOv = d.responsive?.[currentDevice] || {};
        const baseDir = l.direction || (c.direction === 'row' ? 'horizontal' : c.direction) || 'vertical';
        const effectiveDir = respOv.direction || (currentDevice === 'mobile' && c.stackOnMobile !== false && baseDir === 'horizontal' ? 'vertical' : baseDir);
        const isHorizontal = effectiveDir === 'horizontal';
        const flexDirection = isHorizontal ? 'row' : 'column';
        const flexWrap = isHorizontal && c.wrap !== false ? 'wrap' : undefined;
        const effectiveGap = respOv.gap ?? c.gap ?? d.gap ?? 12;
        const gap = `${effectiveGap}px`;
        const alignItems = c.alignItems || (isHorizontal ? 'center' : 'stretch');
        const justifyContent = c.justifyContent || 'flex-start';

        const bgType = c.bgType || (c.backgroundColor && c.backgroundColor !== 'transparent' ? 'color' : 'inherit');
        const bg =
          bgType === 'gradient'
            ? (c.bgGradient || 'linear-gradient(135deg, #f8fafc 0%, #e2e8f0 100%)')
            : bgType === 'color'
            ? (c.backgroundColor || d.bgColor || 'transparent')
            : 'transparent';

        const widthMode = l.widthMode || c.widthMode || 'fill';
        const groupWidth =
          widthMode === 'fit' ? 'fit-content'
            : widthMode === 'custom' ? `${l.customWidth ?? c.customWidth ?? 100}${l.widthUnit || c.widthUnit || '%'}`
            : '100%';
        const heightMode = l.heightMode || c.heightMode || 'fit';
        const groupHeight =
          heightMode === 'fill' ? '100%'
            : heightMode === 'custom' ? `${l.customHeight ?? c.customHeight ?? 200}px`
            : undefined;

        const radius = c.borderRadius !== undefined ? `${c.borderRadius}px` : d.borderRadius ? `${d.borderRadius}px` : undefined;
        const borderStyle = c.borderStyle && c.borderStyle !== 'none' ? `${c.borderWidth ?? 1}px ${c.borderStyle} ${c.borderColor || '#e2e8f0'}` : undefined;
        const boxShadow = c.boxShadow === 'subtle'
          ? '0 1px 3px rgba(0,0,0,0.06)'
          : c.boxShadow === 'soft'
          ? '0 4px 12px rgba(0,0,0,0.08)'
          : c.boxShadow === 'elevated'
          ? '0 10px 25px rgba(0,0,0,0.12)'
          : undefined;

        const paddingTop = `${c.paddingTop ?? d.padding?.top ?? 0}px`;
        const paddingBottom = `${c.paddingBottom ?? d.padding?.bottom ?? 0}px`;
        const paddingLeft = `${c.paddingLeft ?? d.padding?.left ?? 0}px`;
        const paddingRight = `${c.paddingRight ?? d.padding?.right ?? 0}px`;

        if (children.length === 0) {
          return (
            <div
              style={{
                width: groupWidth,
                padding: '18px 16px',
                borderRadius: radius || '8px',
                border: '1.5px dashed #cbd5e1',
                background: bg !== 'transparent' ? bg : '#f8fafc',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '8px',
                color: '#64748b',
                cursor: 'pointer',
                transition: 'all 0.15s ease',
              }}
              onClick={(e) => {
                e.stopPropagation();
                selectBlock(block.id);
                setRightSidebarOpen(true);
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                <Folder size={16} color="#64748b" />
                <span>{block.name || 'Group'} (Empty)</span>
              </div>
              <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>
                Add multiple blocks or nested groups inside
              </p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  openComponentLibrary('inside', block.id, block.zone === 'full_width' ? 'section' : 'block');
                }}
                style={{
                  marginTop: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '5px 12px',
                  borderRadius: '6px',
                  border: '1px solid #cbd5e1',
                  background: '#ffffff',
                  color: '#2563eb',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                <Plus size={13} />
                <span>Add block inside group</span>
              </button>
            </div>
          );
        }

        return (
          <div
            style={{
              display: 'flex',
              flexDirection,
              flexWrap,
              gap,
              alignItems,
              justifyContent,
              width: groupWidth,
              height: groupHeight,
              background: bg,
              borderRadius: radius,
              border: borderStyle,
              boxShadow,
              paddingTop,
              paddingBottom,
              paddingLeft,
              paddingRight,
              boxSizing: 'border-box',
            }}
          >
            {children.map(child => {
              const evalRes = evaluateBlockVisibility(child, product, currentDevice);
              if (!evalRes.isVisible) return null;
              const isChildSelected = child.id === selectedBlockId;
              const childWidthMode = child.layout?.widthMode || child.design?.widthMode || 'fill';
              const childFlex =
                isHorizontal
                  ? childWidthMode === 'fit'
                    ? '0 0 auto'
                    : childWidthMode === 'custom'
                    ? '0 0 auto'
                    : '1 1 0%'
                  : undefined;
              const childWidth =
                childWidthMode === 'custom'
                  ? `${child.layout?.customWidth ?? child.design?.customWidth ?? 100}${child.layout?.widthUnit || child.design?.widthUnit || '%'}`
                  : isHorizontal && childWidthMode === 'fit'
                  ? 'auto'
                  : !isHorizontal && childWidthMode === 'fit'
                  ? 'fit-content'
                  : undefined;

              return (
                <div
                  key={child.id}
                  {...getEffectsOverrideAttrs(child.design?.effectsOverride)}
                  className={`${styles.interactiveBlockWrapper} ${isChildSelected ? styles.interactiveBlockSelected : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    selectBlock(child.id);
                    setRightSidebarOpen(true);
                  }}
                  style={{
                    paddingTop: `${child.design.padding?.top ?? 0}px`,
                    paddingBottom: `${child.design.padding?.bottom ?? 0}px`,
                    flex: childFlex,
                    width: childWidth,
                    minWidth: isHorizontal && childWidthMode === 'fill' ? (currentDevice === 'mobile' ? '136px' : '120px') : 0,
                  }}
                >
                  {isChildSelected && <div className={styles.blockSelectionPill}>{child.name}</div>}
                  {renderBlockContent(child)}
                </div>
              );
            })}
          </div>
        );
      }

      default:
        return (
          <div style={{ padding: '10px 12px', fontSize: '12.5px', color: 'var(--theme-text-muted, #64748b)', background: 'var(--theme-bg-surface, #f8fafc)', borderRadius: '6px', border: '1px solid var(--theme-border-border, #e2e8f0)' }}>
            {block.name}
          </div>
        );
    }
  };

  const containerMaxWidth =
    currentDevice === 'mobile' ? '100%'
      : activeTemplate.pageWidth === 'narrow' ? '960px'
      : activeTemplate.pageWidth === 'wide' ? '1440px'
      : 'var(--theme-max-width, 1240px)';

  return (
    <div data-pdp-effects-root="" style={{ width: '100%', backgroundColor: 'var(--theme-bg-background, #ffffff)', color: 'var(--theme-text-body, #0f172a)', fontFamily: 'var(--theme-font-body), sans-serif', overflowX: 'clip' }}>
      {activeTemplate.customCss ? (
        <style id={`pdp-custom-css-${activeTemplate.id}`} dangerouslySetInnerHTML={{ __html: activeTemplate.customCss }} />
      ) : null}
      <style>{`
        @keyframes bbStoreRevealFade { from { opacity: 0; } to { opacity: 1; } }
        @keyframes bbStoreRevealSlideUp { from { opacity: 0; transform: translateY(var(--theme-reveal-distance, 22px)); } to { opacity: 1; transform: translateY(0); } }
        @keyframes bbStoreRevealZoom { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
        @keyframes bbStoreRevealBlur { from { opacity: 0; filter: blur(6px); transform: translateY(10px); } to { opacity: 1; filter: blur(0); transform: translateY(0); } }
        [data-pdp-effects-root] [data-bb-reveal="fade"] { animation: bbStoreRevealFade var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both; }
        [data-pdp-effects-root] [data-bb-reveal="slide-up"] { animation: bbStoreRevealSlideUp var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both; }
        [data-pdp-effects-root] [data-bb-reveal="zoom"] { animation: bbStoreRevealZoom var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both; }
        [data-pdp-effects-root] [data-bb-reveal="blur-in"] { animation: bbStoreRevealBlur var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both; }
        ${getEffectsOverrideCss('[data-pdp-effects-root]')}
        .pdp-cta-btn {
          transition: transform 0.18s ease, box-shadow 0.18s ease, background 0.18s ease, filter 0.18s ease, color 0.18s ease;
        }
        .pdp-cta-btn:hover:not(:disabled) {
          background: var(--pdp-btn-hover-bg, var(--theme-btn-hover-bg, #1f2937)) !important;
          color: var(--pdp-btn-hover-text, inherit) !important;
        }
        .pdp-cta-btn:focus-visible {
          outline: 2px solid var(--theme-btn-focus-ring, var(--theme-brand-primary, #2563eb));
          outline-offset: 2px;
        }
        .pdp-hover-lift:hover:not(:disabled) {
          transform: translateY(-2px);
          box-shadow: 0 8px 20px rgba(0, 0, 0, 0.16) !important;
        }
        .pdp-hover-scale:hover:not(:disabled) {
          transform: scale(1.02);
        }
        .pdp-hover-glow:hover:not(:disabled) {
          box-shadow: 0 0 0 3px var(--theme-brand-accent, rgba(37, 99, 235, 0.28)), 0 6px 16px rgba(0, 0, 0, 0.12) !important;
        }
        .pdp-hover-shadow-pop:hover:not(:disabled) {
          transform: translate(-1px, -2px);
          box-shadow: 4px 4px 0px var(--theme-text-heading, #0f172a) !important;
        }
      `}</style>
      {/* ── Main PDP Layout Canvas ── */}
      <div
        style={{
          width: '100%',
          maxWidth: containerMaxWidth,
          margin: '0 auto',
          padding: currentDevice === 'mobile' ? '10px 10px 28px' : currentDevice === 'tablet' ? '24px 20px 44px' : '36px 32px 56px',
          display: 'flex',
          flexDirection: 'column',
          gap: currentDevice === 'mobile' ? '16px' : '24px',
          boxSizing: 'border-box',
        }}
      >
        {/* ── Product information (Main Hero Section) ── */}
        {(() => {
          const isProductInfoSectionSelected = selectedBlockId === 'section-product-info';
          const columnRatio = activeTemplate.columnRatio || '55-45';
          const isGalleryRight = activeTemplate.layout === 'gallery-right';
          const isStickyBuyBox = activeTemplate.stickyBuyBox !== false;

          let gridColumns = '1fr 1fr';
          if (columnRatio === '55-45') gridColumns = isGalleryRight ? '45fr 55fr' : '55fr 45fr';
          else if (columnRatio === '50-50') gridColumns = '1fr 1fr';
          else if (columnRatio === '45-55') gridColumns = isGalleryRight ? '55fr 45fr' : '45fr 55fr';
          else if (columnRatio === '60-40') gridColumns = isGalleryRight ? '40fr 60fr' : '60fr 40fr';

          const mediaBlocks = activeTemplate.blocks.filter(b => isProductInfoBlock(b) && resolveBlockZone(b) === 'media');
          const buyBoxBlocks = activeTemplate.blocks.filter(b => isProductInfoBlock(b) && resolveBlockZone(b) === 'buy_box');
          const templateSections = activeTemplate.blocks.filter(b => isTemplateSection(b));

          const mediaGalleryBlock = mediaBlocks.find((b) => b.type === 'media_gallery');
          const isMediaSticky =
            mediaGalleryBlock?.content?.stickyOnScroll !== undefined
              ? Boolean(mediaGalleryBlock.content.stickyOnScroll)
              : isStickyBuyBox;
          const mediaStickyOffset = Number(mediaGalleryBlock?.content?.stickyTopOffset ?? 24);

          const renderMediaColumn = () => (
            <div
              style={{
                display: 'flex',
                flexDirection: 'column',
                gap: '16px',
                position: isMediaSticky && currentDevice !== 'mobile' ? 'sticky' : undefined,
                top: isMediaSticky && currentDevice !== 'mobile' ? `${mediaStickyOffset}px` : undefined,
                alignSelf: 'start',
                minWidth: 0,
                width: '100%',
              }}
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  handleBlockClick('section-product-info', e);
                }
              }}
            >
              {mediaBlocks.map(block => {
                const evalRes = evaluateBlockVisibility(block, product, currentDevice);
                if (!evalRes.isVisible) return null;

                const isSelected = block.id === selectedBlockId;
                return (
                  <div
                    key={block.id}
                    data-pdp-block-id={block.id}
                    {...getEffectsOverrideAttrs(block.design?.effectsOverride)}
                    className={`${styles.interactiveBlockWrapper} ${isSelected ? styles.interactiveBlockSelected : ''}`}
                    onClick={(e) => handleBlockClick(block.id, e)}
                    style={{
                      paddingTop: `${block.design.padding?.top ?? 0}px`,
                      paddingBottom: `${block.design.padding?.bottom ?? 0}px`,
                    }}
                  >
                    {isSelected && <div className={styles.blockSelectionPill}>{block.name}</div>}
                    {renderBlockContent(block)}
                  </div>
                );
              })}
            </div>
          );

          const renderBuyBoxColumn = () => {
            const cardWrapperStyle: React.CSSProperties = activeTemplate.detailsCardStyle === 'card'
              ? {
                  padding: currentDevice === 'mobile' ? '14px' : '24px',
                  background: 'var(--theme-bg-background, #ffffff)',
                  borderRadius: '12px',
                  border: '1px solid var(--theme-border-border, #e2e8f0)',
                  boxShadow: '0 2px 10px rgba(0,0,0,0.04)',
                }
              : activeTemplate.detailsCardStyle === 'tinted'
              ? {
                  padding: currentDevice === 'mobile' ? '14px' : '24px',
                  background: 'var(--theme-bg-surface, #f8fafc)',
                  borderRadius: '12px',
                  border: '1px solid var(--theme-border-border, #e2e8f0)',
                }
              : {};

            return (
              <div
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: currentDevice === 'mobile' ? '12px' : '16px',
                  position: isStickyBuyBox && currentDevice !== 'mobile' ? 'sticky' : undefined,
                  top: isStickyBuyBox && currentDevice !== 'mobile' ? '24px' : undefined,
                  alignSelf: 'start',
                  minWidth: 0,
                  width: '100%',
                  ...cardWrapperStyle,
                }}
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    handleBlockClick('section-product-info', e);
                  }
                }}
              >
                {buyBoxBlocks.map(block => {
                  const evalRes = evaluateBlockVisibility(block, product, currentDevice);
                  if (!evalRes.isVisible) return null;

                  const isSelected = block.id === selectedBlockId;
                  return (
                    <div
                      key={block.id}
                      data-pdp-block-id={block.id}
                      {...getEffectsOverrideAttrs(block.design?.effectsOverride)}
                      className={`${styles.interactiveBlockWrapper} ${isSelected ? styles.interactiveBlockSelected : ''}`}
                      onClick={(e) => handleBlockClick(block.id, e)}
                      style={{
                        paddingTop: `${block.design.padding?.top ?? 0}px`,
                        paddingBottom: `${block.design.padding?.bottom ?? 0}px`,
                      }}
                    >
                      {isSelected && <div className={styles.blockSelectionPill}>{block.name}</div>}
                      {renderBlockContent(block)}
                    </div>
                  );
                })}
              </div>
            );
          };

          return (
            <>
              {/* Product information Container */}
              <div
                data-pdp-section="product-info"
                data-pdp-block-id="section-product-info"
                className={`${styles.interactiveBlockWrapper} ${isProductInfoSectionSelected ? styles.interactiveBlockSelected : ''}`}
                onClick={(e) => {
                  if (e.target === e.currentTarget) {
                    handleBlockClick('section-product-info', e);
                  }
                }}
                style={{
                  position: 'relative',
                  borderRadius: '12px',
                  padding: currentDevice === 'mobile' ? '0px' : isProductInfoSectionSelected ? '6px' : '0px',
                  transition: 'all 0.15s ease',
                }}
              >
                {isProductInfoSectionSelected && (
                  <div className={styles.blockSelectionPill}>
                    Product Hero
                  </div>
                )}

                {activeTemplate.layout === 'stacked' ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '32px', width: '100%' }}>
                    <div style={{ width: '100%', maxWidth: '1000px', margin: '0 auto' }}>
                      {renderMediaColumn()}
                    </div>
                    <div style={{ width: '100%', maxWidth: '800px', margin: '0 auto' }}>
                      {renderBuyBoxColumn()}
                    </div>
                  </div>
                ) : currentDevice !== 'mobile' ? (
                  <div style={{ display: 'grid', gridTemplateColumns: gridColumns, gap: activeTemplate.columnGap || '40px', alignItems: 'start' }}>
                    {isGalleryRight ? (
                      <>
                        {renderBuyBoxColumn()}
                        {renderMediaColumn()}
                      </>
                    ) : (
                      <>
                        {renderMediaColumn()}
                        {renderBuyBoxColumn()}
                      </>
                    )}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
                    {renderMediaColumn()}
                    {renderBuyBoxColumn()}
                  </div>
                )}
              </div>

              {/* Template Sections (Full-width sections below the hero) */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '24px', marginTop: '16px' }}>
                {templateSections.map(block => {
                  const evalRes = evaluateBlockVisibility(block, product, currentDevice);
                  if (!evalRes.isVisible) return null;

                  const isSelected = block.id === selectedBlockId;
                  return (
                    <div
                      key={block.id}
                      data-pdp-block-id={block.id}
                      {...getEffectsOverrideAttrs(block.design?.effectsOverride)}
                      className={`${styles.interactiveBlockWrapper} ${isSelected ? styles.interactiveBlockSelected : ''}`}
                      onClick={(e) => handleBlockClick(block.id, e)}
                      style={{
                        paddingTop: `${block.design.padding?.top ?? 0}px`,
                        paddingBottom: `${block.design.padding?.bottom ?? 0}px`,
                      }}
                    >
                      {isSelected && <div className={styles.blockSelectionPill}>{block.name}</div>}
                      {renderBlockContent(block)}
                    </div>
                  );
                })}
              </div>
            </>
          );
        })()}
      </div>

      {/* ── Fullscreen Lightbox Modal ── */}
      {isLightboxOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            background: 'rgba(15, 23, 42, 0.88)',
            backdropFilter: 'blur(8px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '30px',
            cursor: 'zoom-out',
          }}
          onClick={() => setIsLightboxOpen(false)}
        >
          <button
            onClick={() => setIsLightboxOpen(false)}
            style={{
              position: 'absolute',
              top: '20px',
              right: '20px',
              background: 'rgba(255, 255, 255, 0.2)',
              border: 'none',
              borderRadius: '50%',
              width: '40px',
              height: '40px',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={20} />
          </button>
          <img
            src={product.images[selectedImageIdx] || product.images[0]}
            alt={product.name}
            style={{
              maxWidth: '90vw',
              maxHeight: '90vh',
              objectFit: 'contain',
              borderRadius: '10px',
              boxShadow: '0 25px 50px rgba(0,0,0,0.5)',
            }}
          />
        </div>
      )}

      {/* ── Size Guide Interactive Modal ── */}
      {isSizeGuideOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99999,
            backgroundColor: 'rgba(15, 23, 42, 0.6)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
          onClick={() => setIsSizeGuideOpen(false)}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              maxWidth: '520px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
              position: 'relative',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Ruler size={18} color="var(--theme-brand-primary, #000000)" />
                <h3 style={{ margin: 0, fontSize: '17px', fontWeight: 700, color: '#0f172a' }}>
                  {product.sizeChart?.title || 'Size Chart & Fit Guide'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsSizeGuideOpen(false)}
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  padding: '4px',
                  borderRadius: '4px',
                  color: '#64748b',
                }}
              >
                <X size={18} />
              </button>
            </div>

            {product.sizeChart && product.sizeChart.rows.length > 0 ? (
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                    {product.sizeChart.columns.map((col) => (
                      <th key={col} style={{ padding: '8px 12px', fontWeight: 600, color: '#475569' }}>{col}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {product.sizeChart.rows.map((row, idx) => (
                    <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9', background: idx % 2 === 1 ? '#fafafa' : '#ffffff' }}>
                      {product.sizeChart!.columns.map((col, cIdx) => (
                        <td key={col} style={{ padding: '8px 12px', fontWeight: cIdx === 0 ? 600 : 400, color: cIdx === 0 ? '#0f172a' : '#475569' }}>
                          {row[col] || '-'}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p style={{ margin: 0, fontSize: '13px', color: '#64748b', lineHeight: 1.5 }}>
                This product does not have a custom size chart configured yet. Add size chart data in Product Settings to display measurements here.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
