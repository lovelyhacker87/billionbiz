import crypto from 'node:crypto';

export function slugifyStoreName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export function buildStarterPages(storeName: string, templateId: string) {
  return [
    {
      name: 'Home',
      path: '/',
      type: 'standard',
      category: 'storefront',
      status: 'published',
      seoTitle: `${storeName} | Official Online Store`,
      seoDescription: `Shop the latest collection from ${storeName}.`,
      // Intentionally empty so merchants compose custom sections one by one in /editor
      draftSections: [],
      pageProps: { templateId },
      isSystem: true,
    },
    {
      name: 'Shop All',
      path: '/shop',
      type: 'commerce_products',
      category: 'commerce',
      status: 'published',
      seoTitle: `Shop All | ${storeName}`,
      seoDescription: `Browse all products at ${storeName}.`,
      draftSections: [],
      pageProps: { itemsPerPage: 16 },
      isSystem: true,
    },
    {
      name: 'Cart',
      path: '/cart',
      type: 'commerce_cart',
      category: 'commerce',
      status: 'published',
      seoTitle: `Shopping Cart | ${storeName}`,
      seoDescription: `Review your cart at ${storeName}.`,
      draftSections: [],
      pageProps: {},
      isSystem: true,
    },
    {
      name: 'Checkout',
      path: '/checkout',
      type: 'commerce_checkout',
      category: 'commerce',
      status: 'published',
      seoTitle: `Secure Checkout | ${storeName}`,
      seoDescription: `Complete your order securely at ${storeName}.`,
      draftSections: [],
      pageProps: {},
      isSystem: true,
    },
    {
      name: 'Contact Us',
      path: '/contact',
      type: 'contact',
      category: 'storefront',
      status: 'published',
      seoTitle: `Contact | ${storeName}`,
      seoDescription: `Get in touch with ${storeName}.`,
      draftSections: [],
      pageProps: {},
      isSystem: true,
    },
  ];
}

export function buildStarterThemePalette(templateId: string) {
  switch (templateId) {
    case 'volt-electronics':
      return { primary: '#0f172a', accent: '#4f46e5', background: '#ffffff', surface: '#f8fafc' };
    case 'botanica-skin':
      return { primary: '#14532d', accent: '#059669', background: '#ffffff', surface: '#f0fdf4' };
    case 'roast-co':
      return { primary: '#292524', accent: '#b45309', background: '#ffffff', surface: '#fafaf9' };
    default:
      return { primary: '#0f172a', accent: '#059669', background: '#ffffff', surface: '#f8fafc' };
  }
}

export type ChecklistStatus = 'pending' | 'running' | 'done' | 'failed';

export interface ProvisioningChecklistEntry {
  key: 'workspace' | 'storefront' | 'domain';
  label: string;
  status: ChecklistStatus;
}

export function createProvisioningChecklist(): ProvisioningChecklistEntry[] {
  return [
    {
      key: 'workspace',
      label: 'Creating isolated store workspace & database policies',
      status: 'pending',
    },
    {
      key: 'storefront',
      label: 'Generating starter theme, pages & initial release snapshot',
      status: 'pending',
    },
    {
      key: 'domain',
      label: 'Mapping subdomain, SSL status & encrypted plugin vault',
      status: 'pending',
    },
  ];
}
