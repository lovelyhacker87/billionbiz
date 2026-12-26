import { cn } from '@billionbiz/ui';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Store,
  XCircle,
  Zap,
} from 'lucide-react';
import type { V1Plan, V1ProvisionStep } from '../../lib/api';

const MARKETING_URL = (
  (import.meta.env.VITE_MARKETING_URL as string | undefined) || 'https://billionbiz.store'
).replace(/\/$/, '');

const UI_FONT = '"Geist", system-ui, -apple-system, sans-serif';
const SERIF_FONT = '"Newsreader", Georgia, serif';

function formatMinor(minor: number, currency = 'INR'): string {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

interface PlanSelectionPageProps {
  signedInEmail: string | null;
  storeName: string;
  onStoreNameChange: (next: string) => void;
  plans: V1Plan[];
  selectedPlanId: string;
  billingCycle: 'MONTHLY' | 'YEARLY';
  onBillingCycleChange: (next: 'MONTHLY' | 'YEARLY') => void;
  razorpayConfigured: boolean;
  busy: boolean;
  busyPlanId: string | null;
  onSelectAndCheckout: (planId: string) => void;
  onSkipFree: () => void;
  onSwitchAccount: () => void;
}

const PLAN_EXTRA_FEATURES: Record<string, string[]> = {
  starter: [
    'Sub-second storefront on a random URL',
    'Custom domain & free SSL',
    'Visual block editor & instant rollback',
    '0% extra fee on Razorpay / Stripe',
  ],
  growth: [
    'Everything in Starter',
    'Automated Shiprocket courier labels',
    'Abandoned checkout recovery emails',
    'GST invoices & discount engine',
  ],
  scale: [
    'Everything in Growth',
    'Priority workers & edge caching',
    'Advanced analytics & exports',
    'Dedicated onboarding support',
  ],
};

export function PlanSelectionPage({
  signedInEmail,
  storeName,
  onStoreNameChange,
  plans,
  selectedPlanId,
  billingCycle,
  onBillingCycleChange,
  razorpayConfigured,
  busy,
  busyPlanId,
  onSelectAndCheckout,
  onSkipFree,
  onSwitchAccount,
}: PlanSelectionPageProps) {
  return (
    <div
      className="flex min-h-screen flex-col bg-[#F6F4EE] text-[#1B1D1A]"
      style={{ fontFamily: UI_FONT }}
    >
      {/* Top Bar — clean editorial hairline */}
      <header className="sticky top-0 z-30 border-b border-[#DEDBD0] bg-[#F6F4EE]/92 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <a href={MARKETING_URL} className="inline-flex shrink-0 items-center">
            <img
              src="/brand/bb-wordmark-light.svg"
              alt="BillionBiz"
              className="h-6 w-auto object-contain sm:h-7"
            />
          </a>

          {signedInEmail && (
            <div className="flex items-center gap-3 text-[13px]">
              <span className="hidden max-w-[260px] truncate text-[#646660] sm:inline">
                {signedInEmail}
              </span>
              <button
                type="button"
                disabled={busy}
                onClick={onSwitchAccount}
                className="cursor-pointer rounded-[8px] border border-[#DEDBD0] bg-white px-3 py-1.5 text-[12.5px] font-medium text-[#1B1D1A] transition-colors hover:bg-[#EAE8DF] disabled:opacity-60"
              >
                Switch account
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Centered Full-Page Pricing */}
      <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col items-center px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h1
            className="text-[36px] font-medium leading-[1.1] tracking-[-0.02em] text-[#1B1D1A] sm:text-[46px]"
            style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
          >
            Choose your plan
          </h1>
          <p className="mt-3 text-[15px] leading-relaxed text-[#646660] sm:text-[16px]">
            Launch with a 14-day free trial or pick a plan now. Connect your own Razorpay or Stripe
            with 0% extra transaction fees.
          </p>

          {/* Segmented Billing Cycle Toggle */}
          <div className="mt-7 inline-flex rounded-[10px] border border-[#DEDBD0] bg-[#EEEBE2] p-1">
            {(['MONTHLY', 'YEARLY'] as const).map((cycle) => {
              const active = billingCycle === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => onBillingCycleChange(cycle)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-4 py-1.5 text-[13px] font-medium transition-all',
                    active
                      ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                      : 'text-[#4D4F4A] hover:text-[#1B1D1A]',
                  )}
                >
                  <span>{cycle === 'MONTHLY' ? 'Monthly' : 'Yearly'}</span>
                  {cycle === 'YEARLY' && (
                    <span className="rounded-full bg-[#FFECB3] px-2 py-0.5 text-[11px] font-semibold text-[#5D4A10]">
                      Save 20%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Subtle Optional Store Name Field (zero subdomain input) */}
        <div className="mt-8 w-full max-w-md">
          <div className="flex items-center gap-2 rounded-[10px] border border-[#DEDBD0] bg-white px-3.5 py-2 transition-colors focus-within:border-[#064652] focus-within:ring-[3px] focus-within:ring-[#04535A]/15">
            <Store className="h-4 w-4 shrink-0 text-[#646660]" />
            <input
              id="plan-store-name"
              type="text"
              value={storeName}
              onChange={(e) => onStoreNameChange(e.target.value)}
              placeholder="Store name (optional — defaults to My Store)"
              aria-label="Store name (optional)"
              className="h-7 w-full bg-transparent text-[13.5px] text-[#1B1D1A] placeholder:text-[#9B9D96] focus:outline-none"
            />
          </div>
        </div>

        {/* 3-Column Equal-Height Pricing Grid */}
        {plans.length > 0 ? (
          <div className="mt-9 grid w-full max-w-[1040px] gap-5 md:grid-cols-3">
            {plans.map((plan) => {
              const popular = plan.slug === 'growth';
              const isLoading = busy && busyPlanId === plan.id;
              const isSelected = plan.id === selectedPlanId;
              const rawPrice =
                billingCycle === 'MONTHLY' ? plan.priceMonthlyMinor : plan.priceYearlyMinor;
              const perMonthMinor =
                billingCycle === 'YEARLY' ? Math.round(plan.priceYearlyMinor / 12) : rawPrice;
              const features = PLAN_EXTRA_FEATURES[plan.slug] ?? PLAN_EXTRA_FEATURES.starter!;

              return (
                <div
                  key={plan.id}
                  className={cn(
                    'relative flex flex-col rounded-[16px] border bg-white p-7 transition-all',
                    popular
                      ? 'border-[#064652] ring-1 ring-[#064652]/15 shadow-[0_14px_34px_-12px_rgba(3,40,46,0.14)]'
                      : isSelected
                        ? 'border-[#C4C1B6]'
                        : 'border-[#DEDBD0] hover:border-[#C4C1B6]',
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-[19px] font-semibold tracking-[-0.01em] text-[#1B1D1A]">
                      {plan.name}
                    </h2>
                    {popular && (
                      <span className="rounded-full bg-[#FFBC11] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#3A2A00]">
                        Most popular
                      </span>
                    )}
                  </div>

                  <p className="mt-2 min-h-[40px] text-[13.5px] leading-snug text-[#646660]">
                    {plan.description}
                  </p>

                  {/* Price Block */}
                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span
                      className="text-[40px] font-medium leading-none tracking-[-0.015em] text-[#1B1D1A] tabular-nums"
                      style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
                    >
                      {formatMinor(perMonthMinor, plan.currency)}
                    </span>
                    <span className="text-[13px] font-medium text-[#646660]">/ month</span>
                  </div>
                  <p className="mt-1.5 h-4 text-[12px] text-[#646660]">
                    {billingCycle === 'YEARLY'
                      ? `Billed ${formatMinor(rawPrice, plan.currency)} annually`
                      : 'Billed monthly · Cancel anytime'}
                  </p>

                  {/* Direct 1-Click Action Button */}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => onSelectAndCheckout(plan.id)}
                    className={cn(
                      'mt-6 inline-flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] px-4 text-[14px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
                      popular
                        ? 'bg-[#FFBC11] text-[#3A2A00] hover:bg-[#E6A800]'
                        : 'bg-[#064652] text-white hover:bg-[#0F5563]',
                    )}
                  >
                    {isLoading ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" /> Processing…
                      </>
                    ) : razorpayConfigured ? (
                      <>
                        Get {plan.name} <ArrowRight className="h-4 w-4" />
                      </>
                    ) : (
                      <>
                        Start with {plan.name} <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </button>

                  {/* Included Quota + Highlights */}
                  <ul className="mt-7 flex-1 space-y-3 border-t border-[#EAE8DF] pt-6 text-[13.5px] text-[#3D3F3A]">
                    <li className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5A9A20]" />
                      <span>
                        Up to{' '}
                        <strong className="font-semibold text-[#1B1D1A]">
                          {plan.limitsJson.maxProducts.toLocaleString()}
                        </strong>{' '}
                        products
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5A9A20]" />
                      <span>
                        Up to{' '}
                        <strong className="font-semibold text-[#1B1D1A]">
                          {plan.limitsJson.maxStaff}
                        </strong>{' '}
                        staff RBAC seats
                      </span>
                    </li>
                    {features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5A9A20]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mt-10 flex items-center gap-2 text-[14px] text-[#646660]">
            <Loader2 className="h-4 w-4 animate-spin text-[#064652]" /> Loading plans…
          </div>
        )}

        {/* Prominent Free Trial Strip (1-Click Skip) */}
        <div className="mt-8 flex w-full max-w-[1040px] flex-col items-center justify-between gap-4 rounded-[14px] border border-[#DEDBD0] bg-white px-6 py-5 sm:flex-row">
          <div className="flex items-center gap-3 text-center sm:text-left">
            <div className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#E6EFF0] text-[#064652] sm:flex">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <p className="text-[14.5px] font-semibold text-[#1B1D1A]">
                Not ready to commit? Start free for 14 days
              </p>
              <p className="text-[13px] text-[#646660]">
                Explore the full admin dashboard and visual editor — no credit card required.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onSkipFree}
            className="inline-flex h-[42px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[8px] border border-[#DEDBD0] bg-[#FAF8F3] px-5 text-[13.5px] font-semibold text-[#1B1D1A] transition-colors hover:border-[#064652] hover:bg-[#E6EFF0] hover:text-[#064652] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {busy && !busyPlanId ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Launching…
              </>
            ) : (
              <>
                Skip &amp; continue free <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>

        {/* Trust Row */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-x-8 gap-y-3 text-[12.5px] text-[#646660]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#5A9A20]" /> Payments secured by Razorpay
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-4 w-4 text-[#5A9A20]" /> AES-256-GCM per-store vault
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Zap className="h-4 w-4 text-[#5A9A20]" /> Cancel or switch plans anytime
          </span>
        </div>
      </main>

      {/* Subtle Footer */}
      <footer className="border-t border-[#DEDBD0] py-5 text-center text-[12.5px] text-[#646660]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4">
          <a
            href={`${MARKETING_URL}/legal/privacy`}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#064652]"
          >
            Privacy
          </a>
          <span aria-hidden="true">·</span>
          <a
            href={`${MARKETING_URL}/legal/terms`}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#064652]"
          >
            Terms
          </a>
          <span aria-hidden="true">·</span>
          <a
            href={`${MARKETING_URL}/legal/refunds`}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#064652]"
          >
            Refunds
          </a>
          <span aria-hidden="true">·</span>
          <a
            href={`${MARKETING_URL}/contact`}
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#064652]"
          >
            Support
          </a>
        </div>
      </footer>
    </div>
  );
}

interface ProvisioningFullPageProps {
  storeName: string;
  provStatus: 'QUEUED' | 'RUNNING' | 'COMPLETED' | 'FAILED';
  provSteps: V1ProvisionStep[];
  liveStoreUrl: string | null;
}

export function ProvisioningFullPage({
  storeName,
  provStatus,
  provSteps,
  liveStoreUrl,
}: ProvisioningFullPageProps) {
  const displayName = storeName.trim() || 'My Store';
  return (
    <div
      className="flex min-h-screen flex-col items-center justify-center bg-[#F6F4EE] px-4 py-12 text-[#1B1D1A]"
      style={{ fontFamily: UI_FONT }}
    >
      <img
        src="/brand/bb-wordmark-light.svg"
        alt="BillionBiz"
        className="mb-8 h-7 w-auto object-contain"
      />
      <div className="w-full max-w-[460px] rounded-[16px] border border-[#DEDBD0] bg-white p-8 shadow-[0_12px_36px_rgba(3,40,46,0.05)]">
        <div className="space-y-1.5 text-center">
          <h1
            className="text-[32px] font-medium leading-[1.15] text-[#1B1D1A]"
            style={{ fontFamily: SERIF_FONT }}
          >
            {provStatus === 'COMPLETED' ? 'Your store is live!' : 'Building your store…'}
          </h1>
          <p className="text-[14px] text-[#646660]">
            Setting up an isolated storefront for{' '}
            <strong className="font-semibold text-[#1B1D1A]">{displayName}</strong>
          </p>
        </div>

        <ul className="mt-6 space-y-3 rounded-[12px] border border-[#EAE8DF] bg-[#FAF8F3] p-5">
          {provSteps.map((s) => (
            <li key={s.key} className="flex items-center gap-3 text-[14px]">
              {s.status === 'done' ? (
                <CheckCircle2 className="h-5 w-5 shrink-0 text-[#5A9A20]" />
              ) : s.status === 'failed' ? (
                <XCircle className="h-5 w-5 shrink-0 text-[#A8341F]" />
              ) : s.status === 'running' ? (
                <Loader2 className="h-5 w-5 shrink-0 animate-spin text-[#064652]" />
              ) : (
                <span className="h-5 w-5 shrink-0 rounded-full border-2 border-[#DEDBD0]" />
              )}
              <span
                className={cn(
                  s.status === 'done' ? 'font-medium text-[#2C4F0C]' : 'text-[#3D3F3A]',
                )}
              >
                {s.label}
              </span>
            </li>
          ))}
        </ul>

        {liveStoreUrl && (
          <div className="mt-5 text-center">
            <a
              href={liveStoreUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-[#064652] hover:underline"
            >
              {liveStoreUrl} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
