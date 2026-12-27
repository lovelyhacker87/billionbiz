import { emailOTPClient } from 'better-auth/client/plugins';
import { createAuthClient } from 'better-auth/react';

function resolveApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_URL as string | undefined)?.trim();
  if (configured) return configured.replace(/\/$/, '');
  if (typeof window !== 'undefined') {
    const { hostname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:8080';
    }
    // Derive the sibling api.<domain> origin instead of falling back to localhost,
    // which triggers Chrome/Brave's "Access other apps and services on this device" prompt.
    if (hostname.startsWith('admin.')) {
      return `https://api.${hostname.slice('admin.'.length)}`;
    }
    return `${window.location.protocol}//${hostname}`;
  }
  return '';
}

export const API_BASE_URL = resolveApiBaseUrl();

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
