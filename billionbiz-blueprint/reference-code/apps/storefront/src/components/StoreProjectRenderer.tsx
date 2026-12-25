'use client';

import {
  BRIDGE_CHANNEL,
  EditorToPreviewMessageSchema,
  type StoreProjectManifest,
  type StoreSection,
  isTrustedPlatformOrigin,
  tokensToCssVariables,
} from '@billionbiz/theme-sdk';
import type React from 'react';
import { useEffect, useMemo, useState } from 'react';
import type { ResolvedStoreProduct } from '../lib/store-project-loader';

interface StoreProjectRendererProps {
  initialManifest: StoreProjectManifest;
  pageSlug: string;
  products: ResolvedStoreProduct[];
  isPreviewMode: boolean;
  rootDomain: string;
}

function formatPrice(minor: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);
}

export function StoreProjectRenderer({
  initialManifest,
  pageSlug,
  products,
  isPreviewMode,
  rootDomain,
}: StoreProjectRendererProps) {
  const [manifest, setManifest] = useState<StoreProjectManifest>(initialManifest);
  const [activePageSlug, setActivePageSlug] = useState(pageSlug);
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [hoveredSectionId, setHoveredSectionId] = useState<string | null>(null);

  // Live 2-way postMessage bridge for zero-reload 60fps /editor sync
  useEffect(() => {
    if (!isPreviewMode) return;

    const postToParent = (payload: Record<string, unknown>) => {
      window.parent?.postMessage({ channel: BRIDGE_CHANNEL, ...payload }, '*');
    };

    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedPlatformOrigin(event.origin, rootDomain)) return;
      const parsed = EditorToPreviewMessageSchema.safeParse(event.data);
      if (!parsed.success) return;

      const msg = parsed.data;
      if (msg.type === 'EDITOR_PATCH_MANIFEST') {
        setManifest(msg.manifest);
      } else if (msg.type === 'EDITOR_SELECT_SECTION') {
        setSelectedSectionId(msg.sectionId);
        if (msg.sectionId && msg.scrollIntoView) {
          document
            .querySelector(`[data-bb-section-id="${msg.sectionId}"]`)
            ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else if (msg.type === 'EDITOR_HOVER_SECTION') {
        setHoveredSectionId(msg.sectionId);
      } else if (msg.type === 'EDITOR_NAVIGATE_PAGE') {
        setActivePageSlug(msg.pageSlug);
      }
    };

    window.addEventListener('message', handleMessage);
    postToParent({ type: 'PREVIEW_READY', currentPageSlug: activePageSlug });

    return () => window.removeEventListener('message', handleMessage);
  }, [isPreviewMode, rootDomain, activePageSlug]);

  const cssVars = useMemo(() => tokensToCssVariables(manifest.tokens), [manifest.tokens]);
  const currentPage = manifest.pages[activePageSlug] ?? manifest.pages.home;

  const notifySelect = (sectionId: string) => {
    if (!isPreviewMode) return;
    setSelectedSectionId(sectionId);
    window.parent?.postMessage(
      { channel: BRIDGE_CHANNEL, type: 'PREVIEW_SELECT_SECTION', sectionId },
      '*',
    );
  };

  const notifyAction = (
    e: React.MouseEvent,
    sectionId: string,
    action: 'move_up' | 'move_down' | 'duplicate' | 'delete',
  ) => {
    e.stopPropagation();
    window.parent?.postMessage(
      { channel: BRIDGE_CHANNEL, type: 'PREVIEW_QUICK_ACTION', sectionId, action },
      '*',
    );
  };

  return (
    <div
      style={{
        ...(cssVars as React.CSSProperties),
        backgroundColor: 'var(--bb-bg)',
        color: 'var(--bb-text)',
        fontFamily: 'var(--bb-font-body)',
        fontSize: 'var(--bb-font-size)',
      }}
      className="min-h-screen flex flex-col antialiased"
    >
      {/* Announcement Bar */}
      {manifest.header.showAnnouncement && (
        <div
          style={{ backgroundColor: 'var(--bb-primary)', color: 'var(--bb-primary-fg)' }}
          className="text-center text-xs py-2 px-4 font-medium"
        >
          <a href={manifest.header.announcementHref} className="hover:underline">
            {manifest.header.announcementText}
          </a>
        </div>
      )}

      {/* Store Header */}
      <header
        style={{
          backgroundColor: 'var(--bb-bg)',
          borderBottom: '1px solid var(--bb-border)',
        }}
        className={manifest.header.sticky ? 'sticky top-0 z-30 backdrop-blur-md' : 'relative'}
      >
        <div
          style={{ maxWidth: 'var(--bb-container)' }}
          className="mx-auto px-6 h-16 flex items-center justify-between gap-6"
        >
          <a
            href="/"
            style={{ fontFamily: 'var(--bb-font-heading)' }}
            className="text-xl font-bold tracking-tight"
          >
            {manifest.header.logoText}
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {manifest.header.links.map((link) => (
              <a key={link.id} href={link.href} className="hover:opacity-75 transition-opacity">
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-4 text-sm">
            {manifest.header.showSearch && (
              <a href="/search" className="hover:opacity-75">
                Search
              </a>
            )}
            <a
              href="/cart"
              style={{
                backgroundColor: 'var(--bb-surface)',
                border: '1px solid var(--bb-border)',
                borderRadius: 'var(--bb-radius)',
              }}
              className="px-3 py-1.5 font-medium"
            >
              Cart (0)
            </a>
          </div>
        </div>
      </header>

      {/* Dynamic Store Project Page Sections */}
      <main className="flex-1">
        {currentPage.sections
          .filter((sec) => sec.visible)
          .map((section) => {
            const isSelected = isPreviewMode && selectedSectionId === section.id;
            const isHovered = isPreviewMode && hoveredSectionId === section.id && !isSelected;

            return (
              <div
                key={section.id}
                data-bb-section-id={section.id}
                onClick={() => notifySelect(section.id)}
                onMouseEnter={() => isPreviewMode && setHoveredSectionId(section.id)}
                onMouseLeave={() => isPreviewMode && setHoveredSectionId(null)}
                className={`relative transition-all ${
                  isPreviewMode ? 'cursor-pointer' : ''
                } ${isSelected ? 'ring-2 ring-blue-600 ring-inset' : ''} ${
                  isHovered ? 'ring-1 ring-blue-400 ring-dashed ring-inset' : ''
                }`}
              >
                {isSelected && (
                  <div className="absolute top-2 right-4 z-20 flex items-center gap-1 rounded-md bg-blue-600 text-white text-xs px-2 py-1 shadow-md">
                    <span className="font-semibold mr-1 capitalize">
                      {section.type.replace('_', ' ')}
                    </span>
                    <button onClick={(e) => notifyAction(e, section.id, 'move_up')}>↑</button>
                    <button onClick={(e) => notifyAction(e, section.id, 'move_down')}>↓</button>
                    <button onClick={(e) => notifyAction(e, section.id, 'duplicate')}>Copy</button>
                    <button onClick={(e) => notifyAction(e, section.id, 'delete')}>✕</button>
                  </div>
                )}

                <RenderSection
                  section={section}
                  products={products}
                  currency={manifest.store.currency}
                  locale={manifest.store.locale}
                />
              </div>
            );
          })}
      </main>

      {/* Store Footer */}
      <footer
        style={{
          backgroundColor: 'var(--bb-surface)',
          borderTop: '1px solid var(--bb-border)',
        }}
        className="mt-16 py-12"
      >
        <div
          style={{ maxWidth: 'var(--bb-container)' }}
          className="mx-auto px-6 grid grid-cols-1 md:grid-cols-4 gap-8"
        >
          <div className="md:col-span-2">
            <div style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-lg font-bold">
              {manifest.store.name}
            </div>
            <p style={{ color: 'var(--bb-muted)' }} className="mt-2 text-sm max-w-md">
              {manifest.footer.tagline}
            </p>
          </div>
          {manifest.footer.columns.map((col) => (
            <div key={col.id}>
              <h4 className="font-semibold text-sm mb-3">{col.title}</h4>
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
          ))}
        </div>
        <div
          style={{ maxWidth: 'var(--bb-container)', color: 'var(--bb-muted)' }}
          className="mx-auto px-6 mt-10 pt-6 border-t border-black/5 text-xs"
        >
          {manifest.footer.copyrightText}
        </div>
      </footer>
    </div>
  );
}

function RenderSection({
  section,
  products,
  currency,
  locale,
}: {
  section: StoreSection;
  products: ResolvedStoreProduct[];
  currency: string;
  locale: string;
}) {
  switch (section.type) {
    case 'hero_banner':
      return (
        <section className="py-20 px-6" style={{ backgroundColor: 'var(--bb-surface)' }}>
          <div
            style={{ maxWidth: 'var(--bb-container)' }}
            className={`mx-auto ${section.props.alignment === 'center' ? 'text-center max-w-3xl' : 'max-w-4xl'}`}
          >
            {section.props.eyebrow && (
              <span
                style={{ color: 'var(--bb-accent)' }}
                className="text-xs font-semibold uppercase tracking-widest"
              >
                {section.props.eyebrow}
              </span>
            )}
            <h1
              style={{ fontFamily: 'var(--bb-font-heading)' }}
              className="mt-3 text-4xl md:text-5xl font-bold tracking-tight"
            >
              {section.props.headline}
            </h1>
            {section.props.subheadline && (
              <p style={{ color: 'var(--bb-muted)' }} className="mt-4 text-lg leading-relaxed">
                {section.props.subheadline}
              </p>
            )}
            <div
              className={`mt-8 flex flex-wrap gap-3 ${
                section.props.alignment === 'center' ? 'justify-center' : ''
              }`}
            >
              <a
                href={section.props.primaryCtaHref}
                style={{
                  backgroundColor: 'var(--bb-primary)',
                  color: 'var(--bb-primary-fg)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="px-6 py-3 text-sm font-semibold"
              >
                {section.props.primaryCtaLabel}
              </a>
              {section.props.secondaryCtaLabel && (
                <a
                  href={section.props.secondaryCtaHref ?? '#'}
                  style={{
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="px-6 py-3 text-sm font-semibold"
                >
                  {section.props.secondaryCtaLabel}
                </a>
              )}
            </div>
          </div>
        </section>
      );

    case 'featured_products': {
      const filtered =
        section.props.collectionHandle === 'all'
          ? products.slice(0, section.props.limit)
          : products
              .filter((p) => p.collectionHandle === section.props.collectionHandle)
              .slice(0, section.props.limit);
      const displayList = filtered.length > 0 ? filtered : products.slice(0, section.props.limit);

      return (
        <section className="py-16 px-6">
          <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto">
            <h2 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
              {section.props.title}
            </h2>
            {section.props.subtitle && (
              <p style={{ color: 'var(--bb-muted)' }} className="mt-1 text-sm">
                {section.props.subtitle}
              </p>
            )}
            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {displayList.map((product) => (
                <a
                  key={product.id}
                  href={`/products/${product.handle}`}
                  style={{
                    backgroundColor: 'var(--bb-surface)',
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="group overflow-hidden flex flex-col"
                >
                  <div className="aspect-square bg-slate-100 overflow-hidden">
                    {product.featuredImageUrl && (
                      <img
                        src={product.featuredImageUrl}
                        alt={product.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    )}
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between">
                    <h3 className="font-semibold text-sm">{product.title}</h3>
                    <div className="mt-2 flex items-center gap-2 text-sm font-bold">
                      <span>{formatPrice(product.priceMinor, currency, locale)}</span>
                      {product.compareAtMinor && (
                        <span style={{ color: 'var(--bb-muted)' }} className="line-through text-xs">
                          {formatPrice(product.compareAtMinor, currency, locale)}
                        </span>
                      )}
                    </div>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>
      );
    }

    case 'trust_badges':
      return (
        <section className="py-10 px-6" style={{ borderBottom: '1px solid var(--bb-border)' }}>
          <div
            style={{ maxWidth: 'var(--bb-container)' }}
            className="mx-auto grid grid-cols-1 md:grid-cols-3 gap-6"
          >
            {section.props.items.map((item, idx) => (
              <div key={idx} className="p-4">
                <h3 className="font-semibold text-sm">{item.title}</h3>
                <p style={{ color: 'var(--bb-muted)' }} className="mt-1 text-xs">
                  {item.description}
                </p>
              </div>
            ))}
          </div>
        </section>
      );

    case 'image_with_text':
      return (
        <section className="py-16 px-6">
          <div
            style={{ maxWidth: 'var(--bb-container)' }}
            className="mx-auto grid grid-cols-1 md:grid-cols-2 gap-10 items-center"
          >
            <div
              style={{
                backgroundColor: 'var(--bb-surface)',
                borderRadius: 'var(--bb-radius)',
                border: '1px solid var(--bb-border)',
              }}
              className="aspect-[4/3] flex items-center justify-center text-sm opacity-60 overflow-hidden"
            >
              {section.props.imageUrl ? (
                <img
                  src={section.props.imageUrl}
                  alt={section.props.heading}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span>Add Brand Photo in Visual Editor</span>
              )}
            </div>
            <div>
              <span
                style={{ color: 'var(--bb-accent)' }}
                className="text-xs font-semibold uppercase"
              >
                {section.props.eyebrow}
              </span>
              <h2
                style={{ fontFamily: 'var(--bb-font-heading)' }}
                className="mt-2 text-3xl font-bold"
              >
                {section.props.heading}
              </h2>
              <p style={{ color: 'var(--bb-muted)' }} className="mt-4 leading-relaxed">
                {section.props.body}
              </p>
              {section.props.ctaLabel && (
                <a
                  href={section.props.ctaHref ?? '#'}
                  style={{
                    backgroundColor: 'var(--bb-primary)',
                    color: 'var(--bb-primary-fg)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="inline-block mt-6 px-5 py-2.5 text-sm font-semibold"
                >
                  {section.props.ctaLabel}
                </a>
              )}
            </div>
          </div>
        </section>
      );

    case 'testimonials':
      return (
        <section className="py-16 px-6" style={{ backgroundColor: 'var(--bb-surface)' }}>
          <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto">
            <h2 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
              {section.props.title}
            </h2>
            <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
              {section.props.items.map((item, idx) => (
                <blockquote
                  key={idx}
                  style={{
                    backgroundColor: 'var(--bb-bg)',
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="p-6"
                >
                  <p className="text-sm leading-relaxed">“{item.quote}”</p>
                  <footer style={{ color: 'var(--bb-muted)' }} className="mt-4 text-xs font-medium">
                    — {item.author} ({item.role})
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </section>
      );

    case 'rich_text':
      return (
        <section className="py-16 px-6">
          <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto max-w-3xl">
            <h1 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-3xl font-bold">
              {section.props.heading}
            </h1>
            <p
              style={{ color: 'var(--bb-muted)' }}
              className="mt-4 whitespace-pre-line leading-relaxed"
            >
              {section.props.bodyMarkdown}
            </p>
          </div>
        </section>
      );

    case 'newsletter_signup':
      return (
        <section className="py-16 px-6">
          <div
            style={{
              maxWidth: 'var(--bb-container)',
              backgroundColor: 'var(--bb-surface)',
              border: '1px solid var(--bb-border)',
              borderRadius: 'var(--bb-radius)',
            }}
            className="mx-auto p-10 text-center"
          >
            <h2 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
              {section.props.heading}
            </h2>
            <p style={{ color: 'var(--bb-muted)' }} className="mt-2 text-sm">
              {section.props.subtext}
            </p>
            <form
              onSubmit={(e) => e.preventDefault()}
              className="mt-6 flex flex-col sm:flex-row gap-3 justify-center max-w-md mx-auto"
            >
              <input
                type="email"
                placeholder="you@example.com"
                style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                className="flex-1 px-4 py-2.5 text-sm bg-white"
              />
              <button
                type="submit"
                style={{
                  backgroundColor: 'var(--bb-primary)',
                  color: 'var(--bb-primary-fg)',
                  borderRadius: 'var(--bb-radius)',
                }}
                className="px-5 py-2.5 text-sm font-semibold"
              >
                {section.props.buttonLabel}
              </button>
            </form>
          </div>
        </section>
      );

    default:
      return null;
  }
}
