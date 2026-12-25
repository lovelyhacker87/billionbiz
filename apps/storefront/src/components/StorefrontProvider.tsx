'use client';

import type { StorefrontProductSummary, StorefrontThemeTokens } from '@/lib/legacy-theme-blocks';
import type { ThemeSection } from '@billionbiz/contracts';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type { StorefrontPayload } from '../lib/storefront-shared';

export interface CartItem {
  productId: string;
  variantId: string;
  handle: string;
  title: string;
  variantTitle: string;
  unitPriceMinor: number;
  quantity: number;
  imageUrl?: string;
}

export interface PreviewHeaderConfig {
  announcementText?: string;
  announcementEnabled?: boolean;
  announcementBg?: string;
  announcementTextColor?: string;
  logoText?: string;
  navLinks?: Array<{ label: string; href: string }>;
  sticky?: boolean;
  showSearch?: boolean;
  showAccount?: boolean;
  showCart?: boolean;
}

export interface PreviewFooterConfig {
  tagline?: string;
  copyright?: string;
  bgColor?: string;
  textColor?: string;
  showNewsletter?: boolean;
  columns?: Array<{ title: string; links: Array<{ label: string; href: string }> }>;
}

interface StorefrontContextValue {
  data: StorefrontPayload;
  theme: StorefrontThemeTokens;
  headerConfig: PreviewHeaderConfig;
  footerConfig: PreviewFooterConfig;
  liveSectionsByPath: Record<string, ThemeSection[]>;
  cart: CartItem[];
  cartCount: number;
  cartSubtotalMinor: number;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (product: StorefrontProductSummary, variantId?: string, quantity?: number) => void;
  updateCartQty: (variantId: string, quantity: number) => void;
  removeFromCart: (variantId: string) => void;
  clearCart: () => void;
}

const StorefrontContext = createContext<StorefrontContextValue | null>(null);

const DEFAULT_HEADER: PreviewHeaderConfig = {
  announcementEnabled: false,
  announcementText: '',
  announcementBg: '#0f172a',
  announcementTextColor: '#ffffff',
  sticky: true,
  showSearch: true,
  showAccount: true,
  showCart: true,
  navLinks: [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    { label: 'Contact', href: '/contact' },
  ],
};

const DEFAULT_FOOTER: PreviewFooterConfig = {
  tagline: 'Modern commerce powered by BillionBiz.',
  bgColor: '#f8fafc',
  textColor: '#0f172a',
  showNewsletter: true,
  columns: [
    {
      title: 'Store',
      links: [
        { label: 'Shop All', href: '/shop' },
        { label: 'Search', href: '/search' },
        { label: 'Track Order', href: '/account' },
      ],
    },
    {
      title: 'Policies',
      links: [
        { label: 'Privacy Policy', href: '/policies/privacy' },
        { label: 'Terms of Service', href: '/policies/terms' },
        { label: 'Refund & Shipping', href: '/policies/refund' },
      ],
    },
  ],
};

