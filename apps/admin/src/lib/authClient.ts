import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080').replace(
  /\/$/,
  '',
);

export const STOREFRONT_ROOT_DOMAIN = (
  import.meta.env.VITE_STOREFRONT_DOMAIN || 'shop.sterova.tech'
)
  .trim()
  .toLowerCase();

export function buildLiveStoreUrl(slug: string, options?: { previewDraft?: boolean }): string {
  const isLocal =
    typeof window !== 'undefined' &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1');
  if (isLocal) {
    const base = `http://localhost:3001/?store=${encodeURIComponent(slug)}`;
    return options?.previewDraft ? `${base}&preview=draft` : base;
  }
  const base = `https://${slug}.${STOREFRONT_ROOT_DOMAIN}`;
  return options?.previewDraft ? `${base}/?preview=draft` : base;
}

export const authClient = createAuthClient({
  baseURL: `${API_BASE_URL}/api/auth`,
  plugins: [emailOTPClient()],
  fetchOptions: {
    credentials: 'include',
  },
});
