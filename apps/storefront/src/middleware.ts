import { type NextRequest, NextResponse } from 'next/server';

const STOREFRONT_ROOT_DOMAIN = (
  process.env.NEXT_PUBLIC_ROOT_DOMAIN ??
  process.env.STOREFRONT_ROOT_DOMAIN ??
  'shop.sterova.tech'
).toLowerCase();
const MARKETING_URL = process.env.NEXT_PUBLIC_MARKETING_URL ?? 'https://sterova.tech';
const RESERVED_SUBDOMAINS = new Set(['www', 'admin', 'api', 'app', 'docs', 'status', 'media']);

function extractHost(req: NextRequest): string {
  const rawHost = req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '';
  return rawHost.split(':')[0]?.toLowerCase().trim() ?? '';
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;

  // Bypass Next.js internals, API routes (including /api/revalidate), and already-rewritten store routes
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api/') ||
    pathname.startsWith('/stores/') ||
    pathname === '/favicon.ico'
  ) {
    return NextResponse.next();
  }

  // Optional `?store=<slug>` shortcut for plain localhost debugging
  const queryStore = req.nextUrl.searchParams.get('store')?.trim().toLowerCase();
  const host = queryStore ? `${queryStore}.lvh.me` : extractHost(req);

  if (!host) {
    return new NextResponse('Missing Host header', { status: 400 });
  }

  // Allow plain localhost:3001 root health screen without crashing
  if (host === 'localhost' || host === '127.0.0.1') {
    return NextResponse.next();
  }

  // Prevent bare storefront root domain from looping to itself
  if (host === STOREFRONT_ROOT_DOMAIN || host === 'sterova.tech') {
    return NextResponse.redirect(new URL(MARKETING_URL));
  }

  if (host.endsWith(`.${STOREFRONT_ROOT_DOMAIN}`)) {
    const sub = host.slice(0, -(STOREFRONT_ROOT_DOMAIN.length + 1));
    if (RESERVED_SUBDOMAINS.has(sub)) {
      return NextResponse.next();
    }
  }

  // Rewrite every incoming subdomain (urban-loom.billionbiz.tech), custom domain (shop.brand.com),
  // or local dev host (urban-loom.lvh.me:3001) into the isolated multi-tenant project route tree.
  const rewriteUrl = req.nextUrl.clone();
  rewriteUrl.pathname = `/stores/${encodeURIComponent(host)}${pathname === '/' ? '' : pathname}`;
  rewriteUrl.search = search;

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set('x-billionbiz-host', host);

  const res = NextResponse.rewrite(rewriteUrl, {
    request: { headers: requestHeaders },
  });
  res.headers.set('x-billionbiz-host', host);
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
