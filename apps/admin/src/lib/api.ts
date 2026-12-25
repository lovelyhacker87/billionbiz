import type {
  BillingCurrency,
  BillingCycle,
  OnboardingStateDTO,
  PlanCatalogItem,
  PlanCode,
} from '@billionbiz/contracts';
import { API_BASE_URL } from './authClient';

export interface AuthConfig {
  googleEnabled: boolean;
  platformRazorpayConfigured: boolean;
  platformRootDomain: string;
}

export interface CheckEmailResponse {
  exists: boolean;
  hasPassword: boolean;
  authProvider: 'email' | 'google';
}

export interface CheckSlugResponse {
  available: boolean;
  slug: string;
  domain?: string;
  reason?: string | null;
}

async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { message?: string }).message || `Request failed (${res.status})`);
  }
  return data as T;
}

export const api = {
  getAuthConfig: () => apiFetch<AuthConfig>('/api/v1/auth/config'),
  checkEmail: (email: string) =>
    apiFetch<CheckEmailResponse>('/api/v1/auth/check-email', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  checkSlug: (slug: string) =>
    apiFetch<CheckSlugResponse>(`/api/v1/auth/check-slug?slug=${encodeURIComponent(slug)}`),
  getOnboardingState: () => apiFetch<OnboardingStateDTO>('/api/v1/onboarding/state'),
  saveBackupPassword: (payload: { skip?: boolean; password?: string }) =>
    apiFetch<OnboardingStateDTO>('/api/v1/onboarding/backup-password', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  saveStoreSetup: (payload: {
    storeName: string;
    slug: string;
    country: string;
    currency: string;
    templateId: string;
  }) =>
    apiFetch<OnboardingStateDTO>('/api/v1/onboarding/store-setup', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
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
  verifySaasPayment: (payload: {
    subscriptionId: string;
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) =>
    apiFetch<OnboardingStateDTO>('/api/v1/billing/verify-payment', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  startProvisioning: () =>
    apiFetch<OnboardingStateDTO>('/api/v1/onboarding/provision', { method: 'POST' }),
  getProvisioningStatus: () => apiFetch<OnboardingStateDTO>('/api/v1/onboarding/provision/status'),
};

export function detectLocaleDefaults(): { country: string; currency: 'INR' | 'USD' } {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    const lang = navigator.language || '';
    if (tz.includes('Calcutta') || tz.includes('Kolkata') || lang.endsWith('-IN')) {
      return { country: 'IN', currency: 'INR' };
    }
  } catch {
    // Fallback to India defaults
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
    id: 'atelier-minimal',
    name: 'Atelier Minimal',
    category: 'Fashion',
    swatch: 'from-slate-900 to-slate-600',
  },
  {
    id: 'volt-electronics',
    name: 'Volt Electronics',
    category: 'Tech',
    swatch: 'from-indigo-600 to-slate-800',
  },
  {
    id: 'botanica-skin',
    name: 'Botanica Skin',
    category: 'Beauty',
    swatch: 'from-emerald-700 to-teal-500',
  },
  {
    id: 'roast-co',
    name: 'Roast & Co.',
    category: 'D2C Food',
    swatch: 'from-amber-800 to-stone-600',
  },
] as const;

export const LOCAL_ONBOARDING_KEY = 'bbiz_onboarding_draft_v1';
