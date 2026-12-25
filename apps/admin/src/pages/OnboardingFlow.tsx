import {
  BILLIONBIZ_PLANS,
  type BillingCurrency,
  type BillingCycle,
  type PlanCode,
  type ProvisioningChecklistItem,
} from '@billionbiz/contracts';
import { Badge, Button, cn } from '@billionbiz/ui';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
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
  LOCAL_ONBOARDING_KEY,
  STARTER_TEMPLATES,
  api,
  detectLocaleDefaults,
  slugify,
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

function formatPlanPrice(minor: number, currency: BillingCurrency): string {
  if (minor === 0) return currency === 'INR' ? '₹0' : '$0';
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

const DEFAULT_CHECKLIST: ProvisioningChecklistItem[] = [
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

interface OnboardingFlowProps {
  onComplete: (store: { name: string; slug: string; domain: string; planCode: PlanCode }) => void;
}

export function OnboardingFlow({ onComplete }: OnboardingFlowProps) {
  const localeDefaults = detectLocaleDefaults();
  const [step, setStep] = useState<FlowStep>('EMAIL');
  const [email, setEmail] = useState('');
  const [isReturningUser, setIsReturningUser] = useState(false);
  const [returningHasPassword, setReturningHasPassword] = useState(false);
  const [otp, setOtp] = useState('');
  const [resendSeconds, setResendSeconds] = useState(0);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [rootDomain, setRootDomain] = useState('billionbiz.com');
  const [googleEnabled, setGoogleEnabled] = useState(true);
  const [platformRazorpayConfigured, setPlatformRazorpayConfigured] = useState(false);

  // Store Setup smart defaults
  const [storeName, setStoreName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);
  const [slugStatus, setSlugStatus] = useState<'idle' | 'checking' | 'available' | 'taken'>('idle');
  const [slugReason, setSlugReason] = useState<string | null>(null);
  const [country, setCountry] = useState(localeDefaults.country);
  const [currency, setCurrency] = useState<BillingCurrency>(localeDefaults.currency);
  const [templateId, setTemplateId] = useState<string>(STARTER_TEMPLATES[0].id);

  // Plan & Billing
  const [selectedPlan, setSelectedPlan] = useState<PlanCode>('GROWTH');
  const [billingCycle, setBillingCycle] = useState<BillingCycle>('monthly');
  const [paymentMessage, setPaymentMessage] = useState<string | null>(null);

  // Provisioning checklist
  const [checklist, setChecklist] = useState<ProvisioningChecklistItem[]>(DEFAULT_CHECKLIST);

  // Global UI state
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const emailRef = useRef<HTMLInputElement>(null);

  // Load config & resume any active session/onboarding state
  useEffect(() => {
    emailRef.current?.focus();
    api
      .getAuthConfig()
      .then((cfg) => {
        setRootDomain(cfg.platformRootDomain);
        setGoogleEnabled(cfg.googleEnabled);
        setPlatformRazorpayConfigured(cfg.platformRazorpayConfigured);
      })
      .catch(() => {
        // Offline API gracefully keeps default values
      });

    api
      .getOnboardingState()
      .then((state) => {
        setEmail(state.user.email);
        if (state.store) {
          setStoreName(state.store.name);
          setSlug(state.store.slug);
          setCountry(state.store.country);
          setCurrency(state.store.currency === 'USD' ? 'USD' : 'INR');
          setTemplateId(state.store.templateId);
        }
        if (state.subscription) {
          setSelectedPlan(state.subscription.planCode);
          setBillingCycle(state.subscription.billingCycle);
        }
        if (state.currentStep === 'COMPLETED' && state.store) {
          onComplete({
            name: state.store.name,
            slug: state.store.slug,
            domain: state.store.domain,
            planCode: state.subscription?.planCode ?? 'STARTER',
          });
          return;
        }
        if (state.currentStep === 'PROVISIONING') {
          setStep('PROVISIONING');
        } else if (state.currentStep === 'PLAN_BILLING') {
          setStep('PLAN_BILLING');
        } else if (state.currentStep === 'STORE_SETUP') {
          setStep('STORE_SETUP');
        } else if (state.currentStep === 'BACKUP_PASSWORD') {
          setStep('BACKUP_PASSWORD');
        }
      })
      .catch(() => {
        // Check local draft resume if unauthenticated
        try {
          const raw = localStorage.getItem(LOCAL_ONBOARDING_KEY);
          if (raw) {
            const parsed = JSON.parse(raw) as { email?: string; storeName?: string };
            if (parsed.email) setEmail(parsed.email);
            if (parsed.storeName) setStoreName(parsed.storeName);
          }
        } catch {
          // Ignore malformed draft
        }
      });
  }, [onComplete]);

  // Persist minimal resumable draft locally
  useEffect(() => {
    try {
      localStorage.setItem(LOCAL_ONBOARDING_KEY, JSON.stringify({ email, storeName }));
    } catch {
      // Ignore storage quota errors
    }
  }, [email, storeName]);

  // Countdown timer for Resend OTP
  useEffect(() => {
    if (resendSeconds <= 0) return;
    const t = setTimeout(() => setResendSeconds((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendSeconds]);

  // Live debounced slug availability check
  useEffect(() => {
    if (step !== 'STORE_SETUP' || slug.trim().length < 3) {
      setSlugStatus('idle');
      setSlugReason(null);
      return;
    }
    setSlugStatus('checking');
    const timer = setTimeout(() => {
      api
        .checkSlug(slug)
        .then((res) => {
          setSlugStatus(res.available ? 'available' : 'taken');
          setSlugReason(res.reason ?? null);
        })
        .catch(() => {
          // Graceful optimistic UI if API offline
          setSlugStatus('available');
          setSlugReason(null);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [slug, step]);

  const sendOtpCode = useCallback(async (targetEmail: string) => {
    setError(null);
    const { error: authErr } = await authClient.emailOtp.sendVerificationOtp({
      email: targetEmail,
      type: 'sign-in',
    });
    if (authErr) throw new Error(authErr.message || 'Could not send verification code.');
    setResendSeconds(30);
  }, []);

  // Step 1: Email-first entry (auto-switches returning users smoothly to login)
  const handleEmailContinue = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = email.trim().toLowerCase();
    if (!cleaned || !cleaned.includes('@')) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const check = await api.checkEmail(cleaned);
      setEmail(cleaned);
      setIsReturningUser(check.exists);
      setReturningHasPassword(check.hasPassword);
      await sendOtpCode(cleaned);
      setOtp('');
      setStep('VERIFY_OTP');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to continue right now.');
    } finally {
      setBusy(false);
    }
  };

  // Google OAuth 1-click sign-in / verified linking (skips OTP!)
  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError(null);
    try {
      await authClient.signIn.social({
        provider: 'google',
        callbackURL: `${window.location.origin}/onboarding`,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in is not configured in this environment yet.',
      );
      setBusy(false);
    }
  };

  // Step 2: 6-digit auto-submitting Resend OTP verification
  const handleVerifyOtp = useCallback(
    async (code: string) => {
      if (busy || code.length !== 6) return;
      setBusy(true);
      setError(null);
      try {
        const { error: verifyErr } = await authClient.signIn.emailOtp({
          email,
          otp: code,
        });
        if (verifyErr) {
          throw new Error(verifyErr.message || 'Invalid or expired verification code.');
        }

        const state = await api.getOnboardingState();
        if (state.currentStep === 'COMPLETED' && state.store) {
          onComplete({
            name: state.store.name,
            slug: state.store.slug,
            domain: state.store.domain,
            planCode: state.subscription?.planCode ?? 'STARTER',
          });
          return;
        }
        if (state.currentStep === 'PROVISIONING') {
          setStep('PROVISIONING');
        } else if (state.currentStep === 'PLAN_BILLING') {
          setStep('PLAN_BILLING');
        } else if (state.currentStep === 'STORE_SETUP') {
          setStep('STORE_SETUP');
        } else if (state.user.hasPassword || state.passwordSkipped) {
          setStep('STORE_SETUP');
        } else {
          setStep('BACKUP_PASSWORD');
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Verification failed.');
        setOtp('');
      } finally {
        setBusy(false);
      }
    },
    [busy, email, onComplete],
  );

  // Returning user password login fallback
  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const { error: loginErr } = await authClient.signIn.email({ email, password });
      if (loginErr) throw new Error(loginErr.message || 'Incorrect email or password.');

      const state = await api.getOnboardingState();
      if (state.currentStep === 'COMPLETED' && state.store) {
        onComplete({
          name: state.store.name,
          slug: state.store.slug,
          domain: state.store.domain,
          planCode: state.subscription?.planCode ?? 'STARTER',
        });
        return;
      }
      setStep(
        state.currentStep === 'STORE_SETUP' ||
          state.currentStep === 'PLAN_BILLING' ||
          state.currentStep === 'PROVISIONING'
          ? state.currentStep
          : 'STORE_SETUP',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setBusy(false);
    }
  };

  // Step 3: Skippable backup password
  const handleBackupPassword = async (skip: boolean) => {
    if (!skip && password.length < 8) {
      setError('Password must be at least 8 characters.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.saveBackupPassword(skip ? { skip: true } : { password });
      setPassword('');
      setStep('STORE_SETUP');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save password.');
    } finally {
      setBusy(false);
    }
  };

  // Step 4: Store Setup
  const handleStoreSetup = async (e: FormEvent) => {
    e.preventDefault();
    if (storeName.trim().length < 2) {
      setError('Enter your store name.');
      return;
    }
    if (slug.trim().length < 3 || slugStatus === 'taken') {
      setError(slugReason || 'Choose an available store handle.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await api.saveStoreSetup({
        storeName: storeName.trim(),
        slug: slug.trim(),
        country,
        currency,
        templateId,
      });
      setStep('PLAN_BILLING');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save store setup.');
    } finally {
      setBusy(false);
    }
  };

  // Step 5: Plan selection & Platform Razorpay billing (with automatic bypass!)
  const handleConfirmPlan = async () => {
    setBusy(true);
    setError(null);
    setPaymentMessage(null);
    try {
      const result = await api.selectPlan({
        planCode: selectedPlan,
        billingCycle,
        currency,
      });

      if (result.bypassed) {
        setPaymentMessage(
          selectedPlan === 'STARTER'
            ? 'Starter trial activated.'
            : 'Checkout bypassed (platform Razorpay not configured) — plan marked successful.',
        );
        setStep('PROVISIONING');
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay || !result.razorpayOrderId || !result.razorpayKeyId) {
        throw new Error('Could not open Razorpay Checkout. Please retry.');
      }

      const rzp = new window.Razorpay({
        key: result.razorpayKeyId,
        amount: result.amountMinor,
        currency: result.currency,
        order_id: result.razorpayOrderId,
        name: 'BillionBiz',
        description: `${selectedPlan} Plan (${billingCycle})`,
        prefill: { email },
        theme: { color: '#059669' },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            await api.verifySaasPayment({
              subscriptionId: result.subscriptionId,
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setStep('PROVISIONING');
          } catch (verifyErr) {
            setError(
              verifyErr instanceof Error ? verifyErr.message : 'Payment verification failed.',
            );
          } finally {
            setBusy(false);
          }
        },
        modal: {
          ondismiss: () => setBusy(false),
        },
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process plan.');
      setBusy(false);
    }
  };

  // Step 6: Trigger idempotent background provisioning & poll 3-line checklist
  useEffect(() => {
    if (step !== 'PROVISIONING') return;
    let cancelled = false;
    setChecklist(DEFAULT_CHECKLIST);

    api
      .startProvisioning()
      .then((state) => {
        if (!cancelled && state.provisioning?.checklist) {
          setChecklist(state.provisioning.checklist);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to start store provisioning.');
        }
      });

    const interval = setInterval(async () => {
      try {
        const state = await api.getProvisioningStatus();
        if (cancelled) return;
        if (state.provisioning?.checklist) {
          setChecklist(state.provisioning.checklist);
        }
        if (state.provisioning?.status === 'COMPLETED' && state.store) {
          clearInterval(interval);
          localStorage.removeItem(LOCAL_ONBOARDING_KEY);
          setTimeout(() => {
            if (!cancelled) {
              onComplete({
                name: state.store!.name,
                slug: state.store!.slug,
                domain: state.store!.domain,
                planCode: state.subscription?.planCode ?? selectedPlan,
              });
            }
          }, 550);
        } else if (state.provisioning?.status === 'FAILED') {
          clearInterval(interval);
          setError(state.provisioning.error || 'Store provisioning encountered an issue.');
        }
      } catch {
        // Keep polling transiently
      }
    }, 800);

    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [step, onComplete, selectedPlan]);

  const stepMeta: Record<FlowStep, { label: string; index?: number; total?: number }> = {
    EMAIL: { label: 'Sign in or create account' },
    VERIFY_OTP: { label: 'Verify email', index: 1, total: 4 },
    PASSWORD_LOGIN: { label: 'Welcome back' },
    BACKUP_PASSWORD: { label: 'Account security', index: 2, total: 4 },
    STORE_SETUP: { label: 'Store setup', index: 3, total: 4 },
    PLAN_BILLING: { label: 'Choose plan', index: 4, total: 4 },
    PROVISIONING: { label: 'Launching store' },
  };

  return (
    <AuthSplitShell
      stepLabel={stepMeta[step].label}
      stepIndex={stepMeta[step].index}
      totalSteps={stepMeta[step].total}
    >
      {error && (
        <div
          role="alert"
          className="mb-5 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {paymentMessage && step === 'PROVISIONING' && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{paymentMessage}</span>
        </div>
      )}

      {/* 1. EMAIL-FIRST UNIFIED ENTRY */}
      {step === 'EMAIL' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">
              Start selling with BillionBiz
            </h1>
            <p className="text-sm text-slate-600">
              Enter your email to sign in or create a new store account.
            </p>
          </div>

          <form onSubmit={handleEmailContinue} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="email" className="text-sm font-medium text-slate-700">
                Email address
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={emailRef}
                  id="email"
                  type="email"
                  autoComplete="email"
                  required
                  placeholder="you@brand.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
                />
              </div>
            </div>

            <Button type="submit" size="lg" disabled={busy} className="h-11 w-full">
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Checking...
                </>
              ) : (
                <>
                  Continue <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </form>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-slate-200" />
            <span className="mx-3 shrink-0 text-xs font-medium uppercase tracking-wider text-slate-400">
              OR
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={busy}
            onClick={handleGoogleSignIn}
            className="h-11 w-full"
          >
            <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
              />
            </svg>
            Continue with Google
          </Button>

          {!googleEnabled && (
            <p className="text-center text-[11px] text-slate-400">
              Google OAuth activates automatically once <code>GOOGLE_CLIENT_ID</code> is added.
            </p>
          )}
        </div>
      )}

      {/* 2. 6-DIGIT RESEND OTP VERIFICATION */}
      {step === 'VERIFY_OTP' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <Badge tone="emerald">
              <Mail className="h-3 w-3" /> {isReturningUser ? 'Welcome back' : 'Check your inbox'}
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              Enter verification code
            </h1>
            <p className="text-sm text-slate-600">
              We sent a 6-digit code via Resend to{' '}
              <span className="font-semibold text-slate-900">{email}</span>.{' '}
              <button
                type="button"
                onClick={() => {
                  setStep('EMAIL');
                  setError(null);
                }}
                className="font-medium text-emerald-700 hover:underline cursor-pointer"
              >
                Change email
              </button>
            </p>
          </div>

          <OtpBoxInput
            value={otp}
            onChange={setOtp}
            onComplete={handleVerifyOtp}
            disabled={busy}
            error={Boolean(error)}
          />

          <Button
            type="button"
            size="lg"
            disabled={busy || otp.length !== 6}
            onClick={() => handleVerifyOtp(otp)}
            className="h-11 w-full"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Verifying...
              </>
            ) : (
              'Verify & Continue'
            )}
          </Button>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <button
              type="button"
              disabled={resendSeconds > 0 || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  await sendOtpCode(email);
                } catch (err) {
                  setError(err instanceof Error ? err.message : 'Failed to resend code.');
                } finally {
                  setBusy(false);
                }
              }}
              className="font-medium text-emerald-700 hover:underline disabled:text-slate-400 disabled:no-underline cursor-pointer"
            >
              {resendSeconds > 0 ? `Resend code in ${resendSeconds}s` : 'Resend code'}
            </button>

            {isReturningUser && returningHasPassword && (
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setStep('PASSWORD_LOGIN');
                }}
                className="font-medium text-slate-700 hover:underline cursor-pointer"
              >
                Use password instead
              </button>
            )}
          </div>
        </div>
      )}

      {/* 2b. RETURNING USER PASSWORD LOGIN */}
      {step === 'PASSWORD_LOGIN' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              Sign in with password
            </h1>
            <p className="text-sm text-slate-600">
              Continuing as <span className="font-semibold text-slate-900">{email}</span>
            </p>
          </div>

          <form onSubmit={handlePasswordLogin} className="space-y-4">
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                placeholder="Enter your password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-4 pr-11 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            <Button type="submit" size="lg" disabled={busy} className="h-11 w-full">
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
            </Button>
          </form>

          <button
            type="button"
            onClick={() => {
              setError(null);
              setStep('VERIFY_OTP');
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 hover:underline cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Sign in with 6-digit email code
          </button>
        </div>
      )}

      {/* 3. SKIPPABLE BACKUP PASSWORD */}
      {step === 'BACKUP_PASSWORD' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <Badge tone="neutral">
              <Lock className="h-3 w-3" /> Optional
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              Set a backup password
            </h1>
            <p className="text-sm text-slate-600">
              Add a password for quick sign-in if you ever don&apos;t have access to your email or
              Google account.
            </p>
          </div>

          <div className="space-y-4">
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Minimum 8 characters"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-4 pr-11 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                aria-label="Toggle password visibility"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>

            <Button
              type="button"
              size="lg"
              disabled={busy || password.length < 8}
              onClick={() => handleBackupPassword(false)}
              className="h-11 w-full"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save password & continue'}
            </Button>

            <Button
              type="button"
              variant="ghost"
              size="lg"
              disabled={busy}
              onClick={() => handleBackupPassword(true)}
              className="w-full text-slate-600"
            >
              Skip for now
            </Button>
          </div>
        </div>
      )}

      {/* 4. STORE SETUP (Smart Defaults + Live Subdomain Check) */}
      {step === 'STORE_SETUP' && (
        <form onSubmit={handleStoreSetup} className="space-y-5">
          <div className="space-y-1.5">
            <Badge tone="emerald">
              <Store className="h-3 w-3" /> Almost live
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">Set up your store</h1>
            <p className="text-sm text-slate-600">
              Smart defaults are pre-filled — you can update everything anytime.
            </p>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="storeName" className="text-sm font-medium text-slate-700">
              Store name
            </label>
            <input
              id="storeName"
              required
              placeholder="Atelier Goods"
              value={storeName}
              onChange={(e) => {
                const next = e.target.value;
                setStoreName(next);
                if (!slugManuallyEdited) {
                  setSlug(slugify(next));
                }
              }}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-4 text-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/20"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="storeSlug" className="text-sm font-medium text-slate-700">
              Store URL
            </label>
            <div className="flex overflow-hidden rounded-xl border border-slate-200 bg-white focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/20">
              <input
                id="storeSlug"
                required
                placeholder="atelier-goods"
                value={slug}
                onChange={(e) => {
                  setSlugManuallyEdited(true);
                  setSlug(slugify(e.target.value));
                }}
                className="h-11 flex-1 bg-transparent px-3.5 text-sm font-medium text-slate-900 focus:outline-none"
              />
              <span className="inline-flex items-center border-l border-slate-200 bg-slate-50 px-3 text-xs font-mono text-slate-500">
                .{rootDomain}
              </span>
            </div>
            <div className="min-h-[18px] text-xs">
              {slugStatus === 'checking' && (
                <span className="inline-flex items-center gap-1 text-slate-500">
                  <Loader2 className="h-3 w-3 animate-spin" /> Checking availability...
                </span>
              )}
              {slugStatus === 'available' && (
                <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {slug}.{rootDomain} is available
                </span>
              )}
              {slugStatus === 'taken' && (
                <span className="inline-flex items-center gap-1 font-medium text-red-600">
                  <XCircle className="h-3.5 w-3.5" /> {slugReason || 'Handle unavailable'}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <label htmlFor="country" className="text-xs font-medium text-slate-700">
                Country
              </label>
              <select
                id="country"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="IN">India</option>
                <option value="US">United States</option>
                <option value="GB">United Kingdom</option>
                <option value="AE">UAE</option>
              </select>
            </div>
            <div className="space-y-1.5">
              <label htmlFor="currency" className="text-xs font-medium text-slate-700">
                Currency
              </label>
              <select
                id="currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value === 'USD' ? 'USD' : 'INR')}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm focus:border-emerald-600 focus:outline-none"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">Starter template</div>
            <div className="grid grid-cols-2 gap-2.5">
              {STARTER_TEMPLATES.map((tpl) => {
                const active = templateId === tpl.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setTemplateId(tpl.id)}
                    className={cn(
                      'flex items-center gap-2.5 rounded-xl border p-2.5 text-left transition-all cursor-pointer',
                      active
                        ? 'border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600/20'
                        : 'border-slate-200 bg-white hover:border-slate-300',
                    )}
                  >
                    <span
                      className={cn('h-8 w-8 shrink-0 rounded-lg bg-gradient-to-br', tpl.swatch)}
                    />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-semibold text-slate-900">
                        {tpl.name}
                      </div>
                      <div className="text-[11px] text-slate-500">{tpl.category}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            type="submit"
            size="lg"
            disabled={busy || slugStatus === 'taken'}
            className="h-11 w-full"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Continue to Plans'}
          </Button>
        </form>
      )}

      {/* 5. BILLIONBIZ SAAS PLAN BILLING (Platform Razorpay / Auto-bypass) */}
      {step === 'PLAN_BILLING' && (
        <div className="space-y-5">
          <div className="space-y-1.5">
            <Badge tone="indigo">
              <Sparkles className="h-3 w-3" /> BillionBiz Subscription
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">Choose your plan</h1>
            <p className="text-xs text-slate-600">
              {platformRazorpayConfigured
                ? 'Processed securely via BillionBiz platform Razorpay (separate from your store gateways).'
                : 'Platform Razorpay isn’t configured yet — checkout will auto-complete and launch your store immediately.'}
            </p>
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(['INR', 'USD'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-semibold cursor-pointer',
                    currency === c ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600',
                  )}
                >
                  {c === 'INR' ? '₹ INR' : '$ USD'}
                </button>
              ))}
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              {(['monthly', 'yearly'] as const).map((cyc) => (
                <button
                  key={cyc}
                  type="button"
                  onClick={() => setBillingCycle(cyc)}
                  className={cn(
                    'rounded-md px-2.5 py-1 font-semibold capitalize cursor-pointer',
                    billingCycle === cyc ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600',
                  )}
                >
                  {cyc === 'yearly' ? 'Yearly (-20%)' : 'Monthly'}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5">
            {BILLIONBIZ_PLANS.map((plan) => {
              const active = selectedPlan === plan.code;
              const price = formatPlanPrice(plan.priceMinor[currency][billingCycle], currency);
              return (
                <button
                  key={plan.code}
                  type="button"
                  onClick={() => setSelectedPlan(plan.code)}
                  className={cn(
                    'w-full rounded-xl border p-4 text-left transition-all cursor-pointer',
                    active
                      ? 'border-emerald-600 bg-emerald-50/40 ring-1 ring-emerald-600/20'
                      : 'border-slate-200 bg-white hover:border-slate-300',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{plan.name}</span>
                      {plan.popular && <Badge tone="emerald">Popular</Badge>}
                    </div>
                    <span className="text-base font-bold text-slate-900">
                      {price}
                      <span className="text-xs font-normal text-slate-500">/mo</span>
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{plan.tagline}</p>
                </button>
              );
            })}
          </div>

          <Button
            type="button"
            size="lg"
            disabled={busy}
            onClick={handleConfirmPlan}
            className="h-11 w-full"
          >
            {busy ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Processing...
              </>
            ) : selectedPlan === 'STARTER' || !platformRazorpayConfigured ? (
              <>
                Activate Plan &amp; Launch Store <ArrowRight className="h-4 w-4" />
              </>
            ) : (
              <>
                Pay &amp; Launch Store <ShieldCheck className="h-4 w-4" />
              </>
            )}
          </Button>
        </div>
      )}

      {/* 6. IDEMPOTENT 3-LINE LIVE PROVISIONING CHECKLIST */}
      {step === 'PROVISIONING' && (
        <div className="space-y-6">
          <div className="space-y-2">
            <Badge tone="emerald">
              <Loader2 className="h-3 w-3 animate-spin" /> Launching {storeName || 'your store'}
            </Badge>
            <h1 className="text-2xl font-bold tracking-tight text-slate-950">
              Setting up your storefront
            </h1>
            <p className="text-sm text-slate-600">
              Running an idempotent background job — your admin opens automatically when ready.
            </p>
          </div>

          <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            {checklist.map((item) => (
              <div key={item.key} className="flex items-center gap-3">
                {item.status === 'done' ? (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-emerald-600 text-white">
                    <Check className="h-3.5 w-3.5" />
                  </span>
                ) : item.status === 'running' ? (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-emerald-300 bg-emerald-50 text-emerald-700">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  </span>
                ) : item.status === 'failed' ? (
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-red-600 text-white">
                    <XCircle className="h-3.5 w-3.5" />
                  </span>
                ) : (
                  <span className="h-6 w-6 shrink-0 rounded-full border border-slate-300 bg-white" />
                )}
                <span
                  className={cn(
                    'text-sm',
                    item.status === 'done'
                      ? 'font-semibold text-slate-900'
                      : item.status === 'running'
                        ? 'font-medium text-emerald-800'
                        : 'text-slate-500',
                  )}
                >
                  {item.label}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </AuthSplitShell>
  );
}
