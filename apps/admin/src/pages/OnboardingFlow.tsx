import type { PlanCode } from '@billionbiz/contracts';
import { Button, cn } from '@billionbiz/ui';
import { Link } from '@tanstack/react-router';
import {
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
  type AuthToastItem,
  AuthToastStack,
  type AuthToastTone,
} from '../components/auth/AuthToast';
import { OtpBoxInput } from '../components/auth/OtpBoxInput';
import { BubuProvider, useBubuController } from '../components/brand/BubuContext';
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
  | 'FORGOT_OTP'
  | 'RESET_PASSWORD'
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

export function OnboardingFlow(props: OnboardingFlowProps) {
  return (
    <BubuProvider>
      <OnboardingFlowInner {...props} />
    </BubuProvider>
  );
}

function OnboardingFlowInner({ mode, onComplete }: OnboardingFlowProps) {
  const bubu = useBubuController();
  const defaults = detectLocaleDefaults();
  const [step, setStep] = useState<FlowStep>('EMAIL');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [otpError, setOtpError] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [resetStores, setResetStores] = useState<
    Array<{ id: string; slug: string; name: string; status: string }>
  >([]);
  const [toasts, setToasts] = useState<AuthToastItem[]>([]);
  const toastIdRef = useRef(1);
  const pushToast = useCallback((tone: AuthToastTone, message: string) => {
    const id = toastIdRef.current++;
    setToasts((prev) => [...prev.slice(-3), { id, tone, message }]);
  }, []);
  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);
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

  // Route every error/message cleanly into the bottom-right toaster
  useEffect(() => {
    if (!error) return;
    pushToast('error', error);
    setError(null);
  }, [error, pushToast]);

  const emailRef = useRef<HTMLInputElement>(null);
  const loginPasswordRef = useRef<HTMLInputElement>(null);
  const createPasswordRef = useRef<HTMLInputElement>(null);
  const newPasswordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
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
      bubu?.onError();
      return;
    }
    setBusy(true);
    setError(null);
    setInlineEmailNotice(null);
    bubu?.onSubmitting(true);

    try {
      const res = await v1Api.identify(cleanEmail, false);
      setEmail(cleanEmail);
      setAccountHasPassword(res.hasPassword);
      setAccountHasGoogle(res.hasGoogle);

      if (mode === 'login') {
        if (!res.exists) {
          bubu?.onError();
          setInlineEmailNotice({
            kind: 'not_found',
            message:
              'We could not find an account with this email. Please double-check your email, or register if you are new.',
          });
          return;
        }
        bubu?.onSubmitting(false);
        setPassword('');
        setShowPassword(false);
        setStep('LOGIN_PASSWORD');
      } else {
        if (res.exists) {
          bubu?.onError();
          setInlineEmailNotice({
            kind: 'already_exists',
            message:
              'An account with this email already exists. Please double-check your email, or sign in instead.',
          });
          return;
        }
        bubu?.onSubmitting(false);
        setPassword('');
        setShowPassword(false);
        setStep('CREATE_PASSWORD');
      }
    } catch (err) {
      bubu?.onError();
      setError(err instanceof Error ? err.message : 'Unable to check email right now.');
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    bubu?.onSubmitting(true);
    try {
      const res = await v1Api.loginPassword(email, password);
      const active = res.stores.find((s) => s.status === 'ACTIVE');
      bubu?.onSuccess();
      if (active) {
        setTimeout(() => {
          onCompleteRef.current({
            id: active.id,
            name: active.name,
            slug: active.slug,
            domain: `${active.slug}.${rootDomain}`,
            planCode: 'STARTER',
          });
        }, 950);
      } else {
        setTimeout(() => setStep('STORE_SETUP'), 950);
      }
    } catch (err) {
      bubu?.onError();
      setError(err instanceof Error ? err.message : 'Invalid email or password.');
      setBusy(false);
    }
  };

  const handleRegisterPassword = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Password must be at least 8 characters.');
      bubu?.onError();
      return;
    }
    setBusy(true);
    setError(null);
    bubu?.onSubmitting(true);
    try {
      await v1Api.registerPassword(email, password);
      bubu?.onSuccess();
      setSignedInEmail(email);
      setPassword('');
      setTimeout(() => setStep('STORE_SETUP'), 850);
    } catch (err) {
      bubu?.onError();
      setError(err instanceof Error ? err.message : 'Could not create account.');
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

  const handleForgotPassword = async () => {
    setBusy(true);
    setError(null);
    setOtpCode('');
    setOtpError(false);
    try {
      const res = await v1Api.requestPasswordResetOtp(email);
      setResendTimer(res.resendAfterSeconds || 30);
      pushToast('success', `Verification code sent to ${email}`);
      setStep('FORGOT_OTP');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send reset code.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendResetOtp = async () => {
    if (resendTimer > 0 || busy) return;
    setBusy(true);
    setError(null);
    setOtpCode('');
    setOtpError(false);
    try {
      const res = await v1Api.requestPasswordResetOtp(email);
      setResendTimer(res.resendAfterSeconds || 30);
      pushToast('success', `New verification code sent to ${email}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not resend code.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyResetOtp = async (code: string) => {
    if (code.length !== 6 || busy) return;
    setBusy(true);
    setError(null);
    setOtpError(false);
    bubu?.onSubmitting(true);
    try {
      const res = await v1Api.verifyOtp(email, code);
      bubu?.onSubmitting(false);
      setSignedInEmail(res.user.email);
      setResetStores(res.stores);
      setPassword('');
      setConfirmPassword('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setStep('RESET_PASSWORD');
    } catch (err) {
      bubu?.onError();
      setOtpError(true);
      setError(err instanceof Error ? err.message : 'Invalid verification code.');
    } finally {
      setBusy(false);
    }
  };

  const finishAfterReset = (
    storesList: Array<{ id: string; slug: string; name: string; status: string }>,
  ) => {
    const active = storesList.find((s) => s.status === 'ACTIVE');
    if (active) {
      onCompleteRef.current({
        id: active.id,
        name: active.name,
        slug: active.slug,
        domain: `${active.slug}.${rootDomain}`,
        planCode: 'STARTER',
      });
    } else {
      setStep('STORE_SETUP');
    }
  };

  const handleResetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      bubu?.onError();
      setError('Password must be at least 8 characters.');
      return;
    }
    if (password !== confirmPassword) {
      bubu?.onError();
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    bubu?.onSubmitting(true);
    try {
      const res = await v1Api.resetPassword(password, confirmPassword);
      bubu?.onSuccess();
      setPassword('');
      setConfirmPassword('');
      setTimeout(() => finishAfterReset(res.stores), 950);
    } catch (err) {
      bubu?.onError();
      setError(err instanceof Error ? err.message : 'Could not update password.');
      setBusy(false);
    }
  };

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setTimeout(() => setResendTimer((v) => Math.max(0, v - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendTimer]);

  // Keep Bubu's exact state untouched when switching tabs/windows on password steps,
  // and always reset cleanly to normal idle mode when navigating between steps.
  const isPasswordStep =
    step === 'LOGIN_PASSWORD' || step === 'CREATE_PASSWORD' || step === 'RESET_PASSWORD';
  const setBubuPasswordStepActive = bubu?.setPasswordStepActive;
  const resetBubuToNormal = bubu?.onReturnToEmail;
  const prevStepRef = useRef<FlowStep>(step);
  useEffect(() => {
    setBubuPasswordStepActive?.(isPasswordStep);
    if (prevStepRef.current !== step) {
      prevStepRef.current = step;
      if (step !== 'PROVISIONING') {
        resetBubuToNormal?.({ keepReturnSuppression: isPasswordStep });
      }
    }
  }, [step, isPasswordStep, setBubuPasswordStepActive, resetBubuToNormal]);

  const totalSteps = mode === 'login' ? 2 : 4;
  const stepMeta: Record<FlowStep, { label: string; idx: number }> = {
    EMAIL: { label: mode === 'login' ? 'Sign in' : 'Email', idx: 1 },
    LOGIN_PASSWORD: { label: 'Password', idx: 2 },
    FORGOT_OTP: { label: 'Verify code', idx: 2 },
    RESET_PASSWORD: { label: 'New password', idx: 2 },
    CREATE_PASSWORD: { label: 'Create password', idx: 2 },
    STORE_SETUP: { label: 'Store name', idx: 3 },
    PLAN_BILLING: { label: 'Choose plan', idx: 4 },
    PROVISIONING: { label: 'Launching store', idx: 4 },
  };

  return (
    <>
      <AuthSplitShell
        stepLabel={
          step === 'LOGIN_PASSWORD' || step === 'FORGOT_OTP' ? undefined : stepMeta[step].label
        }
        stepIndex={stepMeta[step].idx}
        totalSteps={totalSteps}
      >
        {/* Checking post-OAuth session before rendering step 1 */}
        {checkingSession && (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--bb-primary)]" />
            <p className="text-[14px] font-medium text-[var(--bb-text-secondary)]">
              Finishing sign-in…
            </p>
          </div>
        )}

        {/* PHASE 1: Email Input + Same-Page Existence Check (+ Google, WhatsApp, Facebook icon row) */}
        {!checkingSession && step === 'EMAIL' && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h1 className="text-[31px] font-extrabold leading-[1.12] tracking-[-0.03em] text-[#0D1418]">
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h1>
              <p className="text-[14px] leading-[1.45] text-[#6B7280]">
                {mode === 'login'
                  ? 'Sign in to your BillionBiz account to continue.'
                  : 'Start your BillionBiz account to continue.'}
              </p>
            </div>

            <form onSubmit={handleEmailCheck} className="space-y-3.5">
              <div className="space-y-1.5">
                <label htmlFor="auth-email" className="text-[13px] font-bold text-[#111827]">
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B5563]" />
                  <input
                    id="auth-email"
                    ref={emailRef}
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onFocus={(e) => bubu?.onEmailFocus(e.currentTarget)}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (inlineEmailNotice) setInlineEmailNotice(null);
                      if (error) setError(null);
                    }}
                    placeholder="you@example.com"
                    className={cn(
                      'h-[44px] w-full rounded-[10px] border bg-white pl-10 pr-3.5 text-[14px] text-[#111827] placeholder:text-[#8A9299] focus:outline-none focus:ring-2',
                      inlineEmailNotice
                        ? 'border-red-300 focus:border-red-500 focus:ring-red-200'
                        : 'border-[#D9DDE0] focus:border-[#003C2B] focus:ring-[#003C2B]/15',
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
                        className="shrink-0 rounded-[8px] bg-[#003C2B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#002E21]"
                      >
                        Register
                      </Link>
                    ) : (
                      <Link
                        to="/login"
                        search={{ email: email.trim().toLowerCase() } as never}
                        className="shrink-0 rounded-[8px] bg-[#003C2B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#002E21]"
                      >
                        Sign in
                      </Link>
                    )}
                  </div>
                )}
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#003C2B] px-4 text-[14.5px] font-bold text-white transition-colors hover:bg-[#002E21] cursor-pointer disabled:cursor-not-allowed disabled:opacity-65"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Checking email…
                  </>
                ) : (
                  <>
                    Continue <ArrowRight className="h-4 w-4" strokeWidth={2.4} />
                  </>
                )}
              </button>
            </form>

            <div className="relative flex items-center py-0.5">
              <div className="flex-1 border-t border-[#E8EAEB]" />
              <span className="px-3 text-[10.5px] font-bold uppercase tracking-[0.05em] text-[#555E67]">
                or continue with
              </span>
              <div className="flex-1 border-t border-[#E8EAEB]" />
            </div>

            {/* 3 clean icon-only social buttons with refined hover animation */}
            <div className="grid grid-cols-3 gap-2.5">
              <button
                type="button"
                aria-label="Continue with Google"
                title="Continue with Google"
                disabled={isSubmitting}
                onClick={handleGoogleSignIn}
                className="group flex h-[46px] items-center justify-center rounded-[10px] border border-[#DDE1E4] bg-white transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[#4285F4]/50 hover:bg-[#F8FAFF] hover:shadow-[0_8px_18px_rgba(66,133,244,0.14)] active:translate-y-0 active:scale-[0.97] cursor-pointer disabled:cursor-not-allowed disabled:opacity-65"
              >
                {googleBusy ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#003C2B]" />
                ) : (
                  <svg
                    className="h-[22px] w-[22px] transition-transform duration-200 ease-out group-hover:scale-110"
                    viewBox="0 0 24 24"
                    aria-hidden="true"
                  >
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
                )}
              </button>

              <button
                type="button"
                aria-label="Continue with WhatsApp (Coming soon)"
                title="WhatsApp sign-in coming soon"
                disabled={isSubmitting}
                onClick={() =>
                  pushToast('info', 'WhatsApp sign-in is coming soon. Please use Email or Google.')
                }
                className="group flex h-[46px] items-center justify-center rounded-[10px] border border-[#DDE1E4] bg-white transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[#25D366]/60 hover:bg-[#F3FDF6] hover:shadow-[0_8px_18px_rgba(37,211,102,0.16)] active:translate-y-0 active:scale-[0.97] cursor-pointer disabled:opacity-60"
              >
                {/* Official WhatsApp speech-bubble + handset logo */}
                <svg
                  className="h-[23px] w-[23px] transition-transform duration-200 ease-out group-hover:scale-110"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <path
                    fill="#25D366"
                    d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.48 0 .12 5.36.12 11.94c0 2.1.55 4.16 1.6 5.97L0 24l6.26-1.64a11.9 11.9 0 0 0 5.8 1.48h.01c6.57 0 11.93-5.36 11.93-11.94 0-3.19-1.24-6.19-3.48-8.42z"
                  />
                  <path
                    fill="#FFFFFF"
                    d="M17.47 14.38c-.3-.15-1.76-.87-2.03-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.07-.15-.67-1.61-.92-2.21-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48s1.07 2.88 1.21 3.08c.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.69.25-1.29.17-1.41-.07-.12-.27-.2-.57-.35z"
                  />
                </svg>
              </button>

              <button
                type="button"
                aria-label="Continue with Facebook (Coming soon)"
                title="Facebook sign-in coming soon"
                disabled={isSubmitting}
                onClick={() =>
                  pushToast('info', 'Facebook sign-in is coming soon. Please use Email or Google.')
                }
                className="group flex h-[46px] items-center justify-center rounded-[10px] border border-[#DDE1E4] bg-white transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[#1877F2]/50 hover:bg-[#F4F8FF] hover:shadow-[0_8px_18px_rgba(24,119,242,0.14)] active:translate-y-0 active:scale-[0.97] cursor-pointer disabled:opacity-60"
              >
                <svg
                  className="h-[22px] w-[22px] transition-transform duration-200 ease-out group-hover:scale-110"
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="11" fill="#1877F2" />
                  <path
                    fill="#FFFFFF"
                    d="M13.6 19.5v-6.6h2.2l.34-2.58H13.6V8.68c0-.75.2-1.25 1.27-1.25h1.36V5.12c-.24-.03-1.05-.1-2-.1-1.97 0-3.32 1.2-3.32 3.41v1.89H8.68v2.58h2.23v6.6h2.69z"
                  />
                </svg>
              </button>
            </div>

            <p className="pt-1 text-center text-[13.5px] text-[#6B7280]">
              {mode === 'login' ? (
                <>
                  New to BillionBiz?{' '}
                  <Link
                    to="/register"
                    className="font-bold text-[#003C2B] underline underline-offset-2 hover:text-[#01414B]"
                  >
                    Create an account
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    className="font-bold text-[#003C2B] underline underline-offset-2 hover:text-[#01414B]"
                  >
                    Sign in
                  </Link>
                </>
              )}
            </p>
          </div>
        )}

        {/* /login PHASE 2: Enter Password + Forgot Password (sends Email OTP) */}
        {step === 'LOGIN_PASSWORD' && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h1 className="text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-[#111827]">
                Enter your password
              </h1>
              <p className="text-[14px] text-[#6B7280]">
                Signing in as <strong className="font-semibold text-[#111827]">{email}</strong>
              </p>
            </div>

            {!accountHasPassword && accountHasGoogle ? (
              <div className="space-y-4">
                <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-[13px] text-amber-900">
                  This account was created with Google Sign-In and does not have a password set yet.
                </div>
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={handleGoogleSignIn}
                  className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#003C2B] px-4 text-[14px] font-bold text-white transition-colors hover:bg-[#002E21] cursor-pointer disabled:opacity-65"
                >
                  {googleBusy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" /> Redirecting to Google…
                    </>
                  ) : (
                    'Continue with Google'
                  )}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleForgotPassword}
                  className="w-full text-center text-[13px] font-semibold text-[#064653] hover:underline cursor-pointer disabled:opacity-60"
                >
                  Set a password with email OTP
                </button>
              </div>
            ) : (
              <form onSubmit={handlePasswordLogin} className="space-y-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="login-password"
                      className="text-[13px] font-semibold text-[#111827]"
                    >
                      Password
                    </label>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleForgotPassword}
                      className="text-[12.5px] font-semibold text-[#064653] hover:text-[#03313A] hover:underline cursor-pointer disabled:opacity-60"
                    >
                      Forgot password?
                    </button>
                  </div>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                    <input
                      id="login-password"
                      ref={loginPasswordRef}
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      required
                      value={password}
                      onFocus={() =>
                        showPassword
                          ? bubu?.onPasswordPeek(true, loginPasswordRef.current)
                          : bubu?.onPasswordFocus()
                      }
                      onBlur={(e) => {
                        if (
                          e.relatedTarget instanceof HTMLElement &&
                          e.relatedTarget.dataset.changeEmail === 'true'
                        ) {
                          return;
                        }
                        bubu?.onPasswordBlur(showPassword);
                      }}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="h-11 w-full rounded-[10px] border border-[#CFD5D8] bg-white pl-10 pr-12 text-[14px] text-[#111827] focus:border-[#064653] focus:outline-none focus:ring-2 focus:ring-[#064653]/15"
                    />
                    <button
                      type="button"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      title={showPassword ? 'Hide password' : 'Show password'}
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        const next = !showPassword;
                        setShowPassword(next);
                        bubu?.onPasswordPeek(next, loginPasswordRef.current);
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#03313A] cursor-pointer"
                    >
                      {showPassword ? (
                        <EyeOff className="h-[18px] w-[18px]" strokeWidth={2} />
                      ) : (
                        <Eye className="h-[18px] w-[18px]" strokeWidth={2} />
                      )}
                    </button>
                  </div>
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#003C2B] px-4 text-[14px] font-bold text-white transition-colors hover:bg-[#002E21] cursor-pointer disabled:opacity-65"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Sign in'}
                </button>
              </form>
            )}

            <button
              type="button"
              data-change-email="true"
              onClick={() => {
                setStep('EMAIL');
                setPassword('');
                setShowPassword(false);
                setConfirmPassword('');
                setShowConfirmPassword(false);
                setError(null);
                bubu?.onReturnToEmail();
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#6B7280] hover:text-[#111827]"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Change email
            </button>
          </div>
        )}

        {/* /login FORGOT PASSWORD — Verify 6-digit Email OTP */}
        {step === 'FORGOT_OTP' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <h1 className="text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-[#111827]">
                Check your email
              </h1>
              <p className="text-[14px] leading-[1.5] text-[#6B7280]">
                We sent a 6-digit code to{' '}
                <strong className="font-semibold text-[#111827]">{email}</strong>. Enter it below to
                reset your password.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold text-[#111827]">Verification code</span>
              <OtpBoxInput
                value={otpCode}
                onChange={(next) => {
                  setOtpCode(next);
                  if (otpError) setOtpError(false);
                  if (error) setError(null);
                }}
                onComplete={(code) => void handleVerifyResetOtp(code)}
                disabled={busy}
                error={otpError}
              />
            </div>

            <button
              type="button"
              disabled={busy || otpCode.length !== 6}
              onClick={() => void handleVerifyResetOtp(otpCode)}
              className="mt-1 flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#003C2B] px-4 text-[14px] font-bold text-white transition-colors hover:bg-[#002E21] cursor-pointer disabled:cursor-not-allowed disabled:bg-[#E5E7EB] disabled:text-[#9CA3AF]"
            >
              {busy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Verifying…
                </>
              ) : (
                'Verify code'
              )}
            </button>

            <div className="flex items-center justify-between pt-1 text-[13px]">
              <button
                type="button"
                onClick={() => {
                  setStep('LOGIN_PASSWORD');
                  setOtpCode('');
                  setOtpError(false);
                  setShowPassword(false);
                  setError(null);
                  bubu?.onReturnToEmail({ keepReturnSuppression: true });
                }}
                className="inline-flex items-center gap-1.5 font-medium text-[#6B7280] transition-colors hover:text-[#111827] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to password
              </button>

              <button
                type="button"
                disabled={resendTimer > 0 || busy}
                onClick={handleResendResetOtp}
                className="font-semibold text-[#064653] transition-colors hover:underline cursor-pointer disabled:cursor-not-allowed disabled:text-[#9CA3AF] disabled:no-underline"
              >
                {resendTimer > 0 ? `Resend in ${resendTimer}s` : 'Resend code'}
              </button>
            </div>
          </div>
        )}

        {/* /login FORGOT PASSWORD — New Password + Confirm Password + Skip */}
        {step === 'RESET_PASSWORD' && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h1 className="text-[26px] font-bold leading-[1.2] tracking-[-0.02em] text-[#111827]">
                Set a new password
              </h1>
              <p className="text-[14px] text-[#6B7280]">
                Your email is verified. Create a new password for{' '}
                <strong className="font-semibold text-[#111827]">{email}</strong>, or skip to sign
                in now.
              </p>
            </div>

            <form onSubmit={handleResetPasswordSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="new-password" className="text-[13px] font-semibold text-[#111827]">
                  New password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                  <input
                    id="new-password"
                    ref={newPasswordRef}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={password}
                    onFocus={() =>
                      showPassword
                        ? bubu?.onPasswordPeek(true, newPasswordRef.current)
                        : bubu?.onPasswordFocus()
                    }
                    onBlur={(e) => {
                      if (e.relatedTarget?.id !== 'confirm-password') {
                        bubu?.onPasswordBlur(showPassword);
                      }
                    }}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="At least 8 characters"
                    className="h-11 w-full rounded-[10px] border border-[#CFD5D8] bg-white pl-10 pr-12 text-[14px] text-[#111827] focus:border-[#064653] focus:outline-none focus:ring-2 focus:ring-[#064653]/15"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide new password' : 'Show new password'}
                    title={showPassword ? 'Hide password' : 'Show password'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      const next = !showPassword;
                      setShowPassword(next);
                      bubu?.onPasswordPeek(next, newPasswordRef.current);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#03313A] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-[18px] w-[18px]" strokeWidth={2} />
                    ) : (
                      <Eye className="h-[18px] w-[18px]" strokeWidth={2} />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="confirm-password"
                  className="text-[13px] font-semibold text-[#111827]"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                  <input
                    id="confirm-password"
                    ref={confirmPasswordRef}
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onFocus={() =>
                      showConfirmPassword
                        ? bubu?.onPasswordPeek(true, confirmPasswordRef.current)
                        : bubu?.onPasswordFocus()
                    }
                    onBlur={(e) => {
                      if (e.relatedTarget?.id !== 'new-password') {
                        bubu?.onPasswordBlur(showConfirmPassword);
                      }
                    }}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Re-enter your new password"
                    className="h-11 w-full rounded-[10px] border border-[#CFD5D8] bg-white pl-10 pr-12 text-[14px] text-[#111827] focus:border-[#064653] focus:outline-none focus:ring-2 focus:ring-[#064653]/15"
                  />
                  <button
                    type="button"
                    aria-label={
                      showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                    title={showConfirmPassword ? 'Hide password' : 'Show password'}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      const next = !showConfirmPassword;
                      setShowConfirmPassword(next);
                      bubu?.onPasswordPeek(next, confirmPasswordRef.current);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#03313A] cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-[18px] w-[18px]" strokeWidth={2} />
                    ) : (
                      <Eye className="h-[18px] w-[18px]" strokeWidth={2} />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy || password.length < 8 || confirmPassword.length < 8}
                className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#003C2B] px-4 text-[14px] font-bold text-white transition-colors hover:bg-[#002E21] cursor-pointer disabled:opacity-60"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Saving password…
                  </>
                ) : (
                  'Save password & continue'
                )}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => finishAfterReset(resetStores)}
                className="flex h-10 w-full items-center justify-center rounded-[10px] border border-[#CFD5D8] bg-white px-4 text-[13px] font-semibold text-[#111827] transition-colors hover:bg-[#FAFAFA] cursor-pointer disabled:opacity-60"
              >
                Skip for now
              </button>
            </form>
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
                <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                <input
                  id="create-password"
                  ref={createPasswordRef}
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={8}
                  value={password}
                  onFocus={() =>
                    showPassword
                      ? bubu?.onPasswordPeek(true, createPasswordRef.current)
                      : bubu?.onPasswordFocus()
                  }
                  onBlur={(e) => {
                    if (
                      e.relatedTarget instanceof HTMLElement &&
                      e.relatedTarget.dataset.changeEmail === 'true'
                    ) {
                      return;
                    }
                    bubu?.onPasswordBlur(showPassword);
                  }}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="At least 8 characters"
                  className="h-11 w-full rounded-[10px] border border-[#CFD5D8] bg-white pl-10 pr-12 text-[14px] text-[#111827] focus:border-[#064653] focus:outline-none focus:ring-2 focus:ring-[#064653]/15"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    const next = !showPassword;
                    setShowPassword(next);
                    bubu?.onPasswordPeek(next, createPasswordRef.current);
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#4B5563] transition-colors hover:bg-[#F3F4F6] hover:text-[#03313A] cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="h-[18px] w-[18px]" strokeWidth={2} />
                  ) : (
                    <Eye className="h-[18px] w-[18px]" strokeWidth={2} />
                  )}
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
              data-change-email="true"
              onClick={() => {
                setStep('EMAIL');
                setPassword('');
                setShowPassword(false);
                setConfirmPassword('');
                setShowConfirmPassword(false);
                setError(null);
                bubu?.onReturnToEmail();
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

              <Button
                type="submit"
                disabled={busy || slugStatus === 'taken'}
                className="h-11 w-full"
              >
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
      <AuthToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
