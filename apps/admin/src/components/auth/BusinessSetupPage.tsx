import { cn } from '@billionbiz/ui';
import { ArrowRight, CalendarDays, Check, Globe, Loader2, ScanBarcode, Store } from 'lucide-react';
import { OnboardingTopBar } from './OnboardingTopBar';

export type OnboardingProductKey = 'ecom' | 'pos' | 'bookings' | 'hosting';

export interface OnboardingProductOption {
  key: OnboardingProductKey;
  title: string;
  description: string;
  priceHint: string;
  badge?: string;
  icon: typeof Store;
}

export const ONBOARDING_PRODUCTS: OnboardingProductOption[] = [
  {
    key: 'ecom',
    title: 'Online Store',
    description: 'Sell online with a storefront, checkout & custom domains.',
    priceHint: 'From ₹549/mo · Free tier',
    badge: 'Popular',
    icon: Store,
  },
  {
    key: 'pos',
    title: 'Counter (POS)',
    description: 'In-store billing registers, receipts & cashier PIN seats.',
    priceHint: 'From ₹599/mo',
    icon: ScanBarcode,
  },
  {
    key: 'bookings',
    title: 'Bookings',
    description: 'Service calendars, appointments, classes & video calls.',
    priceHint: 'From ₹249/mo',
    icon: CalendarDays,
  },
  {
    key: 'hosting',
    title: 'Hosting',
    description: 'Fast global hosting for websites & web apps with SSL.',
    priceHint: 'From ₹499/mo',
    icon: Globe,
  },
];

const UI_FONT = '"Geist", system-ui, -apple-system, sans-serif';
const SERIF_FONT = '"Newsreader", Georgia, serif';

interface BusinessSetupPageProps {
  userEmail: string | null;
  selectedProducts: OnboardingProductKey[];
  onToggleProduct: (key: OnboardingProductKey) => void;
  busy: boolean;
  busyKey: string | null;
  onContinue: () => void;
  onSkipFree: () => void;
  onSignOut: () => void;
}

