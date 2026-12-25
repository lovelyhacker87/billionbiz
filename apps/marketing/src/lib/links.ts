export const ADMIN_URL = (process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:5173').replace(
  /\/$/,
  '',
);

export const LOGIN_URL = `${ADMIN_URL}/login`;
export const REGISTER_URL = `${ADMIN_URL}/register`;

export const PLATFORM_DOMAIN = (
  process.env.NEXT_PUBLIC_PLATFORM_DOMAIN || 'billionbiz.app'
).replace(/^https?:\/\//, '');
export const STOREFRONT_DOMAIN = (
  process.env.NEXT_PUBLIC_STOREFRONT_DOMAIN || `shop.${PLATFORM_DOMAIN}`
).replace(/^https?:\/\//, '');
export const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL || `support@${PLATFORM_DOMAIN}`;
export const NOREPLY_EMAIL = `noreply@${PLATFORM_DOMAIN}`;
