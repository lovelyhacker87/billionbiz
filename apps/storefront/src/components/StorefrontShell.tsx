'use client';

import {
  QuantityStepper,
  StoreButton,
  StoreDivider,
  formatThemeMoney,
} from '@/lib/legacy-theme-blocks';
import { Search, ShoppingBag, Trash2, User, X } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { buildStoreHref } from '../lib/storefront-shared';
import { useStorefront } from './StorefrontProvider';

export function StorefrontShell({ children }: { children: ReactNode }) {
  const {
    data,
    headerConfig,
    footerConfig,
    cart,
    cartCount,
    cartSubtotalMinor,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeFromCart,
  } = useStorefront();

  const href = (path: string) => buildStoreHref(path, data.store.slug, data.previewMode);

  return (
    <>
      {data.previewMode && (
        <div className="bg-amber-500 px-4 py-1 text-center text-[11px] font-semibold text-white">
          Draft Preview Mode — Changes made in /editor appear here instantly
        </div>
      )}

      {headerConfig.announcementEnabled && headerConfig.announcementText && (
        <div
          style={{
            backgroundColor: headerConfig.announcementBg || '#0f172a',
            color: headerConfig.announcementTextColor || '#ffffff',
          }}
          className="px-4 py-2 text-center text-xs font-medium"
        >
          {headerConfig.announcementText}
        </div>
      )}

      {/* Store Header */}
      <header
        className={`${headerConfig.sticky !== false ? 'sticky top-0 z-40' : ''} border-b border-[var(--bb-border,#e2e8f0)] bg-white/95 backdrop-blur-md`}
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link
            href={href('/')}
            className="text-lg font-bold tracking-tight text-[var(--bb-heading,#0f172a)]"
          >
            {headerConfig.logoText || data.store.name}
          </Link>

          <nav className="hidden items-center gap-7 md:flex" aria-label="Store navigation">
            {(headerConfig.navLinks ?? []).map((link) => (
              <Link
                key={link.href}
                href={href(link.href)}
                className="text-sm font-medium text-[var(--bb-body,#334155)] transition-colors hover:text-[var(--bb-heading,#0f172a)]"
              >
                {link.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            {headerConfig.showSearch !== false && (
              <Link
                href={href('/search')}
                aria-label="Search store"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <Search className="h-4 w-4" />
              </Link>
            )}
            {headerConfig.showAccount !== false && (
              <Link
                href={href('/account')}
                aria-label="Customer account"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              >
                <User className="h-4 w-4" />
              </Link>
            )}
            {headerConfig.showCart !== false && (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                aria-label="Open cart"
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-900 hover:bg-slate-50 cursor-pointer"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>{cartCount}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* Store Footer */}
      <footer
        style={{
          backgroundColor: footerConfig.bgColor || '#f8fafc',
          color: footerConfig.textColor || '#0f172a',
        }}
        className="border-t border-[var(--bb-border,#e2e8f0)]"
      >
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4 lg:px-8">
          <div className="space-y-2 md:col-span-2">
            <div className="text-base font-bold tracking-tight">{data.store.name}</div>
            <p className="max-w-sm text-sm opacity-70">{footerConfig.tagline}</p>
          </div>
          {(footerConfig.columns ?? []).map((col) => (
            <div key={col.title} className="space-y-2.5">
              <div className="text-xs font-semibold uppercase tracking-wider opacity-60">
                {col.title}
              </div>
              <ul className="space-y-2 text-sm">
                {col.links.map((link) => (
                  <li key={link.href}>
                    <Link href={href(link.href)} className="opacity-80 hover:opacity-100">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="border-t border-slate-200/70 px-4 py-5 text-center text-xs opacity-60">
          {footerConfig.copyright ||
            `© ${new Date().getFullYear()} ${data.store.name}. All rights reserved.`}
        </div>
      </footer>

      {/* Slide-Over Cart Drawer */}
      {cartOpen && (
        <dialog
          open
          aria-modal="true"
          aria-label="Shopping cart"
          className="fixed inset-0 z-50 m-0 flex h-screen w-screen max-w-none justify-end border-0 bg-transparent p-0"
        >
          <button
            type="button"
            aria-label="Close cart overlay"
            className="fixed inset-0 border-0 bg-slate-900/40 backdrop-blur-xs cursor-pointer"
            onClick={() => setCartOpen(false)}
          />
          <aside className="relative z-10 flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">Your Bag ({cartCount})</h2>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close cart"
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-4">
              {cart.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
                  <ShoppingBag className="h-8 w-8 text-slate-300" />
                  <p className="text-sm font-medium text-slate-700">Your bag is empty</p>
                  <Link href={href('/shop')} onClick={() => setCartOpen(false)}>
                    <StoreButton variant="secondary" size="sm">
                      Browse products
                    </StoreButton>
                  </Link>
                </div>
              ) : (
                <ul className="space-y-4">
                  {cart.map((item) => (
                    <li
                      key={item.variantId}
                      className="flex gap-3 rounded-xl border border-slate-200 p-3"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                        {item.imageUrl ? (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="grid h-full w-full place-items-center text-[10px] text-slate-400">
                            Item
                          </div>
                        )}
                      </div>
                      <div className="flex flex-1 flex-col justify-between">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="text-sm font-semibold text-slate-900 line-clamp-1">
                              {item.title}
                            </div>
                            {item.variantTitle !== 'Default' && (
                              <div className="text-xs text-slate-500">{item.variantTitle}</div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.variantId)}
                            aria-label="Remove item"
                            className="text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <QuantityStepper
                            size="sm"
                            value={item.quantity}
                            onChange={(q) => updateCartQty(item.variantId, q)}
                          />
                          <span className="text-sm font-semibold text-slate-900">
                            {formatThemeMoney(
                              item.unitPriceMinor * item.quantity,
                              data.store.currency,
                            )}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {cart.length > 0 && (
              <div className="space-y-3 border-t border-slate-200 bg-slate-50 p-5">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600">Subtotal</span>
                  <span className="font-bold text-slate-900">
                    {formatThemeMoney(cartSubtotalMinor, data.store.currency)}
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Shipping &amp; tax calculated securely on checkout.
                </p>
                <StoreDivider />
                <div className="grid grid-cols-2 gap-2.5">
                  <Link href={href('/cart')} onClick={() => setCartOpen(false)}>
                    <StoreButton variant="outline" fullWidth>
                      View Bag
                    </StoreButton>
                  </Link>
                  <Link href={href('/checkout')} onClick={() => setCartOpen(false)}>
                    <StoreButton variant="primary" fullWidth>
                      Checkout
                    </StoreButton>
                  </Link>
                </div>
              </div>
            )}
          </aside>
        </dialog>
      )}
    </>
  );
}
