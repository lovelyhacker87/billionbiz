const RESERVED_SUBDOMAINS = new Set([
  'www',
  'app',
  'admin',
  'api',
  'cdn',
  'img',
  'assets',
  'static',
  'mail',
  'docs',
  'help',
  'support',
  'status',
  'billing',
  'checkout',
  'auth',
  'login',
  'register',
  'signup',
  'dashboard',
  'editor',
  'preview',
  'store',
  'shop',
  'billionbiz',
  'system',
  'ops',
  'internal',
  'webhook',
  'webhooks',
]);

export function isReservedSubdomain(slug: string): boolean {
  return RESERVED_SUBDOMAINS.has(slug.trim().toLowerCase());
}

export function formatMoney(minorUnits: number, currency = 'INR', locale = 'en-IN'): string {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: minorUnits % 100 === 0 ? 0 : 2,
  }).format(minorUnits / 100);
}
