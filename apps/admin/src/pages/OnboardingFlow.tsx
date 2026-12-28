import type { PlanCode } from '@billionbiz/contracts';
import { cn } from '@billionbiz/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { AuthSplitShell } from '../components/auth/AuthSplitShell';
import {
  type AuthToastItem,
  AuthToastStack,
  type AuthToastTone,
} from '../components/auth/AuthToast';
import { BusinessSetupPage, type OnboardingProductKey } from '../components/auth/BusinessSetupPage';
import { OtpBoxInput } from '../components/auth/OtpBoxInput';
import {
  type CheckoutSelection,
  PlanSelectionPage,
  ProvisioningFullPage,
} from '../components/auth/PlanSelectionPage';
import { BubuProvider, useBubuController } from '../components/brand/BubuContext';
import { type V1MeResponse, type V1ProvisionStep, detectLocaleDefaults, v1Api } from '../lib/api';
import { authClient } from '../lib/authClient';

const SLUG_LETTERS = 'abcdefghjkmnpqrstuvwxyz';
const SLUG_ALPHANUM = 'abcdefghjkmnpqrstuvwxyz23456789';

/** Translates technical/raw API, HTTP, Better Auth, and network errors into friendly messages. */
function friendlyAuthError(err: unknown, fallback: string): string {
  const raw = err instanceof Error ? err.message : typeof err === 'string' ? err : fallback;
  const msg = raw.trim();
  if (!msg) return fallback;
  const lower = msg.toLowerCase();

  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    lower.includes('load failed') ||
    lower.includes('err_internet')
  ) {
    return 'Unable to reach our servers. Check your internet connection and try again.';
  }
  if (lower.includes('timeout') || lower.includes('timed out') || lower.includes('aborted')) {
    return 'That took too long to respond. Please try again.';
  }
  if (
    lower.includes('too many requests') ||
    lower.includes('rate limit') ||
    lower.includes('429')
  ) {
    return 'Too many attempts right now. Please wait a minute and try again.';
  }
  if (
    lower.includes('invalid_email_or_password') ||
    lower.includes('invalid password') ||
    lower.includes('wrong password') ||
    lower.includes('incorrect password') ||
    lower.includes('invalid credentials') ||
    lower.includes('invalid email or password')
  ) {
    return 'The password you entered is incorrect. Please try again or reset it.';
  }
  if (lower.includes('user_already_exists') || lower.includes('already exists')) {
    return 'An account with this email already exists. Please sign in instead.';
  }
  if (lower.includes('user_not_found') || lower.includes('account not found')) {
    return 'No account found with this email. Please check the email or create an account.';
  }
  if (lower.includes('expired') && (lower.includes('otp') || lower.includes('code'))) {
    return 'This verification code has expired. Tap Resend code to get a new one.';
  }
  if (lower.includes('invalid') && (lower.includes('otp') || lower.includes('code'))) {
    return 'That verification code is incorrect. Please double-check all 6 digits.';
  }
  if (lower.includes('password') && (lower.includes('short') || lower.includes('8'))) {
    return 'Password must be at least 8 characters long.';
  }
  if (lower.includes('invalid email')) {
    return 'Please enter a valid email address (for example, you@example.com).';
  }
  if (
    lower.includes('502') ||
    lower.includes('503') ||
    lower.includes('504') ||
    lower.includes('500')
  ) {
    return 'Something went wrong on our side. Please try again in a moment.';
  }
  if (lower.includes('unauthorized') || lower.includes('session expired')) {
    return 'Your session expired. Please sign in again.';
  }
  // Hide raw JSON / SCREAMING_SNAKE_CASE error codes from end users
  if (msg.startsWith('{') || /^[A-Z0-9_]{4,}$/.test(msg)) {
    return fallback;
  }
  return msg;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Simple, borderless inline error (Stripe/Linear/Apple style) used across auth steps. */
