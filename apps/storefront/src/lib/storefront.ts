import {
  DEFAULT_THEME_TOKENS,
  type StorefrontPageDocument,
  type StorefrontProductSummary,
  type StorefrontThemeTokens,
} from '@billionbiz/theme-sdk';
import { headers } from 'next/headers';
import { API_BASE_URL, type StorefrontPayload } from './storefront-shared';

export * from './storefront-shared';

export async function getStorefrontContext(): Promise<{
  slug: string;
  customDomain: string | null;
  previewMode: boolean;
}> {
  const h = await headers();
  return {
    slug: h.get('x-bb-store-slug') || '',
    customDomain: h.get('x-bb-custom-domain'),
    previewMode: h.get('x-bb-preview-mode') === 'draft',
  };
}

/**
 * STRICT REAL-TIME STORE RESOLUTION — NO FAKE/UNEVEN FALLBACK DATA.
 * Returns `null` when the requested store does not exist, is not ACTIVE,
 * or the backend is unreachable so the layout renders a crisp Shopify-level
 * "Store Unavailable / Not Found" screen instead of fabricated data.
 */
export async function fetchStorefront(): Promise<StorefrontPayload | null> {
  const { slug, previewMode } = await getStorefrontContext();
  if (!slug || slug === 'demo-store') {
    // Only resolve real stores created in PostgreSQL
    if (!slug) return null;
  }

  const url = `${API_BASE_URL}/api/v1/storefront/${encodeURIComponent(slug)}${previewMode ? '?preview=draft' : ''}`;

  try {
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) return null;

    const raw = (await res.json()) as {
      store?: StorefrontPayload['store'];
      previewMode?: boolean;
      theme?: {
        presetName?: string;
        palette?: Partial<StorefrontThemeTokens['colors']>;
        typography?: Partial<StorefrontThemeTokens['typography']>;
        buttons?: Partial<StorefrontThemeTokens['buttons']>;
      } | null;
      pages?: StorefrontPageDocument[];
      products?: StorefrontProductSummary[];
      paymentMethods?: StorefrontPayload['paymentMethods'];
    };

    if (!raw?.store || (!previewMode && raw.store.status !== 'ACTIVE')) {
      return null;
    }

    return {
      store: raw.store,
      previewMode: Boolean(raw.previewMode),
      theme: {
        presetName: raw.theme?.presetName ?? DEFAULT_THEME_TOKENS.presetName,
        colors: { ...DEFAULT_THEME_TOKENS.colors, ...(raw.theme?.palette ?? {}) },
        typography: { ...DEFAULT_THEME_TOKENS.typography, ...(raw.theme?.typography ?? {}) },
        buttons: { ...DEFAULT_THEME_TOKENS.buttons, ...(raw.theme?.buttons ?? {}) },
      },
      pages: raw.pages ?? [],
      products: raw.products ?? [],
      paymentMethods: raw.paymentMethods ?? { cod: true, razorpay: false },
    };
  } catch {
    return null;
  }
}
