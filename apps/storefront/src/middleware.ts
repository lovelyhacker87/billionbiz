import { type NextRequest, NextResponse } from 'next/server';

const ROOT_DOMAIN = (process.env.NEXT_PUBLIC_STOREFRONT_DOMAIN || 'localhost:3001').split(':')[0];

/**
 * Multi-tenant storefront resolver middleware.
 * Supports:
 *   1. ?store=<slug> query override (local dev & /editor iframe preview)
 *   2. Subdomains: <slug>.billionbiz.com or <slug>.localhost
 *   3. Custom domains mapped via store_domains (handled by API lookup)
 *   4. ?preview=draft for real-time /editor draft previews
 */
export function middleware(req: NextRequest) {
  const requestHeaders = new Headers(req.headers);
  const url = req.nextUrl;

  const queryStore = url.searchParams.get('store')?.trim().toLowerCase();
  const preview = url.searchParams.get('preview')?.trim().toLowerCase();
  const host = (req.headers.get('host') || '').split(':')[0]?.toLowerCase() ?? '';

  let tenantSlug = queryStore || '';

  if (!tenantSlug && host) {
    if (host.endsWith('.localhost')) {
      tenantSlug = host.slice(0, -'.localhost'.length);
    } else if (ROOT_DOMAIN && host.endsWith(`.${ROOT_DOMAIN}`)) {
      tenantSlug = host.slice(0, -(ROOT_DOMAIN.length + 1));
    } else if (host !== 'localhost' && host !== '127.0.0.1' && host !== ROOT_DOMAIN) {
      // Custom domain fallback passed through for backend domain resolution
      requestHeaders.set('x-bb-custom-domain', host);
    }
  }

  requestHeaders.set('x-bb-store-slug', tenantSlug || 'demo-store');
  requestHeaders.set('x-bb-preview-mode', preview === 'draft' ? 'draft' : 'live');
  requestHeaders.set('x-bb-pathname', url.pathname);

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|svg|webp|ico)$).*)'],
};