function InlineFieldError({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-1.5 pt-1 text-[12.5px] leading-[1.45] text-[#A8341F]"
    >
      <AlertCircle className="mt-[2px] h-3.5 w-3.5 shrink-0" strokeWidth={2} />
      <span>
        {message}
        {action ? <> {action}</> : null}
      </span>
    </p>
  );
}

/** Generates a random Shopify-style subdomain (e.g. `k7m2qp-r9`) so signup never blocks on slug conflicts. */
function generateRandomStoreSlug(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  const first = SLUG_LETTERS[bytes[0]! % SLUG_LETTERS.length]!;
  let mid = '';
  for (let i = 1; i <= 5; i++) {
    mid += SLUG_ALPHANUM[bytes[i]! % SLUG_ALPHANUM.length]!;
  }
  const tail =
    SLUG_ALPHANUM[bytes[6]! % SLUG_ALPHANUM.length]! +
    SLUG_ALPHANUM[bytes[7]! % SLUG_ALPHANUM.length]!;
  return `${first}${mid}-${tail}`;
}

type FlowStep =
  | 'EMAIL'
  | 'LOGIN_PASSWORD'
  | 'FORGOT_OTP'
  | 'RESET_PASSWORD'
  | 'CREATE_PASSWORD'
  | 'BUSINESS_SETUP'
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

interface OnboardingFlowProps {
  mode: 'login' | 'register';
  initialMe?: V1MeResponse | null;
  initialChecking?: boolean;
  onSignedOut?: () => void;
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

function OnboardingFlowInner({
  mode,
  initialMe = null,
  initialChecking = false,
  onSignedOut,
  onComplete,
}: OnboardingFlowProps) {
  const navigate = useNavigate();
  const bubu = useBubuController();
  const defaults = detectLocaleDefaults();
  const [step, setStep] = useState<FlowStep>('EMAIL');
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [firstNameError, setFirstNameError] = useState<string | null>(null);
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

  const [rootDomain, setRootDomain] = useState(
    (import.meta.env.VITE_STOREFRONT_DOMAIN as string | undefined) || 'billionbiz.app',
  );
  const [googleEnabled, setGoogleEnabled] = useState(true);
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);

  // Optional store name (subdomain is always auto-generated randomly like Shopify)
  const [storeName, setStoreName] = useState('');

  // Auto-detected defaults sent silently (zero friction signup)
  const [country] = useState(defaults.country);
  const [currency] = useState(defaults.currency);
  const [templateId] = useState<'minimal' | 'boutique' | 'catalog'>('minimal');

  // Selected products chosen in "Set up your business" step (drives tailored plan screen)
  const [selectedProducts, setSelectedProducts] = useState<OnboardingProductKey[]>(['ecom']);
  const handleToggleProduct = useCallback((key: OnboardingProductKey) => {
    setSelectedProducts((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
    );
  }, []);

  // Plan & Billing (Full-page catalog tailored to selectedProducts)
  const [billingCycle, setBillingCycle] = useState<'MONTHLY' | 'YEARLY'>('YEARLY');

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
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [checkingSession, setCheckingSession] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname === '/onboarding' : false,
  );
  const [signedInEmail, setSignedInEmail] = useState<string | null>(null);
  const [isGoogleCompletion, setIsGoogleCompletion] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Only route errors to the bottom-right toaster on post-auth full-screen steps;
  // all login/register/OTP/password steps display clean borderless inline errors.
  useEffect(() => {
    if (!error) return;
    if (step === 'BUSINESS_SETUP' || step === 'PLAN_BILLING' || step === 'PROVISIONING') {
      pushToast('error', error);
      setError(null);
    }
  }, [error, pushToast, step]);

  const emailRef = useRef<HTMLInputElement>(null);
  const firstNameRef = useRef<HTMLInputElement>(null);
  const lastNameRef = useRef<HTMLInputElement>(null);
  const loginPasswordRef = useRef<HTMLInputElement>(null);
  const createPasswordRef = useRef<HTMLInputElement>(null);
  const newPasswordRef = useRef<HTMLInputElement>(null);
  const confirmPasswordRef = useRef<HTMLInputElement>(null);
  const idemKeyRef = useRef<string>('');
  const skipResetOnNextStepRef = useRef(false);
  const pendingStepAfterModeSwitchRef = useRef<FlowStep | null>(null);
  const onCompleteRef = useRef(onComplete);
  onCompleteRef.current = onComplete;
  const isSubmitting = busy || googleBusy;

  const [viewMode, setViewMode] = useState<'login' | 'register'>(mode);
  const handleDisplayModeChange = useCallback((nextMode: 'login' | 'register') => {
    setViewMode(nextMode);
  }, []);

  // Reset transient step/error states strictly AFTER the fluid curtain covers the screen
  // (when viewMode flips), so the old form never flashes or changes before the liquid moves.
  // When redirecting automatically (non-registered email on login -> register phase 2, or
  // already-registered email on register -> login phase 2), preserve email and enter target step!
  const prevViewModeRef = useRef(viewMode);
  useEffect(() => {
    if (prevViewModeRef.current === viewMode) return;
    prevViewModeRef.current = viewMode;
    setError(null);
    setFirstNameError(null);
    setOtpError(false);
    setBusy(false);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    const pendingStep = pendingStepAfterModeSwitchRef.current;
    pendingStepAfterModeSwitchRef.current = null;
    if (pendingStep) {
      skipResetOnNextStepRef.current = true;
      setStep(pendingStep);
      window.setTimeout(() => {
        if (pendingStep === 'CREATE_PASSWORD') firstNameRef.current?.focus();
        else if (pendingStep === 'LOGIN_PASSWORD') loginPasswordRef.current?.focus();
      }, 260);
      return;
    }
    const params = new URLSearchParams(window.location.search);
    const qEmail = params.get('email')?.trim();
    if (qEmail) setEmail(qEmail);
    setStep((cur) =>
      cur === 'BUSINESS_SETUP' || cur === 'PLAN_BILLING' || cur === 'PROVISIONING' ? cur : 'EMAIL',
    );
  }, [viewMode]);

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
        setRazorpayConfigured(res.razorpayConfigured);
      })
      .catch(() => {});
  }, []);

  // Resume existing authenticated session from App's single /v1/auth/me check (no duplicate request).
  // Works identically for BOTH /login and /register Google OAuth callbacks:
  //   - Existing account WITH an active store -> log directly into Admin Dashboard.
  //   - New Google account (even with me.onboarding === null) OR incomplete onboarding
  //     -> seamlessly open STORE_SETUP (or PLAN_BILLING if already saved).
  const resumedSessionRef = useRef(false);
  useEffect(() => {
    const isOAuthCallback =
      typeof window !== 'undefined' && window.location.pathname === '/onboarding';
    setCheckingSession(isOAuthCallback && initialChecking);
    if (initialChecking || resumedSessionRef.current) return;
    resumedSessionRef.current = true;
    if (!initialMe) return;

    const activeStore = initialMe.stores.find((s) => s.status === 'ACTIVE');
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
    setEmail(initialMe.user.email);
    setSignedInEmail(initialMe.user.email);
    if (initialMe.onboarding?.pendingStoreName) {
      setStoreName(initialMe.onboarding.pendingStoreName);
    }
    // New Google OAuth user (no credential password yet): route through the exact same
    // Register Phase 2 step (First Name, Last Name pre-filled from Gmail + Create Password)!
    if (initialMe.hasPassword === false) {
      const parts = (initialMe.user.name || '').trim().split(/\s+/).filter(Boolean);
      setFirstName(parts[0] ?? '');
      setLastName(parts.slice(1).join(' '));
      setIsGoogleCompletion(true);
      setViewMode('register');
      skipResetOnNextStepRef.current = true;
      setStep('CREATE_PASSWORD');
      window.setTimeout(() => {
        if (parts[0]) createPasswordRef.current?.focus();
        else firstNameRef.current?.focus();
      }, 200);
      return;
    }
    setStep('BUSINESS_SETUP');
  }, [initialChecking, initialMe]);

  // Phase 1: Check email existence and route seamlessly without dead-end errors:
  //   - Login + registered email     -> expand inline password field on the SAME login page
  //   - Login + non-registered email -> smoothly transition to Register phase 2 (Name + Password)
  //   - Register + new email         -> go to Register phase 2 (First Name + Last Name + Password)
  //   - Register + existing email    -> smoothly transition to Login phase 2 (inline Password)
  const handleEmailCheck = async (e: FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please enter your email address.');
      bubu?.onError();
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError('Please enter a valid email address (for example, you@example.com).');
      bubu?.onError();
      return;
    }
    setBusy(true);
    setError(null);
    setFirstNameError(null);
    bubu?.onSubmitting(true);

    try {
      const res = await v1Api.identify(cleanEmail, false);
      setEmail(cleanEmail);
      setAccountHasPassword(res.hasPassword);
      setAccountHasGoogle(res.hasGoogle);

      if (mode === 'login') {
        if (!res.exists) {
          // Smoothly jump straight to Register Phase 2 with this email (no "not registered" error!)
          skipResetOnNextStepRef.current = true;
          pendingStepAfterModeSwitchRef.current = 'CREATE_PASSWORD';
          bubu?.onHappyJump();
          setFirstName('');
          setLastName('');
          setPassword('');
          setShowPassword(false);
          navigate({ to: '/register', replace: false });
          return;
        }
        skipResetOnNextStepRef.current = true;
        bubu?.onHappyJump();
        setPassword('');
        setShowPassword(false);
        setStep('LOGIN_PASSWORD');
        if (res.hasPassword || !res.hasGoogle) {
          window.setTimeout(() => loginPasswordRef.current?.focus(), 140);
        }
      } else {
        if (res.exists) {
          // Smoothly jump straight to Login Phase 2 with this email (no "already exists" error!)
          skipResetOnNextStepRef.current = true;
          pendingStepAfterModeSwitchRef.current = 'LOGIN_PASSWORD';
          bubu?.onHappyJump();
          setPassword('');
          setShowPassword(false);
          navigate({ to: '/login', replace: false });
          return;
        }
        skipResetOnNextStepRef.current = true;
        bubu?.onHappyJump();
        setFirstName('');
        setLastName('');
        setPassword('');
        setShowPassword(false);
        setStep('CREATE_PASSWORD');
        window.setTimeout(() => firstNameRef.current?.focus(), 120);
      }
    } catch (err) {
      bubu?.onError();
      setError(friendlyAuthError(err, 'Unable to check this email right now. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const handlePasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) {
      setError('Please enter your password.');
      bubu?.onError();
      return;
    }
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
        setSignedInEmail(email.trim().toLowerCase());
        setTimeout(() => {
          setBusy(false);
          setStep('BUSINESS_SETUP');
        }, 950);
      }
    } catch (err) {
      bubu?.onError();
      setError(friendlyAuthError(err, 'The password you entered is incorrect. Please try again.'));
      setBusy(false);
    }
  };

  const handleRegisterPassword = async (e: FormEvent) => {
    e.preventDefault();
    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();
    let hasErr = false;
    if (!cleanFirst) {
      setFirstNameError('Please enter your first name.');
      hasErr = true;
    } else {
      setFirstNameError(null);
    }
    if (!password) {
      setError('Please create a password to continue.');
      hasErr = true;
    } else if (password.length < 8) {
      setError('Password must be at least 8 characters long.');
      hasErr = true;
    } else {
      setError(null);
    }
    if (hasErr) {
      bubu?.onError();
      if (!cleanFirst) firstNameRef.current?.focus();
      else createPasswordRef.current?.focus();
      return;
    }
    setBusy(true);
    setError(null);
    setFirstNameError(null);
    bubu?.onSubmitting(true);
    try {
      if (isGoogleCompletion) {
        await v1Api.saveOptionalPassword({
          skip: false,
          password,
          firstName: cleanFirst,
          lastName: cleanLast || undefined,
        });
        setIsGoogleCompletion(false);
      } else {
        await v1Api.registerPassword(email, password, cleanFirst, cleanLast || undefined);
      }
      bubu?.onSuccess();
      setSignedInEmail(email);
      setPassword('');
      setTimeout(() => {
        setBusy(false);
        setStep('BUSINESS_SETUP');
      }, 850);
    } catch (err) {
      bubu?.onError();
      setError(
        friendlyAuthError(err, 'Could not create your account right now. Please try again.'),
      );
      setBusy(false);
    }
  };

  const handleSwitchAccount = async () => {
    setBusy(true);
    setError(null);
    try {
      await Promise.allSettled([v1Api.logout(), authClient.signOut()]);
    } finally {
      setSignedInEmail(null);
      setIsGoogleCompletion(false);
      setFirstName('');
      setLastName('');
      onSignedOut?.();
      setStoreName('');
      setPassword('');
      setSelectedProducts(['ecom']);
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
        setError(
          friendlyAuthError(
            result.error.message,
            'Google sign-in is unavailable right now. Please try again or use email.',
          ),
        );
        setGoogleBusy(false);
      }
    } catch (err) {
      setError(
        friendlyAuthError(
          err,
          'Google sign-in is unavailable right now. Please try again or use email.',
        ),
      );
      setGoogleBusy(false);
    }
  };

  const startProvisioningAndPoll = useCallback(
    async (subscriptionId?: string, chosenPlanSlug?: string) => {
      setStep('PROVISIONING');
      setProvStatus('QUEUED');
      if (!idemKeyRef.current) {
        idemKeyRef.current = `prov_${crypto.randomUUID()}`;
      }

      const finalName = storeName.trim().length >= 2 ? storeName.trim() : 'My Store';
      const generatedSlug = generateRandomStoreSlug();
      const mappedPlanCode: PlanCode =
        chosenPlanSlug === 'growth' || chosenPlanSlug === 'hosting_pro'
          ? 'GROWTH'
          : chosenPlanSlug === 'pro' ||
              chosenPlanSlug === 'scale' ||
              chosenPlanSlug === 'max' ||
              chosenPlanSlug === 'hosting_business'
            ? 'SCALE'
            : 'STARTER';
      const { jobId } = await v1Api.provisionStore(
        {
          storeName: finalName,
          slug: generatedSlug,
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
          const finalSlug = status.storeSlug ?? generatedSlug;
          setTimeout(() => {
            onComplete({
              id: status.tenantId,
              name: status.storeName ?? finalName,
              slug: finalSlug,
              domain: status.storeUrl ?? `${finalSlug}.${rootDomain}`,
              planCode: mappedPlanCode,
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
    [country, currency, onComplete, rootDomain, storeName, templateId],
  );

  const handleSkipOrFree = async () => {
    setBusy(true);
    setBusyKey('trial');
    setError(null);
    try {
      await startProvisioningAndPoll(undefined, 'free');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to launch store.');
      setBusy(false);
      setBusyKey(null);
    }
  };

  const handlePlanCheckout = async (selection: CheckoutSelection, triggerKey: string) => {
    setBusy(true);
    setBusyKey(triggerKey);
    setError(null);
    try {
      const checkout = await v1Api.checkoutPlan({
        planSlug: selection.planSlug,
        addonSlugs: selection.addonSlugs,
        billingCycle: selection.billingCycle,
      });

      if (checkout.mode === 'bypass_unconfigured' || checkout.status === 'PAID_DIRECT') {
        await startProvisioningAndPoll(checkout.subscriptionId, selection.planSlug);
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
        theme: { color: '#064652' },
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
            await startProvisioningAndPoll(checkout.subscriptionId, selection.planSlug);
          } catch (err) {
            setError(err instanceof Error ? err.message : 'Payment verification failed.');
            setBusy(false);
            setBusyKey(null);
          }
        },
        modal: {
          ondismiss: () => {
            setBusy(false);
            setBusyKey(null);
          },
        },
      });
      rzp.open();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
      setBusy(false);
      setBusyKey(null);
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
      setError(friendlyAuthError(err, 'Could not send the verification code. Please try again.'));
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
      setError(friendlyAuthError(err, 'Could not resend the verification code. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyResetOtp = async (code: string) => {
    if (busy) return;
    if (code.length !== 6) {
      bubu?.onError();
      setOtpError(true);
      setError('Please enter all 6 digits of the verification code.');
      return;
    }
    setBusy(true);
    setError(null);
    setOtpError(false);
    bubu?.onSubmitting(true);
    try {
      const res = await v1Api.verifyOtp(email, code);
      skipResetOnNextStepRef.current = true;
      bubu?.onHappyJump();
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
      setError(
        friendlyAuthError(err, 'That verification code is incorrect or expired. Please try again.'),
      );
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
      setStep('BUSINESS_SETUP');
    }
  };

  const handleResetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) {
      bubu?.onError();
      setError('Please enter a new password.');
      return;
    }
    if (password.length < 8) {
      bubu?.onError();
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (!confirmPassword) {
      bubu?.onError();
      setError('Please re-enter your new password to confirm.');
      return;
    }
    if (password !== confirmPassword) {
      bubu?.onError();
      setError('Passwords do not match. Please try again.');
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
      setError(friendlyAuthError(err, 'Could not update your password. Please try again.'));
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
      // Never carry a stale loading spinner across phase transitions
      setBusy(false);
      if (skipResetOnNextStepRef.current) {
        skipResetOnNextStepRef.current = false;
        return;
      }
      if (step !== 'PROVISIONING') {
        resetBubuToNormal?.({ keepReturnSuppression: isPasswordStep });
      }
    }
  }, [step, isPasswordStep, setBubuPasswordStepActive, resetBubuToNormal]);

  if (!checkingSession && step === 'BUSINESS_SETUP') {
    return (
      <>
        <BusinessSetupPage
          userEmail={signedInEmail || email || null}
          selectedProducts={selectedProducts}
          onToggleProduct={handleToggleProduct}
          busy={busy}
          busyKey={busyKey}
          onContinue={() => setStep('PLAN_BILLING')}
          onSkipFree={() => void handleSkipOrFree()}
          onSignOut={() => void handleSwitchAccount()}
        />
        <AuthToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (!checkingSession && step === 'PLAN_BILLING') {
    return (
      <>
        <PlanSelectionPage
          signedInEmail={signedInEmail || email || null}
          selectedProducts={selectedProducts}
          onEditProducts={() => setStep('BUSINESS_SETUP')}
          storeName={storeName}
          onStoreNameChange={setStoreName}
          billingCycle={billingCycle}
          onBillingCycleChange={setBillingCycle}
          razorpayConfigured={razorpayConfigured}
          busy={busy}
          busyKey={busyKey}
          onCheckout={(selection, triggerKey) => void handlePlanCheckout(selection, triggerKey)}
          onSkipFree={() => void handleSkipOrFree()}
          onSwitchAccount={() => void handleSwitchAccount()}
        />
        <AuthToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  if (step === 'PROVISIONING') {
    return (
      <>
        <ProvisioningFullPage
          storeName={storeName}
          provStatus={provStatus}
          provSteps={provSteps}
          liveStoreUrl={liveStoreUrl}
        />
        <AuthToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <>
      <AuthSplitShell mode={mode} onDisplayModeChange={handleDisplayModeChange}>
        {/* Checking post-OAuth session before rendering step 1 */}
        {checkingSession && (
          <div className="flex flex-col items-center justify-center gap-3 py-14 text-center">
            <Loader2 className="h-5 w-5 animate-spin text-[var(--bb-primary)]" />
            <p className="text-[14px] font-medium text-[var(--bb-text-secondary)]">
              Finishing sign-in…
            </p>
          </div>
        )}

        {/* /login (Phase 1 Email + Phase 2 inline Password) & /register (Phase 1 Email) */}
        {!checkingSession && (step === 'EMAIL' || step === 'LOGIN_PASSWORD') && (
          <div className="space-y-4 sm:space-y-5">
            <div className="space-y-1.5 sm:space-y-2">
              <h1 className="text-[29px] font-bold leading-[1.12] tracking-[-0.025em] text-[#1B1D1A] sm:text-[34px]">
                {viewMode === 'login' ? (
                  'Log in to BillionBiz'
                ) : (
                  <>
                    Create your
                    <br />
                    BillionBiz account
                  </>
                )}
              </h1>
              <p className="text-[14px] leading-[1.46] text-[#646660] sm:text-[14.5px]">
                {viewMode === 'login'
                  ? step === 'LOGIN_PASSWORD'
                    ? 'Enter your password to finish signing in.'
                    : 'Sign in to your BillionBiz account to continue.'
                  : 'Get started in seconds. Set up your business next.'}
              </p>
            </div>

            {viewMode === 'login' &&
            step === 'LOGIN_PASSWORD' &&
            !accountHasPassword &&
            accountHasGoogle ? (
              <div className="space-y-3.5 pt-0.5 sm:pt-1">
                <div className="space-y-1.5">
                  <label htmlFor="auth-email" className="text-[13px] font-semibold text-[#1B1D1A]">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646660]" />
                    <input
                      id="auth-email"
                      ref={emailRef}
                      type="text"
                      inputMode="email"
                      autoComplete="email"
                      value={email}
                      onFocus={(e) => {
                        if (!isSubmitting) bubu?.onEmailFocus(e.currentTarget);
                      }}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        setStep('EMAIL');
                        setPassword('');
                        setShowPassword(false);
                        setError(null);
                        bubu?.onClearError();
                      }}
                      placeholder="you@example.com"
                      className="h-[46px] w-full rounded-[12px] border border-[#8F9189] bg-white pl-10 pr-4 text-[14.5px] text-[#1B1D1A] placeholder:text-[#9B9D96] transition-colors hover:border-[#064652] focus:border-[#064652] focus:outline-none focus:ring-2 focus:ring-[#064652]/15 sm:h-[48px]"
                    />
                  </div>
                </div>
                <p className="text-[13px] leading-relaxed text-[#646660]">
                  This account uses Google Sign-In and doesn&apos;t have a password yet.
                </p>
                <button
                  type="button"
                  disabled={googleBusy}
                  onClick={handleGoogleSignIn}
                  className="flex h-[46px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#064652] px-4 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#0F5563] cursor-pointer disabled:opacity-65 sm:h-[48px]"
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
                  className="w-full text-center text-[13px] font-semibold text-[#064652] hover:text-[#053B45] hover:underline cursor-pointer disabled:opacity-60"
                >
                  Set a password with email code
                </button>
              </div>
            ) : (
              <form
                onSubmit={
                  viewMode === 'login' && step === 'LOGIN_PASSWORD'
                    ? handlePasswordLogin
                    : handleEmailCheck
                }
                noValidate
                className="space-y-3.5 pt-0.5 sm:pt-1"
              >
                <div className="space-y-1.5">
                  <label htmlFor="auth-email" className="text-[13px] font-semibold text-[#1B1D1A]">
                    Email address
                  </label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646660]" />
                    <input
                      id="auth-email"
                      ref={emailRef}
                      type="text"
                      inputMode="email"
                      autoComplete="email"
                      value={email}
                      onFocus={(e) => {
                        if (!isSubmitting) bubu?.onEmailFocus(e.currentTarget);
                      }}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        bubu?.onClearError();
                        if (step === 'LOGIN_PASSWORD') {
                          setStep('EMAIL');
                          setPassword('');
                          setShowPassword(false);
                        }
                        if (error) setError(null);
                      }}
                      placeholder="you@example.com"
                      className={cn(
                        'h-[46px] w-full rounded-[12px] border bg-white pl-10 pr-4 text-[14.5px] text-[#1B1D1A] placeholder:text-[#9B9D96] transition-colors focus:outline-none focus:ring-2 sm:h-[48px]',
                        error && step === 'EMAIL'
                          ? 'border-[#A8341F] focus:border-[#A8341F] focus:ring-[#A8341F]/15'
                          : 'border-[#8F9189] hover:border-[#064652] focus:border-[#064652] focus:ring-[#064652]/15',
                      )}
                    />
                  </div>
                  {step === 'EMAIL' && error && <InlineFieldError message={error} />}
                </div>

                {/* Smooth inline Phase 2 password reveal directly beneath Email on /login */}
                <div
                  className={cn(
                    'grid transition-all duration-300 ease-out',
                    viewMode === 'login' && step === 'LOGIN_PASSWORD'
                      ? 'grid-rows-[1fr] opacity-100'
                      : 'grid-rows-[0fr] opacity-0 pointer-events-none',
                  )}
                  aria-hidden={!(viewMode === 'login' && step === 'LOGIN_PASSWORD')}
                >
                  <div className="overflow-hidden">
                    <div className="space-y-1.5 pt-0.5">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="login-password"
                          className="text-[13px] font-semibold text-[#1B1D1A]"
                        >
                          Password
                        </label>
                        <button
                          type="button"
                          disabled={busy}
                          tabIndex={viewMode === 'login' && step === 'LOGIN_PASSWORD' ? 0 : -1}
                          onClick={handleForgotPassword}
                          className="text-[12.5px] font-semibold text-[#064652] hover:text-[#053B45] hover:underline cursor-pointer disabled:opacity-60"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646660]" />
                        <input
                          id="login-password"
                          ref={loginPasswordRef}
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          tabIndex={viewMode === 'login' && step === 'LOGIN_PASSWORD' ? 0 : -1}
                          value={password}
                          onFocus={() => {
                            if (isSubmitting) return;
                            if (showPassword) bubu?.onPasswordPeek(true, loginPasswordRef.current);
                            else bubu?.onPasswordFocus();
                          }}
                          onBlur={(e) => {
                            if (isSubmitting) return;
                            if (
                              e.relatedTarget instanceof HTMLElement &&
                              e.relatedTarget.dataset.changeEmail === 'true'
                            ) {
                              return;
                            }
                            bubu?.onPasswordBlur(showPassword);
                          }}
                          onChange={(e) => {
                            setPassword(e.target.value);
                            bubu?.onClearError();
                            if (error) setError(null);
                          }}
                          placeholder="Enter your password"
                          className={cn(
                            'h-[46px] w-full rounded-[12px] border bg-white pl-10 pr-12 text-[14.5px] text-[#1B1D1A] placeholder:text-[#9B9D96] transition-colors focus:outline-none focus:ring-2 sm:h-[48px]',
                            error && step === 'LOGIN_PASSWORD'
                              ? 'border-[#A8341F] focus:border-[#A8341F] focus:ring-[#A8341F]/15'
                              : 'border-[#8F9189] hover:border-[#064652] focus:border-[#064652] focus:ring-[#064652]/15',
                          )}
                        />
                        <button
                          type="button"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          title={showPassword ? 'Hide password' : 'Show password'}
                          tabIndex={viewMode === 'login' && step === 'LOGIN_PASSWORD' ? 0 : -1}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            const next = !showPassword;
                            setShowPassword(next);
                            bubu?.onPasswordPeek(next, loginPasswordRef.current);
                          }}
                          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#4D4F4A] transition-colors hover:bg-[#EAE8DF] hover:text-[#03313A] cursor-pointer"
                        >
                          {showPassword ? (
                            <EyeOff className="h-[18px] w-[18px]" strokeWidth={2} />
                          ) : (
                            <Eye className="h-[18px] w-[18px]" strokeWidth={2} />
                          )}
                        </button>
                      </div>
                      {step === 'LOGIN_PASSWORD' && error && <InlineFieldError message={error} />}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex h-[46px] w-full items-center justify-center gap-2 rounded-[12px] bg-[#064652] px-4 text-[14.5px] font-semibold text-white transition-all duration-200 hover:bg-[#0F5563] cursor-pointer disabled:cursor-not-allowed disabled:opacity-65 sm:h-[48px]"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />{' '}
                      {step === 'LOGIN_PASSWORD' ? 'Signing in…' : 'Checking email…'}
                    </>
                  ) : step === 'LOGIN_PASSWORD' ? (
                    'Sign in'
                  ) : (
                    <>
                      Continue <ArrowRight className="h-4 w-4" strokeWidth={2.3} />
                    </>
                  )}
                </button>
              </form>
            )}

            <div className="relative flex items-center py-0.5 sm:py-1">
              <div className="flex-1 border-t border-[#DEDBD0]" />
              <span className="px-3.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#646660]">
                or
              </span>
              <div className="flex-1 border-t border-[#DEDBD0]" />
            </div>

            {/* Compact centered social icon buttons (no stretched empty pill width) */}
            <div className="flex items-center justify-center gap-4">
              <button
                type="button"
                aria-label="Continue with Google"
                title="Continue with Google"
                disabled={isSubmitting}
                onClick={handleGoogleSignIn}
                className="group flex h-[48px] w-[48px] items-center justify-center rounded-full border border-[#DEDBD0] bg-white shadow-[0_2px_8px_rgba(3,40,46,0.05)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[#064652]/45 hover:shadow-[0_8px_18px_rgba(3,40,46,0.1)] active:translate-y-0 active:scale-[0.96] cursor-pointer disabled:cursor-not-allowed disabled:opacity-65 sm:h-[50px] sm:w-[50px]"
              >
                {googleBusy ? (
                  <Loader2 className="h-5 w-5 animate-spin text-[#064652]" />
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
                className="group flex h-[48px] w-[48px] items-center justify-center rounded-full border border-[#DEDBD0] bg-white shadow-[0_2px_8px_rgba(3,40,46,0.05)] transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-[#25D366]/60 hover:shadow-[0_8px_18px_rgba(37,211,102,0.16)] active:translate-y-0 active:scale-[0.96] cursor-pointer disabled:opacity-60 sm:h-[50px] sm:w-[50px]"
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
            </div>

            <div className="pt-1.5 text-[14px] text-[#646660] sm:pt-2">
              {viewMode === 'login' ? (
                <>
                  New to BillionBiz?{' '}
                  <Link
                    to="/register"
                    className="font-semibold text-[#064652] underline underline-offset-4 hover:text-[#053B45]"
                  >
                    Create an account
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <Link
                    to="/login"
                    className="font-semibold text-[#064652] underline underline-offset-4 hover:text-[#053B45]"
                  >
                    Log in
                  </Link>
                </>
              )}
            </div>
          </div>
        )}

        {/* /login FORGOT PASSWORD — Verify 6-digit Email OTP */}
        {step === 'FORGOT_OTP' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1.5">
              <h1
                className="text-[28px] font-medium leading-[1.18] tracking-[-0.012em] text-[#1B1D1A]"
                style={{ fontFamily: "'Newsreader', Georgia, serif" }}
              >
                Check your email
              </h1>
              <p className="text-[14px] leading-[1.5] text-[#646660]">
                We sent a 6-digit code to{' '}
                <strong className="font-semibold text-[#1B1D1A]">{email}</strong>. Enter it below to
                reset your password.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[13px] font-semibold text-[#1B1D1A]">Verification code</span>
              <OtpBoxInput
                value={otpCode}
                onChange={(next) => {
                  setOtpCode(next);
                  bubu?.onClearError();
                  if (otpError) setOtpError(false);
                  if (error) setError(null);
                }}
                onComplete={(code) => void handleVerifyResetOtp(code)}
                disabled={busy}
                error={otpError}
              />
              {error && <InlineFieldError message={error} />}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleVerifyResetOtp(otpCode)}
              className="mt-1 flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#064652] px-4 text-[14px] font-bold text-white transition-colors hover:bg-[#0F5563] cursor-pointer disabled:cursor-not-allowed disabled:opacity-65"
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
                className="inline-flex items-center gap-1.5 font-medium text-[#646660] transition-colors hover:text-[#1B1D1A] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Back to password
              </button>

              <button
                type="button"
                disabled={resendTimer > 0 || busy}
                onClick={handleResendResetOtp}
                className="font-semibold text-[#064653] transition-colors hover:underline cursor-pointer disabled:cursor-not-allowed disabled:text-[#9B9D96] disabled:no-underline"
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
              <h1
                className="text-[28px] font-medium leading-[1.18] tracking-[-0.012em] text-[#1B1D1A]"
                style={{ fontFamily: "'Newsreader', Georgia, serif" }}
              >
                Set a new password
              </h1>
              <p className="text-[14px] text-[#646660]">
                Your email is verified. Create a new password for{' '}
                <strong className="font-semibold text-[#1B1D1A]">{email}</strong>, or skip to sign
                in now.
              </p>
            </div>

            <form onSubmit={handleResetPasswordSubmit} noValidate className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="new-password" className="text-[13px] font-semibold text-[#1B1D1A]">
                  New password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646660]" />
                  <input
                    id="new-password"
                    ref={newPasswordRef}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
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
                    onChange={(e) => {
                      setPassword(e.target.value);
                      bubu?.onClearError();
                    }}
                    placeholder="At least 8 characters"
                    className="h-11 w-full rounded-[10px] border border-[#8F9189] bg-white pl-10 pr-12 text-[14px] text-[#1B1D1A] focus:border-[#064653] focus:outline-none focus:ring-2 focus:ring-[#064653]/15"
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#4D4F4A] transition-colors hover:bg-[#EAE8DF] hover:text-[#03313A] cursor-pointer"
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
                  className="text-[13px] font-semibold text-[#1B1D1A]"
                >
                  Confirm password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646660]" />
                  <input
                    id="confirm-password"
                    ref={confirmPasswordRef}
                    type={showConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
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
                    onChange={(e) => {
                      setConfirmPassword(e.target.value);
                      bubu?.onClearError();
                      if (error) setError(null);
                    }}
                    placeholder="Re-enter your new password"
                    className={cn(
                      'h-11 w-full rounded-[10px] border bg-white pl-10 pr-12 text-[14px] text-[#1B1D1A] focus:outline-none focus:ring-2',
                      error
                        ? 'border-[#A8341F] focus:border-[#A8341F] focus:ring-[#A8341F]/15'
                        : 'border-[#8F9189] focus:border-[#064653] focus:ring-[#064653]/15',
                    )}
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#4D4F4A] transition-colors hover:bg-[#EAE8DF] hover:text-[#03313A] cursor-pointer"
                  >
                    {showConfirmPassword ? (
                      <EyeOff className="h-[18px] w-[18px]" strokeWidth={2} />
                    ) : (
                      <Eye className="h-[18px] w-[18px]" strokeWidth={2} />
                    )}
                  </button>
                </div>
                {error && <InlineFieldError message={error} />}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex h-[44px] w-full items-center justify-center gap-2 rounded-[10px] bg-[#064652] px-4 text-[14px] font-bold text-white transition-colors hover:bg-[#0F5563] cursor-pointer disabled:opacity-60"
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
                className="flex h-10 w-full items-center justify-center rounded-[10px] border border-[#8F9189] bg-white px-4 text-[13px] font-semibold text-[#1B1D1A] transition-colors hover:bg-[#FAF8F3] cursor-pointer disabled:opacity-60"
              >
                Skip for now
              </button>
            </form>
          </div>
        )}

        {/* /register PHASE 2: First Name, Last Name & Create Password (NO OTP) */}
        {step === 'CREATE_PASSWORD' && (
          <div className="space-y-5">
            <div className="space-y-1.5">
              <h1 className="text-[28px] font-bold leading-[1.12] tracking-[-0.025em] text-[#1B1D1A] sm:text-[32px]">
                Complete your account
              </h1>
              <p className="text-[14px] leading-[1.46] text-[#646660]">
                Setting up <strong className="font-semibold text-[#1B1D1A]">{email}</strong>
              </p>
            </div>

            <form onSubmit={handleRegisterPassword} noValidate className="space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label
                    htmlFor="register-first-name"
                    className="text-[13px] font-semibold text-[#1B1D1A]"
                  >
                    First name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646660]" />
                    <input
                      id="register-first-name"
                      ref={firstNameRef}
                      type="text"
                      autoComplete="given-name"
                      value={firstName}
                      onFocus={(e) => {
                        if (!isSubmitting) bubu?.onEmailFocus(e.currentTarget);
                      }}
                      onChange={(e) => {
                        setFirstName(e.target.value);
                        bubu?.onClearError();
                        if (firstNameError) setFirstNameError(null);
                      }}
                      placeholder="First name"
                      className={cn(
                        'h-[46px] w-full rounded-[12px] border bg-white pl-10 pr-3.5 text-[14.5px] text-[#1B1D1A] placeholder:text-[#9B9D96] transition-colors focus:outline-none focus:ring-2 sm:h-[48px]',
                        firstNameError
                          ? 'border-[#A8341F] focus:border-[#A8341F] focus:ring-[#A8341F]/15'
                          : 'border-[#8F9189] hover:border-[#064652] focus:border-[#064652] focus:ring-[#064652]/15',
                      )}
                    />
                  </div>
                  {firstNameError && <InlineFieldError message={firstNameError} />}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="register-last-name"
                    className="text-[13px] font-semibold text-[#1B1D1A]"
                  >
                    Last name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646660]" />
                    <input
                      id="register-last-name"
                      ref={lastNameRef}
                      type="text"
                      autoComplete="family-name"
                      value={lastName}
                      onFocus={(e) => {
                        if (!isSubmitting) bubu?.onEmailFocus(e.currentTarget);
                      }}
                      onChange={(e) => {
                        setLastName(e.target.value);
                        bubu?.onClearError();
                      }}
                      placeholder="Last name"
                      className="h-[46px] w-full rounded-[12px] border border-[#8F9189] bg-white pl-10 pr-3.5 text-[14.5px] text-[#1B1D1A] placeholder:text-[#9B9D96] transition-colors hover:border-[#064652] focus:border-[#064652] focus:outline-none focus:ring-2 focus:ring-[#064652]/15 sm:h-[48px]"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="create-password"
                  className="text-[13px] font-semibold text-[#1B1D1A]"
                >
                  Create password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#646660]" />
                  <input
                    id="create-password"
                    ref={createPasswordRef}
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onFocus={() => {
                      if (isSubmitting) return;
                      if (showPassword) bubu?.onPasswordPeek(true, createPasswordRef.current);
                      else bubu?.onPasswordFocus();
                    }}
                    onBlur={(e) => {
                      if (isSubmitting) return;
                      if (
                        e.relatedTarget instanceof HTMLElement &&
                        e.relatedTarget.dataset.changeEmail === 'true'
                      ) {
                        return;
                      }
                      bubu?.onPasswordBlur(showPassword);
                    }}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      bubu?.onClearError();
                      if (error) setError(null);
                    }}
                    placeholder="At least 8 characters"
                    className={cn(
                      'h-[46px] w-full rounded-[12px] border bg-white pl-10 pr-12 text-[14.5px] text-[#1B1D1A] placeholder:text-[#9B9D96] transition-colors focus:outline-none focus:ring-2 sm:h-[48px]',
                      error
                        ? 'border-[#A8341F] focus:border-[#A8341F] focus:ring-[#A8341F]/15'
                        : 'border-[#8F9189] hover:border-[#064652] focus:border-[#064652] focus:ring-[#064652]/15',
                    )}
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
                    className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#4D4F4A] transition-colors hover:bg-[#EAE8DF] hover:text-[#03313A] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="h-[18px] w-[18px]" strokeWidth={2} />
                    ) : (
                      <Eye className="h-[18px] w-[18px]" strokeWidth={2} />
                    )}
                  </button>
                </div>
                {error && <InlineFieldError message={error} />}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-[12px] bg-[#064652] px-4 text-[14.5px] font-semibold text-white transition-colors hover:bg-[#0F5563] disabled:cursor-not-allowed disabled:opacity-65 sm:h-[48px]"
              >
                {busy ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Creating account…
                  </>
                ) : (
                  <>
                    Create account <ArrowRight className="h-4 w-4" strokeWidth={2.3} />
                  </>
                )}
              </button>
            </form>

            <button
              type="button"
              data-change-email="true"
              onClick={() => {
                if (isGoogleCompletion) {
                  void handleSwitchAccount();
                  return;
                }
                setStep('EMAIL');
                setFirstName('');
                setLastName('');
                setFirstNameError(null);
                setPassword('');
                setShowPassword(false);
                setConfirmPassword('');
                setShowConfirmPassword(false);
                setError(null);
                bubu?.onReturnToEmail();
              }}
              className="inline-flex items-center gap-1.5 text-[13px] font-medium text-[#646660] hover:text-[#1B1D1A] cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />{' '}
              {isGoogleCompletion ? 'Use a different account' : 'Change email'}
            </button>
          </div>
        )}
      </AuthSplitShell>
      <AuthToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
