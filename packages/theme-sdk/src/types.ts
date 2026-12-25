import type { ThemeBlock, ThemeSection } from '@billionbiz/contracts';

export interface StorefrontThemeTokens {
  presetName: string;
  colors: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    surface: string;
    heading: string;
    body: string;
    muted: string;
    border: string;
  };
  typography: {
    headingFont: string;
    bodyFont: string;
    baseSize: string;
  };
  buttons: {
    borderRadius: string;
    primaryBg: string;
    primaryText: string;
  };
}

export interface StorefrontProductSummary {
  id: string;
  title: string;
  handle: string;
  description: string;
  vendor?: string | null;
  productType?: string | null;
  tags: string[];
  media: Array<{ url: string; alt?: string }>;
  variants: Array<{
    id: string;
    title: string;
    sku?: string | null;
    priceMinor: number;
    compareAtMinor?: number | null;
    inventoryQuantity: number;
    reservedQuantity: number;
    trackInventory: boolean;
    allowBackorder: boolean;
    options: Record<string, string>;
  }>;
}

export interface StorefrontPageDocument {
  id: string;
  name: string;
  path: string;
  type: string;
  sections: ThemeSection[];
  seoTitle?: string;
  seoDescription?: string;
}

export interface ReusableBlockMeta {
  type: string;
  label: string;
  category: 'action' | 'commerce' | 'content' | 'media' | 'layout';
  reusable: true;
  defaultSettings: Record<string, unknown>;
}

export const DEFAULT_THEME_TOKENS: StorefrontThemeTokens = {
  presetName: 'modern-light',
  colors: {
    primary: '#0f172a',
    secondary: '#475569',
    accent: '#059669',
    background: '#ffffff',
    surface: '#f8fafc',
    heading: '#0f172a',
    body: '#334155',
    muted: '#64748b',
    border: '#e2e8f0',
  },
  typography: {
    headingFont: 'Inter, system-ui, sans-serif',
    bodyFont: 'Inter, system-ui, sans-serif',
    baseSize: '16px',
  },
  buttons: {
    borderRadius: '10px',
    primaryBg: '#0f172a',
    primaryText: '#ffffff',
  },
};

export function formatThemeMoney(minorUnits: number, currency = 'INR'): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: minorUnits % 100 === 0 ? 0 : 2,
  }).format(minorUnits / 100);
}

/**
 * Single canonical registry of reusable atomic blocks shared across EVERY page
 * and editor (Header, Footer, Product Details, and future custom sections).
 * No section should re-implement its own Button, Add-to-Cart, Price, or Card.
 */
export const REUSABLE_BLOCK_REGISTRY: Record<string, ReusableBlockMeta> = {
  button: {
    type: 'button',
    label: 'Button',
    category: 'action',
    reusable: true,
    defaultSettings: { label: 'Button', href: '/shop', variant: 'primary', size: 'md' },
  },
  'add-to-cart': {
    type: 'add-to-cart',
    label: 'Add to Cart Button',
    category: 'commerce',
    reusable: true,
    defaultSettings: {
      label: 'Add to cart',
      outOfStockLabel: 'Sold out',
      chooseOptionsLabel: 'Choose options',
      variant: 'primary',
      fullWidth: true,
    },
  },
  'price-display': {
    type: 'price-display',
    label: 'Price Display',
    category: 'commerce',
    reusable: true,
    defaultSettings: { showCompareAt: true, showDiscountBadge: true, size: 'md' },
  },
  'quantity-stepper': {
    type: 'quantity-stepper',
    label: 'Quantity Stepper',
    category: 'commerce',
    reusable: true,
    defaultSettings: { min: 1, max: 99 },
  },
  'product-card': {
    type: 'product-card',
    label: 'Product Card',
    category: 'commerce',
    reusable: true,
    defaultSettings: {
      showVendor: false,
      showAddToCart: true,
      showCompareAt: true,
      imageRatio: 'square',
    },
  },
  heading: {
    type: 'heading',
    label: 'Heading',
    category: 'content',
    reusable: true,
    defaultSettings: { text: 'Heading', level: 'h2' },
  },
  text: {
    type: 'text',
    label: 'Rich Text',
    category: 'content',
    reusable: true,
    defaultSettings: { text: '' },
  },
  badge: {
    type: 'badge',
    label: 'Badge',
    category: 'content',
    reusable: true,
    defaultSettings: { label: 'New', tone: 'neutral' },
  },
  image: {
    type: 'image',
    label: 'Image',
    category: 'media',
    reusable: true,
    defaultSettings: { src: '', alt: '', fit: 'cover' },
  },
  divider: {
    type: 'divider',
    label: 'Divider',
    category: 'layout',
    reusable: true,
    defaultSettings: {},
  },
};

export function createReusableBlock(
  type: keyof typeof REUSABLE_BLOCK_REGISTRY,
  overrides?: Record<string, unknown>,
): ThemeBlock {
  const meta = REUSABLE_BLOCK_REGISTRY[type]!;
  return {
    id: `blk-${Math.random().toString(36).slice(2, 10)}`,
    type: meta.type,
    enabled: true,
    settings: { ...meta.defaultSettings, ...(overrides ?? {}) },
  };
}
