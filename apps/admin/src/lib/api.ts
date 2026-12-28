import type {
  BillingCurrency,
  BillingCycle,
  OnboardingStateDTO,
  PlanCatalogItem,
  PlanCode,
} from '@billionbiz/contracts';
import { API_BASE_URL } from './authClient';

export interface V1Plan {
  id: string;
  slug: string;
  name: string;
  description: string;
  priceMonthlyMinor: number;
  priceYearlyMinor: number;
  currency: string;
  limitsJson: {
    maxProducts: number;
    maxStaff: number;
    customDomain: boolean;
    staticExport: boolean;
  };
}

export interface V1ProvisionStep {
  key: string;
  label: string;
  status: 'pending' | 'running' | 'done' | 'failed';
}

export interface V1ProvisionStatus {
  jobId: string;
  tenantId: string;
  status: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  steps: V1ProvisionStep[];
  errorMessage: string | null;
  storeSlug: string | null;
  storeName: string | null;
  storeUrl: string | null;
  adminUrl: string;
  editorUrl: string;
}

export interface V1MeResponse {
  user: { id: string; email: string; name: string; emailVerified: boolean };
  hasPassword?: boolean;
  onboarding: {
    currentStep: string;
    pendingStoreName: string | null;
    pendingStoreSlug: string | null;
    pendingCountry: string;
    pendingCurrency: string;
    pendingTemplateId: string;
    selectedSubscriptionId: string | null;
  } | null;
  stores: Array<{
    id: string;
    slug: string;
    name: string;
    status: string;
    currency: string;
    country: string;
    subdomainUrl: string;
  }>;
  rootDomain: string;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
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
    const errBody = data as { message?: string; error?: string };
    throw new Error(errBody.message || errBody.error || `Request failed (${res.status})`);
  }
  return data as T;
}

