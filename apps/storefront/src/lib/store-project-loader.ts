import { type StoreProjectManifest, StoreProjectManifestSchema } from '@billionbiz/theme-sdk';
import { unstable_cache } from 'next/cache';

const API_BASE =
  process.env.INTERNAL_API_URL ??
  process.env.API_BASE_URL ??
  process.env.NEXT_PUBLIC_API_URL ??
  'http://localhost:8080';
const INTERNAL_SECRET = process.env.INTERNAL_API_SECRET ?? '';

export interface ResolvedStoreVariant {
  id: string;
  title: string;
  sku: string | null;
  priceMinor: number;
  inventoryQty: number;
  trackInventory: boolean;
}

export interface ResolvedStoreProduct {
  id: string;
  collectionId: string | null;
  collectionHandle: string | null;
  title: string;
  handle: string;
  descriptionHtml: string;
  featuredImageUrl: string | null;
  priceMinor: number;
  compareAtMinor: number | null;
  variants: ResolvedStoreVariant[];
}

export interface ResolvedStoreCollection {
  id: string;
  title: string;
  handle: string;
  description: string;
  imageUrl: string | null;
}

export interface ResolvedStoreTaxConfig {
  taxInclusive: boolean;
  gstin: string;
  originState: string;
  defaultTaxRate: number;
}

export interface ResolvedStoreTrackingPixels {
  metaPixelId: string;
  ga4MeasurementId: string;
  gtmContainerId: string;
}

export interface ResolvedStoreProject {
  tenantId: string;
  slug: string;
  name: string;
  primaryHost: string;
  currency: string;
  country: string;
  planStatus?: string;
  trialEndsAt?: string | null;
  pastDueUntil?: string | null;
  isSoftLocked?: boolean;
  mode: 'published' | 'draft_preview';
  releaseVersion: number;
  manifest: StoreProjectManifest;
  taxConfig?: ResolvedStoreTaxConfig;
  trackingPixels?: ResolvedStoreTrackingPixels;
  collections: ResolvedStoreCollection[];
  products: ResolvedStoreProduct[];
}

export function getPublicApiBase(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';
}

function internalHeaders(): Record<string, string> {
  return {
    ...(INTERNAL_SECRET ? { 'x-internal-secret': INTERNAL_SECRET } : {}),
    Accept: 'application/json',
  };
}

async function fetchStoreFromApi(
  host: string,
  previewToken?: string,
  includeCatalog = false,
): Promise<ResolvedStoreProject | null> {
  const url = new URL('/v1/internal/storefront/resolve', API_BASE);
  url.searchParams.set('host', host);
  if (previewToken) url.searchParams.set('previewToken', previewToken);
  if (includeCatalog) url.searchParams.set('includeCatalog', '1');

  const res = await fetch(url.toString(), {
    headers: internalHeaders(),
    cache: 'no-store',
  });

  if (res.status === 404 || res.status === 401) return null;
  if (!res.ok) {
    throw new Error(`Failed to resolve store project for host=${host}: HTTP ${res.status}`);
  }

  const data = (await res.json()) as {
    tenantId: string;
    slug: string;
    name: string;
    primaryHost: string;
    currency: string;
    country: string;
    planStatus?: string;
    trialEndsAt?: string | null;
    pastDueUntil?: string | null;
    isSoftLocked?: boolean;
    mode: 'published' | 'draft_preview';
    releaseVersion: number;
    manifest: unknown;
    taxConfig?: ResolvedStoreTaxConfig;
    trackingPixels?: ResolvedStoreTrackingPixels;
    collections?: ResolvedStoreCollection[];
    products?: ResolvedStoreProduct[];
  };
  const manifest = StoreProjectManifestSchema.parse(data.manifest);

  return {
    tenantId: data.tenantId,
    slug: data.slug,
    name: data.name,
    primaryHost: data.primaryHost,
    currency: data.currency,
    country: data.country,
    planStatus: data.planStatus,
    trialEndsAt: data.trialEndsAt ?? null,
    pastDueUntil: data.pastDueUntil ?? null,
    isSoftLocked: Boolean(data.isSoftLocked),
    mode: data.mode,
    releaseVersion: data.releaseVersion,
    manifest,
    taxConfig: data.taxConfig,
    trackingPixels: data.trackingPixels,
    collections: data.collections ?? [],
    products: data.products ?? [],
  };
}

/**
 * Loads lightweight tenant boot config (theme tokens, active release, nav, tax & pixels).
 * Tagged by `store:host:<host>` for instant targeted invalidation on publish/domain change.
 */
export async function loadStoreBoot(params: {
  host: string;
  previewToken?: string;
}): Promise<ResolvedStoreProject | null> {
  const cleanHost = decodeURIComponent(params.host).toLowerCase();
  if (params.previewToken) {
    return fetchStoreFromApi(cleanHost, params.previewToken, true);
  }
  const cachedLoader = unstable_cache(
    async () => fetchStoreFromApi(cleanHost, undefined, false),
    ['store-boot-v1', cleanHost],
    {
      revalidate: 300,
      tags: [`store:host:${cleanHost}`],
    },
  );
  return cachedLoader();
}

