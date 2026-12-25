import type {
  StorefrontPageDocument,
  StorefrontProductSummary,
  StorefrontThemeTokens,
} from '@/lib/legacy-theme-blocks';

export interface StorefrontPayload {
  store: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    country: string;
    status: string;
  };
  previewMode: boolean;
  theme: StorefrontThemeTokens;
  pages: StorefrontPageDocument[];
  products: StorefrontProductSummary[];
  paymentMethods: {
    cod: boolean;
    razorpay: boolean;
    razorpayEnvironment?: 'TEST' | 'LIVE' | null;
  };
  isFallback?: boolean;
}

export const API_BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.NEXT_PUBLIC_API_URL ||
  'http://localhost:8080'
).replace(/\/$/, '');

export function buildStoreHref(path: string, slug: string, previewMode?: boolean): string {
  const params = new URLSearchParams();
  if (slug) params.set('store', slug);
  if (previewMode) params.set('preview', 'draft');
  const qs = params.toString();
  return qs ? `${path}${path.includes('?') ? '&' : '?'}${qs}` : path;
}
