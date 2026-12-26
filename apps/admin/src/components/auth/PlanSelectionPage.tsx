import {
  type AddonAppGroup,
  CATALOG_ADDONS,
  CATALOG_PLANS,
  type CatalogPlanDef,
  type ProductCategory,
  computeCheckoutTotals,
  getCyclePriceMinor,
} from '@billionbiz/contracts';
import { cn } from '@billionbiz/ui';
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  ShieldCheck,
  Sparkles,
  Store,
  XCircle,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { V1ProvisionStep } from '../../lib/api';

const MARKETING_URL = (
  (import.meta.env.VITE_MARKETING_URL as string | undefined) || 'https://billionbiz.store'
).replace(/\/$/, '');

const UI_FONT = '"Geist", system-ui, -apple-system, sans-serif';
const SERIF_FONT = '"Newsreader", Georgia, serif';

function formatInr(minor: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

export interface CheckoutSelection {
  planSlug: string;
  addonSlugs: string[];
  billingCycle: 'MONTHLY' | 'YEARLY';
}

interface PlanSelectionPageProps {
  signedInEmail: string | null;
  storeName: string;
  onStoreNameChange: (next: string) => void;
  billingCycle: 'MONTHLY' | 'YEARLY';
  onBillingCycleChange: (next: 'MONTHLY' | 'YEARLY') => void;
  razorpayConfigured: boolean;
  busy: boolean;
  busyKey: string | null;
  onCheckout: (selection: CheckoutSelection, triggerKey: string) => void;
  onSkipFree: () => void;
  onSwitchAccount: () => void;
}

const ADDON_GROUPS: Array<{
  group: AddonAppGroup;
  title: string;
  subtitle: string;
  icon: typeof Store;
}> = [
  {
    group: 'pos',
    title: 'Counter (POS)',
    subtitle: 'In-store billing registers & cashier PIN access',
    icon: Store,
  },
  {
    group: 'bookings',
    title: 'Appointments',
    subtitle: 'Service calendars, packages & video calls',
    icon: CalendarDays,
  },
];

function PlanCard({
  plan,
  billingCycle,
  selected,
  busy,
  isLoading,
  razorpayConfigured,
  onSelect,
  onInstantCheckout,
}: {
  plan: CatalogPlanDef;
  billingCycle: 'MONTHLY' | 'YEARLY';
  selected: boolean;
  busy: boolean;
  isLoading: boolean;
  razorpayConfigured: boolean;
  onSelect: () => void;
  onInstantCheckout: () => void;
}) {
  const popular = Boolean(plan.popular);
  const fullCycleMinor = getCyclePriceMinor(plan, billingCycle);
  const perMonthMinor =
    billingCycle === 'YEARLY' ? Math.round(plan.priceYearlyMinor / 12) : plan.priceMonthlyMinor;
  const isFree = fullCycleMinor === 0;

  return (
    <div
      className={cn(
        'relative flex flex-col rounded-[16px] border bg-white p-6 transition-all sm:p-7',
        popular
          ? 'border-[#064652] ring-1 ring-[#064652]/15 shadow-[0_14px_34px_-12px_rgba(3,40,46,0.14)]'
          : selected
            ? 'border-[#064652] bg-[#FAF8F3]/60'
            : 'border-[#DEDBD0] hover:border-[#C4C1B6]',
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={onSelect}
          className="cursor-pointer text-left focus:outline-none"
        >
          <h2 className="text-[18px] font-semibold tracking-[-0.01em] text-[#1B1D1A]">
            {plan.name}
          </h2>
        </button>
        {popular ? (
          <span className="shrink-0 rounded-full bg-[#FFBC11] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#3A2A00]">
            Most popular
          </span>
        ) : selected ? (
          <span className="shrink-0 rounded-full bg-[#E6EFF0] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#064652]">
            Selected
          </span>
        ) : null}
      </div>

      <p className="mt-1.5 min-h-[40px] text-[13.5px] leading-snug text-[#646660]">
        {plan.description}
      </p>

      {/* Price */}
      <div className="mt-5 flex items-baseline gap-1.5">
        <span
          className="text-[38px] font-medium leading-none tracking-[-0.015em] text-[#1B1D1A] tabular-nums"
          style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
        >
          {formatInr(perMonthMinor)}
        </span>
        <span className="text-[13px] font-medium text-[#646660]">/ month</span>
      </div>
      <p className="mt-1.5 h-4 text-[12px] text-[#646660]">
        {isFree
          ? 'Free forever · no card required'
          : billingCycle === 'YEARLY'
            ? `${formatInr(fullCycleMinor)} billed yearly`
            : 'Billed monthly · excl. 18% GST'}
      </p>

      {/* Instant 1-Click Checkout Button on Every Plan Card */}
      <button
        type="button"
        disabled={busy}
        onClick={onInstantCheckout}
        className={cn(
          'mt-6 inline-flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[8px] px-4 text-[13.5px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-60',
          popular
            ? 'bg-[#FFBC11] text-[#3A2A00] hover:bg-[#E6A800]'
            : isFree
              ? 'border border-[#DEDBD0] bg-[#FAF8F3] text-[#1B1D1A] hover:border-[#064652] hover:text-[#064652]'
              : 'bg-[#064652] text-white hover:bg-[#0F5563]',
        )}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Processing…
          </>
        ) : (
          <>
            {razorpayConfigured || isFree ? plan.ctaLabel : `Start with ${plan.name}`}
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>

      {/* Crisp Minimal Highlights (max 4 bullets per card) */}
      <ul className="mt-6 flex-1 space-y-2.5 border-t border-[#EAE8DF] pt-5 text-[13px] text-[#3D3F3A]">
        {plan.highlights.map((feat) => (
          <li key={feat} className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5A9A20]" />
            <span>{feat}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlanSelectionPage({
  signedInEmail,
  storeName,
  onStoreNameChange,
  billingCycle,
  onBillingCycleChange,
  razorpayConfigured,
  busy,
  busyKey,
  onCheckout,
  onSkipFree,
  onSwitchAccount,
}: PlanSelectionPageProps) {
  const [category, setCategory] = useState<ProductCategory>('ecom');
  const [showMoreEcom, setShowMoreEcom] = useState(false);
  const [selectedPlanByCat, setSelectedPlanByCat] = useState<Record<ProductCategory, string>>({
    ecom: 'growth',
    hosting: 'hosting_pro',
  });
  const [selectedAddons, setSelectedAddons] = useState<Partial<Record<AddonAppGroup, string>>>({});

  const allCategoryPlans = CATALOG_PLANS.filter((p) => p.category === category);
  const corePlans =
    category === 'ecom' ? allCategoryPlans.filter((p) => p.coreTier) : allCategoryPlans;
  const extraEcomPlans = category === 'ecom' ? allCategoryPlans.filter((p) => !p.coreTier) : [];

  const activePlanSlug = selectedPlanByCat[category]!;
  const activePlan =
    CATALOG_PLANS.find((p) => p.slug === activePlanSlug) ?? corePlans[1] ?? corePlans[0]!;
  const activeAddonObjects = Object.values(selectedAddons)
    .map((slug) => CATALOG_ADDONS.find((a) => a.slug === slug))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));
  const activeAddonSlugs = activeAddonObjects.map((a) => a.slug);
  const hasAddons = activeAddonObjects.length > 0;
  const totals = computeCheckoutTotals(activePlan, activeAddonObjects, billingCycle);

  const toggleAddon = (group: AddonAppGroup) => {
    setSelectedAddons((prev) => {
      if (prev[group]) {
        const next = { ...prev };
        delete next[group];
        return next;
      }
      const firstInGroup = CATALOG_ADDONS.find((a) => a.group === group);
      return firstInGroup ? { ...prev, [group]: firstInGroup.slug } : prev;
    });
  };

  return (
    <div
      className={cn('flex min-h-screen flex-col bg-[#F6F4EE] text-[#1B1D1A]', hasAddons && 'pb-28')}
      style={{ fontFamily: UI_FONT }}
    >
      {/* Clean Hairline Top Bar */}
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
      <main className="mx-auto flex w-full max-w-[1060px] flex-1 flex-col items-center px-4 py-10 sm:px-6 sm:py-12 lg:px-8">
        {/* Heading */}
        <div className="mx-auto max-w-2xl text-center">
          <h1
            className="text-[36px] font-medium leading-[1.1] tracking-[-0.02em] text-[#1B1D1A] sm:text-[46px]"
            style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
          >
            Choose your plan
          </h1>
          <p className="mt-2.5 text-[15px] text-[#646660]">
            Start with an Online Store or Hosting plan — add POS or Appointments anytime.
          </p>
        </div>

        {/* Single Minimal Control Row: Product Category + Billing Cycle */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
          {/* Primary Product Switcher */}
          <div
            className="inline-flex rounded-[10px] border border-[#DEDBD0] bg-[#EEEBE2] p-1"
            role="tablist"
            aria-label="Plan type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={category === 'ecom'}
              onClick={() => setCategory('ecom')}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-4 py-1.5 text-[13px] font-medium transition-all',
                category === 'ecom'
                  ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                  : 'text-[#4D4F4A] hover:text-[#1B1D1A]',
              )}
            >
              <Store className="h-3.5 w-3.5" /> Online Store
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={category === 'hosting'}
              onClick={() => setCategory('hosting')}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-4 py-1.5 text-[13px] font-medium transition-all',
                category === 'hosting'
                  ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                  : 'text-[#4D4F4A] hover:text-[#1B1D1A]',
              )}
            >
              <Globe className="h-3.5 w-3.5" /> Hosting
            </button>
          </div>

          {/* Billing Cycle Toggle */}
          <div className="inline-flex rounded-[10px] border border-[#DEDBD0] bg-[#EEEBE2] p-1">
            {(['YEARLY', 'MONTHLY'] as const).map((cycle) => {
              const active = billingCycle === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => onBillingCycleChange(cycle)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-all',
                    active
                      ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                      : 'text-[#4D4F4A] hover:text-[#1B1D1A]',
                  )}
                >
                  <span>{cycle === 'YEARLY' ? 'Yearly' : 'Monthly'}</span>
                  {cycle === 'YEARLY' && (
                    <span className="rounded-full bg-[#FFECB3] px-2 py-0.5 text-[11px] font-semibold text-[#5D4A10]">
                      Save 16%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Subtle Optional Store Name (zero subdomain input) */}
        <div className="mt-6 w-full max-w-sm">
          <div className="flex items-center gap-2 rounded-[10px] border border-[#DEDBD0] bg-white px-3.5 py-1.5 transition-colors focus-within:border-[#064652] focus-within:ring-[3px] focus-within:ring-[#04535A]/15">
            <Store className="h-4 w-4 shrink-0 text-[#646660]" />
            <input
              id="plan-store-name"
              type="text"
              value={storeName}
              onChange={(e) => onStoreNameChange(e.target.value)}
              placeholder={
                category === 'hosting'
                  ? 'Project name (optional)'
                  : 'Store name (optional — defaults to My Store)'
              }
              aria-label="Store or project name (optional)"
              className="h-7 w-full bg-transparent text-[13.5px] text-[#1B1D1A] placeholder:text-[#9B9D96] focus:outline-none"
            />
          </div>
        </div>

        {/* Primary 3-Column Equal-Height Cards */}
        <div className="mt-8 grid w-full gap-5 md:grid-cols-3">
          {corePlans.map((plan) => (
            <PlanCard
              key={plan.slug}
              plan={plan}
              billingCycle={billingCycle}
              selected={activePlanSlug === plan.slug}
              busy={busy}
              isLoading={busy && busyKey === plan.slug}
              razorpayConfigured={razorpayConfigured}
              onSelect={() => setSelectedPlanByCat((prev) => ({ ...prev, [category]: plan.slug }))}
              onInstantCheckout={() => {
                setSelectedPlanByCat((prev) => ({ ...prev, [category]: plan.slug }));
                onCheckout(
                  { planSlug: plan.slug, addonSlugs: activeAddonSlugs, billingCycle },
                  plan.slug,
                );
              }}
            />
          ))}
        </div>

        {/* Clean Expandable Extra Tiers for Online Store (Free, Scale, Max) */}
        {category === 'ecom' && extraEcomPlans.length > 0 && (
          <div className="mt-5 w-full">
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowMoreEcom((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[13px] font-medium text-[#064652] transition-colors hover:bg-[#E6EFF0]"
              >
                {showMoreEcom ? (
                  <>
                    Hide Free, Scale &amp; Max plans <ChevronUp className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Compare Free, Scale &amp; Max plans <ChevronDown className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            {showMoreEcom && (
              <div className="mt-4 grid w-full gap-5 md:grid-cols-3">
                {extraEcomPlans.map((plan) => (
                  <PlanCard
                    key={plan.slug}
                    plan={plan}
                    billingCycle={billingCycle}
                    selected={activePlanSlug === plan.slug}
                    busy={busy}
                    isLoading={busy && busyKey === plan.slug}
                    razorpayConfigured={razorpayConfigured}
                    onSelect={() =>
                      setSelectedPlanByCat((prev) => ({ ...prev, [category]: plan.slug }))
                    }
                    onInstantCheckout={() => {
                      setSelectedPlanByCat((prev) => ({ ...prev, [category]: plan.slug }));
                      onCheckout(
                        { planSlug: plan.slug, addonSlugs: activeAddonSlugs, billingCycle },
                        plan.slug,
                      );
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Minimal Optional Add-On Apps (POS & Appointments) */}
        <section className="mt-10 w-full">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-[15px] font-semibold text-[#1B1D1A]">Optional add-on apps</h2>
            <span className="text-[12.5px] text-[#646660]">
              Bundle with {activePlan.name} now, or add later in Billing
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {ADDON_GROUPS.map(({ group, title, subtitle, icon: Icon }) => {
              const tiers = CATALOG_ADDONS.filter((a) => a.group === group);
              const chosenSlug = selectedAddons[group];
              const isEnabled = Boolean(chosenSlug);
              const activeTier = tiers.find((t) => t.slug === chosenSlug) ?? tiers[0]!;
              const startingMonthly =
                billingCycle === 'YEARLY'
                  ? Math.round(activeTier.priceYearlyMinor / 12)
                  : activeTier.priceMonthlyMinor;

              return (
                <div
                  key={group}
                  className={cn(
                    'rounded-[14px] border bg-white p-5 transition-all',
                    isEnabled
                      ? 'border-[#064652] ring-1 ring-[#064652]/12'
                      : 'border-[#DEDBD0] hover:border-[#C4C1B6]',
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={cn(
                          'flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px]',
                          isEnabled ? 'bg-[#064652] text-white' : 'bg-[#E6EFF0] text-[#064652]',
                        )}
                      >
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-[14.5px] font-semibold text-[#1B1D1A]">{title}</h3>
                          <span className="text-[12px] font-medium text-[#646660] tabular-nums">
                            +{formatInr(startingMonthly)}/mo
                          </span>
                        </div>
                        <p className="mt-0.5 text-[12.5px] text-[#646660]">{subtitle}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => toggleAddon(group)}
                      className={cn(
                        'shrink-0 cursor-pointer rounded-[8px] px-3 py-1.5 text-[12.5px] font-semibold transition-colors',
                        isEnabled
                          ? 'bg-[#E6EFF0] text-[#064652] hover:bg-[#CDDEE2]'
                          : 'border border-[#DEDBD0] bg-white text-[#1B1D1A] hover:border-[#064652] hover:text-[#064652]',
                      )}
                    >
                      {isEnabled ? 'Added ✓' : 'Add'}
                    </button>
                  </div>

                  {isEnabled && tiers.length > 1 && (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-[#EAE8DF] pt-3.5">
                      {tiers.map((tier) => {
                        const tierActive = chosenSlug === tier.slug;
                        const tierMo =
                          billingCycle === 'YEARLY'
                            ? Math.round(tier.priceYearlyMinor / 12)
                            : tier.priceMonthlyMinor;
                        return (
                          <button
                            key={tier.slug}
                            type="button"
                            onClick={() =>
                              setSelectedAddons((prev) => ({ ...prev, [group]: tier.slug }))
                            }
                            className={cn(
                              'cursor-pointer rounded-[8px] border px-3 py-1.5 text-[12.5px] font-medium transition-colors',
                              tierActive
                                ? 'border-[#064652] bg-[#E6EFF0] text-[#064652]'
                                : 'border-[#DEDBD0] bg-[#FAF8F3] text-[#4D4F4A] hover:border-[#C4C1B6]',
                            )}
                          >
                            {tier.name} · {formatInr(tierMo)}/mo
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Quiet 14-Day Free Trial Strip */}
        {!hasAddons && (
          <div className="mt-8 flex w-full flex-col items-center justify-between gap-4 rounded-[14px] border border-[#DEDBD0] bg-white px-6 py-4 sm:flex-row">
            <div className="flex items-center gap-3 text-center sm:text-left">
              <div className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#E6EFF0] text-[#064652] sm:flex">
                <Sparkles className="h-4 w-4" />
              </div>
              <div>
                <p className="text-[14px] font-semibold text-[#1B1D1A]">
                  Not ready to pick a plan? Start with a 14-day free trial
                </p>
                <p className="text-[12.5px] text-[#646660]">
                  No credit card required · Upgrade anytime from Settings → Billing
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={onSkipFree}
              className="inline-flex h-[40px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[8px] border border-[#DEDBD0] bg-[#FAF8F3] px-5 text-[13px] font-semibold text-[#1B1D1A] transition-colors hover:border-[#064652] hover:bg-[#E6EFF0] hover:text-[#064652] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy && busyKey === 'trial' ? (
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
        )}

        {/* Footnote & Trust Row */}
        <p className="mt-8 text-center text-[12px] text-[#646660]">
          Prices exclude GST. 18% GST is added at checkout.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-[12.5px] text-[#646660]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#5A9A20]" /> Payments secured by Razorpay
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-4 w-4 text-[#5A9A20]" /> AES-256-GCM per-store vault
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Zap className="h-4 w-4 text-[#5A9A20]" /> Cancel or switch anytime
          </span>
        </div>
      </main>

      {/* Sticky Combined Checkout Bar — appears cleanly whenever POS/Appointments add-on is toggled */}
      {hasAddons && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DEDBD0] bg-white/95 backdrop-blur-md shadow-[0_-8px_28px_rgba(3,40,46,0.08)]">
          <div className="mx-auto flex max-w-[1060px] flex-col items-stretch justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div className="min-w-0">
              <div className="truncate text-[13.5px] font-semibold text-[#1B1D1A]">
                {activePlan.name} + {activeAddonObjects.map((a) => a.name).join(' + ')}
              </div>
              <div className="mt-0.5 text-[12px] text-[#646660] tabular-nums">
                Subtotal {formatInr(totals.subtotalMinor)} + 18% GST {formatInr(totals.gstMinor)} ·{' '}
                <strong className="font-semibold text-[#1B1D1A]">
                  Total {formatInr(totals.totalMinor)}
                </strong>
                /{billingCycle === 'YEARLY' ? 'yr' : 'mo'}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={() => setSelectedAddons({})}
                className="cursor-pointer rounded-[8px] px-3 py-2 text-[12.5px] font-medium text-[#646660] hover:bg-[#EAE8DF] hover:text-[#1B1D1A]"
              >
                Clear add-ons
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  onCheckout(
                    { planSlug: activePlan.slug, addonSlugs: activeAddonSlugs, billingCycle },
                    'bundle',
                  )
                }
                className="inline-flex h-[42px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[8px] bg-[#FFBC11] px-5 text-[13.5px] font-semibold text-[#3A2A00] transition-colors hover:bg-[#E6A800] disabled:opacity-60"
              >
                {busy && busyKey === 'bundle' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" /> Processing…
                  </>
                ) : (
                  <>
                    Pay {formatInr(totals.totalMinor)} &amp; launch{' '}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Footer */}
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
