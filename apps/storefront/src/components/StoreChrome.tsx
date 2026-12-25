'use client';

import { type StoreProjectManifest, tokensToCssVariables } from '@billionbiz/theme-sdk';
import { Search, ShoppingBag, User } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { useMemo } from 'react';
import { useStoreCart } from './CartContext';

function buildGoogleFontsHref(headingFont: string, bodyFont: string): string {
  const unique = Array.from(new Set([headingFont, bodyFont].filter(Boolean)));
  const families = unique.map(
    (font) => `family=${encodeURIComponent(font).replace(/%20/g, '+')}:wght@400;500;600;700`,
  );
  return `https://fonts.googleapis.com/css2?${families.join('&')}&display=swap`;
}

export function StoreChrome({
  manifest,
  children,
}: {
  manifest: StoreProjectManifest;
  children: ReactNode;
}) {
  const { totalCount, openDrawer } = useStoreCart();
  const cssVars = useMemo(() => tokensToCssVariables(manifest.tokens), [manifest.tokens]);
  const fontHref = useMemo(
    () =>
      buildGoogleFontsHref(
        manifest.tokens.typography.headingFont,
        manifest.tokens.typography.bodyFont,
      ),
    [manifest.tokens.typography.headingFont, manifest.tokens.typography.bodyFont],
  );

  return (
    <div
      style={{
        ...(cssVars as CSSProperties),
        backgroundColor: 'var(--bb-bg)',
        color: 'var(--bb-text)',
        fontFamily: 'var(--bb-font-body)',
        fontSize: 'var(--bb-font-size)',
      }}
      className="flex min-h-screen flex-col antialiased"
    >
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link rel="stylesheet" href={fontHref} />

      {/* Announcement Bar */}
      {manifest.header.showAnnouncement && manifest.header.announcementText && (
        <div
          style={{ backgroundColor: 'var(--bb-primary)', color: 'var(--bb-primary-fg)' }}
          className="px-4 py-2 text-center text-xs font-medium"
        >
          <a
            href={manifest.header.announcementHref || '/collections/all'}
            className="hover:underline"
          >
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
        className={
          manifest.header.sticky ? 'sticky top-0 z-30 backdrop-blur-md bg-opacity-95' : 'relative'
        }
      >
        <div
          style={{ maxWidth: 'var(--bb-container)' }}
          className="mx-auto flex h-16 items-center justify-between gap-6 px-6"
        >
          <a
            href="/"
            style={{ fontFamily: 'var(--bb-font-heading)' }}
            className="flex items-center gap-2 text-xl font-bold tracking-tight"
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

          <nav className="hidden items-center gap-6 text-sm font-medium md:flex">
            {manifest.header.links.map((link) => (
              <a key={link.id} href={link.href} className="transition-opacity hover:opacity-75">
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2.5 text-sm">
            {manifest.header.showSearch && (
              <a
                href="/search"
                aria-label="Search store"
                className="inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-black/5"
              >
                <Search className="h-4 w-4" />
              </a>
            )}
            <a
              href="/account"
              aria-label="Customer account"
              className="inline-flex h-9 w-9 items-center justify-center rounded-md transition-colors hover:bg-black/5"
            >
              <User className="h-4 w-4" />
            </a>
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

      <main className="flex-1">{children}</main>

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
          className="mx-auto grid grid-cols-1 gap-8 px-6 md:grid-cols-4"
        >
          <div className="md:col-span-2">
            <div style={{ fontFamily: 'var(--bb-font-heading)' }} className="text-lg font-bold">
              {manifest.store.name}
            </div>
            <p style={{ color: 'var(--bb-muted)' }} className="mt-2 max-w-md text-sm">
              {manifest.footer.tagline}
            </p>
            {manifest.store.contactEmail && (
              <p style={{ color: 'var(--bb-muted)' }} className="mt-3 text-xs">
                Support: {manifest.store.contactEmail}
              </p>
            )}
          </div>
          {manifest.footer.columns.map((col) => (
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
          ))}
        </div>
        <div
          style={{ maxWidth: 'var(--bb-container)', color: 'var(--bb-muted)' }}
          className="mx-auto mt-10 flex flex-wrap items-center justify-between gap-2 border-t border-black/5 px-6 pt-6 text-xs"
        >
          <span>{manifest.footer.copyrightText}</span>
          <span>Powered by BillionBiz</span>
        </div>
      </footer>
    </div>
  );
}
