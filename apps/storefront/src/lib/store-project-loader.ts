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

export interface ResolvedStoreProject {
  tenantId: string;
  slug: string;
  name: string;
  primaryHost: string;
  currency: string;
  country: string;
  mode: 'published' | 'draft_preview';
  releaseVersion: number;
  manifest: StoreProjectManifest;
  collections: ResolvedStoreCollection[];
  products: ResolvedStoreProduct[];
}

export function getPublicApiBase(): string {
  return process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8080';
}

async function fetchStoreFromApi(
  host: string,
  previewToken?: string,
): Promise<ResolvedStoreProject | null> {
  const url = new URL('/v1/internal/storefront/resolve', API_BASE);
  url.searchParams.set('host', host);
  if (previewToken) {
    url.searchParams.set('previewToken', previewToken);
  }

  const res = await fetch(url.toString(), {
    headers: {
      ...(INTERNAL_SECRET ? { 'x-internal-secret': INTERNAL_SECRET } : {}),
      Accept: 'application/json',
    },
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
    mode: 'published' | 'draft_preview';
    releaseVersion: number;
    manifest: unknown;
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
    mode: data.mode,
    releaseVersion: data.releaseVersion,
    manifest,
    collections: data.collections ?? [],
    products: data.products ?? [],
  };
}

/**
 * Loads an individual merchant's Store Project.
 * - Live traffic uses Next.js tagged cache (`store:host:<host>`) for sub-50ms TTFB.
 * - `/editor` preview traffic (`previewToken`) bypasses cache completely to render live unpublished drafts.
 */
export async function loadStoreProject(params: {
  host: string;
  previewToken?: string;
}): Promise<ResolvedStoreProject | null> {
  const cleanHost = decodeURIComponent(params.host).toLowerCase();

  if (params.previewToken) {
    return fetchStoreFromApi(cleanHost, params.previewToken);
  }

  const cachedLoader = unstable_cache(
    async () => fetchStoreFromApi(cleanHost),
    ['store-project-v2', cleanHost],
    {
      revalidate: 300,
      tags: [`store:host:${cleanHost}`],
    },
  );

  return cachedLoader();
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
