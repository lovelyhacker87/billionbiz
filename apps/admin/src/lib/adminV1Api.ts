import { API_BASE_URL } from './authClient';

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const hasBody = init?.body !== undefined && init?.body !== null;
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const body = data as { message?: string; error?: string };
    throw new Error(body.message || body.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface V1Product {
  id: string;
  title: string;
  handle: string;
  descriptionHtml: string | null;
  status: string;
  featuredImageUrl: string | null;
  priceMinor: number;
  compareAtMinor: number | null;
  collectionId: string | null;
  variants: Array<{
    id: string;
    title: string;
    sku: string | null;
    priceMinor: number;
    inventoryQty: number;
    trackInventory: boolean;
  }>;
}

export interface V1Collection {
  id: string;
  title: string;
  handle: string;
  description: string | null;
  imageUrl: string | null;
}

export interface V1Order {
  id: string;
  orderNumber: string;
  customerEmail: string;
  status: string;
  paymentStatus: string;
  fulfillmentStatus: string;
  trackingNumber: string | null;
  trackingCarrier: string | null;
  currency: string;
  totalMinor: number;
  createdAt: string;
  items: Array<{
    id: string;
    title: string;
    variantTitle: string;
    quantity: number;
    lineTotalMinor: number;
  }>;
}

export const adminV1Api = {
  getOverview: (storeId: string) =>
    fetchJson<{
      store: {
        id: string;
        name: string;
        slug: string;
        currency: string;
        country: string;
        status: string;
        liveUrl: string;
      };
      kpis: {
        grossSalesMinor: number;
        totalOrders: number;
        activeProducts: number;
        totalCustomers: number;
        lowStockCount: number;
      };
      recentOrders: V1Order[];
    }>(`/v1/stores/${storeId}/overview`),

  getUploadUrl: (storeId: string, filename: string, contentType: string) =>
    fetchJson<{ uploadUrl: string; publicUrl: string; objectKey: string }>(
      `/v1/stores/${storeId}/media/upload-url`,
      { method: 'POST', body: JSON.stringify({ filename, contentType }) },
    ),

  listProducts: (storeId: string) =>
    fetchJson<{ products: V1Product[] }>(`/v1/stores/${storeId}/products`),
  createProduct: (
    storeId: string,
    payload: {
      title: string;
      descriptionHtml?: string;
      status?: 'ACTIVE' | 'DRAFT' | 'ARCHIVED';
      collectionId?: string | null;
      featuredImageUrl?: string;
      priceMinor: number;
      compareAtMinor?: number | null;
      variants: Array<{
        title: string;
        sku?: string;
        priceMinor: number;
        inventoryQty: number;
        trackInventory?: boolean;
      }>;
    },
  ) =>
    fetchJson<{ product: V1Product }>(`/v1/stores/${storeId}/products`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteProduct: (storeId: string, productId: string) =>
    fetchJson<{ deleted: boolean }>(`/v1/stores/${storeId}/products/${productId}`, {
      method: 'DELETE',
    }),

  listCollections: (storeId: string) =>
    fetchJson<{ collections: V1Collection[] }>(`/v1/stores/${storeId}/collections`),
  createCollection: (
    storeId: string,
    payload: { title: string; description?: string; imageUrl?: string },
  ) =>
    fetchJson<{ collection: V1Collection }>(`/v1/stores/${storeId}/collections`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteCollection: (storeId: string, collectionId: string) =>
    fetchJson<{ deleted: boolean }>(`/v1/stores/${storeId}/collections/${collectionId}`, {
      method: 'DELETE',
    }),

  listInventory: (storeId: string) =>
    fetchJson<{
      items: Array<{
        id: string;
        productId: string;
        productTitle: string;
        title: string;
        sku: string | null;
        priceMinor: number;
        inventoryQty: number;
        trackInventory: boolean;
      }>;
    }>(`/v1/stores/${storeId}/inventory`),
  adjustInventory: (
    storeId: string,
    variantId: string,
    inventoryQty: number,
    reason: 'received' | 'correction' | 'damaged' | 'returned' = 'correction',
  ) =>
    fetchJson<{ variant: unknown }>(`/v1/stores/${storeId}/inventory/${variantId}`, {
      method: 'PATCH',
      body: JSON.stringify({ inventoryQty, reason }),
    }),

  listOrders: (storeId: string) => fetchJson<{ orders: V1Order[] }>(`/v1/stores/${storeId}/orders`),
  fulfillOrder: (
    storeId: string,
    orderId: string,
    payload: { trackingNumber: string; trackingCarrier: string },
  ) =>
    fetchJson<{ order: V1Order }>(`/v1/stores/${storeId}/orders/${orderId}/fulfill`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  cancelOrder: (storeId: string, orderId: string) =>
    fetchJson<{ order: V1Order }>(`/v1/stores/${storeId}/orders/${orderId}/cancel`, {
      method: 'POST',
    }),

  listCustomers: (storeId: string) =>
    fetchJson<{
      customers: Array<{
        id: string;
        email: string;
        fullName: string;
        phone: string | null;
        orderCount: number;
        totalSpentMinor: number;
        createdAt: string;
      }>;
    }>(`/v1/stores/${storeId}/customers`),

  listDiscounts: (storeId: string) =>
    fetchJson<{
      discounts: Array<{
        id: string;
        code: string;
        type: 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING';
        value: number;
        minSubtotalMinor: number;
        usageLimit: number | null;
        usedCount: number;
        isActive: boolean;
      }>;
    }>(`/v1/stores/${storeId}/discounts`),
  createDiscount: (
    storeId: string,
    payload: {
      code: string;
      type: 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING';
      value: number;
      minSubtotalMinor?: number;
      usageLimit?: number | null;
    },
  ) =>
    fetchJson<{ discount: unknown }>(`/v1/stores/${storeId}/discounts`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteDiscount: (storeId: string, discountId: string) =>
    fetchJson<{ deleted: boolean }>(`/v1/stores/${storeId}/discounts/${discountId}`, {
      method: 'DELETE',
    }),

  listDomains: (storeId: string) =>
    fetchJson<{
      domains: Array<{
        id: string;
        hostname: string;
        type: 'SUBDOMAIN' | 'CUSTOM';
        isPrimary: boolean;
        status: string;
        sslStatus?: string;
        dnsRecordsJson?: Array<{ type: string; name: string; value: string }>;
        verificationError?: string | null;
      }>;
      cnameTarget: string;
    }>(`/v1/stores/${storeId}/domains`),
  addDomain: (storeId: string, hostname: string) =>
    fetchJson<{
      domain: unknown;
      sslStatus: string;
      vercelConfigured: boolean;
      dnsRecords: Array<{ type: string; name: string; value: string }>;
    }>(`/v1/stores/${storeId}/domains`, { method: 'POST', body: JSON.stringify({ hostname }) }),
  verifyDomain: (storeId: string, domainId: string) =>
    fetchJson<{
      verified: boolean;
      status: string;
      sslStatus: string;
      hostname: string;
      dnsRecords?: Array<{ type: string; name: string; value: string }>;
      foundCnames?: string[];
      foundAs?: string[];
      vercelConfigured?: boolean;
      error?: string | null;
    }>(`/v1/stores/${storeId}/domains/${domainId}/verify`, { method: 'POST' }),
  deleteDomain: (storeId: string, domainId: string) =>
    fetchJson<{ deleted: boolean }>(`/v1/stores/${storeId}/domains/${domainId}`, {
      method: 'DELETE',
    }),

  getBilling: (storeId: string) =>
    fetchJson<{
      entitlements: {
        planId: string | null;
        planSlug: string;
        planName: string;
        planStatus: 'TRIALING' | 'ACTIVE' | 'PAST_DUE' | 'CANCELED';
        trialEndsAt: string | null;
        pastDueUntil: string | null;
        isSoftLocked: boolean;
        limits: { maxProducts: number; maxStaff: number; customDomain: boolean };
        usage: { products: number; staff: number; customDomains: number };
      };
      subscription: {
        id: string;
        billingCycle: string;
        status: string;
        cancelAtPeriodEnd: boolean;
        currentPeriodEnd: string | null;
      } | null;
      plans: Array<{
        id: string;
        slug: string;
        name: string;
        description: string;
        priceMonthlyMinor: number;
        priceYearlyMinor: number;
        currency: string;
        limitsJson: { maxProducts: number; maxStaff: number; customDomain: boolean };
      }>;
      razorpayConfigured: boolean;
    }>(`/v1/stores/${storeId}/billing`),

  subscribePlan: (
    storeId: string,
    payload: { planId: string; billingCycle: 'MONTHLY' | 'YEARLY' },
  ) =>
    fetchJson<{
      mode: 'bypass_unconfigured' | 'razorpay_subscription';
      status?: string;
      subscriptionId: string;
      razorpay?: {
        keyId: string;
        subscriptionId: string;
        name: string;
        description: string;
      };
    }>(`/v1/stores/${storeId}/billing/subscribe`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifySubscription: (
    storeId: string,
    payload: {
      subscriptionId: string;
      razorpaySubscriptionId?: string;
      razorpayPaymentId: string;
      razorpaySignature?: string;
    },
  ) =>
    fetchJson<{ verified: boolean; status: string }>(
      `/v1/stores/${storeId}/billing/verify-subscription`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),

  cancelSubscription: (storeId: string) =>
    fetchJson<{ canceled: boolean; cancelAtPeriodEnd: boolean }>(
      `/v1/stores/${storeId}/billing/cancel`,
      { method: 'POST' },
    ),

  listPlugins: (storeId: string) =>
    fetchJson<{
      providers: Array<{
        id: string;
        providerKey: string;
        environment: string;
        status: string;
        accountIdentifier: string;
        lastVerifiedAt: string | null;
      }>;
    }>(`/v1/stores/${storeId}/plugins`),
  savePlugin: (
    storeId: string,
    payload: {
      providerKey: 'razorpay' | 'stripe' | 'shiprocket' | 'cod';
      environment: 'TEST' | 'LIVE';
      credentials: Record<string, string>;
    },
  ) =>
    fetchJson<{ provider: unknown }>(`/v1/stores/${storeId}/plugins`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  togglePlugin: (
    storeId: string,
    providerKey: 'razorpay' | 'stripe' | 'shiprocket' | 'cod',
    status: 'ACTIVE' | 'DISABLED',
    environment?: 'TEST' | 'LIVE',
  ) =>
    fetchJson<{ updated: unknown[] }>(`/v1/stores/${storeId}/plugins/${providerKey}/toggle`, {
      method: 'PATCH',
      body: JSON.stringify({ status, environment }),
    }),
  deletePlugin: (
    storeId: string,
    providerKey: 'razorpay' | 'stripe' | 'shiprocket' | 'cod',
    environment?: 'TEST' | 'LIVE',
  ) =>
    fetchJson<{ uninstalled: boolean }>(
      `/v1/stores/${storeId}/plugins/${providerKey}${environment ? `?environment=${environment}` : ''}`,
      { method: 'DELETE' },
    ),

  listStaff: (storeId: string) =>
    fetchJson<{
      staff: Array<{
        id: string;
        userId: string;
        email: string;
        name: string;
        role: string;
        status: string;
      }>;
    }>(`/v1/stores/${storeId}/staff`),
  inviteStaff: (
    storeId: string,
    payload: { email: string; role: 'ADMIN' | 'EDITOR' | 'FULFILLMENT' | 'VIEWER' },
  ) =>
    fetchJson<{ member: unknown }>(`/v1/stores/${storeId}/staff`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  removeStaff: (storeId: string, memberId: string) =>
    fetchJson<{ removed: boolean }>(`/v1/stores/${storeId}/staff/${memberId}`, {
      method: 'DELETE',
    }),

  // Orders: Refunds, Shiprocket & GST Invoice PDF
  refundOrder: (
    storeId: string,
    orderId: string,
    payload: { amountMinor?: number; reason?: string; restock?: boolean },
  ) =>
    fetchJson<{ refunded: boolean; refundAmount: number; gatewayRefundId: string | null }>(
      `/v1/stores/${storeId}/orders/${orderId}/refund`,
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  createShiprocketShipment: (storeId: string, orderId: string) =>
    fetchJson<{ shipment?: { awbCode?: string; courierName?: string }; awbCode?: string }>(
      `/v1/stores/${storeId}/orders/${orderId}/shiprocket-create`,
      { method: 'POST' },
    ),
  downloadInvoicePdf: async (storeId: string, orderId: string, orderNumber: string) => {
    const res = await fetch(`${API_BASE_URL}/v1/stores/${storeId}/orders/${orderId}/invoice.pdf`, {
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`Could not download invoice (${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoice-${orderNumber}.pdf`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },

  // Products CSV Import / Export
  downloadProductsCsv: async (storeId: string) => {
    const res = await fetch(`${API_BASE_URL}/v1/stores/${storeId}/products/export.csv`, {
      credentials: 'include',
    });
    if (!res.ok) throw new Error(`CSV export failed (${res.status})`);
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'products-export.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  },
  importProductsCsv: (storeId: string, csvText: string) =>
    fetchJson<{
      imported: number;
      total: number;
      errors: Array<{ row: number; error: string }>;
    }>(`/v1/stores/${storeId}/products/import-csv`, {
      method: 'POST',
      body: JSON.stringify({ csvText }),
    }),

  // Store Config: Tax/GST, Tracking Pixels, COD RTO Shield
  getStoreConfig: (storeId: string) =>
    fetchJson<{
      taxConfigJson: {
        taxInclusive: boolean;
        gstin: string;
        originState: string;
        defaultTaxRate: number;
      };
      trackingPixelsJson: {
        metaPixelId: string;
        ga4MeasurementId: string;
        gtmContainerId: string;
      };
      checkoutSettingsJson: {
        codOtpEnabled: boolean;
        codOtpThresholdMinor: number;
        highRiskAutoFlag: boolean;
      };
    }>(`/v1/stores/${storeId}/store-config`),
  updateStoreConfig: (
    storeId: string,
    payload: {
      taxConfigJson?: {
        taxInclusive: boolean;
        gstin: string;
        originState: string;
        defaultTaxRate: number;
      };
      trackingPixelsJson?: {
        metaPixelId: string;
        ga4MeasurementId: string;
        gtmContainerId: string;
      };
      checkoutSettingsJson?: {
        codOtpEnabled: boolean;
        codOtpThresholdMinor: number;
        highRiskAutoFlag: boolean;
      };
    },
  ) =>
    fetchJson<{ saved: boolean }>(`/v1/stores/${storeId}/store-config`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Shipping Zones & Rates
  listShippingZones: (storeId: string) =>
    fetchJson<{
      zones: Array<{
        id: string;
        name: string;
        countriesJson: string[];
        statesJson: string[];
        rates: Array<{
          id: string;
          zoneId: string;
          name: string;
          type: 'FLAT' | 'FREE_ABOVE' | 'WEIGHT';
          amountMinor: number;
          freeAboveMinor: number | null;
          minWeightGrams: number | null;
          maxWeightGrams: number | null;
          estimatedDays: string;
        }>;
      }>;
    }>(`/v1/stores/${storeId}/shipping/zones`),
  createShippingZone: (
    storeId: string,
    payload: { name: string; countries: string[]; states: string[] },
  ) =>
    fetchJson<{ zone: unknown }>(`/v1/stores/${storeId}/shipping/zones`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createShippingRate: (
    storeId: string,
    payload: {
      zoneId: string;
      name: string;
      type: 'FLAT' | 'FREE_ABOVE' | 'WEIGHT';
      amountMinor: number;
      freeAboveMinor?: number | null;
      estimatedDays?: string;
    },
  ) =>
    fetchJson<{ rate: unknown }>(`/v1/stores/${storeId}/shipping/rates`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteShippingZone: (storeId: string, zoneId: string) =>
    fetchJson<{ deleted: boolean }>(`/v1/stores/${storeId}/shipping/zones/${zoneId}`, {
      method: 'DELETE',
    }),

  // Returns / RMA
  listReturns: (storeId: string) =>
    fetchJson<{
      returns: Array<{
        id: string;
        orderId: string;
        orderNumber: string;
        customerEmail: string;
        reason: string;
        status: string;
        resolutionNote: string | null;
        refundAmountMinor: number | null;
        createdAt: string;
      }>;
    }>(`/v1/stores/${storeId}/returns`),
  updateReturn: (
    storeId: string,
    returnId: string,
    payload: {
      status: 'APPROVED' | 'REJECTED' | 'REFUNDED';
      resolutionNote?: string;
      refundAmountMinor?: number;
    },
  ) =>
    fetchJson<{ returnRequest: unknown }>(`/v1/stores/${storeId}/returns/${returnId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  // Product Reviews Moderation
  listReviews: (storeId: string) =>
    fetchJson<{
      reviews: Array<{
        id: string;
        productId: string;
        buyerName: string;
        buyerEmail: string;
        rating: number;
        title: string;
        body: string;
        status: string;
        verifiedPurchase: boolean;
        createdAt: string;
      }>;
    }>(`/v1/stores/${storeId}/reviews`),
  updateReview: (storeId: string, reviewId: string, status: 'APPROVED' | 'REJECTED') =>
    fetchJson<{ review: unknown }>(`/v1/stores/${storeId}/reviews/${reviewId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  // Notification Channels (WhatsApp Cloud API / Custom Webhook)
  listNotificationChannels: (storeId: string) =>
    fetchJson<{
      channels: Array<{
        id: string;
        channel: 'whatsapp_cloud' | 'custom_webhook';
        enabled: boolean;
        eventsJson: string[];
        accountLabel: string;
        updatedAt: string;
      }>;
    }>(`/v1/stores/${storeId}/notifications/channels`),
  saveNotificationChannel: (
    storeId: string,
    payload: {
      channel: 'whatsapp_cloud' | 'custom_webhook';
      enabled: boolean;
      events: Array<'order.confirmed' | 'order.shipped' | 'checkout.abandoned'>;
      config: Record<string, string>;
    },
  ) =>
    fetchJson<{ channel: unknown }>(`/v1/stores/${storeId}/notifications/channels`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  deleteNotificationChannel: (storeId: string, channel: 'whatsapp_cloud' | 'custom_webhook') =>
    fetchJson<{ uninstalled: boolean }>(`/v1/stores/${storeId}/notifications/channels/${channel}`, {
      method: 'DELETE',
    }),
};

export function formatAdminMoney(minor: number, currency = 'INR'): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: minor % 100 === 0 ? 0 : 2,
  }).format(minor / 100);
}
