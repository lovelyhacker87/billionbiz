'use client';

import {
  DEFAULT_GLOBAL_CHROME,
  type FloatingWidgetsConfig,
  type PaymentBadgeId,
  type StoreProjectManifest,
  computeChromeSpacing,
  tokensToCssVariables,
} from '@billionbiz/theme-sdk';
import {
  ArrowUp,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Heart,
  Home,
  MessageCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Truck,
  User,
  X,
} from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useStoreCart } from './CartContext';
import { CookieConsentBanner } from './CookieConsentBanner';
import {
  FloatingCollisionProvider,
  useFloatingBottomFloor,
  useFloatingWidget,
} from './FloatingCollisionProvider';
import { GlobalToaster } from './GlobalToaster';

function buildGoogleFontsHref(headingFont: string, bodyFont: string): string {
  const unique = Array.from(new Set([headingFont, bodyFont].filter(Boolean)));
  const families = unique.map(
    (font) => `family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@400;500;600;700`,
  );
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}

const PAYMENT_BADGE_LABELS: Record<PaymentBadgeId, string> = {
  upi: 'UPI',
  visa: 'Visa',
  mastercard: 'Mastercard',
  rupay: 'RuPay',
  razorpay: 'Razorpay',
  stripe: 'Stripe',
  cod: 'COD',
  netbanking: 'NetBanking',
};