/** Canonical blueprint v1 API (PostgreSQL 17 + RLS + dual Valkey + BullMQ) */
export const v1Api = {
  getConfig: () =>
    apiFetch<{
      rootDomain: string;
      googleEnabled: boolean;
      razorpayConfigured: boolean;
      storefrontDevPort: number;
    }>('/v1/onboarding/config'),

  identify: (email: string, autoSendOtp = true) =>
    apiFetch<{
      email: string;
      exists: boolean;
      flow: 'login_password' | 'login_otp' | 'signup_otp';
      hasPassword: boolean;
      hasGoogle: boolean;
      googleEnabled: boolean;
      otpDispatched: boolean;
    }>('/v1/auth/identify', {
      method: 'POST',
      body: JSON.stringify({ email, autoSendOtp }),
    }),

  sendOtp: (email: string) =>
    apiFetch<{ sent: boolean; email: string; resendAfterSeconds: number }>('/v1/auth/otp/send', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),

  verifyOtp: (email: string, code: string) =>
    apiFetch<{
      verified: boolean;
      isNewUser: boolean;
      user: { id: string; email: string; name: string; emailVerified: boolean };
      nextStep: string;
      stores: Array<{ id: string; slug: string; name: string; status: string }>;
    }>('/v1/auth/otp/verify', {
      method: 'POST',
      body: JSON.stringify({ email, code }),
    }),

  loginPassword: (email: string, password: string) =>
    apiFetch<{
      user: { id: string; email: string; name: string; emailVerified: boolean };
      stores: Array<{ id: string; slug: string; name: string; status: string }>;
    }>('/v1/auth/login/password', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  registerPassword: (email: string, password: string, firstName?: string, lastName?: string) =>
    apiFetch<{
      user: { id: string; email: string; name: string; emailVerified: boolean };
      nextStep: string;
    }>('/v1/auth/register/password', {
      method: 'POST',
      body: JSON.stringify({ email, password, firstName, lastName }),
    }),

  saveOptionalPassword: (payload: {
    skip: boolean;
    password?: string;
    firstName?: string;
    lastName?: string;
  }) =>
    apiFetch<{ ok: boolean; skipped: boolean; nextStep: string }>('/v1/auth/password/optional', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  requestPasswordResetOtp: (email: string) =>
    apiFetch<{ sent: boolean; email: string; expiresAt: string; resendAfterSeconds: number }>(
      '/v1/auth/password/forgot',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      },
    ),

  resetPassword: (password: string, confirmPassword: string) =>
    apiFetch<{
      ok: boolean;
      stores: Array<{ id: string; slug: string; name: string; status: string }>;
    }>('/v1/auth/password/reset', {
      method: 'POST',
      body: JSON.stringify({ password, confirmPassword }),
    }),

  getMe: () => apiFetch<V1MeResponse>('/v1/auth/me'),

  getMeOptional: async (): Promise<V1MeResponse | null> => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(`${API_BASE_URL}/v1/auth/me?optional=1`, {
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
      });
      if (!res.ok) return null;
      const data = (await res.json().catch(() => null)) as
        | (V1MeResponse & { authenticated?: boolean })
        | null;
      if (!data || data.authenticated === false || !data.user) return null;
      return data;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  },

  logout: () =>
    apiFetch<{ ok: boolean }>('/v1/auth/logout', {
      method: 'POST',
      body: '{}',
    }),

  checkSlug: (slug: string) =>
    apiFetch<{
      available: boolean;
      normalizedSlug: string;
      reason?: string;
      suggestions: string[];
    }>(`/v1/onboarding/slug-check?slug=${encodeURIComponent(slug)}`),

  saveOnboardingState: (payload: {
    storeName?: string;
    storeSlug?: string;
    country?: string;
    currency?: string;
    templateId?: 'minimal' | 'boutique' | 'catalog';
    currentStep?: 'BACKUP_PASSWORD' | 'STORE_SETUP' | 'PLAN_BILLING' | 'PROVISIONING';
  }) =>
    apiFetch<{ state: unknown }>('/v1/onboarding/state', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getPlans: () => apiFetch<{ plans: V1Plan[]; razorpayConfigured: boolean }>('/v1/billing/plans'),

  checkoutPlan: (payload: {
    planId?: string;
    planSlug?: string;
    addonSlugs?: string[];
    billingCycle: 'MONTHLY' | 'YEARLY';
  }) =>
    apiFetch<{
      mode: 'bypass_unconfigured' | 'razorpay';
      status: 'PAID_DIRECT' | 'REQUIRES_PAYMENT';
      subscriptionId: string;
      totals?: {
        planMinor: number;
        addonsMinor: number;
        subtotalMinor: number;
        gstMinor: number;
        totalMinor: number;
      };
      razorpay?: {
        keyId: string;
        orderId: string;
        amountMinor: number;
        currency: string;
        name: string;
        description: string;
      };
    }>('/v1/billing/checkout', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  verifyBilling: (payload: {
    subscriptionId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) =>
    apiFetch<{ verified: boolean; status: string }>('/v1/billing/verify', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  provisionStore: (
    payload: {
      storeName?: string;
      slug?: string;
      country: string;
      currency: string;
      templateId: 'minimal' | 'boutique' | 'catalog';
      subscriptionId?: string;
    },
    idempotencyKey: string,
  ) =>
    apiFetch<{ jobId: string; tenantId: string; status: string }>('/v1/onboarding/provision', {
      method: 'POST',
      headers: { 'Idempotency-Key': idempotencyKey },
      body: JSON.stringify(payload),
    }),

  getProvisionStatus: (jobId: string) =>
    apiFetch<V1ProvisionStatus>(`/v1/onboarding/provision/${encodeURIComponent(jobId)}`),
};

// @deprecated Legacy pre-blueprint API client retained solely until Phases 3–5 refactor admin pages
export interface AuthConfig {
  googleEnabled: boolean;
  platformRazorpayConfigured: boolean;
  platformRootDomain: string;
}

export const api = {
  getAuthConfig: () => apiFetch<AuthConfig>('/api/v1/auth/config'),
  getOnboardingState: () => apiFetch<OnboardingStateDTO>('/api/v1/onboarding/state'),
  getPlans: () =>
    apiFetch<{ plans: PlanCatalogItem[]; razorpayConfigured: boolean }>('/api/v1/billing/plans'),
  selectPlan: (payload: {
    planCode: PlanCode;
    billingCycle: BillingCycle;
    currency: BillingCurrency;
  }) =>
    apiFetch<{
      subscriptionId: string;
      bypassed: boolean;
      status: 'PENDING' | 'ACTIVE' | 'BYPASSED';
      razorpayOrderId: string | null;
      razorpayKeyId: string | null;
      amountMinor: number;
      currency: string;
      state: OnboardingStateDTO;
    }>('/api/v1/billing/select-plan', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};

export function detectLocaleDefaults(): { country: string; currency: 'INR' | 'USD' } {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = navigator.language || '';
    if (tz.includes('Calcutta') || tz.includes('Kolkata') || lang.endsWith('-IN')) {
      return { country: 'IN', currency: 'INR' };
    }
  } catch {
    // Fallback
  }
  return { country: 'IN', currency: 'INR' };
}

export function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export const STARTER_TEMPLATES = [
  {
    id: 'minimal' as const,
    name: 'Minimal',
    category: 'Modern D2C',
    description: 'Clean Swiss layout with crisp spacing & high-contrast typography.',
    swatch: 'from-slate-900 to-slate-600',
  },
  {
    id: 'boutique' as const,
    name: 'Boutique',
    category: 'Editorial & Fashion',
    description: 'Warm ivory canvas, Playfair serif display & terracotta accents.',
    swatch: 'from-amber-900 to-orange-700',
  },
  {
    id: 'catalog' as const,
    name: 'Catalog',
    category: 'High-SKU Retail',
    description: 'Fast grid density built for collections, search & quick add.',
    swatch: 'from-emerald-700 to-teal-500',
  },
];

export const LOCAL_ONBOARDING_KEY = 'bbiz_onboarding_draft_v2';
