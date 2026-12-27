'use client';

import {
  BRIDGE_CHANNEL,
  EditorToPreviewMessageSchema,
  type StoreProjectManifest,
  type StoreSection,
  isTrustedPlatformOrigin,
} from '@billionbiz/theme-sdk';
import { ChevronDown, Clock, RefreshCw, ShieldCheck, Sparkles, Star, Truck } from 'lucide-react';
import type { FormEvent, MouseEvent } from 'react';
import { useEffect, useState } from 'react';
import {
  type ResolvedStoreCollection,
  type ResolvedStoreProduct,
  formatMoney,
  getPublicApiBase,
} from '../lib/store-project-loader';
import { useStoreCart } from './CartContext';
import { dispatchStoreToast } from './GlobalToaster';
import { StoreChrome } from './StoreChrome';

interface StoreProjectRendererProps {
  tenantId: string;
  initialManifest: StoreProjectManifest;
  pageSlug: string;
  collections: ResolvedStoreCollection[];
  products: ResolvedStoreProduct[];
  isPreviewMode: boolean;
  rootDomain: string;
}

export function StoreProjectRenderer({
  tenantId,
  initialManifest,
  pageSlug,
  collections,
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
      } else if (msg.type === 'EDITOR_TEST_TOAST') {
        dispatchStoreToast({ variant: msg.variant, message: msg.message });
      }
    };

    window.addEventListener('message', handleMessage);
    window.parent?.postMessage(
      { channel: BRIDGE_CHANNEL, type: 'PREVIEW_READY', currentPageSlug: pageSlug },
      '*',
    );

    return () => window.removeEventListener('message', handleMessage);
  }, [isPreviewMode, rootDomain, pageSlug]);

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
    e: MouseEvent,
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
    <StoreChrome manifest={manifest} isPreviewMode={isPreviewMode}>
      {isPreviewMode && (
        <div className="bg-amber-100 px-4 py-1.5 text-center text-xs font-medium text-amber-900">
          Draft Preview Mode — Click any section to edit live
        </div>
      )}
      {(currentPage?.sections ?? [])
        .filter((sec) => sec.visible)
        .map((section) => {
          const isSelected = isPreviewMode && selectedSectionId === section.id;
          const isHovered = isPreviewMode && hoveredSectionId === section.id && !isSelected;

          return (
            <section
              key={section.id}
              data-bb-section-id={section.id}
              onClick={isPreviewMode ? () => notifySelect(section.id) : undefined}
              onKeyDown={
                isPreviewMode
                  ? (e) => {
                      if (e.key === 'Enter') notifySelect(section.id);
                    }
                  : undefined
              }
              onMouseEnter={() => isPreviewMode && setHoveredSectionId(section.id)}
              onMouseLeave={() => isPreviewMode && setHoveredSectionId(null)}
              className={`relative transition-all ${
                isPreviewMode ? 'cursor-pointer' : ''
              } ${isSelected ? 'ring-2 ring-inset ring-blue-600' : ''} ${
                isHovered ? 'ring-1 ring-inset ring-dashed ring-blue-400' : ''
              }`}
            >
              {isSelected && (
                <div className="absolute right-4 top-2 z-20 flex items-center gap-1 rounded-md bg-blue-600 px-2 py-1 text-xs text-white shadow-md">
                  <span className="mr-1 font-semibold capitalize">
                    {section.type.replace(/_/g, ' ')}
                  </span>
                  <button type="button" onClick={(e) => notifyAction(e, section.id, 'move_up')}>
                    ↑
                  </button>
                  <button type="button" onClick={(e) => notifyAction(e, section.id, 'move_down')}>
                    ↓
                  </button>
                  <button type="button" onClick={(e) => notifyAction(e, section.id, 'duplicate')}>
                    Copy
                  </button>
                  <button type="button" onClick={(e) => notifyAction(e, section.id, 'delete')}>
                    ✕
                  </button>
                </div>
              )}

              <RenderSection
                tenantId={tenantId}
                section={section}
                collections={collections}
                products={products}
                currency={manifest.store.currency}
                locale={manifest.store.locale}
                buttonStyle={manifest.tokens.layout.buttonStyle}
              />
            </section>
          );
        })}
    </StoreChrome>
  );
}

