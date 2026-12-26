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
  ExternalLink,
  Globe,
  Loader2,
  Lock,
  ScanBarcode,
  ShieldCheck,
  Sparkles,
  Store,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { V1ProvisionStep } from '../../lib/api';
import type { OnboardingProductKey } from './BusinessSetupPage';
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
    subtitle: 'In-store billing & PIN cashiers',
    icon: ScanBarcode,
  },
  {
    group: 'bookings',
    title: 'Bookings',
    subtitle: 'Calendars, classes & video calls',
    icon: CalendarDays,
  },
];

function PlanCard({
  plan,
  billingCycle,
  selected,
  compact,
  busy,
  isLoading,
  razorpayConfigured,
  addonCount,
  onSelect,
  onInstantCheckout,
}: {
  plan: CatalogPlanDef;
  billingCycle: 'MONTHLY' | 'YEARLY';
  selected: boolean;
  compact: boolean;
  busy: boolean;
  isLoading: boolean;
  razorpayConfigured: boolean;
  addonCount: number;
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
        'relative flex h-full min-w-0 flex-col rounded-[18px] transition-all duration-150',
        compact ? 'p-5 xl:p-6' : 'p-6 sm:p-7',
        hero
          ? 'bg-[#064652] text-white shadow-[0_24px_48px_-16px_rgba(3,40,46,0.40)] ring-1 ring-[#053B45] lg:-my-2 lg:py-7'
          : selected
            ? 'border border-[#064652] bg-white text-[#1B1D1A] shadow-[0_12px_28px_-12px_rgba(3,40,46,0.16)] ring-1 ring-[#064652]/30'
            : 'border border-[#DEDBD0] bg-white text-[#1B1D1A] hover:border-[#BDBAB0] hover:shadow-[0_12px_26px_-14px_rgba(3,40,46,0.12)]',
      )}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-1.5">
        <button
          type="button"
          onClick={onSelect}
          className="min-w-0 cursor-pointer text-left focus:outline-none"
        >
          <h2
            className={cn(
              'truncate font-semibold tracking-[-0.01em]',
              compact ? 'text-[17px]' : 'text-[19px]',
              hero ? 'text-white' : 'text-[#1B1D1A]',
            )}
          >
            {plan.name}
          </h2>
        </button>

        {hero ? (
          <span className="shrink-0 rounded-full bg-[#FFBC11] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.02em] text-[#3A2A00]">
            Best
          </span>
        ) : selected ? (
          <span className="shrink-0 rounded-full bg-[#E6EFF0] px-2 py-0.5 text-[10px] font-semibold text-[#064652]">
            Active
          </span>
        ) : null}
      </div>

      <p
        className={cn(
          'mt-1.5 leading-snug',
          compact ? 'min-h-[38px] text-[12.5px]' : 'min-h-[40px] text-[13.5px]',
          hero ? 'text-[#C8DCDE]' : 'text-[#646660]',
        )}
      >
        {plan.description}
      </p>

      {/* Price */}
      <div className={cn('flex flex-wrap items-baseline gap-1', compact ? 'mt-5' : 'mt-5')}>
        <span
          className={cn(
            'font-medium leading-none tracking-[-0.02em] tabular-nums',
            compact ? 'text-[34px] xl:text-[38px]' : 'text-[42px]',
            hero ? 'text-white' : 'text-[#1B1D1A]',
          )}
          style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
        >
          {formatInr(perMonthMinor)}
        </span>
        <span
          className={cn(
            'font-medium',
            compact ? 'text-[12px]' : 'text-[13px]',
            hero ? 'text-[#B9CFD2]' : 'text-[#646660]',
          )}
        >
          /mo
        </span>
      </div>

      <p
        className={cn(
          'mt-1.5 min-h-[18px] leading-tight tabular-nums',
          compact ? 'text-[11.5px]' : 'text-[12px]',
          hero ? 'text-[#B9CFD2]' : 'text-[#646660]',
        )}
      >
        {isFree
          ? 'Free forever · no card'
          : billingCycle === 'YEARLY'
            ? `${formatInr(fullCycleMinor)}/yr · save ${formatInr(yearlySavingsMinor)}`
            : 'Billed monthly'}
      </p>

      {/* Instant CTA */}
      <button
        type="button"
        disabled={busy}
        onClick={onInstantCheckout}
        className={cn(
          'inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-[10px] px-3 font-semibold transition-all focus:outline-none focus-visible:ring-2 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60',
          compact ? 'mt-5 h-[42px] text-[13px]' : 'mt-6 h-[46px] text-[14px]',
          hero
            ? 'bg-[#FFBC11] text-[#3A2A00] shadow-[0_6px_16px_-6px_rgba(255,188,17,0.55)] hover:bg-[#FFC938] focus-visible:ring-[#FFBC11]/60'
            : 'bg-[#064652] text-white hover:bg-[#0F5563] focus-visible:ring-[#064652]/40',
        )}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" /> Opening…
          </>
        ) : (
          <>
            <span className="truncate">
              {isFree
                ? 'Start free'
                : addonCount > 0
                  ? `Get + ${addonCount} add-on${addonCount > 1 ? 's' : ''}`
                  : razorpayConfigured
                    ? plan.ctaLabel
                    : `Start ${plan.name}`}
            </span>
            <ArrowRight className="h-3.5 w-3.5 shrink-0" />
          </>
        )}
      </button>

      {/* Spacious 4-Item Feature List */}
      <ul
        className={cn(
          'flex-1 border-t',
          compact ? 'mt-5 space-y-2.5 pt-4 text-[12.5px]' : 'mt-6 space-y-2.5 pt-5 text-[13.5px]',
          hero ? 'border-white/15 text-[#E8F1F2]' : 'border-[#EAE8DF] text-[#3D3F3A]',
        )}
      >
        {plan.highlights.map((feat) => (
          <li key={feat} className="flex items-start gap-2">
            <Check
              className={cn('mt-0.5 h-4 w-4 shrink-0', hero ? 'text-[#FFBC11]' : 'text-[#5A9A20]')}
            />
            <span className="min-w-0 leading-snug">{feat}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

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
        'relative flex flex-col rounded-[16px] border bg-white p-5 transition-all duration-150',
        selected
          ? 'border-[#064652] shadow-[0_12px_28px_-14px_rgba(3,40,46,0.18)] ring-1 ring-[#064652]'
          : 'border-[#DEDBD0] hover:border-[#C4C1B6]',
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
            <p className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-[#646660]">
              {addon.group === 'pos' ? 'Counter (POS)' : 'Bookings'}
            </p>
            <h2 className="text-[17px] font-semibold leading-tight text-[#1B1D1A]">{addon.name}</h2>
          </div>
        </button>

        {selected && (
          <span className="shrink-0 rounded-full bg-[#E6EFF0] px-2.5 py-0.5 text-[10.5px] font-semibold text-[#064652]">
            Selected
          </span>
        )}
      </div>

      <p className="mt-2.5 min-h-[34px] text-[13px] leading-snug text-[#646660]">
        {addon.description}
      </p>

      <div className="mt-4 flex items-baseline gap-1.5">
        <span
          className="text-[36px] font-medium leading-none tracking-[-0.02em] text-[#1B1D1A] tabular-nums"
          style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
        >
          {formatInr(perMonthMinor)}
        </span>
        <span className="text-[12.5px] font-medium text-[#646660]">/mo</span>
      </div>

      <p className="mt-1 h-4 text-[11.5px] text-[#646660] tabular-nums">
        {billingCycle === 'YEARLY'
          ? `${formatInr(fullCycleMinor)}/yr · save ${formatInr(yearlySavingsMinor)}`
          : 'Billed monthly · cancel anytime'}
      </p>

      <button
        type="button"
        disabled={busy}
        onClick={onInstantCheckout}
        className={cn(
          'mt-5 inline-flex h-[42px] w-full cursor-pointer items-center justify-center gap-2 rounded-[9px] px-4 text-[13.5px] font-semibold transition-all active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60',
          selected
            ? 'bg-[#064652] text-white hover:bg-[#0F5563]'
            : 'border border-[#DEDBD0] bg-[#FAF8F3] text-[#1B1D1A] hover:border-[#064652] hover:text-[#064652]',
        )}
      >
        {isLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Opening…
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

  // Track which add-on groups remain visible on the plan page (user can remove any added add-on cleanly)
  const [visibleGroups, setVisibleGroups] = useState<AddonAppGroup[]>(() => {
    const groups: AddonAppGroup[] = [];
    if (hasPos) groups.push('pos');
    if (hasBookings) groups.push('bookings');
    return groups;
  });

  const activeCategory: ProductCategory = hasCoreCategory
    ? hasEcom && !hasHosting
      ? 'ecom'
      : hasHosting && !hasEcom
        ? 'hosting'
        : category
    : 'ecom';

  const freePlan = CATALOG_PLANS.find((p) => p.slug === 'free')!;
  const allCategoryPlans = CATALOG_PLANS.filter((p) => p.category === activeCategory);
  // Show all 5 paid Online Store tiers (Starter, Growth, Pro, Scale, Max) in ONE desktop row!
  const displayedPlans =
    activeCategory === 'ecom'
      ? allCategoryPlans.filter((p) => p.slug !== 'free')
      : allCategoryPlans;

  const activePlanSlug = isAddonsOnly ? 'free' : selectedPlanByCat[activeCategory]!;
  const activePlan = isAddonsOnly
    ? freePlan
    : (CATALOG_PLANS.find((p) => p.slug === activePlanSlug) ??
      displayedPlans[1] ??
      displayedPlans[0]!);

  const activeAddonObjects = Object.values(selectedAddons)
    .map((slug) => CATALOG_ADDONS.find((a) => a.slug === slug))
    .filter((a): a is NonNullable<typeof a> => Boolean(a));
  const activeAddonSlugs = activeAddonObjects.map((a) => a.slug);
  const hasAddons = activeAddonObjects.length > 0;
  const showStickyBar = hasAddons && (!isAddonsOnly || activeAddonObjects.length > 1);
  const totals = computeCheckoutTotals(activePlan, activeAddonObjects, billingCycle);

  const removeAddon = (group: AddonAppGroup) => {
    setSelectedAddons((prev) => {
      const next = { ...prev };
      delete next[group];
      return next;
    });
  };

  const addAddon = (group: AddonAppGroup) => {
    const firstInGroup = CATALOG_ADDONS.find((a) => a.group === group);
    if (!firstInGroup) return;
    setSelectedAddons((prev) => ({ ...prev, [group]: firstInGroup.slug }));
    setVisibleGroups((prev) => (prev.includes(group) ? prev : [...prev, group]));
  };

  const headingText = isAddonsOnly
    ? 'Pick your app plan'
    : activeCategory === 'hosting' && !showCategorySwitcher
      ? 'Pick your hosting plan'
      : 'Pick your plan';

  const renderedAddonGroups = ADDON_GROUPS.filter((g) => visibleGroups.includes(g.group));
  const isFiveColRow = !isAddonsOnly && displayedPlans.length === 5;

  return (
    <div
      className={cn(
        'flex min-h-screen flex-col overflow-x-clip bg-[#F6F4EE] text-[#1B1D1A]',
        showStickyBar && 'pb-28 sm:pb-24',
      )}
      style={{ fontFamily: UI_FONT }}
    >
      <OnboardingTopBar email={signedInEmail} busy={busy} onSignOut={onSwitchAccount} />

      <main className="mx-auto flex w-full max-w-[1400px] flex-1 flex-col px-3 pb-12 pt-4 sm:px-6 sm:pt-5 lg:px-8">
        {/* Initial Above-the-Fold Viewport: Top Controls + Plan Cards ONLY */}
        <section className="flex flex-col lg:min-h-[calc(100svh-76px)] lg:justify-start">
          {/* Single Ultra-Compact Header Row: Edit products | Pick your plan | Start free + Switchers */}
          <div className="flex flex-col gap-2.5 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:items-center lg:gap-4">
            {/* Left: Back + Start free mobile shortcut */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={onEditProducts}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] px-2 text-[12.5px] font-medium text-[#4D4F4A] transition-colors hover:bg-[#EAE8DF] hover:text-[#1B1D1A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064652]/30 disabled:opacity-60"
              >
                <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
                Edit products
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={onSkipFree}
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-[#064652]/35 bg-white px-3 text-[12px] font-semibold text-[#064652] transition-colors hover:bg-[#064652] hover:text-white lg:hidden disabled:opacity-60"
              >
                {busy && busyKey === 'trial' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                Start free
              </button>
            </div>

            {/* Center: Compact Heading */}
            <div className="text-center">
              <h1
                className="text-[28px] font-medium leading-[1.08] tracking-[-0.02em] text-[#1B1D1A] sm:text-[34px]"
                style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
              >
                {headingText}
              </h1>
            </div>

            {/* Right: Start free + Billing & optional Category toggles */}
            <div className="flex flex-wrap items-center justify-center gap-2 lg:flex-nowrap lg:justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={onSkipFree}
                className="hidden h-8 shrink-0 cursor-pointer items-center gap-1 whitespace-nowrap rounded-full border border-[#064652]/35 bg-white px-3 text-[12px] font-semibold text-[#064652] transition-colors hover:bg-[#064652] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064652]/30 lg:inline-flex disabled:opacity-60"
              >
                {busy && busyKey === 'trial' ? (
                  <Loader2 className="h-3 w-3 animate-spin" />
                ) : (
                  <Sparkles className="h-3 w-3" />
                )}
                Start free
              </button>

              {showCategorySwitcher && (
                <div
                  className="inline-flex shrink-0 rounded-[9px] border border-[#DEDBD0] bg-[#EEEBE2] p-0.5"
                  role="tablist"
                  aria-label="Plan type"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCategory === 'ecom'}
                    onClick={() => setCategory('ecom')}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1 rounded-[7px] px-2.5 py-1 text-[12px] font-medium transition-all',
                      activeCategory === 'ecom'
                        ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                        : 'text-[#4D4F4A] hover:text-[#1B1D1A]',
                    )}
                  >
                    <Store className="h-3 w-3" /> Store
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeCategory === 'hosting'}
                    onClick={() => setCategory('hosting')}
                    className={cn(
                      'inline-flex cursor-pointer items-center gap-1 rounded-[7px] px-2.5 py-1 text-[12px] font-medium transition-all',
                      activeCategory === 'hosting'
                        ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                        : 'text-[#4D4F4A] hover:text-[#1B1D1A]',
                    )}
                  >
                    <Globe className="h-3 w-3" /> Hosting
                  </button>
                </div>
              )}

              <div className="inline-flex shrink-0 rounded-[9px] border border-[#DEDBD0] bg-[#EEEBE2] p-0.5">
                {(['YEARLY', 'MONTHLY'] as const).map((cycle) => {
                  const active = billingCycle === cycle;
                  return (
                    <button
                      key={cycle}
                      type="button"
                      onClick={() => onBillingCycleChange(cycle)}
                      className={cn(
                        'inline-flex cursor-pointer items-center gap-1 rounded-[7px] px-3 py-1 text-[12px] font-medium transition-all',
                        active
                          ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                          : 'text-[#4D4F4A] hover:text-[#1B1D1A]',
                      )}
                    >
                      <span>{cycle === 'YEARLY' ? 'Yearly' : 'Monthly'}</span>
                      {cycle === 'YEARLY' && (
                        <span className="rounded-full bg-[#FFECB3] px-1.5 py-0.5 text-[10px] font-semibold leading-none text-[#5D4A10]">
                          -16%
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Main Plan Cards — Centered & Filling the Visible Screen */}
          <div className="flex flex-1 flex-col justify-center py-6 lg:py-8">
            {isAddonsOnly ? (
              <div className="mx-auto w-full max-w-[960px] space-y-5">
                {renderedAddonGroups.map(({ group, title, subtitle }) => {
                  const tiers = CATALOG_ADDONS.filter((a) => a.group === group);
                  return (
                    <section key={group} className="w-full">
                      <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <h2 className="text-[15px] font-semibold text-[#1B1D1A]">{title}</h2>
                          <span className="text-[12px] text-[#646660]">{subtitle}</span>
                        </div>
                        {renderedAddonGroups.length > 1 && selectedAddons[group] && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => removeAddon(group)}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-[7px] px-2 py-1 text-[12px] font-medium text-[#A8341F] transition-colors hover:bg-[#FDECE8]"
                          >
                            <X className="h-3.5 w-3.5" /> Remove
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-1 gap-4 min-[520px]:grid-cols-2">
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
              <div
                className={cn(
                  'grid w-full items-stretch',
                  isFiveColRow
                    ? 'grid-cols-1 gap-3.5 min-[520px]:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 xl:gap-4'
                    : 'mx-auto max-w-[1040px] grid-cols-1 gap-4 min-[520px]:grid-cols-2 md:grid-cols-3',
                )}
              >
                {displayedPlans.map((plan) => (
                  <PlanCard
                    key={plan.slug}
                    plan={plan}
                    billingCycle={billingCycle}
                    selected={activePlanSlug === plan.slug}
                    compact={isFiveColRow}
                    busy={busy}
                    isLoading={busy && busyKey === plan.slug}
                    razorpayConfigured={razorpayConfigured}
                    addonCount={activeAddonObjects.length}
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
          </div>
        </section>

        {/* Below-the-Fold Details: Free Plan Breakdown, Bundled Add-Ons & Trust */}
        <div className="space-y-6 border-t border-[#DEDBD0] pt-8">
          {/* Free Plan Full Details Strip */}
          <div
            className={cn(
              'flex w-full flex-col items-start justify-between gap-3 rounded-[14px] border border-[#064652]/25 bg-white px-4 py-4 shadow-[0_6px_18px_-14px_rgba(3,40,46,0.18)] sm:flex-row sm:items-center sm:px-5',
              !isFiveColRow && 'mx-auto max-w-[1040px]',
            )}
          >
            <div className="flex min-w-0 items-center gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] bg-[#E6EFF0] text-[#064652]">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="text-[14.5px] font-semibold text-[#1B1D1A]">
                    Free plan — ₹0 forever
                  </span>
                  <span className="rounded-full bg-[#EBF5DF] px-2 py-0.5 text-[10.5px] font-semibold text-[#2C4F0C]">
                    No card required
                  </span>
                </div>
                <p className="mt-0.5 text-[12.5px] text-[#646660]">
                  10 products · 1 seat · 20 orders/mo · visual editor. Upgrade anytime.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={onSkipFree}
              className="inline-flex h-[40px] w-full shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-[9px] border border-[#064652] bg-white px-5 text-[13px] font-semibold text-[#064652] transition-colors hover:bg-[#064652] hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064652]/30 disabled:opacity-60 sm:w-auto"
            >
              {busy && busyKey === 'trial' ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Launching…
                </>
              ) : (
                <>
                  Start free <ArrowRight className="h-3.5 w-3.5" />
                </>
              )}
            </button>
          </div>

          {/* Bundled Add-Ons Row (clean tier selector + explicit Remove button) */}
          {!isAddonsOnly && renderedAddonGroups.length > 0 && (
            <section className={cn('w-full', !isFiveColRow && 'mx-auto max-w-[1040px]')}>
              <div className="grid gap-3 md:grid-cols-2">
                {renderedAddonGroups.map(({ group, title, subtitle, icon: Icon }) => {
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
                        'flex flex-col gap-2.5 rounded-[13px] border bg-white px-4 py-3.5 transition-all',
                        isEnabled
                          ? 'border-[#064652] ring-1 ring-[#064652]/12'
                          : 'border-dashed border-[#C4C1B6] bg-[#FAF8F3]',
                      )}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span
                            className={cn(
                              'flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px]',
                              isEnabled ? 'bg-[#064652] text-white' : 'bg-[#EAE8DF] text-[#646660]',
                            )}
                          >
                            <Icon className="h-4 w-4" />
                          </span>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2">
                              <h3 className="text-[13.5px] font-semibold text-[#1B1D1A]">
                                {title}
                              </h3>
                              {isEnabled && (
                                <span className="text-[12px] font-semibold text-[#064652] tabular-nums">
                                  +{formatInr(startingMonthly)}/mo
                                </span>
                              )}
                            </div>
                            <p className="truncate text-[11.5px] text-[#646660]">
                              {isEnabled ? subtitle : 'Removed from your bundle'}
                            </p>
                          </div>
                        </div>

                        {isEnabled ? (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => removeAddon(group)}
                            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-[8px] border border-[#EBC7BF] bg-[#FDECE8]/70 px-2.5 text-[12px] font-semibold text-[#A8341F] transition-colors hover:bg-[#FBD7CF] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8341F]/30 disabled:opacity-60"
                          >
                            <X className="h-3.5 w-3.5" /> Remove
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => addAddon(group)}
                            className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-[8px] border border-[#DEDBD0] bg-white px-3 text-[12px] font-semibold text-[#064652] transition-colors hover:border-[#064652] hover:bg-[#E6EFF0]"
                          >
                            + Add back
                          </button>
                        )}
                      </div>

                      {isEnabled && tiers.length > 1 && (
                        <div className="flex flex-wrap gap-1.5">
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
                                  'cursor-pointer rounded-[7px] border px-2.5 py-1 text-[11.5px] font-medium transition-colors tabular-nums',
                                  tierActive
                                    ? 'border-[#064652] bg-[#E6EFF0] text-[#064652]'
                                    : 'border-[#DEDBD0] bg-[#FAF8F3] text-[#4D4F4A] hover:border-[#B9B6AA]',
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

          {/* Quiet Trust Footer Line */}
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[12px] text-[#646660]">
            <span>Prices exclude 18% GST</span>
            <span aria-hidden="true" className="hidden h-3 w-px bg-[#DEDBD0] sm:inline-block" />
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-[#5A9A20]" /> Razorpay checkout
            </span>
            <span className="inline-flex items-center gap-1">
              <Lock className="h-3.5 w-3.5 text-[#5A9A20]" /> AES-256-GCM vault
            </span>
            <span className="inline-flex items-center gap-1">
              <Zap className="h-3.5 w-3.5 text-[#5A9A20]" /> Cancel anytime
            </span>
          </div>
        </div>
      </main>

      {/* Sticky Combined Checkout Bar (with removable add-on chips) */}
      {showStickyBar && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-[#DEDBD0] bg-white/95 shadow-[0_-8px_28px_rgba(3,40,46,0.10)] backdrop-blur-md">
          <div className="mx-auto flex max-w-[1400px] flex-col items-stretch justify-between gap-2.5 px-3 py-3 sm:flex-row sm:items-center sm:px-6 lg:px-8">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[12.5px]">
                {!isAddonsOnly && (
                  <span className="font-semibold text-[#1B1D1A]">{activePlan.name}</span>
                )}
                {activeAddonObjects.map((addon) => (
                  <span
                    key={addon.slug}
                    className="inline-flex items-center gap-1 rounded-full bg-[#E6EFF0] py-0.5 pl-2.5 pr-1 text-[11.5px] font-medium text-[#064652]"
                  >
                    {addon.name}
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Remove ${addon.name}`}
                      onClick={() => removeAddon(addon.group)}
                      className="flex h-4 w-4 cursor-pointer items-center justify-center rounded-full text-[#064652] transition-colors hover:bg-[#064652] hover:text-white"
                    >
                      <X className="h-2.5 w-2.5" />
                    </button>
                  </span>
                ))}
              </div>
              <div className="text-[12px] text-[#646660] tabular-nums">
                Subtotal {formatInr(totals.subtotalMinor)} + 18% GST {formatInr(totals.gstMinor)} ·{' '}
                <strong className="font-semibold text-[#1B1D1A]">
                  Total {formatInr(totals.totalMinor)}
                </strong>
                /{billingCycle === 'YEARLY' ? 'yr' : 'mo'}
              </div>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                onCheckout(
                  { planSlug: activePlan.slug, addonSlugs: activeAddonSlugs, billingCycle },
                  'bundle',
                )
              }
              className="inline-flex h-[42px] shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[9px] bg-[#FFBC11] px-5 text-[13.5px] font-semibold text-[#3A2A00] transition-colors hover:bg-[#E6A800] disabled:opacity-60"
            >
              {busy && busyKey === 'bundle' ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Opening checkout…
                </>
              ) : (
                <>
                  Pay {formatInr(totals.totalMinor)} &amp; launch <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </div>
      )}

      {/* Minimal Footer */}
      <footer className="border-t border-[#DEDBD0] py-3 text-center text-[11.5px] text-[#646660]">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-center gap-x-4 gap-y-1 px-3 sm:px-6">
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
