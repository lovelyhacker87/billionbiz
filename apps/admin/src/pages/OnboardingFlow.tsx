import type { PlanCode } from '@billionbiz/contracts';
import { Button, cn } from '@billionbiz/ui';
import { Link } from '@tanstack/react-router';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  Store,
  XCircle,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { AuthSplitShell } from '../components/auth/AuthSplitShell';
import {
  type V1Plan,
  type V1ProvisionStep,
  detectLocaleDefaults,
  slugify,
  v1Api,
} from '../lib/api';
import { authClient } from '../lib/authClient';

type FlowStep =
  | 'EMAIL'
  | 'LOGIN_PASSWORD'
  | 'CREATE_PASSWORD'
  | 'STORE_SETUP'
  | 'PLAN_BILLING'
  | 'PROVISIONING';

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  return new Promise((resolve) => {
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatMinor(minor: number, currency: string): string {
  if (minor === 0) return currency === 'INR' ? '₹0' : '$0';
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

interface OnboardingFlowProps {
  mode: 'login' | 'register';
  onComplete: (store: {
    id?: string;
    name: string;
    slug: string;
    domain: string;
    planCode: PlanCode;
  }) => void;
}

export function OnboardingFlow({ mode, onComplete }: OnboardingFlowProps) {
  const defaults = detectLocaleDefaults();
  const [step, setStep] = useState<FlowStep>('EMAIL');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [accountHasPassword, setAccountHasPassword] = useState(true);
  const [accountHasGoogle, setAccountHasGoogle] = useState(false);
  const [inlineEmailNotice, setInlineEmailNotice] = useState<{
    kind: 'not_found' | 'already_exists';
    message: string;
  } | null>(null);

  const [rootDomain, setRootDomain] = useState(
    (import.meta.env.VITE_STOREFRONT_DOMAIN as string | undefined) || 'billionbiz.app',
  );
  const [googleEnabled, setGoogleEnabled] = useState(true);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);

  // Store Setup (Phase 3 of register — Store Name + auto-filled subdomain ONLY)
  const [storeName, setStoreName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [slugSuggestions, setSlugSuggestions] = useState<string[]>([]);

  // Auto-detected defaults sent silently (not cluttering Phase 3 UI)
  const [country] = useState(defaults.country);
  const [currency] = useState(defaults.currency);
  const [templateId] = useState<'minimal' | 'boutique' | 'catalog'>('minimal');

  // Plan & Billing (Phase 4 of register — with Skip / Continue Free)
  const [plans, setPlans] = useState<V1Plan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');

  // Provisioning checklist
  const [provSteps, setProvSteps] = useState<V1ProvisionStep[]>([
    { key: 'workspace', label: 'Creating your account & isolated workspace', status: 'pending' },
    { key: 'store_project', label: 'Reserving your store subdomain', status: 'pending' },
    {
      key: 'starter_catalog',
      label: 'Preparing your starter storefront project',
      status: 'pending',
    },
  ]);
  const [provStatus, setProvStatus] = useState<'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED'>(
    'QUEUED',
  );
  const [liveStoreUrl, setLiveStoreUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [checkingSession, setCheckingSession] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname === '/onboarding' : false,
  );
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);
  const idemKeyRef = useRef<string>('');
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const isSubmitting = busy || googleBusy;

  // Reset stuck redirect spinners when returning via browser Back (bfcache) or tab refocus
  useEffect(() => {
    const resetTransientBusy = () => {
      setGoogleBusy(false);
      setBusy(false);
    };
    const handlePageShow = (event: PageTransitionEvent) => {
      if (event.persisted) resetTransientBusy();
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setGoogleBusy(false);
      }
    };
    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  useEffect(() => {
    emailRef.current?.focus();
    const params = new URLSearchParams(window.location.search);
    const qEmail = params.get('email')?.trim();
    if (qEmail) setEmail(qEmail);

    const oauthErr = params.get('error');
    if (oauthErr) {
      const friendlyMessages: Record<string, string> = {
        access_denied: 'Google sign-in was cancelled. You can try again or continue with email.',
        oauth_code_verification_failed: 'Could not verify Google sign-in. Please try again.',
        unable_to_create_user:
          'We could not complete your Google sign-in. Please try again or use email.',
      };
      setError(
        friendlyMessages[oauthErr] ??
          params.get('error_description') ??
          'Sign-in could not be completed. Please try again.',
      );
      params.delete('error');
      params.delete('error_description');
      const nextSearch = params.toString();
      window.history.replaceState(
        {},
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`,
      );
    }

    v1Api
      .getConfig()
      .then((cfg) => {
        setRootDomain(cfg.rootDomain);
        setGoogleEnabled(cfg.googleEnabled);
        setRazorpayConfigured(cfg.razorpayConfigured);
      })
      .catch(() => {});

    v1Api
      .getPlans()
      .then((res) => {
        setPlans(res.plans);
        setRazorpayConfigured(res.razorpayConfigured);
        if (res.plans[0]) setSelectedPlanId(res.plans[0].id);
      })
      .catch(() => {});
  }, []);

  // Resume existing authenticated session automatically (runs once on mount).
  // Works identically for BOTH /login and /register Google OAuth callbacks:
  //   - Existing account WITH an active store -> log directly into Admin Dashboard.
  //   - New Google account (even with me.onboarding === null) OR incomplete onboarding
  //     -> seamlessly open STORE_SETUP (or PLAN_BILLING if already saved).
  useEffect(() => {
    let active = true;
    v1Api
      .getMe()
      .then((me) => {
        if (!active) return;
        const activeStore = me.stores.find((s) => s.status === 'ACTIVE');
        if (activeStore) {
          onCompleteRef.current({
            id: activeStore.id,
            name: activeStore.name,
            slug: activeStore.slug,
            domain: activeStore.subdomainUrl,
            planCode: 'STARTER',
          });
          return;
        }
        setEmail(me.user.email);
        setSignedInEmail(me.user.email);
        if (me.onboarding?.pendingStoreName) setStoreName(me.onboarding.pendingStoreName);
        if (me.onboarding?.pendingStoreSlug) setSlug(me.onboarding.pendingStoreSlug);
        if (me.onboarding?.currentStep === 'PLAN_BILLING') setStep('PLAN_BILLING');
        else setStep('STORE_SETUP');
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingSession(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Live debounced subdomain availability check
  useEffect(() => {
    const clean = slugify(slug);
    if (clean.length < 3) {
      setSlugStatus('idle');
      setSlugSuggestions([]);
      return;
    }
    setSlugStatus('checking');
    const timer = setTimeout(() => {
      v1Api
        .checkSlug(clean)
        .then((res) => {
          setSlugStatus(res.available ? 'available' : 'taken');
          setSlugSuggestions(res.suggestions ?? []);
        })
        .catch(() => setSlugStatus('idle'));
    }, 280);
    return () => clearTimeout(timer);
  }, [slug]);

  // Phase 1: Check email existence on the SAME page before transitioning (NO OTP!)
  const handleEmailCheck = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    setError(null);
    setInlineEmailNotice(null);

    try {
      const res = await v1Api.identify(cleanEmail, false);
      setEmail(cleanEmail);
      setAccountHasPassword(res.hasPassword);
      setAccountHasGoogle(res.hasGoogle);

      if (mode === 'login') {
        if (!res.exists) {
          setInlineEmailNotice({
            kind: 'not_found',
            message:
              'We could not find an account with this email. Please double-check your email, or register if you are new.',
          });
          return;
        }
        setPassword('');
        setStep('LOGIN_PASSWORD');
      } else {
        if (res.exists) {
          setInlineEmailNotice({
            kind: 'already_exists',
            message:
              'An account with this email already exists. Please double-check your email, or sign in instead.',
          });
          return;
        }
        setPassword('');
        setStep('CREATE_PASSWORD');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to check email right now.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await v1Api.loginPassword(email, password);
      const active = res.stores.find((s) => s.status === 'ACTIVE');
      if (active) {
        onComplete({
          id: active.id,
          name: active.name,
          slug: active.slug,
          domain: `${active.slug}.${rootDomain}`,
          planCode: 'STARTER',
        });
      } else {
        setStep('STORE_SETUP');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await v1Api.registerPassword(email, password);
      setSignedInEmail(email);
      setPassword('');
      setStep('STORE_SETUP');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create account.');
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    setBusy(true);
    setError(null);
    try {
      await v1Api.logout();
    } catch {
      // Clear client UI even if session already expired
    } finally {
      setSignedInEmail(null);
      setStoreName('');
      setSlug('');
      setSlugEdited(false);
      setPassword('');
      setStep('EMAIL');
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    if (!googleEnabled) {
      setError('Google sign-in is currently unavailable. Please continue with email.');
      return;
    }
    setGoogleBusy(true);
    setError(null);
    try {
      const origin = window.location.origin;
      const result = await authClient.signIn.social({
        provider: 'google',
        callbackURL: `${origin}/`,
        newUserCallbackURL: `${origin}/onboarding`,
        errorCallbackURL: `${origin}/${mode}`,
      });
      if (result?.error) {
        setError(result.error.message || 'Google sign-in unavailable. Please try again.');
        setGoogleBusy(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in unavailable.');
      setGoogleBusy(false);
    }
  };

  const handleStoreSetup = async (e: FormEvent) => {
    e.preventDefault();
    const cleanSlug = slugify(slug);
    if (storeName.trim().length < 2) {
      setError('Please enter your store name.');
      return;
    }
    if (cleanSlug.length < 3 || slugStatus === 'taken') {
      setError('Choose an available store subdomain.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await v1Api.saveOnboardingState({
        storeName: storeName.trim(),
        storeSlug: cleanSlug,
        country,
        currency,
        templateId,
        currentStep: 'PLAN_BILLING',
      });
      setSlug(cleanSlug);
      setStep('PLAN_BILLING');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save store details.');
    } finally {
      setBusy(false);
    }
  };

  const startProvisioningAndPoll = useCallback(
    async (subscriptionId?: string) => {
      setStep('PROVISIONING');
      setProvStatus('QUEUED');
      if (!idemKeyRef.current) {
        idemKeyRef.current = `prov_${crypto.randomUUID()}`;
      }

      const selectedPlan = plans.find((p) => p.id === selectedPlanId);
      const { jobId } = await v1Api.provisionStore(
        {
          storeName: storeName.trim(),
          slug: slugify(slug),
          country,
          currency,
          templateId,
          ...(subscriptionId ? { subscriptionId } : {}),
        },
        idemKeyRef.current,
      );

      let attempts = 0;
      const poll = async (): Promise<void> => {
        attempts += 1;
        const status = await v1Api.getProvisionStatus(jobId);
        setProvSteps(status.steps);
        setProvStatus(status.status);
        if (status.storeUrl) setLiveStoreUrl(status.storeUrl);

        if (status.status === 'COMPLETED') {
          setTimeout(() => {
            onComplete({
              id: status.tenantId,
              name: status.storeName ?? storeName.trim(),
              slug: status.storeSlug ?? slugify(slug),
              domain: status.storeUrl ?? `${slugify(slug)}.${rootDomain}`,
              planCode: (selectedPlan?.slug.toUpperCase() as PlanCode) || 'STARTER',
            });
          }, 1200);
          return;
        }
        if (status.status === 'FAILED') {
          setError(status.errorMessage || 'Store provisioning failed. Please retry.');
          return;
        }
        if (attempts < 60) {
          setTimeout(() => {
            void poll().catch((err) => {
              setError(err instanceof Error ? err.message : 'Status check failed.');
            });
          }, 600);
        }
      };

      await poll();
    },
    [country, currency, onComplete, plans, rootDomain, selectedPlanId, slug, storeName, templateId],
  );

  const handleSkipOrFree = async () => {
    setBusy(true);
    setError(null);
    try {
      await startProvisioningAndPoll(undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch store.');
      setBusy(false);
    }
  };

  const handlePlanCheckout = async () => {
    if (!selectedPlanId) {
      setError('Please select a plan, or click Skip / Continue Free.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const checkout = await v1Api.checkoutPlan({
        planId: selectedPlanId,
        billingCycle,
      });

      if (checkout.mode === 'bypass_unconfigured' || checkout.status === 'PAID_DIRECT') {
        await startProvisioningAndPoll(checkout.subscriptionId);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay || !checkout.razorpay) {
        throw new Error('Could not load Razorpay checkout. You can also continue free.');
      }

      const rzp = new window.Razorpay({
        key: checkout.razorpay.keyId,
        amount: checkout.razorpay.amountMinor,
        currency: checkout.razorpay.currency,
        name: checkout.razorpay.name,
        description: checkout.razorpay.description,
        order_id: checkout.razorpay.orderId,
        prefill: { email },
        theme: { color: '#03313A' },
        handler: async (resp: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await v1Api.verifyBilling({
              subscriptionId: checkout.subscriptionId,
              razorpayOrderId: resp.razorpay_order_id,
              razorpayPaymentId: resp.razorpay_payment_id,
              razorpaySignature: resp.razorpay_signature,
            });
            await startProvisioningAndPoll(checkout.subscriptionId);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Payment verification failed.');
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
      setBusy(false);
    }
  };

  const totalSteps = mode === 'login' ? 2 : 4;
  const stepMeta: Record<FlowStep, { label: string; idx: number }> = {
    EMAIL: { label: mode === 'login' ? 'Sign in' : 'Email', idx: 1 },
    LOGIN_PASSWORD: { label: 'Password', idx: 2 },
    CREATE_PASSWORD: { label: 'Create password', idx: 2 },
    STORE_SETUP: { label: 'Store name', idx: 3 },
    PLAN_BILLING: { label: 'Choose plan', idx: 4 },
    PROVISIONING: { label: 'Launching store', idx: 4 },
  };

  return (
    <AuthSplitShell
      stepLabel={stepMeta[step].label}
      stepIndex={stepMeta[step].idx}
      totalSteps={totalSteps}
    >
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Checking post-OAuth session before rendering step 1 */}
      {checkingSession && (
        <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--bb-primary)]" />
          <p className="text-[14px] font-medium text-[var(--bb-text-secondary)]">
            Finishing sign-in…
          </p>
        </div>
      )}

      {/* PHASE 1: Email Input + Same-Page Existence Check (+ Google OAuth) */}
      {!checkingSession && step === 'EMAIL' && (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-[32px] leading-[1.15] text-[var(--bb-text-primary)]">
              {mode === 'login' ? 'Welcome back' : 'Create your BillionBiz account'}
            </h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              {mode === 'login'
                ? 'Enter your email address to sign in to your store.'
                : 'Start with your email or Google account — no OTP required.'}
            </p>
          </div>

          <form onSubmit={handleEmailCheck} className="space-y-4">
            <div className="space-y-2">
              <label
                htmlFor="auth-email"
                className="text-[13px] font-medium text-[var(--bb-text-primary)]"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bb-text-tertiary)]" />
                <input
                  id="auth-email"
                  ref={emailRef}
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (inlineEmailNotice) setInlineEmailNotice(null);
                    if (error) setError(null);
                  }}
                  placeholder="you@yourbrand.com"
                  className={cn(
                    'h-11 w-full rounded-[10px] border bg-white pl-9 pr-3 text-[14px] text-[var(--bb-text-primary)] focus:outline-none focus:ring-2',
                    inlineEmailNotice
                      ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                      : 'border-[var(--bb-border-default)] focus:border-[var(--bb-primary-muted)] focus:ring-[var(--bb-primary-muted)]/15',
                  )}
                />
              </div>

              {/* Inline same-page account existence message with action button on right side */}
              {inlineEmailNotice && (
                <div className="flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5">
                  <p className="text-[12.5px] leading-snug text-red-800">
                    {inlineEmailNotice.message}
                  </p>
                  {inlineEmailNotice.kind === 'not_found' ? (
                    <Link
                      to="/register"
                      search={{ email: email.trim().toLowerCase() } as never}
                      className="shrink-0 rounded-[8px] bg-[var(--bb-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--bb-primary-deep)]"
                    >
                      Register
                    </Link>
                  ) : (
                    <Link
                      to="/login"
                      search={{ email: email.trim().toLowerCase() } as never}
                      className="shrink-0 rounded-[8px] bg-[var(--bb-primary)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--bb-primary-deep)]"
                    >
                      Sign in
                    </Link>
                  )}
                </div>
              )}
            </div>

            <Button type="submit" disabled={isSubmitting} className="h-11 w-full font-semibold">
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Checking email…
                </>
              ) : (
                <>
                  Continue <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-1 border-t border-[var(--bb-border-default)]" />
            <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--bb-text-tertiary)]">
              or
            </span>
            <div className="flex-1 border-t border-[var(--bb-border-default)]" />
          </div>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={handleGoogleSignIn}
            className="flex h-11 w-full items-center justify-center gap-2.5 rounded-[10px] border border-[var(--bb-border-strong)] bg-white px-4 text-[14px] font-semibold text-[var(--bb-text-primary)] transition-colors hover:bg-[var(--bb-surface-muted)] cursor-pointer disabled:cursor-not-allowed disabled:opacity-65"
          >
            {googleBusy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin text-[var(--bb-primary)]" />
                Redirecting to Google…
              </>
            ) : (
              <>
                <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
                  />
                  <path
                    fill="#34A853"
                    d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
                  />
                </svg>
                Continue with Google
              </>
            )}
          </button>

          <p className="text-center text-[13px] text-[var(--bb-text-secondary)]">
            {mode === 'login' ? (
              <>
                New to BillionBiz?{' '}
                <Link
                  to="/register"
                  className="font-semibold text-[var(--bb-primary)] hover:underline"
                >
                  Create an account
                </Link>
              </>
            ) : (
              <>
                Already have an account?{' '}
                <Link
                  to="/login"
                  className="font-semibold text-[var(--bb-primary)] hover:underline"
                >
                  Sign in
                </Link>
              </>
            )}
          </p>
        </div>
      )}

      {/* /login PHASE 2: Enter Password */}
      {step === 'LOGIN_PASSWORD' && (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-[30px] leading-[1.2]">Enter your password</h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              Signing in as <strong className="text-[var(--bb-text-primary)]">{email}</strong>
            </p>
          </div>

          {!accountHasPassword && accountHasGoogle ? (
            <div className="space-y-4">
              <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
                This account was created with Google Sign-In and does not have a password set yet.
              </div>
              <Button
                type="button"
                disabled={googleBusy}
                onClick={handleGoogleSignIn}
                className="h-11 w-full"
              >
                {googleBusy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Redirecting to Google…
                  </>
                ) : (
                  'Continue with Google'
                )}
              </Button>
            </div>
          ) : (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bb-text-tertiary)]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] bg-white pl-9 pr-10 text-[14px] focus:border-[var(--bb-primary-muted)] focus:outline-none"
                />
                <button
                  type="button"
                  aria-label="Toggle password visibility"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--bb-text-tertiary)]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <Button type="submit" disabled={busy} className="h-11 w-full">
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
              </Button>
            </form>
          )}

          <button
            type="button"
            onClick={() => {
              setStep('EMAIL');
              setPassword('');
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--bb-text-secondary)] hover:text-[var(--bb-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Change email
          </button>
        </div>
      )}

      {/* /register PHASE 2: Create Password (NO OTP) */}
      {step === 'CREATE_PASSWORD' && (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-[30px] leading-[1.2]">Create a password</h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              Securing <strong className="text-[var(--bb-text-primary)]">{email}</strong>
            </p>
          </div>

          <form onSubmit={handleRegisterPassword} className="space-y-4">
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bb-text-tertiary)]" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 8 characters"
                className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] bg-white pl-9 pr-10 text-[14px] focus:border-[var(--bb-primary-muted)] focus:outline-none"
              />
              <button
                type="button"
                aria-label="Toggle password visibility"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--bb-text-tertiary)]"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <Button type="submit" disabled={busy || password.length < 8} className="h-11 w-full">
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Continue <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => {
              setStep('EMAIL');
              setPassword('');
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--bb-text-secondary)] hover:text-[var(--bb-text-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Change email
          </button>
        </div>
      )}

      {/* /register PHASE 3: Store Name + Automated Subdomain ONLY */}
      {!checkingSession && step === 'STORE_SETUP' && (
        <div className="space-y-6">
          {signedInEmail && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] px-3.5 py-2 text-[12.5px]">
              <span className="truncate text-[var(--bb-text-secondary)]">
                Signed in as{' '}
                <strong className="font-semibold text-[var(--bb-text-primary)]">
                  {signedInEmail}
                </strong>
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={handleSwitchAccount}
                className="shrink-0 font-semibold text-[var(--bb-primary)] hover:underline cursor-pointer disabled:opacity-60"
              >
                Switch account
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <h1 className="font-display text-[30px] leading-[1.2]">Name your store</h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              Your storefront link is generated automatically — you can connect a custom domain
              anytime.
            </p>
          </div>

          <form onSubmit={handleStoreSetup} className="space-y-5">
            <div className="space-y-1.5">
              <label htmlFor="store-name" className="text-[13px] font-medium">
                Store name
              </label>
              <div className="relative">
                <Store className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bb-text-tertiary)]" />
                <input
                  id="store-name"
                  type="text"
                  required
                  value={storeName}
                  onChange={(e) => {
                    setStoreName(e.target.value);
                    if (!slugEdited) setSlug(slugify(e.target.value));
                  }}
                  placeholder="Urban Loom Studio"
                  className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] bg-white pl-9 pr-3 text-[14px] focus:border-[var(--bb-primary-muted)] focus:outline-none"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="store-slug" className="text-[13px] font-medium">
                Store subdomain
              </label>
              <div className="flex items-center overflow-hidden rounded-[10px] border border-[var(--bb-border-default)] bg-white">
                <input
                  id="store-slug"
                  type="text"
                  required
                  value={slug}
                  onChange={(e) => {
                    setSlugEdited(true);
                    setSlug(slugify(e.target.value));
                  }}
                  placeholder="urban-loom-studio"
                  className="h-11 flex-1 px-3 font-mono text-[13px] focus:outline-none"
                />
                <span className="border-l border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] px-3 py-3 text-[12px] text-[var(--bb-text-secondary)]">
                  .{rootDomain}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-[12px]">
                {slugStatus === 'checking' && (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--bb-text-tertiary)]" />
                    <span className="text-[var(--bb-text-tertiary)]">Checking availability…</span>
                  </>
                )}
                {slugStatus === 'available' && (
                  <>
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                    <span className="text-emerald-700">Available!</span>
                  </>
                )}
                {slugStatus === 'taken' && (
                  <>
                    <XCircle className="h-3.5 w-3.5 text-red-600" />
                    <span className="text-red-700">
                      Taken.{' '}
                      {slugSuggestions.slice(0, 2).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => {
                            setSlugEdited(true);
                            setSlug(s);
                          }}
                          className="ml-1 underline"
                        >
                          {s}
                        </button>
                      ))}
                    </span>
                  </>
                )}
              </div>
            </div>

            <Button type="submit" disabled={busy || slugStatus === 'taken'} className="h-11 w-full">
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Continue <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>
        </div>
      )}

      {/* /register PHASE 4: Plan / Payment Screen + Skip / Continue Free */}
      {step === 'PLAN_BILLING' && (
        <div className="space-y-5">
          <div className="space-y-1.5">
            <h1 className="font-display text-[30px] leading-[1.2]">Choose a plan</h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              Pick a BillionBiz plan now, or skip and start free for 14 days — no card required.
            </p>
          </div>

          <div className="flex items-center justify-between">
            <div className="inline-flex rounded-[10px] border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] p-1 text-xs font-semibold">
              {(['MONTHLY', 'YEARLY'] as const).map((cycle) => (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => setBillingCycle(cycle)}
                  className={cn(
                    'rounded-[7px] px-3 py-1.5 transition-colors cursor-pointer',
                    billingCycle === cycle
                      ? 'bg-[var(--bb-primary)] text-white'
                      : 'text-[var(--bb-text-secondary)]',
                  )}
                >
                  {cycle === 'MONTHLY' ? 'Monthly' : 'Yearly (Save 20%)'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {plans.map((p) => {
              const selected = p.id === selectedPlanId;
              const price = billingCycle === 'MONTHLY' ? p.priceMonthlyMinor : p.priceYearlyMinor;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPlanId(p.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-xl border p-4 text-left transition-all cursor-pointer',
                    selected
                      ? 'border-[var(--bb-primary)] bg-[var(--bb-primary-soft)]/50 ring-1 ring-[var(--bb-primary)]'
                      : 'border-[var(--bb-border-default)] bg-white hover:border-[var(--bb-border-strong)]',
                  )}
                >
                  <div>
                    <div className="flex items-center gap-2 text-[15px] font-semibold">
                      <span>{p.name}</span>
                      {selected && <Check className="h-4 w-4 text-[var(--bb-primary)]" />}
                    </div>
                    <p className="mt-0.5 text-xs text-[var(--bb-text-secondary)]">
                      {p.description}
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-[16px] font-bold">{formatMinor(price, p.currency)}</div>
                    <div className="text-[11px] text-[var(--bb-text-tertiary)]">
                      /{billingCycle === 'MONTHLY' ? 'mo' : 'yr'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5 pt-1">
            {plans.length > 0 && (
              <Button
                type="button"
                disabled={busy || !selectedPlanId}
                onClick={handlePlanCheckout}
                className="h-11 w-full font-semibold"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : razorpayConfigured ? (
                  <>
                    Pay &amp; Launch Store <ArrowRight className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Continue &amp; Launch Store <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </Button>
            )}

            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={handleSkipOrFree}
              className="h-11 w-full font-semibold"
            >
              <Sparkles className="h-4 w-4" /> Skip &amp; Continue Free (14-day trial)
            </Button>
          </div>
        </div>
      )}

      {/* PROVISIONING CHECKLIST */}
      {step === 'PROVISIONING' && (
        <div className="space-y-6 py-4">
          <div className="space-y-1.5 text-center">
            <h1 className="font-display text-[30px] leading-[1.2]">
              {provStatus === 'COMPLETED' ? 'Your store is live!' : 'Building your store…'}
            </h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              Provisioning isolated storefront project for <strong>{storeName}</strong>
            </p>
          </div>

          <ul className="space-y-3 rounded-2xl border border-[var(--bb-border-default)] bg-white p-5">
            {provSteps.map((s) => (
              <li key={s.key} className="flex items-center gap-3 text-[14px]">
                {s.status === 'done' ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                ) : s.status === 'failed' ? (
                  <XCircle className="h-5 w-5 shrink-0 text-red-600" />
                ) : s.status === 'running' ? (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[var(--bb-primary)]" />
                ) : (
                  <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[var(--bb-border-default)]" />
                )}
                <span className={s.status === 'done' ? 'font-medium text-emerald-900' : ''}>
                  {s.label}
                </span>
              </li>
            ))}
          </ul>

          {liveStoreUrl && (
            <div className="text-center">
              <a
                href={liveStoreUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--bb-primary)] hover:underline"
              >
                {liveStoreUrl} <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          )}
        </div>
      )}
    </AuthSplitShell>
  );
}