function CountdownLabel({ endsAt }: { endsAt?: string }) {
  const [text, setText] = useState('');
  useEffect(() => {
    const target = endsAt ? Date.parse(endsAt) : Date.now() + 24 * 60 * 60 * 1000;
    if (Number.isNaN(target)) return;
    const tick = () => {
      const diff = Math.max(0, Math.floor((target - Date.now()) / 1000));
      const d = Math.floor(diff / 86400);
      const h = Math.floor((diff % 86400) / 3600);
      const m = Math.floor((diff % 3600) / 60);
      const s = diff % 60;
      const pad = (n: number) => String(n).padStart(2, '0');
      setText(d > 0 ? `${d}d ${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}:${pad(s)}`);
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [endsAt]);
  if (!text) return null;
  return (
    <span className="ml-2 inline-flex items-center rounded bg-black/20 px-1.5 py-0.5 font-mono text-[10.5px] font-semibold tabular-nums">
      {text}
    </span>
  );
}

function TrustIcon({ kind }: { kind: 'truck' | 'refresh' | 'shield' | 'clock' }) {
  if (kind === 'refresh') return <RefreshCw className="h-4 w-4" />;
  if (kind === 'shield') return <ShieldCheck className="h-4 w-4" />;
  if (kind === 'clock') return <Clock className="h-4 w-4" />;
  return <Truck className="h-4 w-4" />;
}

function FloatingActors({
  config,
  totalCount,
  onOpenCart,
}: {
  config: FloatingWidgetsConfig;
  totalCount: number;
  onOpenCart: () => void;
}) {
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 360);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const mobileBarOffset = useFloatingWidget('mobile-bottom-bar', {
    visible: config.mobileBottomBarEnabled,
    corner: 'bottom-full',
    heightPx: 58,
    widthPx: 390,
    baseEdgeOffsetPx: 0,
  });

  const cleanWa = config.whatsappNumber.replace(/\D/g, '');
  const waVisible = config.whatsappEnabled && cleanWa.length >= 8;
  const waOffset = useFloatingWidget('whatsapp-widget', {
    visible: waVisible,
    corner: config.whatsappCorner,
    heightPx: 48,
    widthPx: 48,
    baseEdgeOffsetPx: 16,
  });

  const topOffset = useFloatingWidget('back-to-top', {
    visible: config.backToTopEnabled && showTop,
    corner: config.backToTopCorner,
    heightPx: 40,
    widthPx: 40,
    baseEdgeOffsetPx: 16,
  });

  return (
    <>
      {config.mobileBottomBarEnabled && (
        <nav
          aria-label="Mobile quick navigation"
          style={{
            position: 'fixed',
            bottom: `${mobileBarOffset?.bottomPx ?? 0}px`,
            left: 0,
            right: 0,
            zIndex: mobileBarOffset?.zIndex ?? 40,
            borderTop: '1px solid var(--bb-border)',
            backgroundColor: 'var(--bb-bg)',
          }}
          className="grid h-[58px] grid-cols-4 items-center px-2 text-[10px] font-medium md:hidden"
        >
          <a href="/" className="flex flex-col items-center gap-0.5 py-1">
            <Home className="h-4 w-4" />
            <span>Home</span>
          </a>
          <a href="/search" className="flex flex-col items-center gap-0.5 py-1">
            <Search className="h-4 w-4" />
            <span>Search</span>
          </a>
          <a href="/account" className="flex flex-col items-center gap-0.5 py-1">
            <User className="h-4 w-4" />
            <span>Account</span>
          </a>
          <button
            type="button"
            onClick={onOpenCart}
            className="flex flex-col items-center gap-0.5 py-1"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>Cart ({totalCount})</span>
          </button>
        </nav>
      )}

      {waVisible && (
        <a
          href={`https://wa.me/${cleanWa}?text=${encodeURIComponent(config.whatsappMessage || '')}`}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat on WhatsApp"
          style={{
            position: 'fixed',
            zIndex: waOffset?.zIndex ?? 44,
            bottom: `${waOffset?.bottomPx ?? 16}px`,
            ...(waOffset?.leftPx !== undefined
              ? { left: `${waOffset.leftPx}px` }
              : { right: `${waOffset?.rightPx ?? 16}px` }),
          }}
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition-[bottom,transform] duration-200 hover:scale-105"
        >
          <MessageCircle className="h-5 w-5" />
        </a>
      )}

      {config.backToTopEnabled && showTop && (
        <button
          type="button"
          aria-label="Back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          style={{
            position: 'fixed',
            zIndex: topOffset?.zIndex ?? 42,
            bottom: `${topOffset?.bottomPx ?? 16}px`,
            ...(topOffset?.leftPx !== undefined
              ? { left: `${topOffset.leftPx}px` }
              : { right: `${topOffset?.rightPx ?? 16}px` }),
            border: '1px solid var(--bb-border)',
            backgroundColor: 'var(--bb-bg)',
            color: 'var(--bb-text)',
          }}
          className="flex h-10 w-10 items-center justify-center rounded-full shadow-md transition-[bottom,opacity] duration-200 hover:opacity-85"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </>
  );
}

function StoreChromeInner({
  manifest,
  isPreviewMode,
  children,
}: {
  manifest: StoreProjectManifest;
  isPreviewMode?: boolean;
  children: ReactNode;
}) {
  const { totalCount, openDrawer } = useStoreCart();
  const bottomFloorPx = useFloatingBottomFloor();
  const globalChrome = manifest.globalChrome ?? DEFAULT_GLOBAL_CHROME;
  const spacing = computeChromeSpacing(globalChrome.density);
  const cssVars = useMemo(() => tokensToCssVariables(manifest.tokens), [manifest.tokens]);
  const fontHref = useMemo(
    () =>
      buildGoogleFontsHref(
        manifest.tokens.typography.headingFont,
        manifest.tokens.typography.bodyFont,
      ),
    [manifest.tokens.typography.headingFont, manifest.tokens.typography.bodyFont],
  );

  const [dismissedAnnouncement, setDismissedAnnouncement] = useState(false);
  const [slideIdx, setSlideIdx] = useState(0);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const announcementMode = manifest.header.announcementMode ?? 'single';
  const slides = useMemo(() => {
    if (manifest.header.announcementItems?.length) return manifest.header.announcementItems;
    return [
      {
        id: 'default',
        text: manifest.header.announcementText,
        href: manifest.header.announcementHref || '/collections/all',
      },
    ];
  }, [
    manifest.header.announcementItems,
    manifest.header.announcementText,
    manifest.header.announcementHref,
  ]);

  useEffect(() => {
    if (manifest.header.announcementDismissible && !isPreviewMode) {
      try {
        setDismissedAnnouncement(sessionStorage.getItem('bb:announcement-dismissed') === '1');
      } catch {
        // Ignore
      }
    }
  }, [manifest.header.announcementDismissible, isPreviewMode]);

  useEffect(() => {
    if (announcementMode !== 'slider' || slides.length <= 1) return;
    const id = window.setInterval(() => {
      setSlideIdx((i) => (i + 1) % slides.length);
    }, 4500);
    return () => window.clearInterval(id);
  }, [announcementMode, slides.length]);

  const stickyMode = manifest.header.stickyMode ?? (manifest.header.sticky ? 'sticky' : 'static');

  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 40);
      if (stickyMode === 'sticky-on-scroll-up') {
        setHeaderHidden(y > 120 && y > lastY);
      } else {
        setHeaderHidden(false);
      }
      lastY = y;
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [stickyMode]);

  const layoutPreset = manifest.header.layoutPreset ?? 'logo-left';
  const searchMode = manifest.header.searchMode ?? 'icon-modal';
  const showAnnouncement =
    manifest.header.showAnnouncement &&
    Boolean(manifest.header.announcementText) &&
    !dismissedAnnouncement;

  const isOverlayHeader = stickyMode === 'transparent-overlay' && !scrolled;
  const headerClass =
    stickyMode === 'static'
      ? 'relative'
      : stickyMode === 'transparent-overlay'
        ? `fixed top-0 left-0 right-0 z-30 transition-colors duration-200 ${
            scrolled ? 'backdrop-blur-md shadow-xs' : 'bg-transparent'
          }`
        : `sticky top-0 z-30 backdrop-blur-md transition-transform duration-200 ${
            headerHidden ? '-translate-y-full' : 'translate-y-0'
          }`;

  const trustItems = manifest.footer.trustItems?.length
    ? manifest.footer.trustItems
    : [
        {
          id: 'ship',
          icon: 'truck' as const,
          title: 'Fast Shipping',
          description: 'Tracked dispatch within 24h',
        },
        {
          id: 'ret',
          icon: 'refresh' as const,
          title: 'Easy Returns',
          description: 'Hassle-free returns window',
        },
        {
          id: 'sec',
          icon: 'shield' as const,
          title: 'Secure Checkout',
          description: 'Protected payments & UPI',
        },
        {
          id: 'sup',
          icon: 'clock' as const,
          title: 'Dedicated Support',
          description: 'Quick help when you need it',
        },
      ];

  const paymentBadges = manifest.footer.paymentBadges ?? [];
  const collapseMobile = manifest.footer.collapseColumnsOnMobile ?? true;
  const showPoweredBy = manifest.footer.showPoweredBy ?? true;
  const currentSlide = slides[slideIdx % slides.length] ?? slides[0]!;

  return (
    <div
      style={{
        ...(cssVars as CSSProperties),
        backgroundColor: 'var(--bb-bg)',
        color: 'var(--bb-text)',
        fontFamily: 'var(--bb-font-body)',
        fontSize: 'var(--bb-font-size)',
        paddingBottom: bottomFloorPx > 0 ? `${bottomFloorPx}px` : undefined,
      }}
      className="flex min-h-screen flex-col antialiased"
    >
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="stylesheet" href={fontHref} />

      {/* Row 1: Announcement Bar (5 visual modes) */}
      {showAnnouncement && (
        <div
          style={{
            backgroundColor: manifest.header.announcementBg || 'var(--bb-primary)',
            color: manifest.header.announcementColor || 'var(--bb-primary-fg)',
            paddingTop: `${spacing.announcementPaddingY}px`,
            paddingBottom: `${spacing.announcementPaddingY}px`,
          }}
          className="relative px-9 text-center text-xs font-medium"
        >
          {announcementMode === 'marquee' ? (
            <div className="overflow-hidden whitespace-nowrap">
              <div className="inline-flex animate-[pulse_6s_ease-in-out_infinite] items-center gap-6">
                {slides.map((item) => (
                  <a key={item.id} href={item.href} className="hover:underline">
                    {item.badge && (
                      <span className="mr-1.5 rounded bg-white/20 px-1.5 py-0.5 text-[10px] font-bold uppercase">
                        {item.badge}
                      </span>
                    )}
                    {item.text}
                  </a>
                ))}
              </div>
            </div>
          ) : announcementMode === 'slider' ? (
            <div className="flex items-center justify-center gap-3">
              {slides.length > 1 && (
                <button
                  type="button"
                  aria-label="Previous announcement"
                  onClick={() => setSlideIdx((i) => (i - 1 + slides.length) % slides.length)}
                  className="opacity-75 hover:opacity-100"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
              )}
              <a href={currentSlide.href} className="hover:underline">
                {currentSlide.text}
              </a>
              {slides.length > 1 && (
                <button
                  type="button"
                  aria-label="Next announcement"
                  onClick={() => setSlideIdx((i) => (i + 1) % slides.length)}
                  className="opacity-75 hover:opacity-100"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="inline-flex flex-wrap items-center justify-center gap-2">
              <a
                href={manifest.header.announcementHref || '/collections/all'}
                className="hover:underline"
              >
                {manifest.header.announcementText}
              </a>
              {announcementMode === 'countdown' && (
                <CountdownLabel endsAt={manifest.header.announcementEndsAt} />
              )}
              {announcementMode === 'single_cta' && manifest.header.announcementCtaLabel && (
                <a
                  href={manifest.header.announcementHref || '/collections/all'}
                  className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold hover:bg-white/30"
                >
                  {manifest.header.announcementCtaLabel}
                </a>
              )}
            </div>
          )}

          {manifest.header.announcementDismissible && (
            <button
              type="button"
              aria-label="Dismiss announcement"
              onClick={() => {
                setDismissedAnnouncement(true);
                try {
                  sessionStorage.setItem('bb:announcement-dismissed', '1');
                } catch {
                  // Ignore
                }
              }}
              className="absolute right-3 top-1/2 -translate-y-1/2 rounded p-0.5 opacity-75 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      )}

      {/* Row 2: Utility Bar */}
      {manifest.header.utilityBar?.enabled && (
        <div
          style={{
            backgroundColor: 'var(--bb-surface)',
            borderBottom: '1px solid var(--bb-border)',
            color: 'var(--bb-muted)',
            minHeight: `${spacing.utilityBarHeightPx}px`,
          }}
          className="px-6 text-[11px]"
        >
          <div
            style={{ maxWidth: 'var(--bb-container)' }}
            className="mx-auto flex flex-wrap items-center justify-between gap-2 py-1.5"
          >
            <div className="flex items-center gap-3">
              {manifest.header.utilityBar.leftText && (
                <span>{manifest.header.utilityBar.leftText}</span>
              )}
              {manifest.header.utilityBar.supportPhone && (
                <a
                  href={`tel:${manifest.header.utilityBar.supportPhone}`}
                  className="hidden hover:underline sm:inline"
                >
                  {manifest.header.utilityBar.supportPhone}
                </a>
              )}
            </div>
            <div className="flex items-center gap-4">
              {manifest.header.utilityBar.showTrackOrder && (
                <a href="/account" className="hover:underline">
                  Track Order
                </a>
              )}
              {manifest.header.utilityBar.showHelpLink && (
                <a href="/pages/contact" className="hover:underline">
                  Help
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Row 3: Primary Header */}
      <header
        style={{
          backgroundColor: isOverlayHeader ? 'transparent' : 'var(--bb-bg)',
          borderBottom: isOverlayHeader ? 'none' : '1px solid var(--bb-border)',
        }}
        className={headerClass}
      >
        <div
          style={{ maxWidth: 'var(--bb-container)', height: `${spacing.headerHeightPx}px` }}
          className="mx-auto flex items-center justify-between gap-4 px-6"
        >
          {layoutPreset === 'logo-center' ? (
            <>
              <nav className="hidden flex-1 items-center gap-5 text-sm font-medium md:flex">
                {manifest.header.links.slice(0, 4).map((link) => (
                  <a key={link.id} href={link.href} className="transition-opacity hover:opacity-75">
                    {link.label}
                  </a>
                ))}
              </nav>
              <a
                href="/"
                style={{ fontFamily: 'var(--bb-font-heading)' }}
                className="flex shrink-0 items-center gap-2 text-xl font-bold tracking-tight"
              >
                {manifest.header.logoUrl && (
                  <img
                    src={manifest.header.logoUrl}
                    alt={manifest.header.logoText}
                    className="h-8 w-auto object-contain"
                  />
                )}
                <span>{manifest.header.logoText}</span>
              </a>
            </>
          ) : (
            <a
              href="/"
              style={{ fontFamily: 'var(--bb-font-heading)' }}
              className="flex shrink-0 items-center gap-2 text-xl font-bold tracking-tight"
            >
              {manifest.header.logoUrl && (
                <img
                  src={manifest.header.logoUrl}
                  alt={manifest.header.logoText}
                  className="h-8 w-auto object-contain"
                />
              )}
              <span>{manifest.header.logoText}</span>
            </a>
          )}

          {layoutPreset === 'search-first' || searchMode === 'inline-bar' ? (
            <form
              action="/search"
              method="GET"
              className="hidden flex-1 max-w-md items-center md:flex"
            >
              <div className="relative w-full">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-50" />
                <input
                  type="search"
                  name="q"
                  placeholder="Search products, collections..."
                  style={{
                    backgroundColor: 'var(--bb-surface)',
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="h-9 w-full pl-9 pr-3 text-xs focus:outline-none"
                />
              </div>
            </form>
          ) : layoutPreset !== 'logo-center' ? (
            <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
              {manifest.header.links.map((link) => (
                <a key={link.id} href={link.href} className="transition-opacity hover:opacity-75">
                  {link.label}
                </a>
              ))}
            </nav>
          ) : null}

          <div
            className={`flex items-center gap-2 text-sm ${
              layoutPreset === 'logo-center' ? 'flex-1 justify-end' : ''
            }`}
          >
            {manifest.header.ctaLabel && (
              <a
                href={manifest.header.ctaHref || '/collections/all'}
                style={{
                  backgroundColor: 'var(--bb-primary)',
                  color: 'var(--bb-primary-fg)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="hidden px-3 py-1.5 text-xs font-semibold hover:opacity-90 lg:inline-flex"
              >
                {manifest.header.ctaLabel}
              </a>
            )}
            {manifest.header.showSearch && searchMode !== 'inline-bar' && (
              <a
                href="/search"
                aria-label="Search store"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-black/5"
              >
                <Search className="h-4 w-4" />
              </a>
            )}
            {manifest.header.showWishlist && (
              <a
                href="/account"
                aria-label="Saved wishlist"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-black/5"
              >
                <Heart className="h-4 w-4" />
              </a>
            )}
            {(manifest.header.showAccount ?? true) && (
              <a
                href="/account"
                aria-label="Customer account"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-black/5"
              >
                <User className="h-4 w-4" />
              </a>
            )}
            <button
              type="button"
              onClick={openDrawer}
              style={{
                backgroundColor: 'var(--bb-surface)',
                border: '1px solid var(--bb-border)',
                borderRadius: 'var(--bb-radius)',
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-85"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>Cart ({totalCount})</span>
            </button>
          </div>
        </div>
      </header>

      {/* Row 4: Secondary Category Nav */}
      {manifest.header.secondaryNav?.enabled && (
        <div
          style={{
            backgroundColor: 'var(--bb-bg)',
            borderBottom: '1px solid var(--bb-border)',
          }}
          className="overflow-x-auto px-6"
        >
          <div
            style={{ maxWidth: 'var(--bb-container)' }}
            className="mx-auto flex h-9 items-center gap-5 whitespace-nowrap text-xs font-medium"
          >
            {(manifest.header.secondaryNav.links.length
              ? manifest.header.secondaryNav.links
              : manifest.header.links
            ).map((link) => (
              <a
                key={link.id}
                href={link.href}
                className="inline-flex items-center gap-1 hover:opacity-75"
              >
                <span>{link.label}</span>
                {'badge' in link && typeof link.badge === 'string' && link.badge && (
                  <span
                    style={{
                      backgroundColor: 'var(--bb-accent)',
                      color: 'var(--bb-primary)',
                    }}
                    className="rounded px-1 py-0.5 text-[9px] font-bold uppercase"
                  >
                    {link.badge}
                  </span>
                )}
              </a>
            ))}
          </div>
        </div>
      )}

      <main className="flex-1">{children}</main>

      {/* Store Footer */}
      <footer
        style={{
          backgroundColor: 'var(--bb-surface)',
          borderTop: '1px solid var(--bb-border)',
          paddingTop: `${spacing.footerPaddingY}px`,
          paddingBottom: `${spacing.footerPaddingY}px`,
        }}
        className="mt-16"
      >
        {/* Optional Pre-Footer Trust Strip */}
        {manifest.footer.showTrustStrip && (
          <div
            style={{ maxWidth: 'var(--bb-container)', borderColor: 'var(--bb-border)' }}
            className="mx-auto mb-10 grid grid-cols-2 gap-4 border-b px-6 pb-8 md:grid-cols-4"
          >
            {trustItems.map((item) => (
              <div key={item.id} className="flex items-start gap-2.5">
                <div style={{ color: 'var(--bb-primary)' }} className="mt-0.5 shrink-0">
                  <TrustIcon kind={item.icon} />
                </div>
                <div>
                  <div className="text-xs font-semibold">{item.title}</div>
                  {item.description && (
                    <div style={{ color: 'var(--bb-muted)' }} className="text-[11px]">
                      {item.description}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        <div
          style={{ maxWidth: 'var(--bb-container)' }}
          className="mx-auto grid grid-cols-1 gap-8 px-6 md:grid-cols-4"
        >
          <div className="md:col-span-2">
            <div style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-lg font-bold">
              {manifest.store.name}
            </div>
            <p style={{ color: 'var(--bb-muted)' }} className="mt-2 max-w-md text-sm">
              {manifest.footer.tagline}
            </p>
            {(manifest.store.contactEmail || manifest.footer.contactPhone) && (
              <div style={{ color: 'var(--bb-muted)' }} className="mt-3 space-y-1 text-xs">
                {manifest.store.contactEmail && <p>Support: {manifest.store.contactEmail}</p>}
                {manifest.footer.contactPhone && <p>Phone: {manifest.footer.contactPhone}</p>}
                {manifest.footer.contactAddress && <p>{manifest.footer.contactAddress}</p>}
              </div>
            )}
          </div>

          {manifest.footer.columns.map((col) =>
            collapseMobile ? (
              <div key={col.id}>
                <details className="group md:hidden">
                  <summary className="flex cursor-pointer list-none items-center justify-between border-b border-black/10 py-2 text-sm font-semibold">
                    <span>{col.title}</span>
                    <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
                  </summary>
                  <ul className="space-y-2 py-2.5 text-sm" style={{ color: 'var(--bb-muted)' }}>
                    {col.links.map((l) => (
                      <li key={l.id}>
                        <a href={l.href} className="hover:underline">
                          {l.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </details>
                <div className="hidden md:block">
                  <h4 className="mb-3 text-sm font-semibold">{col.title}</h4>
                  <ul className="space-y-2 text-sm" style={{ color: 'var(--bb-muted)' }}>
                    {col.links.map((l) => (
                      <li key={l.id}>
                        <a href={l.href} className="hover:underline">
                          {l.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : (
              <div key={col.id}>
                <h4 className="mb-3 text-sm font-semibold">{col.title}</h4>
                <ul className="space-y-2 text-sm" style={{ color: 'var(--bb-muted)' }}>
                  {col.links.map((l) => (
                    <li key={l.id}>
                      <a href={l.href} className="hover:underline">
                        {l.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ),
          )}
        </div>

        {/* Optional Expandable SEO Description */}
        {manifest.footer.seoSummary?.trim() && (
          <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto mt-8 px-6">
            <details
              style={{ borderColor: 'var(--bb-border)', color: 'var(--bb-muted)' }}
              className="rounded-lg border px-4 py-2.5 text-xs"
            >
              <summary className="cursor-pointer font-semibold">
                About {manifest.store.name}
              </summary>
              <p className="mt-2 leading-relaxed">{manifest.footer.seoSummary}</p>
            </details>
          </div>
        )}

        <div
          style={{ maxWidth: 'var(--bb-container)', color: 'var(--bb-muted)' }}
          className="mx-auto mt-10 flex flex-wrap items-center justify-between gap-3 border-t border-black/5 px-6 pt-6 text-xs"
        >
          <span>{manifest.footer.copyrightText}</span>
          <div className="flex flex-wrap items-center gap-2">
            {paymentBadges.map((badge) => (
              <span
                key={badge}
                style={{ borderColor: 'var(--bb-border)', backgroundColor: 'var(--bb-bg)' }}
                className="rounded border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
              >
                {PAYMENT_BADGE_LABELS[badge]}
              </span>
            ))}
            {showPoweredBy && <span className="ml-2">Powered by BillionBiz</span>}
          </div>
        </div>
      </footer>

      <FloatingActors
        config={globalChrome.floatingWidgets}
        totalCount={totalCount}
        onOpenCart={openDrawer}
      />
      <CookieConsentBanner config={globalChrome.cookieConsent} isPreviewMode={isPreviewMode} />
      <GlobalToaster config={globalChrome.toaster} />
    </div>
  );
}

export function StoreChrome({
  manifest,
  isPreviewMode = false,
  children,
}: {
  manifest: StoreProjectManifest;
  isPreviewMode?: boolean;
  children: ReactNode;
}) {
  return (
    <FloatingCollisionProvider>
      <StoreChromeInner manifest={manifest} isPreviewMode={isPreviewMode}>
        {children}
      </StoreChromeInner>
    </FloatingCollisionProvider>
  );
}
