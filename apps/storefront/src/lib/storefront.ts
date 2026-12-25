import {
  DEFAULT_THEME_TOKENS,
  type StorefrontProductSummary,
  type StorefrontThemeTokens,
} from '@/lib/legacy-theme-blocks';
import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import { headers } from 'next/headers';
import { API_BASE_URL, type StorefrontPayload } from './storefront-shared';

export * from './storefront-shared';

export async function getStorefrontContext(): Promise<{
  host: string;
  slug: string;
  customDomain: string | null;
  previewMode: boolean;
  previewToken: string;
}> {
  const h = await headers();
  return {
    host: h.get('x-bb-store-host') || h.get('host') || '',
    slug: h.get('x-bb-store-slug') || '',
    customDomain: h.get('x-bb-custom-domain'),
    previewMode: h.get('x-bb-preview-mode') === 'draft',
    previewToken: h.get('x-bb-preview-token') || '',
  };
}

interface ResolvedBlueprintStore {
  tenantId: string;
  slug: string;
  name: string;
  currency: string;
  country: string;
  status: string;
  mode: 'published' | 'draft';
  releaseVersion: number;
  manifest: StoreProjectManifest;
  collections: Array<{
    id: string;
    title: string;
    handle: string;
    description: string;
    imageUrl: string | null;
  }>;
  products: Array<{
    id: string;
    collectionId: string | null;
    title: string;
    handle: string;
    descriptionHtml: string;
    featuredImageUrl: string | null;
    priceMinor: number;
    compareAtMinor: number | null;
    variants: Array<{
      id: string;
      title: string;
      sku: string | null;
      priceMinor: number;
      inventoryQty: number;
      trackInventory: boolean;
    }>;
  }>;
}

/**
 * STRICT REAL-TIME STORE RESOLUTION against canonical `/v1/internal/storefront/resolve`.
 * Returns `null` when the requested store does not exist or is not ACTIVE.
 */
export async function fetchStorefront(): Promise<StorefrontPayload | null> {
  const { host, previewToken } = await getStorefrontContext();
  if (!host) return null;

  const params = new URLSearchParams({ host });
  if (previewToken) params.set('previewToken', previewToken);

  try {
    const internalSecret = process.env.INTERNAL_API_SECRET ?? '';
    const res = await fetch(`${API_BASE_URL}/v1/internal/storefront/resolve?${params.toString()}`, {
      headers: {
        ...(internalSecret ? { 'x-internal-secret': internalSecret } : {}),
        Accept: 'application/json',
      },
      cache: 'no-store',
    });
    if (!res.ok) return null;

    const raw = (await res.json()) as ResolvedBlueprintStore;
    const { tokens } = raw.manifest;

    const mappedTheme: StorefrontThemeTokens = {
      presetName: raw.manifest.templateId,
      colors: {
        ...DEFAULT_THEME_TOKENS.colors,
        primary: tokens.colors.primary,
        secondary: tokens.colors.mutedText,
        accent: tokens.colors.accent,
        background: tokens.colors.background,
        surface: tokens.colors.surface,
        heading: tokens.colors.text,
        body: tokens.colors.text,
        muted: tokens.colors.mutedText,
        border: tokens.colors.border,
      },
      typography: {
        headingFont: tokens.typography.headingFont,
        bodyFont: tokens.typography.bodyFont,
        baseSize: `${tokens.typography.baseSizePx}px`,
      },
      buttons: {
        borderRadius: `${tokens.layout.borderRadiusPx}px`,
        primaryBg: tokens.colors.primary,
        primaryText: tokens.colors.primaryForeground,
      },
    };

    const mappedProducts: StorefrontProductSummary[] = raw.products.map((p) => ({
      id: p.id,
      title: p.title,
      handle: p.handle,
      description: p.descriptionHtml.replace(/<[^>]+>/g, ''),
      tags: [],
      media: p.featuredImageUrl ? [{ url: p.featuredImageUrl, alt: p.title }] : [],
      variants: p.variants.map((v) => ({
        id: v.id,
        title: v.title,
        sku: v.sku,
        priceMinor: v.priceMinor,
        compareAtMinor: p.compareAtMinor,
        inventoryQuantity: v.inventoryQty,
        reservedQuantity: 0,
        trackInventory: v.trackInventory,
        allowBackorder: false,
        options: {},
      })),
    }));

    return {
      store: {
        id: raw.tenantId,
        name: raw.name,
        slug: raw.slug,
        status: raw.status,
        currency: raw.currency,
        country: raw.country,
      },
      previewMode: raw.mode === 'draft',
      theme: mappedTheme,
      pages: [],
      products: mappedProducts,
      paymentMethods: { cod: true, razorpay: false },
    };
  } catch {
    return null;
  }
}