/**
 * Backwards-compatible loader for pages that still render featured home sections.
 */
export async function loadStoreProject(params: {
  host: string;
  previewToken?: string;
}): Promise<ResolvedStoreProject | null> {
  const cleanHost = decodeURIComponent(params.host).toLowerCase();
  if (params.previewToken) {
    return fetchStoreFromApi(cleanHost, params.previewToken, true);
  }
  const cachedLoader = unstable_cache(
    async () => fetchStoreFromApi(cleanHost, undefined, true),
    ['store-project-v2', cleanHost],
    {
      revalidate: 300,
      tags: [`store:host:${cleanHost}`],
    },
  );
  return cachedLoader();
}

/** Granularly cached collections list (`store:<tenantId>:collections`). */
export async function loadStoreCollections(
  tenantId: string,
): Promise<{ collections: ResolvedStoreCollection[]; total: number }> {
  const loader = unstable_cache(
    async () => {
      const url = new URL(`/v1/internal/storefront/${tenantId}/collections`, API_BASE);
      const res = await fetch(url.toString(), { headers: internalHeaders(), cache: 'no-store' });
      if (!res.ok) return { collections: [], total: 0 };
      return (await res.json()) as { collections: ResolvedStoreCollection[]; total: number };
    },
    ['store-collections-v1', tenantId],
    { revalidate: 300, tags: [`store:${tenantId}:collections`] },
  );
  return loader();
}

/** Granularly cached collection detail with pagination/sorting/filtering (`store:<tenantId>:collections`). */
export async function loadStoreCollection(
  tenantId: string,
  handle: string,
  query?: {
    page?: number;
    limit?: number;
    sort?: string;
    minPrice?: number;
    maxPrice?: number;
    tag?: string;
  },
): Promise<{
  collection: ResolvedStoreCollection | null;
  products: ResolvedStoreProduct[];
  total: number;
} | null> {
  const cacheKey = JSON.stringify({ tenantId, handle, ...(query ?? {}) });
  const loader = unstable_cache(
    async () => {
      const url = new URL(
        `/v1/internal/storefront/${tenantId}/collections/${encodeURIComponent(handle)}`,
        API_BASE,
      );
      if (query?.page) url.searchParams.set('page', String(query.page));
      if (query?.limit) url.searchParams.set('limit', String(query.limit));
      if (query?.sort) url.searchParams.set('sort', query.sort);
      if (query?.minPrice !== undefined) url.searchParams.set('minPrice', String(query.minPrice));
      if (query?.maxPrice !== undefined) url.searchParams.set('maxPrice', String(query.maxPrice));
      if (query?.tag) url.searchParams.set('tag', query.tag);

      const res = await fetch(url.toString(), { headers: internalHeaders(), cache: 'no-store' });
      if (res.status === 404) return null;
      if (!res.ok) return { collection: null, products: [], total: 0 };
      return (await res.json()) as {
        collection: ResolvedStoreCollection | null;
        products: ResolvedStoreProduct[];
        total: number;
      };
    },
    ['store-collection-v1', cacheKey],
    { revalidate: 300, tags: [`store:${tenantId}:collections`] },
  );
  return loader();
}

/** Granularly cached single product (`store:<tenantId>:product:<handle>`). */
export async function loadStoreProduct(
  tenantId: string,
  handle: string,
): Promise<{
  product: ResolvedStoreProduct;
  relatedProducts: ResolvedStoreProduct[];
} | null> {
  const loader = unstable_cache(
    async () => {
      const url = new URL(
        `/v1/internal/storefront/${tenantId}/products/${encodeURIComponent(handle)}`,
        API_BASE,
      );
      const res = await fetch(url.toString(), { headers: internalHeaders(), cache: 'no-store' });
      if (res.status === 404) return null;
      if (!res.ok) return null;
      return (await res.json()) as {
        product: ResolvedStoreProduct;
        relatedProducts: ResolvedStoreProduct[];
      };
    },
    ['store-product-v1', tenantId, handle],
    { revalidate: 300, tags: [`store:${tenantId}:product:${handle}`] },
  );
  return loader();
}

/** Fetches approved review summary for Product AggregateRating JSON-LD. */
export async function loadProductReviewsSummary(
  tenantId: string,
  handle: string,
): Promise<{ averageRating: number; totalReviews: number }> {
  try {
    const res = await fetch(
      `${API_BASE}/v1/storefront/${tenantId}/products/${encodeURIComponent(handle)}/reviews`,
      { headers: internalHeaders(), cache: 'no-store' },
    );
    if (!res.ok) return { averageRating: 0, totalReviews: 0 };
    const data = (await res.json()) as { averageRating?: number; totalReviews?: number };
    return {
      averageRating: Number(data.averageRating ?? 0),
      totalReviews: Number(data.totalReviews ?? 0),
    };
  } catch {
    return { averageRating: 0, totalReviews: 0 };
  }
}

export function formatMoney(minorUnits: number, currency: string, locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: minorUnits % 100 === 0 ? 0 : 2,
  }).format(minorUnits / 100);
}

/** Strips HTML tags cleanly to render rich product descriptions safely without dangerouslySetInnerHTML */
export function stripHtmlToText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]+>/g, '')
    .trim();
}
