import { API_BASE_URL } from './authClient';

export function formatAdminMoney(minor: number, currency = 'INR'): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);
}

async function req<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { message?: string }).message || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface AdminProductVariant {
  id: string;
  title: string;
  sku: string | null;
  barcode: string | null;
  priceMinor: number;
  compareAtMinor: number | null;
  costMinor: number | null;
  inventoryQuantity: number;
  reservedQuantity: number;
  trackInventory: boolean;
  allowBackorder: boolean;
}

export interface AdminProduct {
  id: string;
  title: string;
  handle: string;
  description: string | null;
  status: 'draft' | 'active' | 'archived';
  vendor: string | null;
  productType: string | null;
  tags: string[];
  media: Array<{ url: string; alt?: string }>;
  variants: AdminProductVariant[];
  updatedAt: string;
}

export interface AdminOrder {
  id: string;
  orderNumber: string;
  customerEmail: string;
  status: 'PENDING' | 'CONFIRMED' | 'FULFILLED' | 'CANCELLED' | 'REFUNDED';
  paymentStatus: string;
  currency: string;
  totalMinor: number;
  subtotalMinor: number;
  taxMinor: number;
  shippingMinor: number;
  lineItems: Array<{
    title: string;
    quantity: number;
    unitPriceMinor: number;
    lineTotalMinor: number;
  }>;
  shippingAddress?: { fullName?: string; city?: string; state?: string; phone?: string };
  createdAt: string;
}

export interface AdminCollection {
  id: string;
  title: string;
  handle: string;
  description: string | null;
  productIds: string[];
  isActive: boolean;
}

export interface AdminDiscount {
  id: string;
  code: string;
  type: 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING';
  value: number;
  minSubtotalMinor: number;
  usageLimit: number | null;
  usedCount: number;
  isActive: boolean;
}

export interface AdminPluginConnection {
  id: string;
  providerKey: string;
  environment: 'TEST' | 'LIVE';
  status: 'PENDING' | 'ACTIVE' | 'DEGRADED' | 'DISABLED' | 'DISCONNECTED';
  accountIdentifier: string;
  lastVerifiedAt: string | null;
  lastErrorCode: string | null;
  updatedAt: string;
}

export interface AdminOverview {
  store: {
    id: string;
    name: string;
    slug: string;
    currency: string;
    country: string;
    domain: string;
    status: string;
  };
  metrics: {
    totalRevenueMinor: number;
    ordersCount: number;
    activeOrdersCount: number;
    productsCount: number;
    activeProductsCount: number;
    customersCount: number;
    avgOrderMinor: number;
    connectedPluginsCount: number;
  };
  recentOrders: AdminOrder[];
}

export const adminApi = {
  getOverview: () => req<AdminOverview>('/api/v1/admin/overview'),
  getProducts: () => req<{ products: AdminProduct[] }>('/api/v1/admin/products'),
  createProduct: (payload: {
    title: string;
    description: string;
    status: 'draft' | 'active' | 'archived';
    vendor?: string;
    productType?: string;
    tags: string[];
    media: Array<{ url: string; alt?: string }>;
    variants: Array<{
      title: string;
      sku?: string;
      barcode?: string;
      priceMinor: number;
      compareAtMinor?: number | null;
      costMinor?: number | null;
      inventoryQuantity: number;
      trackInventory: boolean;
      allowBackorder: boolean;
    }>;
  }) =>
    req<{ id: string; handle: string }>('/api/v1/admin/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteProduct: (id: string) => req(`/api/v1/admin/products/${id}`, { method: 'DELETE' }),
  updateInventory: (
    variantId: string,
    payload: { inventoryQuantity: number; trackInventory?: boolean; allowBackorder?: boolean },
  ) =>
    req(`/api/v1/admin/inventory/${variantId}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  getCollections: () => req<{ collections: AdminCollection[] }>('/api/v1/admin/collections'),
  createCollection: (payload: { title: string; description: string; isActive: boolean }) =>
    req('/api/v1/admin/collections', { method: 'POST', body: JSON.stringify(payload) }),
  deleteCollection: (id: string) => req(`/api/v1/admin/collections/${id}`, { method: 'DELETE' }),
  getOrders: () => req<{ orders: AdminOrder[] }>('/api/v1/admin/orders'),
  updateOrderStatus: (id: string, status: AdminOrder['status']) =>
    req(`/api/v1/admin/orders/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  getCustomers: () =>
    req<{
      customers: Array<{ email: string; name: string; ordersCount: number; spentMinor: number }>;
    }>('/api/v1/admin/customers'),
  getDiscounts: () => req<{ discounts: AdminDiscount[] }>('/api/v1/admin/discounts'),
  createDiscount: (payload: {
    code: string;
    type: AdminDiscount['type'];
    value: number;
    minSubtotalMinor: number;
    isActive: boolean;
  }) => req('/api/v1/admin/discounts', { method: 'POST', body: JSON.stringify(payload) }),
  deleteDiscount: (id: string) => req(`/api/v1/admin/discounts/${id}`, { method: 'DELETE' }),
  getPages: () =>
    req<{
      pages: Array<{ id: string; name: string; path: string; status: string; isSystem: boolean }>;
    }>('/api/v1/admin/pages'),
  getPlugins: () => req<{ connections: AdminPluginConnection[] }>('/api/v1/admin/plugins'),
  savePlugin: (
    providerKey: string,
    payload: { environment: 'TEST' | 'LIVE'; credentials: Record<string, string> },
  ) =>
    req(`/api/v1/admin/plugins/${providerKey}`, { method: 'POST', body: JSON.stringify(payload) }),
  testPlugin: (providerKey: string, environment: 'TEST' | 'LIVE') =>
    req<{ verified: boolean; status: string }>(`/api/v1/admin/plugins/${providerKey}/test`, {
      method: 'POST',
      body: JSON.stringify({ environment }),
    }),
  disconnectPlugin: (providerKey: string, environment: 'TEST' | 'LIVE') =>
    req(`/api/v1/admin/plugins/${providerKey}/disconnect`, {
      method: 'POST',
      body: JSON.stringify({ environment }),
    }),
  updateSettings: (payload: { name?: string; currency?: string; country?: string }) =>
    req('/api/v1/admin/settings', { method: 'PATCH', body: JSON.stringify(payload) }),
};
