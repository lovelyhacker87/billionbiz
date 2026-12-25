import { type NextRequest, NextResponse } from 'next/server';

const PLATFORM_ROOT_DOMAIN = (
  process.env.NEXT_PUBLIC_ROOT_DOMAIN ??
  process.env.ROOT_DOMAIN ??
  'billionbiz.tech'
).toLowerCase();
const RESERVED_SUBDOMAINS = new Set(['www', 'admin', 'api', 'app', 'docs', 'status']);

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

  // Prevent platform apex or reserved subdomains from resolving as merchant stores
  if (host === PLATFORM_ROOT_DOMAIN) {
    return NextResponse.redirect(new URL(`https://${PLATFORM_ROOT_DOMAIN}`, req.url));
  }

  if (host.endsWith(`.${PLATFORM_ROOT_DOMAIN}`)) {
    const sub = host.slice(0, -(PLATFORM_ROOT_DOMAIN.length + 1));
    if (RESERVED_SUBDOMAINS.has(sub)) {
      return NextResponse.next();
    }
  }

  // Rewrite every incoming subdomain (urban-loom.billionbiz.tech), custom domain (shop.brand.com),
  // or local dev host (urban-loom.lvh.me:3001) into the isolated multi-tenant project route tree.
  const rewriteUrl = req.nextUrl.clone();
  rewriteUrl.pathname = `/stores/${encodeURIComponent(host)}${pathname === '/' ? '' : pathname}`;
  rewriteUrl.search = search;

  const res = NextResponse.rewrite(rewriteUrl);
  res.headers.set('x-billionbiz-host', host);
  return res;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
};
