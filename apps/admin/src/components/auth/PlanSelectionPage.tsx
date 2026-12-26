import {
  type AddonAppGroup,
  CATALOG_ADDONS,
  CATALOG_PLANS,
  type CatalogAddonDef,
  type CatalogPlanDef,
  type ProductCategory,
  computeCheckoutTotals,
  getCyclePriceMinor,
} from '@billionbiz/contracts';
import { cn } from '@billionbiz/ui';
import {
  ArrowLeft,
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
  ScanBarcode,
  ShieldCheck,
  Store,
  XCircle,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { V1ProvisionStep } from '../../lib/api';
import { ONBOARDING_PRODUCTS, type OnboardingProductKey } from './BusinessSetupPage';
import { MARKETING_URL, OnboardingTopBar } from './OnboardingTopBar';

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
  selectedProducts: OnboardingProductKey[];
  onEditProducts: () => void;
  storeName?: string;
  onStoreNameChange?: (next: string) => void;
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
    subtitle: 'In-store billing registers & cashier PIN seats',
    icon: ScanBarcode,
  },
  {
    group: 'bookings',
    title: 'Bookings',
    subtitle: 'Service calendars, packages & video calls',
    icon: CalendarDays,
  },
];

function AddonStandaloneCard({
  addon,
  billingCycle,
  selected,
  busy,
  isLoading,
  razorpayConfigured,
  onSelect,
  onInstantCheckout,
}: {
  addon: CatalogAddonDef;
  billingCycle: 'MONTHLY' | 'YEARLY';
  selected: boolean;
  busy: boolean;
  isLoading: boolean;
  razorpayConfigured: boolean;
  onSelect: () => void;
  onInstantCheckout: () => void;
}) {
  const fullCycleMinor = getCyclePriceMinor(addon, billingCycle);
  const perMonthMinor =
    billingCycle === 'YEARLY' ? Math.round(addon.priceYearlyMinor / 12) : addon.priceMonthlyMinor;
  const yearlySavingsMinor = addon.priceMonthlyMinor * 12 - addon.priceYearlyMinor;
  const Icon = addon.group === 'pos' ? ScanBarcode : CalendarDays;

  return (
    <div
      className={cn(
        'relative flex flex-col rounded-[20px] border bg-white p-6 transition-all duration-200 sm:p-7',
        selected
          ? 'border-[#064652] shadow-[0_12px_30px_-14px_rgba(3,40,46,0.18)] ring-1 ring-[#064652]'
          : 'border-[#DEDBD0] hover:border-[#C4C1B6] hover:shadow-[0_10px_28px_-14px_rgba(3,40,46,0.10)]',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onSelect}
          className="inline-flex cursor-pointer items-center gap-2.5 text-left focus:outline-none"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] bg-[#E6EFF0] text-[#064652]">
            <Icon className="h-4 w-4" />
          </span>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#646660]">
              {addon.group === 'pos' ? 'Counter (POS)' : 'Bookings'}
            </p>
            <h2 className="text-[18px] font-semibold leading-tight text-[#1B1D1A]">{addon.name}</h2>
          </div>
        </button>

        {selected && (
          <span className="shrink-0 rounded-full bg-[#E6EFF0] px-2.5 py-0.5 text-[11px] font-semibold text-[#064652]">
            Selected
          </span>
        )}
      </div>

      <p className="mt-3 min-h-[38px] text-[13.5px] leading-snug text-[#646660]">
        {addon.description}
      </p>

      <div className="mt-5 flex items-baseline gap-1.5">
        <span
          className="text-[42px] font-medium leading-none tracking-[-0.02em] text-[#1B1D1A] tabular-nums"
          style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
        >
          {formatInr(perMonthMinor)}
        </span>
        <span className="text-[13px] font-medium text-[#646660]">/ month</span>
      </div>

      <p className="mt-1.5 h-4 text-[12px] text-[#646660]">
        {billingCycle === 'YEARLY'
          ? `${formatInr(fullCycleMinor)}/yr · save ${formatInr(yearlySavingsMinor)}`
          : 'Billed monthly · cancel anytime'}
      </p>

      <button
        type="button"
        disabled={busy}
        onClick={onInstantCheckout}
        className={cn(
          'mt-6 inline-flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60',
          selected
            ? 'bg-[#064652] text-white hover:bg-[#0F5563]'
            : 'border border-[#DEDBD0] bg-[#FAF8F3] text-[#1B1D1A] hover:border-[#064652] hover:text-[#064652]',
        )}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Opening checkout…
          </>
        ) : (
          <>
            {razorpayConfigured ? `Get ${addon.name}` : `Start ${addon.name}`}
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>
    </div>
  );
}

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
  const hero = Boolean(plan.popular);
  const fullCycleMinor = getCyclePriceMinor(plan, billingCycle);
  const perMonthMinor =
    billingCycle === 'YEARLY' ? Math.round(plan.priceYearlyMinor / 12) : plan.priceMonthlyMinor;
  const yearlySavingsMinor = plan.priceMonthlyMinor * 12 - plan.priceYearlyMinor;
  const isFree = fullCycleMinor === 0;

  return (
    <div
      className={cn(
        'relative flex flex-col rounded-[20px] p-6 transition-all duration-200 sm:p-7',
        hero
          ? 'bg-[#064652] text-white shadow-[0_24px_48px_-16px_rgba(3,40,46,0.34)] ring-1 ring-[#053B45] md:-my-2 md:py-9'
          : selected
            ? 'border border-[#064652] bg-white text-[#1B1D1A] shadow-[0_10px_28px_-12px_rgba(3,40,46,0.14)]'
            : 'border border-[#DEDBD0] bg-white text-[#1B1D1A] hover:border-[#C4C1B6] hover:shadow-[0_10px_28px_-14px_rgba(3,40,46,0.10)]',
      )}
    >
      {/* Plan Header */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onSelect}
          className="cursor-pointer text-left focus:outline-none"
        >
          <h2
            className={cn(
              'text-[19px] font-semibold tracking-[-0.01em]',
              hero ? 'text-white' : 'text-[#1B1D1A]',
            )}
          >
            {plan.name}
          </h2>
        </button>

        {hero ? (
          <span className="shrink-0 rounded-full bg-[#FFBC11] px-2.5 py-0.5 text-[11px] font-semibold text-[#3A2A00]">
            Recommended
          </span>
        ) : selected ? (
          <span className="shrink-0 rounded-full bg-[#E6EFF0] px-2.5 py-0.5 text-[11px] font-semibold text-[#064652]">
            Selected
          </span>
        ) : null}
      </div>

      <p
        className={cn(
          'mt-1.5 min-h-[38px] text-[13.5px] leading-snug',
          hero ? 'text-[#C8DCDE]' : 'text-[#646660]',
        )}
      >
        {plan.description}
      </p>

      {/* Big Instant Price */}
      <div className="mt-5 flex items-baseline gap-1.5">
        <span
          className={cn(
            'text-[44px] font-medium leading-none tracking-[-0.02em] tabular-nums',
            hero ? 'text-white' : 'text-[#1B1D1A]',
          )}
          style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
        >
          {formatInr(perMonthMinor)}
        </span>
        <span className={cn('text-[13px] font-medium', hero ? 'text-[#B9CFD2]' : 'text-[#646660]')}>
          / month
        </span>
      </div>

      <p className={cn('mt-1.5 h-4 text-[12px]', hero ? 'text-[#B9CFD2]' : 'text-[#646660]')}>
        {isFree
          ? 'Free forever · no card needed'
          : billingCycle === 'YEARLY'
            ? `${formatInr(fullCycleMinor)}/yr · save ${formatInr(yearlySavingsMinor)}`
            : 'Billed monthly · cancel anytime'}
      </p>

      {/* Instant 1-Click Checkout Button */}
      <button
        type="button"
        disabled={busy}
        onClick={onInstantCheckout}
        className={cn(
          'mt-6 inline-flex h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-[10px] px-4 text-[14px] font-semibold transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60',
          hero
            ? 'bg-[#FFBC11] text-[#3A2A00] shadow-[0_6px_18px_-6px_rgba(255,188,17,0.55)] hover:bg-[#FFC938]'
            : isFree
              ? 'border border-[#DEDBD0] bg-[#FAF8F3] text-[#1B1D1A] hover:border-[#064652] hover:text-[#064652]'
              : 'bg-[#064652] text-white hover:bg-[#0F5563]',
        )}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Opening checkout…
          </>
        ) : (
          <>
            {isFree ? 'Start free' : razorpayConfigured ? plan.ctaLabel : `Start ${plan.name}`}
            <ArrowRight className="h-4 w-4" />
          </>
        )}
      </button>

      {/* Punchy 4-Item Feature List */}
      <ul
        className={cn(
          'mt-6 flex-1 space-y-2.5 border-t pt-5 text-[13.5px]',
          hero ? 'border-white/15 text-[#E8F1F2]' : 'border-[#EAE8DF] text-[#3D3F3A]',
        )}
      >
        {plan.highlights.map((feat) => (
          <li key={feat} className="flex items-start gap-2.5">
            <Check
              className={cn('mt-0.5 h-4 w-4 shrink-0', hero ? 'text-[#FFBC11]' : 'text-[#5A9A20]')}
            />
            <span>{feat}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function PlanSelectionPage({
  signedInEmail,
  selectedProducts,
  onEditProducts,
  billingCycle,
  onBillingCycleChange,
  razorpayConfigured,
  busy,
  busyKey,
  onCheckout,
  onSkipFree,
  onSwitchAccount,
}: PlanSelectionPageProps) {
  const hasEcom = selectedProducts.includes('ecom');
  const hasHosting = selectedProducts.includes('hosting');
  const hasPos = selectedProducts.includes('pos');
  const hasBookings = selectedProducts.includes('bookings');
  const hasCoreCategory = hasEcom || hasHosting;
  const isAddonsOnly = !hasCoreCategory && (hasPos || hasBookings);
  const showCategorySwitcher = hasEcom && hasHosting;

  const initialCategory: ProductCategory = hasHosting && !hasEcom ? 'hosting' : 'ecom';
  const [category, setCategory] = useState<ProductCategory>(initialCategory);
  const [showMoreEcom, setShowMoreEcom] = useState(false);
  const [selectedPlanByCat, setSelectedPlanByCat] = useState<Record<ProductCategory, string>>({
    ecom: 'growth',
    hosting: 'hosting_pro',
  });
  const [selectedAddons, setSelectedAddons] = useState<Partial<Record<AddonAppGroup, string>>>(
    () => {
      const initial: Partial<Record<AddonAppGroup, string>> = {};
      if (hasPos) {
        const firstPos = CATALOG_ADDONS.find((a) => a.group === 'pos');
        if (firstPos) initial.pos = firstPos.slug;
      }
      if (hasBookings) {
        const firstBookings = CATALOG_ADDONS.find((a) => a.group === 'bookings');
        if (firstBookings) initial.bookings = firstBookings.slug;
      }
      return initial;
    },
  );

  const visibleAddonGroups = ADDON_GROUPS.filter(
    (g) => (g.group === 'pos' && hasPos) || (g.group === 'bookings' && hasBookings),
  );
  const selectedLabels = ONBOARDING_PRODUCTS.filter((p) => selectedProducts.includes(p.key)).map(
    (p) => p.title,
  );

  const activeCategory: ProductCategory = hasCoreCategory
    ? hasEcom && !hasHosting
      ? 'ecom'
      : hasHosting && !hasEcom
        ? 'hosting'
        : category
    : 'ecom';

  const allCategoryPlans = CATALOG_PLANS.filter((p) => p.category === activeCategory);
  const corePlans =
    activeCategory === 'ecom' ? allCategoryPlans.filter((p) => p.coreTier) : allCategoryPlans;
  const extraEcomPlans =
    activeCategory === 'ecom' ? allCategoryPlans.filter((p) => !p.coreTier) : [];

  const freeBasePlan = CATALOG_PLANS.find((p) => p.slug === 'free')!;
  const activePlanSlug = isAddonsOnly ? 'free' : selectedPlanByCat[activeCategory]!;
  const activePlan = isAddonsOnly
    ? freeBasePlan
    : (CATALOG_PLANS.find((p) => p.slug === activePlanSlug) ?? corePlans[1] ?? corePlans[0]!);
  const activeAddonObjects = Object.values(selectedAddons)
    .map((slug) => CATALOG_ADDONS.find((a) => a.slug === slug))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));
  const activeAddonSlugs = activeAddonObjects.map((a) => a.slug);
  const hasAddons = activeAddonObjects.length > 0;
  const showStickyBar = hasAddons && (!isAddonsOnly || activeAddonObjects.length > 1);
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

  const headingText = isAddonsOnly
    ? 'Choose your app plan'
    : activeCategory === 'hosting' && !showCategorySwitcher
      ? 'Pick your hosting plan'
      : 'Pick your plan';

  const subtitleText = isAddonsOnly
    ? 'Includes a free BillionBiz workspace. Add Online Store or Hosting anytime.'
    : hasAddons
      ? 'Bundled with your selected add-ons for a single checkout.'
      : 'Launch in under a minute. 0% extra transaction fees.';

  return (
    <div
      className={cn(
        'flex min-h-screen flex-col bg-[#F6F4EE] text-[#1B1D1A]',
        showStickyBar && 'pb-28',
      )}
      style={{ fontFamily: UI_FONT }}
    >
      <OnboardingTopBar email={signedInEmail} busy={busy} onSignOut={onSwitchAccount} />

      {/* Above-the-Fold Instant Conversion Canvas */}
      <main className="mx-auto flex w-full max-w-[1060px] flex-1 flex-col items-center px-4 pb-12 pt-6 sm:px-6 sm:pt-8 lg:px-8">
        {/* Compact Back / Selected Products Bar */}
        <div className="mb-4 flex w-full flex-wrap items-center justify-between gap-2 text-[13px]">
          <button
            type="button"
            disabled={busy}
            onClick={onEditProducts}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-2.5 py-1.5 font-medium text-[#4D4F4A] transition-colors hover:bg-[#EAE8DF] hover:text-[#1B1D1A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064652]/30 disabled:opacity-60"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Edit products
          </button>

          {selectedLabels.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              {selectedLabels.map((label) => (
                <span
                  key={label}
                  className="inline-flex items-center rounded-full border border-[#DEDBD0] bg-white px-2.5 py-0.5 text-[11.5px] font-medium text-[#064652]"
                >
                  {label}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Tight Hero Heading */}
        <div className="text-center">
          <h1
            className="text-[34px] font-medium leading-[1.08] tracking-[-0.02em] text-[#1B1D1A] sm:text-[44px]"
            style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
          >
            {headingText}
          </h1>
          <p className="mt-2 text-[14.5px] text-[#646660] sm:text-[15.5px]">{subtitleText}</p>
        </div>

        {/* Single Sleek Control Bar (Category only when both Ecom & Hosting selected + Billing Cycle) */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
          {showCategorySwitcher && (
            <div
              className="inline-flex rounded-[10px] border border-[#DEDBD0] bg-[#EEEBE2] p-1"
              role="tablist"
              aria-label="Plan type"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'ecom'}
                onClick={() => setCategory('ecom')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-[7px] px-4 py-1.5 text-[13px] font-medium transition-all',
                  activeCategory === 'ecom'
                    ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                    : 'text-[#4D4F4A] hover:text-[#1B1D1A]',
                )}
              >
                <Store className="h-3.5 w-3.5" /> Online Store
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeCategory === 'hosting'}
                onClick={() => setCategory('hosting')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-[7px] px-4 py-1.5 text-[13px] font-medium transition-all',
                  activeCategory === 'hosting'
                    ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                    : 'text-[#4D4F4A] hover:text-[#1B1D1A]',
                )}
              >
                <Globe className="h-3.5 w-3.5" /> Hosting
              </button>
            </div>
          )}

          <div className="inline-flex rounded-[10px] border border-[#DEDBD0] bg-[#EEEBE2] p-1">
            {(['YEARLY', 'MONTHLY'] as const).map((cycle) => {
              const active = billingCycle === cycle;
              return (
                <button
                  key={cycle}
                  type="button"
                  onClick={() => onBillingCycleChange(cycle)}
                  className={cn(
                    'inline-flex cursor-pointer items-center gap-1.5 rounded-[7px] px-3.5 py-1.5 text-[13px] font-medium transition-all',
                    active
                      ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                      : 'text-[#4D4F4A] hover:text-[#1B1D1A]',
                  )}
                >
                  <span>{cycle === 'YEARLY' ? 'Yearly' : 'Monthly'}</span>
                  {cycle === 'YEARLY' && (
                    <span className="rounded-full bg-[#FFECB3] px-1.5 py-0.5 text-[10.5px] font-semibold text-[#5D4A10]">
                      -16%
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Standalone Add-Ons View (when user picked only Counter POS and/or Bookings) */}
        {isAddonsOnly ? (
          <div className="mt-8 w-full space-y-6">
            {visibleAddonGroups.map(({ group, title, subtitle }) => {
              const tiers = CATALOG_ADDONS.filter((a) => a.group === group);
              return (
                <section key={group} className="w-full">
                  <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                    <h2 className="text-[16px] font-semibold text-[#1B1D1A]">{title}</h2>
                    <p className="text-[12.5px] text-[#646660]">{subtitle}</p>
                  </div>
                  <div className="grid gap-5 md:grid-cols-2">
                    {tiers.map((addon) => (
                      <AddonStandaloneCard
                        key={addon.slug}
                        addon={addon}
                        billingCycle={billingCycle}
                        selected={selectedAddons[group] === addon.slug}
                        busy={busy}
                        isLoading={busy && busyKey === addon.slug}
                        razorpayConfigured={razorpayConfigured}
                        onSelect={() =>
                          setSelectedAddons((prev) => ({ ...prev, [group]: addon.slug }))
                        }
                        onInstantCheckout={() => {
                          const nextAddons = { ...selectedAddons, [group]: addon.slug };
                          setSelectedAddons(nextAddons);
                          onCheckout(
                            {
                              planSlug: 'free',
                              addonSlugs: Object.values(nextAddons).filter((s): s is string =>
                                Boolean(s),
                              ),
                              billingCycle,
                            },
                            addon.slug,
                          );
                        }}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          /* Instant Hero 3-Column Plan Grid */
          <div className="mt-8 grid w-full items-stretch gap-5 md:grid-cols-3 md:items-center">
            {corePlans.map((plan) => (
              <PlanCard
                key={plan.slug}
                plan={plan}
                billingCycle={billingCycle}
                selected={activePlanSlug === plan.slug}
                busy={busy}
                isLoading={busy && busyKey === plan.slug}
                razorpayConfigured={razorpayConfigured}
                onSelect={() =>
                  setSelectedPlanByCat((prev) => ({ ...prev, [activeCategory]: plan.slug }))
                }
                onInstantCheckout={() => {
                  setSelectedPlanByCat((prev) => ({ ...prev, [activeCategory]: plan.slug }));
                  onCheckout(
                    { planSlug: plan.slug, addonSlugs: activeAddonSlugs, billingCycle },
                    plan.slug,
                  );
                }}
              />
            ))}
          </div>
        )}

        {/* Quiet 1-Click Free Trial + Optional Expand Other Tiers */}
        <div className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-[13px]">
          <button
            type="button"
            disabled={busy}
            onClick={onSkipFree}
            className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-[#064652] underline-offset-4 transition-colors hover:underline disabled:opacity-60"
          >
            {busy && busyKey === 'trial' ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Launching free trial…
              </>
            ) : (
              <>
                Skip &amp; start 14-day free trial <ArrowRight className="h-3.5 w-3.5" />
              </>
            )}
          </button>

          {!isAddonsOnly && activeCategory === 'ecom' && extraEcomPlans.length > 0 && (
            <>
              <span aria-hidden="true" className="hidden h-3.5 w-px bg-[#DEDBD0] sm:inline-block" />
              <button
                type="button"
                onClick={() => setShowMoreEcom((v) => !v)}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#646660] transition-colors hover:text-[#1B1D1A]"
              >
                {showMoreEcom ? (
                  <>
                    Hide Free, Scale &amp; Max <ChevronUp className="h-4 w-4" />
                  </>
                ) : (
                  <>
                    Need Free, Scale or Max? <ChevronDown className="h-4 w-4" />
                  </>
                )}
              </button>
            </>
          )}

          {!hasPos || !hasBookings ? (
            <>
              <span aria-hidden="true" className="hidden h-3.5 w-px bg-[#DEDBD0] sm:inline-block" />
              <button
                type="button"
                onClick={onEditProducts}
                className="inline-flex cursor-pointer items-center gap-1 font-medium text-[#646660] transition-colors hover:text-[#1B1D1A]"
              >
                Add more products
              </button>
            </>
          ) : null}
        </div>

        {/* Expandable Free, Scale & Max Row */}
        {!isAddonsOnly && activeCategory === 'ecom' && showMoreEcom && (
          <div className="mt-6 grid w-full gap-5 md:grid-cols-3">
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
                  setSelectedPlanByCat((prev) => ({ ...prev, [activeCategory]: plan.slug }))
                }
                onInstantCheckout={() => {
                  setSelectedPlanByCat((prev) => ({ ...prev, [activeCategory]: plan.slug }));
                  onCheckout(
                    { planSlug: plan.slug, addonSlugs: activeAddonSlugs, billingCycle },
                    plan.slug,
                  );
                }}
              />
            ))}
          </div>
        )}

        {/* Selected Add-On Tier Customizer (only shown when user chose POS and/or Bookings alongside Online Store or Hosting) */}
        {!isAddonsOnly && visibleAddonGroups.length > 0 && (
          <section className="mt-10 w-full border-t border-[#DEDBD0] pt-7">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <div>
                <h2 className="text-[15px] font-semibold text-[#1B1D1A]">Your selected add-ons</h2>
                <p className="text-[12.5px] text-[#646660]">
                  Bundled with{' '}
                  <strong className="font-medium text-[#1B1D1A]">{activePlan.name}</strong> in one
                  combined checkout.
                </p>
              </div>
            </div>

            <div
              className={cn(
                'grid gap-4',
                visibleAddonGroups.length > 1 ? 'sm:grid-cols-2' : 'sm:max-w-[540px]',
              )}
            >
              {visibleAddonGroups.map(({ group, title, subtitle, icon: Icon }) => {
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
        )}

        {/* Subtle Footnote & Trust Row */}
        <p className="mt-9 text-center text-[12px] text-[#646660]">
          Prices exclude GST. 18% GST is added at checkout.
        </p>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-x-7 gap-y-2 text-[12.5px] text-[#646660]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-4 w-4 text-[#5A9A20]" /> Secured by Razorpay
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-4 w-4 text-[#5A9A20]" /> AES-256-GCM vault
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Zap className="h-4 w-4 text-[#5A9A20]" /> Cancel anytime
          </span>
        </div>
      </main>

      {/* Sticky Combined Checkout Bar (shown whenever add-ons are bundled) */}
      {showStickyBar && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DEDBD0] bg-white/95 shadow-[0_-8px_28px_rgba(3,40,46,0.08)] backdrop-blur-md">
          <div className="mx-auto flex max-w-[1060px] flex-col items-stretch justify-between gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div className="min-w-0">
              <div className="truncate text-[13.5px] font-semibold text-[#1B1D1A]">
                {isAddonsOnly
                  ? activeAddonObjects.map((a) => a.name).join(' + ')
                  : `${activePlan.name} + ${activeAddonObjects.map((a) => a.name).join(' + ')}`}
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
                Clear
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
                    <Loader2 className="h-4 w-4 animate-spin" /> Opening checkout…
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

      {/* Minimal Footer */}
      <footer className="border-t border-[#DEDBD0] py-4 text-center text-[12px] text-[#646660]">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4">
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
