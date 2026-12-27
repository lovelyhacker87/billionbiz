'use client';

import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';

export interface StoreCartItem {
  productId: string;
  variantId: string;
  handle: string;
  title: string;
  variantTitle: string;
  imageUrl: string | null;
  unitPriceMinor: number;
  quantity: number;
}

interface CartContextValue {
  tenantId: string;
  currency: string;
  locale: string;
  items: StoreCartItem[];
  totalCount: number;
  subtotalMinor: number;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: StoreCartItem) => void;
  updateQty: (variantId: string, qty: number) => void;
  removeItem: (variantId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function formatCartPrice(minor: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);
}

export function StoreCartProvider({
  tenantId,
  currency,
  locale,
  children,
}: {
  tenantId: string;
  currency: string;
  locale: string;
  children: ReactNode;
}) {
  const storageKey = `bbiz:cart:${tenantId}`;
  const [items, setItems] = useState<StoreCartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreCartItem[];
        if (Array.isArray(parsed)) setItems(parsed);
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(items));
    } catch {
      // Ignore
    }
  }, [items, hydrated, storageKey]);

  const addItem = useCallback((next: StoreCartItem) => {
    setItems((prev) => {
      const existing = prev.find((i) => i.variantId === next.variantId);
      if (existing) {
        return prev.map((i) =>
          i.variantId === next.variantId
            ? { ...i, quantity: Math.min(50, i.quantity + next.quantity) }
            : i,
        );
      }
      return [...prev, next];
    });
    setIsDrawerOpen(true);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('bb:toast', {
          detail: { variant: 'cart_added', message: `${next.title} added to cart` },
        }),
      );
    }
  }, []);

  const updateQty = useCallback((variantId: string, qty: number) => {
    if (qty <= 0) {
      setItems((prev) => prev.filter((i) => i.variantId !== variantId));
      return;
    }
    setItems((prev) =>
      prev.map((i) => (i.variantId === variantId ? { ...i, quantity: Math.min(50, qty) } : i)),
    );
  }, []);

  const removeItem = useCallback((variantId: string) => {
    setItems((prev) => prev.filter((i) => i.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const totalCount = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);
  const subtotalMinor = useMemo(
    () => items.reduce((sum, i) => sum + i.unitPriceMinor * i.quantity, 0),
    [items],
  );

  const value = useMemo<CartContextValue>(
    () => ({
      tenantId,
      currency,
      locale,
      items,
      totalCount,
      subtotalMinor,
      isDrawerOpen,
      openDrawer: () => setIsDrawerOpen(true),
      closeDrawer: () => setIsDrawerOpen(false),
      addItem,
      updateQty,
      removeItem,
      clearCart,
    }),
    [
      tenantId,
      currency,
      locale,
      items,
      totalCount,
      subtotalMinor,
      isDrawerOpen,
      addItem,
      updateQty,
      removeItem,
      clearCart,
    ],
  );

  return (
    <CartContext.Provider value={value}>
      {children}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <button
            type="button"
            aria-label="Close cart drawer"
            onClick={() => setIsDrawerOpen(false)}
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
          />
          <aside
            style={{
              backgroundColor: 'var(--bb-bg, #ffffff)',
              color: 'var(--bb-text, #0f172a)',
              borderLeft: '1px solid var(--bb-border, #e2e8f0)',
            }}
            className="relative z-10 flex h-full w-full max-w-md flex-col shadow-2xl"
          >
            <div
              style={{ borderBottom: '1px solid var(--bb-border, #e2e8f0)' }}
              className="flex items-center justify-between px-6 py-4"
            >
              <div className="flex items-center gap-2 font-semibold">
                <ShoppingBag className="h-4 w-4" />
                <span>Your Cart ({totalCount})</span>
              </div>
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                aria-label="Close cart"
                className="rounded-md p-1.5 hover:bg-black/5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-4">
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center text-center opacity-70">
                  <ShoppingBag className="mb-3 h-10 w-10" />
                  <p className="text-sm font-medium">Your cart is empty</p>
                  <a
                    href="/collections/all"
                    onClick={() => setIsDrawerOpen(false)}
                    className="mt-4 text-xs font-semibold underline"
                  >
                    Browse products
                  </a>
                </div>
              ) : (
                <ul className="space-y-4">
                  {items.map((item) => (
                    <li
                      key={item.variantId}
                      style={{
                        borderColor: 'var(--bb-border, #e2e8f0)',
                        borderRadius: 'var(--bb-radius, 10px)',
                      }}
                      className="flex gap-3 border p-3"
                    >
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-md bg-slate-100">
                        {item.imageUrl && (
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <a
                          href={`/products/${item.handle}`}
                          className="block truncate text-sm font-semibold hover:underline"
                        >
                          {item.title}
                        </a>
                        <p className="text-xs opacity-70">{item.variantTitle}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center gap-1 rounded-md border border-black/10">
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() => updateQty(item.variantId, item.quantity - 1)}
                              className="p-1 hover:bg-black/5"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="px-2 text-xs font-medium">{item.quantity}</span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() => updateQty(item.variantId, item.quantity + 1)}
                              className="p-1 hover:bg-black/5"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold">
                              {formatCartPrice(
                                item.unitPriceMinor * item.quantity,
                                currency,
                                locale,
                              )}
                            </span>
                            <button
                              type="button"
                              aria-label="Remove item"
                              onClick={() => removeItem(item.variantId)}
                              className="opacity-60 hover:opacity-100"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {items.length > 0 && (
              <div
                style={{
                  borderTop: '1px solid var(--bb-border, #e2e8f0)',
                  backgroundColor: 'var(--bb-surface, #f8fafc)',
                }}
                className="space-y-3 p-6"
              >
                <div className="flex items-center justify-between text-sm font-semibold">
                  <span>Subtotal</span>
                  <span>{formatCartPrice(subtotalMinor, currency, locale)}</span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <a
                    href="/cart"
                    onClick={() => setIsDrawerOpen(false)}
                    style={{
                      border: '1px solid var(--bb-border, #e2e8f0)',
                      borderRadius: 'var(--bb-radius, 10px)',
                    }}
                    className="py-2.5 text-center text-xs font-semibold hover:bg-black/5"
                  >
                    View Cart
                  </a>
                  <a
                    href="/checkout"
                    onClick={() => setIsDrawerOpen(false)}
                    style={{
                      backgroundColor: 'var(--bb-primary, #0f172a)',
                      color: 'var(--bb-primary-fg, #ffffff)',
                      borderRadius: 'var(--bb-radius, 10px)',
                    }}
                    className="py-2.5 text-center text-xs font-semibold hover:opacity-90"
                  >
                    Checkout
                  </a>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useStoreCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useStoreCart must be used within StoreCartProvider');
  }
  return ctx;
}