export function BusinessSetupPage({
  userEmail,
  selectedProducts,
  onToggleProduct,
  busy,
  busyKey,
  onContinue,
  onSkipFree,
  onSignOut,
}: BusinessSetupPageProps) {
  const hasSelection = selectedProducts.length > 0;
  const selectedLabels = ONBOARDING_PRODUCTS.filter((p) => selectedProducts.includes(p.key)).map(
    (p) => p.title,
  );

  return (
    <div
      className="flex min-h-screen flex-col bg-[#F6F4EE] text-[#1B1D1A]"
      style={{ fontFamily: UI_FONT }}
    >
      <OnboardingTopBar email={userEmail} busy={busy} onSignOut={onSignOut} />

      <main className="mx-auto flex w-full max-w-[820px] flex-1 flex-col items-center justify-center px-3 pb-28 pt-5 sm:px-6 sm:py-8">
        <div className="w-full text-center">
          <h1
            className="text-[32px] font-medium leading-[1.1] tracking-[-0.02em] text-[#1B1D1A] sm:text-[40px]"
            style={{ fontFamily: SERIF_FONT, fontVariantNumeric: 'lining-nums' }}
          >
            Set up your business
          </h1>
          <p className="mt-2 text-[14px] text-[#646660] sm:text-[15px]">
            Choose the products you need. You can add or remove anytime.
          </p>
        </div>

        <fieldset
          aria-label="Choose your products"
          className="mt-6 grid w-full grid-cols-1 gap-3.5 sm:grid-cols-2"
        >
          <legend className="sr-only">Choose your products</legend>
          {ONBOARDING_PRODUCTS.map((product) => {
            const Icon = product.icon;
            const checked = selectedProducts.includes(product.key);
            const inputId = `setup-product-${product.key}`;

            return (
              <label
                key={product.key}
                htmlFor={inputId}
                className={cn(
                  'group relative flex cursor-pointer items-start gap-3.5 rounded-[16px] border p-4 transition-all duration-150 sm:p-5',
                  'focus-within:ring-2 focus-within:ring-[#064652]/30',
                  checked
                    ? 'border-[#064652] bg-white shadow-[0_10px_26px_-16px_rgba(3,40,46,0.28)] ring-1 ring-[#064652]'
                    : 'border-[#DEDBD0] bg-white hover:border-[#B9B6AA] hover:shadow-[0_6px_18px_-14px_rgba(3,40,46,0.16)]',
                )}
              >
                <input
                  id={inputId}
                  type="checkbox"
                  checked={checked}
                  disabled={busy}
                  onChange={() => onToggleProduct(product.key)}
                  className="sr-only"
                />

                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px] transition-colors',
                    checked
                      ? 'bg-[#064652] text-white'
                      : 'bg-[#E6EFF0] text-[#064652] group-hover:bg-[#DCE9EB]',
                  )}
                >
                  <Icon className="h-5 w-5" />
                </span>

                <div className="min-w-0 flex-1 pr-7">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-[15.5px] font-semibold leading-tight text-[#1B1D1A]">
                      {product.title}
                    </span>
                    {product.badge && (
                      <span className="rounded-full bg-[#FFECB3] px-2 py-0.5 text-[10.5px] font-semibold leading-none text-[#5D4A10]">
                        {product.badge}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[13px] leading-snug text-[#646660]">
                    {product.description}
                  </p>
                  <p className="mt-2 text-[12px] font-medium text-[#064652] tabular-nums">
                    {product.priceHint}
                  </p>
                </div>

                <span
                  aria-hidden="true"
                  className={cn(
                    'absolute right-4 top-4 flex h-5 w-5 items-center justify-center rounded-[6px] border transition-colors sm:right-5 sm:top-5',
                    checked
                      ? 'border-[#064652] bg-[#064652] text-white'
                      : 'border-[#C4C1B6] bg-[#FAF8F3] text-transparent group-hover:border-[#8F9189]',
                  )}
                >
                  <Check className="h-3.5 w-3.5" strokeWidth={2.75} />
                </span>
              </label>
            );
          })}
        </fieldset>

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#DEDBD0] bg-[#F6F4EE]/95 px-3 py-3 shadow-[0_-8px_24px_rgba(3,40,46,0.08)] backdrop-blur-md sm:static sm:mt-6 sm:flex sm:w-full sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:border-0 sm:bg-transparent sm:p-0 sm:shadow-none sm:backdrop-blur-none">
          <div className="mx-auto flex w-full max-w-[820px] flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            <p className="text-[12.5px] text-[#646660] sm:text-[13px]" aria-live="polite">
              {hasSelection ? (
                <>
                  <strong className="font-semibold text-[#1B1D1A]">
                    {selectedProducts.length} selected:
                  </strong>{' '}
                  {selectedLabels.join(' · ')}
                </>
              ) : (
                'Select at least one product to continue.'
              )}
            </p>

            <div className="flex w-full items-center justify-between gap-2.5 sm:w-auto sm:justify-end sm:gap-3">
              <button
                type="button"
                disabled={busy}
                onClick={onSkipFree}
                className="cursor-pointer whitespace-nowrap px-2 py-2 text-[13px] font-medium text-[#646660] transition-colors hover:text-[#1B1D1A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064652]/30 disabled:opacity-60"
              >
                {busy && busyKey === 'trial' ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" /> Starting trial…
                  </span>
                ) : (
                  'Skip for now'
                )}
              </button>

              <button
                type="button"
                disabled={busy || !hasSelection}
                onClick={onContinue}
                className="inline-flex h-[44px] flex-1 cursor-pointer items-center justify-center gap-2 whitespace-nowrap rounded-[10px] bg-[#064652] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#0F5563] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064652]/35 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-[#E1E0D8] disabled:text-[#8F9189] sm:flex-none sm:px-6"
              >
                Continue to plans
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