export function StorefrontProvider({
  initialData,
  children,
}: {
  initialData: StorefrontPayload;
  children: ReactNode;
}) {
  const storageKey = `bbiz_cart:${initialData.store.slug}`;
  const [cart, setCart] = useState<CartItem[]>([]);
  const [cartOpen, setCartOpen] = useState(false);

  // Live preview overrides pushed from Phase 5 /editor via postMessage (0ms reload!)
  const [theme, setTheme] = useState<StorefrontThemeTokens>(initialData.theme);
  const [headerConfig, setHeaderConfig] = useState<PreviewHeaderConfig>(DEFAULT_HEADER);
  const [footerConfig, setFooterConfig] = useState<PreviewFooterConfig>(DEFAULT_FOOTER);
  const [liveSectionsByPath, setLiveSectionsByPath] = useState<Record<string, ThemeSection[]>>(
    () => {
      const map: Record<string, ThemeSection[]> = {};
      for (const p of initialData.pages) {
        map[p.path] = p.sections ?? [];
      }
      return map;
    },
  );

  // Load tenant-scoped cart from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as CartItem[];
        if (Array.isArray(parsed)) setCart(parsed);
      }
    } catch {
      // Ignore storage error
    }
  }, [storageKey]);

  // Persist tenant-scoped cart
  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(cart));
    } catch {
      // Ignore storage error
    }
  }, [cart, storageKey]);

  // Listen for real-time postMessage updates from Phase 5 /editor iframe parent
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const msg = event.data as
        | {
            type?: string;
            theme?: Partial<StorefrontThemeTokens>;
            header?: Partial<PreviewHeaderConfig>;
            footer?: Partial<PreviewFooterConfig>;
            pagePath?: string;
            sections?: ThemeSection[];
          }
        | undefined;
      if (!msg?.type || !msg.type.startsWith('BILLIONBIZ_EDITOR:')) return;

      if (msg.type === 'BILLIONBIZ_EDITOR:THEME' && msg.theme) {
        setTheme((prev) => ({
          ...prev,
          ...msg.theme,
          colors: { ...prev.colors, ...(msg.theme?.colors ?? {}) },
          typography: { ...prev.typography, ...(msg.theme?.typography ?? {}) },
          buttons: { ...prev.buttons, ...(msg.theme?.buttons ?? {}) },
        }));
      }
      if (msg.type === 'BILLIONBIZ_EDITOR:HEADER' && msg.header) {
        setHeaderConfig((prev) => ({ ...prev, ...msg.header }));
      }
      if (msg.type === 'BILLIONBIZ_EDITOR:FOOTER' && msg.footer) {
        setFooterConfig((prev) => ({ ...prev, ...msg.footer }));
      }
      if (
        msg.type === 'BILLIONBIZ_EDITOR:SECTIONS' &&
        msg.pagePath &&
        Array.isArray(msg.sections)
      ) {
        setLiveSectionsByPath((prev) => ({ ...prev, [msg.pagePath!]: msg.sections! }));
      }
    };

    window.addEventListener('message', handleMessage);
    if (window.parent !== window) {
      window.parent.postMessage(
        { type: 'BILLIONBIZ_STOREFRONT:READY', slug: initialData.store.slug },
        '*',
      );
    }
    return () => window.removeEventListener('message', handleMessage);
  }, [initialData.store.slug]);

  const addToCart = useCallback(
    (product: StorefrontProductSummary, variantId?: string, quantity = 1) => {
      const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0];
      if (!variant) return;

      setCart((prev) => {
        const existing = prev.find((item) => item.variantId === variant.id);
        if (existing) {
          return prev.map((item) =>
            item.variantId === variant.id
              ? { ...item, quantity: Math.min(99, item.quantity + quantity) }
              : item,
          );
        }
        return [
          ...prev,
          {
            productId: product.id,
            variantId: variant.id,
            handle: product.handle,
            title: product.title,
            variantTitle: variant.title,
            unitPriceMinor: variant.priceMinor,
            quantity,
            imageUrl: product.media[0]?.url,
          },
        ];
      });
      setCartOpen(true);
    },
    [],
  );

  const updateCartQty = useCallback((variantId: string, quantity: number) => {
    setCart((prev) =>
      quantity <= 0
        ? prev.filter((item) => item.variantId !== variantId)
        : prev.map((item) => (item.variantId === variantId ? { ...item, quantity } : item)),
    );
  }, []);

  const removeFromCart = useCallback((variantId: string) => {
    setCart((prev) => prev.filter((item) => item.variantId !== variantId));
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotalMinor = useMemo(
    () => cart.reduce((sum, item) => sum + item.unitPriceMinor * item.quantity, 0),
    [cart],
  );

  const themeStyle = useMemo(
    () =>
      ({
        '--bb-primary': theme.colors.primary,
        '--bb-primary-text': theme.buttons.primaryText,
        '--bb-accent': theme.colors.accent,
        '--bb-bg': theme.colors.background,
        '--bb-surface': theme.colors.surface,
        '--bb-heading': theme.colors.heading,
        '--bb-body': theme.colors.body,
        '--bb-muted': theme.colors.muted,
        '--bb-border': theme.colors.border,
        '--bb-btn-radius': theme.buttons.borderRadius,
        fontFamily: theme.typography.bodyFont,
        backgroundColor: theme.colors.background,
        color: theme.colors.body,
      }) as React.CSSProperties,
    [theme],
  );

  return (
    <StorefrontContext.Provider
      value={{
        data: initialData,
        theme,
        headerConfig,
        footerConfig,
        liveSectionsByPath,
        cart,
        cartCount,
        cartSubtotalMinor,
        cartOpen,
        setCartOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
      }}
    >
      <div style={themeStyle} className="min-h-screen flex flex-col">
        {children}
      </div>
    </StorefrontContext.Provider>
  );
}

export function useStorefront() {
  const ctx = useContext(StorefrontContext);
  if (!ctx) throw new Error('useStorefront must be used inside StorefrontProvider');
  return ctx;
}