function getButtonRadius(style: 'solid' | 'outline' | 'pill') {
  return style === 'pill' ? '9999px' : 'var(--bb-radius)';
}

function TrustIcon({ icon }: { icon: 'truck' | 'shield' | 'refresh' | 'sparkles' | 'clock' }) {
  const cls = 'h-5 w-5';
  switch (icon) {
    case 'truck':
      return <Truck className={cls} />;
    case 'shield':
      return <ShieldCheck className={cls} />;
    case 'refresh':
      return <RefreshCw className={cls} />;
    case 'clock':
      return <Clock className={cls} />;
    default:
      return <Sparkles className={cls} />;
  }
}

function RenderSection({
  tenantId,
  section,
  collections,
  products,
  currency,
  locale,
  buttonStyle,
}: {
  tenantId: string;
  section: StoreSection;
  collections: ResolvedStoreCollection[];
  products: ResolvedStoreProduct[];
  currency: string;
  locale: string;
  buttonStyle: 'solid' | 'outline' | 'pill';
}) {
  const { addItem } = useStoreCart();
  const btnRadius = getButtonRadius(buttonStyle);

  switch (section.type) {
    case 'hero_banner':
      return (
        <div
          className="relative overflow-hidden px-6 py-20 md:py-24"
          style={{ backgroundColor: 'var(--bb-surface)' }}
        >
          <div
            style={{ maxWidth: 'var(--bb-container)' }}
            className={`mx-auto ${
              section.props.alignment === 'split'
                ? 'grid grid-cols-1 items-center gap-10 md:grid-cols-2'
                : section.props.alignment === 'center'
                  ? 'max-w-3xl text-center'
                  : 'max-w-4xl'
            }`}
          >
            <div>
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
                className="mt-3 text-4xl font-bold leading-tight tracking-tight md:text-5xl"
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
                  style={
                    buttonStyle === 'outline'
                      ? {
                          border: '2px solid var(--bb-primary)',
                          color: 'var(--bb-primary)',
                          borderRadius: btnRadius,
                        }
                      : {
                          backgroundColor: 'var(--bb-primary)',
                          color: 'var(--bb-primary-fg)',
                          borderRadius: btnRadius,
                        }
                  }
                  className="px-6 py-3 text-sm font-semibold transition-opacity hover:opacity-90"
                >
                  {section.props.primaryCtaLabel}
                </a>
                {section.props.secondaryCtaLabel && (
                  <a
                    href={section.props.secondaryCtaHref ?? '#'}
                    style={{
                      border: '1px solid var(--bb-border)',
                      borderRadius: btnRadius,
                    }}
                    className="px-6 py-3 text-sm font-semibold hover:bg-black/5"
                  >
                    {section.props.secondaryCtaLabel}
                  </a>
                )}
              </div>
            </div>
            {section.props.alignment === 'split' && section.props.imageUrl && (
              <div
                style={{
                  borderRadius: 'var(--bb-radius)',
                  border: '1px solid var(--bb-border)',
                }}
                className="aspect-[4/3] overflow-hidden bg-slate-100"
              >
                <img
                  src={section.props.imageUrl}
                  alt={section.props.headline}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
          </div>
        </div>
      );

    case 'featured_products': {
      const filtered =
        section.props.collectionHandle === 'all'
          ? products.slice(0, section.props.limit)
          : products
              .filter((p) => p.collectionHandle === section.props.collectionHandle)
              .slice(0, section.props.limit);
      const list = filtered.length > 0 ? filtered : products.slice(0, section.props.limit);
      const colsCls =
        section.props.columns === '2'
          ? 'sm:grid-cols-2'
          : section.props.columns === '3'
            ? 'sm:grid-cols-2 lg:grid-cols-3'
            : 'sm:grid-cols-2 lg:grid-cols-4';

      return (
        <div className="px-6 py-16">
          <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h2 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
                  {section.props.title}
                </h2>
                {section.props.subtitle && (
                  <p style={{ color: 'var(--bb-muted)' }} className="mt-1 text-sm">
                    {section.props.subtitle}
                  </p>
                )}
              </div>
              <a
                href={`/collections/${section.props.collectionHandle}`}
                className="text-xs font-semibold underline hover:opacity-75"
              >
                View all →
              </a>
            </div>
            <div className={`mt-8 grid grid-cols-1 gap-6 ${colsCls}`}>
              {list.map((product) => {
                const defaultVariant = product.variants[0];
                return (
                  <article
                    key={product.id}
                    style={{
                      backgroundColor: 'var(--bb-surface)',
                      border: '1px solid var(--bb-border)',
                      borderRadius: 'var(--bb-radius)',
                    }}
                    className="group flex flex-col overflow-hidden"
                  >
                    <a
                      href={`/products/${product.handle}`}
                      className="block aspect-square overflow-hidden bg-slate-100"
                    >
                      {product.featuredImageUrl && (
                        <img
                          src={product.featuredImageUrl}
                          alt={product.title}
                          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />
                      )}
                    </a>
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <a
                          href={`/products/${product.handle}`}
                          className="text-sm font-semibold hover:underline"
                        >
                          {product.title}
                        </a>
                        <div className="mt-1.5 flex items-center gap-2 text-sm font-bold">
                          <span>{formatMoney(product.priceMinor, currency, locale)}</span>
                          {product.compareAtMinor &&
                            product.compareAtMinor > product.priceMinor && (
                              <span
                                style={{ color: 'var(--bb-muted)' }}
                                className="text-xs font-normal line-through"
                              >
                                {formatMoney(product.compareAtMinor, currency, locale)}
                              </span>
                            )}
                        </div>
                      </div>
                      {section.props.showQuickAdd && defaultVariant && (
                        <button
                          type="button"
                          disabled={
                            defaultVariant.trackInventory && defaultVariant.inventoryQty <= 0
                          }
                          onClick={(e) => {
                            e.stopPropagation();
                            addItem({
                              productId: product.id,
                              variantId: defaultVariant.id,
                              handle: product.handle,
                              title: product.title,
                              variantTitle: defaultVariant.title,
                              imageUrl: product.featuredImageUrl,
                              unitPriceMinor: defaultVariant.priceMinor,
                              quantity: 1,
                            });
                          }}
                          style={{
                            backgroundColor: 'var(--bb-primary)',
                            color: 'var(--bb-primary-fg)',
                            borderRadius: btnRadius,
                          }}
                          className="mt-3 w-full py-2 text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-40"
                        >
                          {defaultVariant.trackInventory && defaultVariant.inventoryQty <= 0
                            ? 'Sold Out'
                            : 'Add to Cart'}
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </div>
      );
    }

    case 'collection_grid': {
      const displayCols =
        section.props.collectionHandles.length > 0
          ? collections.filter((c) => section.props.collectionHandles.includes(c.handle))
          : collections;
      const list = displayCols.length > 0 ? displayCols : collections;

      return (
        <div className="px-6 py-16" style={{ backgroundColor: 'var(--bb-surface)' }}>
          <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto">
            <h2 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
              {section.props.title}
            </h2>
            {section.props.subtitle && (
              <p style={{ color: 'var(--bb-muted)' }} className="mt-1 text-sm">
                {section.props.subtitle}
              </p>
            )}
            <div className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-2 md:grid-cols-3">
              {list.map((col) => (
                <a
                  key={col.id}
                  href={`/collections/${col.handle}`}
                  style={{
                    backgroundColor: 'var(--bb-bg)',
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="group p-6 transition-shadow hover:shadow-md"
                >
                  <h3
                    style={{ fontFamily: 'var(--bb-font-heading)' }}
                    className="text-lg font-semibold group-hover:underline"
                  >
                    {col.title}
                  </h3>
                  <p style={{ color: 'var(--bb-muted)' }} className="mt-1.5 text-sm">
                    {col.description || 'Explore this curated collection.'}
                  </p>
                  <span
                    style={{ color: 'var(--bb-accent)' }}
                    className="mt-4 inline-block text-xs font-semibold"
                  >
                    Shop {col.title} →
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>
      );
    }

    case 'image_with_text':
      return (
        <div className="px-6 py-16">
          <div
            style={{ maxWidth: 'var(--bb-container)' }}
            className="mx-auto grid grid-cols-1 items-center gap-10 md:grid-cols-2"
          >
            <div
              style={{
                backgroundColor: 'var(--bb-surface)',
                borderRadius: 'var(--bb-radius)',
                border: '1px solid var(--bb-border)',
              }}
              className={`aspect-[4/3] overflow-hidden ${
                section.props.imagePosition === 'right' ? 'md:order-2' : ''
              }`}
            >
              {section.props.imageUrl ? (
                <img
                  src={section.props.imageUrl}
                  alt={section.props.heading}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm opacity-50">
                  Add Brand Photo in Visual Editor
                </div>
              )}
            </div>
            <div>
              <span
                style={{ color: 'var(--bb-accent)' }}
                className="text-xs font-semibold uppercase tracking-wider"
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
                    borderRadius: btnRadius,
                  }}
                  className="mt-6 inline-block px-5 py-2.5 text-sm font-semibold"
                >
                  {section.props.ctaLabel}
                </a>
              )}
            </div>
          </div>
        </div>
      );

    case 'trust_badges':
      return (
        <div className="px-6 py-10" style={{ borderBottom: '1px solid var(--bb-border)' }}>
          <div
            style={{ maxWidth: 'var(--bb-container)' }}
            className="mx-auto grid grid-cols-1 gap-6 md:grid-cols-3"
          >
            {section.props.items.map((item) => (
              <div key={item.title} className="flex items-start gap-3 p-4">
                <div style={{ color: 'var(--bb-primary)' }} className="mt-0.5 shrink-0">
                  <TrustIcon icon={item.icon} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold">{item.title}</h3>
                  <p style={{ color: 'var(--bb-muted)' }} className="mt-1 text-xs">
                    {item.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      );

    case 'testimonials':
      return (
        <div className="px-6 py-16" style={{ backgroundColor: 'var(--bb-surface)' }}>
          <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto">
            <h2 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
              {section.props.title}
            </h2>
            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-2">
              {section.props.items.map((item) => (
                <blockquote
                  key={`${item.author}-${item.quote.slice(0, 16)}`}
                  style={{
                    backgroundColor: 'var(--bb-bg)',
                    border: '1px solid var(--bb-border)',
                    borderRadius: 'var(--bb-radius)',
                  }}
                  className="p-6"
                >
                  <div className="mb-3 flex gap-0.5" style={{ color: 'var(--bb-accent)' }}>
                    {Array.from({ length: item.rating }).map((_, idx) => (
                      <Star
                        key={`${item.author}-star-${idx}`}
                        className="h-3.5 w-3.5 fill-current"
                      />
                    ))}
                  </div>
                  <p className="text-sm leading-relaxed">“{item.quote}”</p>
                  <footer style={{ color: 'var(--bb-muted)' }} className="mt-4 text-xs font-medium">
                    — {item.author} ({item.role})
                  </footer>
                </blockquote>
              ))}
            </div>
          </div>
        </div>
      );

    case 'faq_accordion':
      return <FaqAccordionSection title={section.props.title} items={section.props.items} />;

    case 'rich_text':
      return (
        <div className="px-6 py-16">
          <div
            style={{ maxWidth: 'var(--bb-container)' }}
            className={`mx-auto max-w-3xl ${section.props.alignment === 'center' ? 'text-center' : ''}`}
          >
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
        </div>
      );

    case 'newsletter_signup':
      return (
        <SubscriberFormSection
          tenantId={tenantId}
          mode="newsletter"
          heading={section.props.heading}
          subtext={section.props.subtext}
          buttonLabel={section.props.buttonLabel}
          btnRadius={btnRadius}
        />
      );

    case 'contact_form':
      return (
        <SubscriberFormSection
          tenantId={tenantId}
          mode="contact_form"
          heading={section.props.heading}
          subtext={section.props.subtext}
          buttonLabel={section.props.buttonLabel}
          btnRadius={btnRadius}
        />
      );

    default:
      return null;
  }
}

function FaqAccordionSection({
  title,
  items,
}: {
  title: string;
  items: Array<{ question: string; answer: string }>;
}) {
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  return (
    <div className="px-6 py-16">
      <div style={{ maxWidth: 'var(--bb-container)' }} className="mx-auto max-w-3xl">
        <h2 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
          {title}
        </h2>
        <div
          style={{ borderColor: 'var(--bb-border)' }}
          className="mt-6 divide-y border-t border-b"
        >
          {items.map((item, idx) => {
            const open = openIdx === idx;
            return (
              <div key={item.question} className="py-4">
                <button
                  type="button"
                  onClick={() => setOpenIdx(open ? null : idx)}
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold"
                >
                  <span>{item.question}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
                  />
                </button>
                {open && (
                  <p style={{ color: 'var(--bb-muted)' }} className="mt-2 text-sm leading-relaxed">
                    {item.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function SubscriberFormSection({
  tenantId,
  mode,
  heading,
  subtext,
  buttonLabel,
  btnRadius,
}: {
  tenantId: string;
  mode: 'newsletter' | 'contact_form';
  heading: string;
  subtext: string;
  buttonLabel: string;
  btnRadius: string;
}) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setStatus('sending');
    try {
      const res = await fetch(`${getPublicApiBase()}/v1/storefront/${tenantId}/subscribers`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email,
          name: mode === 'contact_form' ? name : undefined,
          message: mode === 'contact_form' ? message : undefined,
          source: mode,
        }),
      });
      if (!res.ok) throw new Error('Failed');
      setStatus('sent');
      setEmail('');
      setName('');
      setMessage('');
    } catch {
      setStatus('error');
    }
  };

  return (
    <div className="px-6 py-16">
      <div
        style={{
          maxWidth: 'var(--bb-container)',
          backgroundColor: 'var(--bb-surface)',
          border: '1px solid var(--bb-border)',
          borderRadius: 'var(--bb-radius)',
        }}
        className={`mx-auto p-10 ${mode === 'newsletter' ? 'text-center' : 'max-w-2xl'}`}
      >
        <h2 style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-2xl font-bold">
          {heading}
        </h2>
        <p style={{ color: 'var(--bb-muted)' }} className="mt-2 text-sm">
          {subtext}
        </p>

        {status === 'sent' ? (
          <p className="mt-6 text-sm font-semibold text-emerald-700">
            {mode === 'newsletter'
              ? 'Thanks for subscribing! We will keep you updated.'
              : 'Message received! Our team will get back to you shortly.'}
          </p>
        ) : (
          <form
            onSubmit={handleSubmit}
            className={
              mode === 'newsletter'
                ? 'mx-auto mt-6 flex max-w-md flex-col gap-3 sm:flex-row'
                : 'mt-6 space-y-3'
            }
          >
            {mode === 'contact_form' && (
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Your name"
                style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                className="w-full bg-white px-4 py-2.5 text-sm"
              />
            )}
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
              className="w-full flex-1 bg-white px-4 py-2.5 text-sm"
            />
            {mode === 'contact_form' && (
              <textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="How can we help?"
                style={{ border: '1px solid var(--bb-border)', borderRadius: 'var(--bb-radius)' }}
                className="w-full bg-white px-4 py-2.5 text-sm"
              />
            )}
            <button
              type="submit"
              disabled={status === 'sending'}
              style={{
                backgroundColor: 'var(--bb-primary)',
                color: 'var(--bb-primary-fg)',
                borderRadius: btnRadius,
              }}
              className="px-5 py-2.5 text-sm font-semibold disabled:opacity-60"
            >
              {status === 'sending' ? 'Sending...' : buttonLabel}
            </button>
          </form>
        )}
        {status === 'error' && (
          <p className="mt-3 text-xs text-red-600">Could not submit right now. Please try again.</p>
        )}
      </div>
    </div>
  );
}
