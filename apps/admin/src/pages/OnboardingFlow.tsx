import type { PlanCode } from '@billionbiz/contracts';
import { Button, cn } from '@billionbiz/ui';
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
  ShieldCheck,
  Sparkles,
  Store,
  XCircle,
} from 'lucide-react';
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import { AuthSplitShell } from '../components/auth/AuthSplitShell';
import { OtpBoxInput } from '../components/auth/OtpBoxInput';
import {
  STARTER_TEMPLATES,
  type V1Plan,
  type V1ProvisionStep,
  detectLocaleDefaults,
  slugify,
  v1Api,
} from '../lib/api';
import { authClient } from '../lib/authClient';

type FlowStep =
  | 'EMAIL'
  | 'VERIFY_OTP'
  | 'PASSWORD_LOGIN'
  | 'BACKUP_PASSWORD'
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
  onComplete: (store: {
    id?: string;
    name: string;
    slug: string;
    domain: string;
    planCode: PlanCode;
  }) => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const defaults = detectLocaleDefaults();
  const [step, setStep] = useState<FlowStep>('EMAIL');
  const [email, setEmail] = useState('');
  const [isReturning, setIsReturning] = useState(false);
  const [otp, setOtp] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [rootDomain, setRootDomain] = useState(
    (import.meta.env.VITE_STOREFRONT_DOMAIN as string | undefined) || 'billionbiz.app',
  );
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);

  const [storeName, setStoreName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [slugSuggestions, setSlugSuggestions] = useState<string[]>([]);
  const [country, setCountry] = useState(defaults.country);
  const [currency, setCurrency] = useState(defaults.currency);
  const [templateId, setTemplateId] = useState<'minimal' | 'boutique' | 'catalog'>('minimal');

  const [plans, setPlans] = useState<V1Plan[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState('');
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('MONTHLY');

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
  const [error, setError] = useState<string | null>(null);

  const emailRef = useRef<HTMLInputElement>(null);
  const idemKeyRef = useRef<string>('');

  useEffect(() => {
    emailRef.current?.focus();
    const params = new URLSearchParams(window.location.search);
    const qEmail = params.get('email')?.trim();
    const qTemplate = params.get('template')?.trim().toLowerCase();
    const qPlan = params.get('plan')?.trim().toLowerCase();

    if (qEmail) setEmail(qEmail);
    if (qTemplate === 'minimal' || qTemplate === 'boutique' || qTemplate === 'catalog') {
      setTemplateId(qTemplate);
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
        const preferred = qPlan ? res.plans.find((p) => p.slug.toLowerCase() === qPlan) : null;
        if (preferred) setSelectedPlanId(preferred.id);
        else if (res.plans[0]) setSelectedPlanId(res.plans[0].id);
      })
      .catch(() => {});
  }, []);

  // Resume existing authenticated session automatically
  useEffect(() => {
    v1Api
      .getMe()
      .then((me) => {
        const active = me.stores.find((s) => s.status === 'ACTIVE');
        if (active) {
          onComplete({
            id: active.id,
            name: active.name,
            slug: active.slug,
            domain: active.subdomainUrl,
            planCode: 'STARTER',
          });
          return;
        }
        if (me.onboarding) {
          setEmail(me.user.email);
          if (me.onboarding.pendingStoreName) setStoreName(me.onboarding.pendingStoreName);
          if (me.onboarding.pendingStoreSlug) setSlug(me.onboarding.pendingStoreSlug);
          if (
            me.onboarding.pendingTemplateId === 'minimal' ||
            me.onboarding.pendingTemplateId === 'boutique' ||
            me.onboarding.pendingTemplateId === 'catalog'
          ) {
            setTemplateId(me.onboarding.pendingTemplateId);
          }
          if (me.onboarding.currentStep === 'STORE_SETUP') setStep('STORE_SETUP');
          else if (me.onboarding.currentStep === 'PLAN_BILLING') setStep('PLAN_BILLING');
          else setStep('BACKUP_PASSWORD');
        }
      })
      .catch(() => {});
  }, [onComplete]);

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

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

  const handleIdentify = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await v1Api.identify(cleanEmail, true);
      setEmail(cleanEmail);
      setIsReturning(res.exists);
      if (res.flow === 'login_password') {
        setStep('PASSWORD_LOGIN');
      } else {
        setOtp('');
        setResendTimer(30);
        setStep('VERIFY_OTP');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to continue right now.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = useCallback(
    async (code: string) => {
      setBusy(true);
      setError(null);
      try {
        const res = await v1Api.verifyOtp(email, code);
        const active = res.stores.find((s) => s.status === 'ACTIVE');
        if (active) {
          onComplete({
            name: active.name,
            slug: active.slug,
            domain: `${active.slug}.${rootDomain}`,
            planCode: 'STARTER',
          });
          return;
        }
        // Zero-friction trial-first onboarding: skip password & paywall straight to Store Setup
        setStep('STORE_SETUP');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Invalid verification code.');
      } finally {
        setBusy(false);
      }
    },
    [email, onComplete, rootDomain],
  );

  const handleResendOtp = async () => {
    if (resendTimer > 0) return;
    setBusy(true);
    setError(null);
    try {
      await v1Api.sendOtp(email);
      setResendTimer(30);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend code.');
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
          name: active.name,
          slug: active.slug,
          domain: `${active.slug}.${rootDomain}`,
          planCode: 'STARTER',
        });
      } else {
        setStep('STORE_SETUP');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: window.location.origin,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in unavailable.');
      setBusy(false);
    }
  };

  const handleBackupPassword = async (skip: boolean) => {
    if (!skip && password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await v1Api.saveOptionalPassword({ skip, password: skip ? undefined : password });
      setPassword('');
      setStep('STORE_SETUP');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save step.');
    } finally {
      setBusy(false);
    }
  };

  const handleStoreSetup = async (e: FormEvent) => {
    e.preventDefault();
    const cleanSlug = slugify(slug);
    if (storeName.trim().length < 2) {
      setError('Enter your store name.');
      return;
    }
    if (cleanSlug.length < 3 || slugStatus === 'taken') {
      setError('Pick an available store subdomain.');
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
        currentStep: 'PROVISIONING',
      });
      setSlug(cleanSlug);
      // Zero-friction 14-day Free Trial — provision immediately without upfront paywall!
      await startProvisioningAndPoll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch store.');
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

  const handlePlanCheckout = async () => {
    if (!selectedPlanId) {
      setError('Please select a plan to continue.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const checkout = await v1Api.checkoutPlan({
        planId: selectedPlanId,
        billingCycle,
      });

      // Automatic bypass when platform Razorpay credentials aren't configured
      if (checkout.mode === 'bypass_unconfigured' || checkout.status === 'PAID_DIRECT') {
        await startProvisioningAndPoll(checkout.subscriptionId);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay || !checkout.razorpay) {
        throw new Error('Could not load Razorpay checkout. Please try again.');
      }

      const rzp = new window.Razorpay({
        key: checkout.razorpay.keyId,
        amount: checkout.razorpay.amountMinor,
        currency: checkout.razorpay.currency,
        name: checkout.razorpay.name,
        description: checkout.razorpay.description,
        order_id: checkout.razorpay.orderId,
        prefill: { email },
        theme: { color: '#074653' },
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

  const stepMeta: Record<FlowStep, { label: string; idx: number }> = {
    EMAIL: { label: 'Account', idx: 1 },
    VERIFY_OTP: { label: 'Verify email', idx: 2 },
    PASSWORD_LOGIN: { label: 'Sign in', idx: 2 },
    BACKUP_PASSWORD: { label: 'Security', idx: 3 },
    STORE_SETUP: { label: 'Store setup', idx: 4 },
    PLAN_BILLING: { label: 'Choose plan', idx: 5 },
    PROVISIONING: { label: 'Launching store', idx: 6 },
  };

  return (
    <AuthSplitShell stepLabel={stepMeta[step].label} stepIndex={stepMeta[step].idx} totalSteps={6}>
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-[13px] text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* STEP 1: Email-first + Google OAuth */}
      {step === 'EMAIL' && (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-[32px] leading-[1.15] text-[var(--bb-text-primary)]">
              Create your store in minutes
            </h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              Enter your email to get started — returning merchants sign in automatically.
            </p>
          </div>

          <form onSubmit={handleIdentify} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="onboarding-email"
                className="text-[13px] font-medium text-[var(--bb-text-primary)]"
              >
                Work or personal email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bb-text-tertiary)]" />
                <input
                  id="onboarding-email"
                  ref={emailRef}
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@yourbrand.com"
                  className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] bg-white pl-9 pr-3 text-[14px] text-[var(--bb-text-primary)] focus:border-[var(--bb-primary-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--bb-primary-muted)]/15"
                />
              </div>
            </div>

            <Button type="submit" disabled={busy} className="h-11 w-full font-semibold">
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <>
                  Continue <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[var(--bb-border-subtle)]" />
            <span className="mx-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--bb-text-tertiary)]">
              OR
            </span>
            <div className="flex-grow border-t border-[var(--bb-border-subtle)]" />
          </div>

          <Button
            type="button"
            variant="secondary"
            disabled={busy || !googleEnabled}
            onClick={handleGoogleSignIn}
            className="h-11 w-full justify-center gap-2.5"
          >
            <span className="font-bold text-[15px]">G</span>
            <span>
              {googleEnabled ? 'Continue with Google' : 'Continue with Google (configure OAuth)'}
            </span>
          </Button>
        </div>
      )}

      {/* STEP 2A: 6-digit OTP Verification */}
      {step === 'VERIFY_OTP' && (
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => {
              setStep('EMAIL');
              setError(null);
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--bb-text-secondary)] hover:text-[var(--bb-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Change email
          </button>

          <div className="space-y-1.5">
            <h1 className="font-display text-[30px] leading-[1.2] text-[var(--bb-text-primary)]">
              {isReturning ? 'Welcome back' : 'Check your inbox'}
            </h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              We sent a 6-digit code to{' '}
              <strong className="text-[var(--bb-text-primary)]">{email}</strong>. Paste it below to
              verify automatically.
            </p>
          </div>

          <OtpBoxInput
            value={otp}
            onChange={setOtp}
            onComplete={(code) => void handleVerifyOtp(code)}
            disabled={busy}
            error={Boolean(error)}
          />

          <Button
            type="button"
            disabled={busy || otp.length !== 6}
            onClick={() => void handleVerifyOtp(otp)}
            className="h-11 w-full"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Verify & continue'}
          </Button>

          <div className="flex items-center justify-between text-[13px] text-[var(--bb-text-secondary)]">
            <span>Didn&apos;t receive it?</span>
            <button
              type="button"
              disabled={resendTimer > 0 || busy}
              onClick={handleResendOtp}
              className="font-semibold text-[var(--bb-primary-muted)] disabled:opacity-50"
            >
              {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend code'}
            </button>
          </div>
        </div>
      )}

      {/* STEP 2B: Returning User Password Login */}
      {step === 'PASSWORD_LOGIN' && (
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setStep('EMAIL')}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[var(--bb-text-secondary)] hover:text-[var(--bb-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Change email
          </button>

          <div className="space-y-1.5">
            <h1 className="font-display text-[30px] text-[var(--bb-text-primary)]">Welcome back</h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              Sign in to <strong>{email}</strong>
            </p>
          </div>

          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bb-text-tertiary)]" />
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] bg-white pl-9 pr-10 text-[14px]"
              />
              <button
                type="button"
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

          <button
            type="button"
            onClick={async () => {
              await v1Api.sendOtp(email);
              setOtp('');
              setResendTimer(30);
              setStep('VERIFY_OTP');
            }}
            className="w-full text-center text-[13px] font-semibold text-[var(--bb-primary-muted)]"
          >
            Sign in with a 6-digit email code instead
          </button>
        </div>
      )}

      {/* STEP 3: Optional Backup Password (clearly skippable) */}
      {step === 'BACKUP_PASSWORD' && (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--bb-primary-soft)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--bb-primary)]">
              <ShieldCheck className="h-3.5 w-3.5" /> Optional step
            </span>
            <h1 className="font-display text-[30px] text-[var(--bb-text-primary)]">
              Set a backup password
            </h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              You can always sign in with your email code. Add a password only if you want faster
              sign-ins later.
            </p>
          </div>

          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bb-text-tertiary)]" />
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 8 characters"
              className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] bg-white pl-9 pr-10 text-[14px]"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--bb-text-tertiary)]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>

          <div className="space-y-2.5">
            <Button
              type="button"
              disabled={busy}
              onClick={() => void handleBackupPassword(false)}
              className="h-11 w-full"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save password & continue'}
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy}
              onClick={() => void handleBackupPassword(true)}
              className="h-11 w-full"
            >
              Skip for now
            </Button>
          </div>
        </div>
      )}

      {/* STEP 4: Lean Store Setup */}
      {step === 'STORE_SETUP' && (
        <form onSubmit={handleStoreSetup} className="space-y-5">
          <div className="space-y-1.5">
            <h1 className="font-display text-[30px] text-[var(--bb-text-primary)]">
              Name your store
            </h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              We&apos;ll create a complete isolated storefront project with starter pages and sample
              products.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="store-name" className="text-[13px] font-medium">
              Store name
            </label>
            <div className="relative">
              <Store className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--bb-text-tertiary)]" />
              <input
                id="store-name"
                required
                value={storeName}
                onChange={(e) => {
                  setStoreName(e.target.value);
                  if (!slugEdited) setSlug(slugify(e.target.value));
                }}
                placeholder="Urban Loom"
                className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] bg-white pl-9 pr-3 text-[14px]"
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
                required
                value={slug}
                onChange={(e) => {
                  setSlugEdited(true);
                  setSlug(slugify(e.target.value));
                }}
                placeholder="urban-loom"
                className="h-11 flex-1 px-3 text-[14px] focus:outline-none"
              />
              <span className="border-l border-[var(--bb-border-subtle)] bg-[var(--bb-surface-muted)] px-3 py-2.5 text-[12px] font-medium text-[var(--bb-text-secondary)]">
                .{rootDomain}
              </span>
            </div>
            <div className="min-h-[18px] text-[12px]">
              {slugStatus === 'checking' && (
                <span className="inline-flex items-center gap-1 text-[var(--bb-text-tertiary)]">
                  <Loader2 className="h-3 w-3 animate-spin" /> Checking availability...
                </span>
              )}
              {slugStatus === 'available' && (
                <span className="inline-flex items-center gap-1 text-[var(--bb-success)]">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {slug}.{rootDomain} is available
                </span>
              )}
              {slugStatus === 'taken' && (
                <div className="flex flex-wrap items-center gap-2 text-[var(--bb-danger)]">
                  <span className="inline-flex items-center gap-1">
                    <XCircle className="h-3.5 w-3.5" /> Already taken or reserved
                  </span>
                  {slugSuggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setSlugEdited(true);
                        setSlug(s);
                      }}
                      className="rounded-full border border-[var(--bb-border-default)] px-2 py-0.5 text-[11px] text-[var(--bb-primary)] hover:bg-[var(--bb-primary-soft)]"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="store-country" className="text-[13px] font-medium">
                Country
              </label>
              <select
                id="store-country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] bg-white px-3 text-[14px]"
              >
                <option value="IN">India</option>
                <option value="US">United States</option>
                <option value="GB">United Kingdom</option>
                <option value="AE">UAE</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="store-currency" className="text-[13px] font-medium">
                Currency
              </label>
              <select
                id="store-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as 'INR' | 'USD')}
                className="h-11 w-full rounded-[10px] border border-[var(--bb-border-default)] bg-white px-3 text-[14px]"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <span className="text-[13px] font-medium">Starter template</span>
            <div className="grid grid-cols-3 gap-2.5">
              {STARTER_TEMPLATES.map((tpl) => {
                const active = templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplateId(tpl.id)}
                    className={cn(
                      'rounded-[12px] border p-2.5 text-left transition-all',
                      active
                        ? 'border-[var(--bb-primary)] bg-[var(--bb-primary-soft)]/50 ring-1 ring-[var(--bb-primary)]'
                        : 'border-[var(--bb-border-default)] bg-white hover:border-[var(--bb-border-strong)]',
                    )}
                  >
                    <div className={cn('mb-2 h-10 rounded-lg bg-gradient-to-br', tpl.swatch)} />
                    <div className="flex items-center justify-between text-[13px] font-semibold">
                      <span>{tpl.name}</span>
                      {active && <Check className="h-3.5 w-3.5 text-[var(--bb-primary)]" />}
                    </div>
                    <p className="mt-0.5 text-[11px] leading-tight text-[var(--bb-text-secondary)]">
                      {tpl.category}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          <Button type="submit" disabled={busy || slugStatus === 'taken'} className="h-11 w-full">
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Start 14-day free trial &amp; launch store
              </>
            )}
          </Button>
          <p className="text-center text-[12px] text-[var(--bb-text-tertiary)]">
            No credit card or upfront payment required. Pick a plan anytime in Settings → Billing.
          </p>
        </form>
      )}

      {/* STEP 5: BillionBiz SaaS Plan Selection (Platform Razorpay OR auto-bypass) */}
      {step === 'PLAN_BILLING' && (
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setStep('STORE_SETUP')}
              className="inline-flex items-center gap-1 text-[13px] text-[var(--bb-text-secondary)] hover:text-[var(--bb-primary)]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back
            </button>
            <div className="inline-flex rounded-full border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] p-0.5 text-[12px]">
              <button
                type="button"
                onClick={() => setBillingCycle('MONTHLY')}
                className={cn(
                  'rounded-full px-3 py-1 font-medium',
                  billingCycle === 'MONTHLY'
                    ? 'bg-white text-[var(--bb-text-primary)] shadow-xs'
                    : 'text-[var(--bb-text-secondary)]',
                )}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle('YEARLY')}
                className={cn(
                  'rounded-full px-3 py-1 font-medium',
                  billingCycle === 'YEARLY'
                    ? 'bg-white text-[var(--bb-text-primary)] shadow-xs'
                    : 'text-[var(--bb-text-secondary)]',
                )}
              >
                Yearly
              </button>
            </div>
          </div>

          <div className="space-y-1">
            <h1 className="font-display text-[30px] text-[var(--bb-text-primary)]">
              Pick your BillionBiz plan
            </h1>
            <p className="text-[13px] text-[var(--bb-text-secondary)]">
              {razorpayConfigured
                ? 'Billed securely via BillionBiz platform Razorpay (separate from your store checkout gateway).'
                : 'Platform Razorpay is not configured in this environment — plan activation completes directly so you can launch immediately.'}
            </p>
          </div>

          <div className="space-y-2.5">
            {plans.map((plan) => {
              const price =
                billingCycle === 'YEARLY' ? plan.priceYearlyMinor : plan.priceMonthlyMinor;
              const selected = selectedPlanId === plan.id;
              return (
                <button
                  key={plan.id}
                  type="button"
                  onClick={() => setSelectedPlanId(plan.id)}
                  className={cn(
                    'flex w-full items-center justify-between rounded-[14px] border p-4 text-left transition-all',
                    selected
                      ? 'border-[var(--bb-primary)] bg-[var(--bb-primary-soft)]/50 ring-1 ring-[var(--bb-primary)]'
                      : 'border-[var(--bb-border-default)] bg-white hover:border-[var(--bb-border-strong)]',
                  )}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[15px] font-semibold text-[var(--bb-text-primary)]">
                        {plan.name}
                      </span>
                      {plan.slug === 'growth' && (
                        <span className="rounded-full bg-[var(--bb-accent)]/20 px-2 py-0.5 text-[10px] font-semibold text-[var(--bb-text-primary)]">
                          Popular
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-[12px] text-[var(--bb-text-secondary)]">
                      Up to {plan.limitsJson.maxProducts.toLocaleString()} products ·{' '}
                      {plan.limitsJson.maxStaff} staff
                    </p>
                  </div>
                  <div className="text-right">
                    <div className="text-[18px] font-bold text-[var(--bb-text-primary)]">
                      {formatMinor(price, plan.currency)}
                    </div>
                    <div className="text-[11px] text-[var(--bb-text-tertiary)]">
                      /{billingCycle === 'YEARLY' ? 'yr' : 'mo'}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            disabled={busy || !selectedPlanId}
            onClick={() => void handlePlanCheckout()}
            className="h-11 w-full"
          >
            {busy ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                {razorpayConfigured ? 'Pay & launch my store' : 'Activate & launch my store'}
              </>
            )}
          </Button>
        </div>
      )}

      {/* STEP 6: Live 3-Line Store Provisioning Progress Checklist */}
      {step === 'PROVISIONING' && (
        <div className="space-y-6">
          <div className="space-y-1.5">
            <h1 className="font-display text-[30px] text-[var(--bb-text-primary)]">
              {provStatus === 'COMPLETED' ? 'Your store is live!' : 'Launching your store...'}
            </h1>
            <p className="text-[14px] text-[var(--bb-text-secondary)]">
              {provStatus === 'COMPLETED'
                ? 'Redirecting straight to your Merchant Dashboard.'
                : 'Our BullMQ provisioning worker is building your isolated storefront project.'}
            </p>
          </div>

          <div className="space-y-3 rounded-[16px] border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] p-5">
            {provSteps.map((item) => (
              <div key={item.key} className="flex items-center gap-3 text-[14px]">
                {item.status === 'done' ? (
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[var(--bb-success)]" />
                ) : item.status === 'running' ? (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[var(--bb-primary)]" />
                ) : item.status === 'failed' ? (
                  <XCircle className="h-5 w-5 shrink-0 text-[var(--bb-danger)]" />
                ) : (
                  <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[var(--bb-border-strong)]" />
                )}
                <span
                  className={cn(
                    item.status === 'done'
                      ? 'font-medium text-[var(--bb-text-primary)]'
                      : item.status === 'running'
                        ? 'font-semibold text-[var(--bb-primary)]'
                        : 'text-[var(--bb-text-secondary)]',
                  )}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>

          {provStatus === 'COMPLETED' && liveStoreUrl && (
            <a
              href={liveStoreUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-[var(--bb-border-default)] bg-white text-[14px] font-semibold text-[var(--bb-primary)] hover:bg-[var(--bb-primary-soft)]"
            >
              Open {liveStoreUrl} <ExternalLink className="h-4 w-4" />
            </a>
          )}
        </div>
      )}
    </AuthSplitShell>
  );
}
