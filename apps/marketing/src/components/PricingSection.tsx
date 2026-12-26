'use client';

import { REGISTER_URL } from '@/lib/links';
import { cn } from '@billionbiz/ui';
import { CalendarDays, Check, Globe, Store } from 'lucide-react';
import { useState } from 'react';

type ProductCategory = 'ecom' | 'hosting';
type BillingCycle = 'yearly' | 'monthly';

interface DisplayPlan {
  slug: string;
  name: string;
  description: string;
  monthly: number;
  yearly: number;
  popular?: boolean;
  highlights: string[];
}

const ECOM_PLANS: DisplayPlan[] = [
  {
    slug: 'starter',
    name: 'Starter',
    description: 'Everything you need to launch and start selling.',
    monthly: 549,
    yearly: 5490,
    highlights: [
      'Up to 100 products & 30 categories',
      '2 team members & 350 orders / mo',
      'Custom domain with free SSL',
      '0% extra fee on Razorpay / Stripe',
    ],
  },
  {
    slug: 'growth',
    name: 'Growth',
    description: 'Scale your business with powerful tools and higher limits.',
    monthly: 1499,
    yearly: 14990,
    popular: true,
    highlights: [
      'Up to 500 products & unlimited orders',
      '6 team members & 5 automations',
      'Abandoned cart recovery & 2,000 emails / mo',
      'Google sign-in for customers',
    ],
  },
  {
    slug: 'pro',
    name: 'Pro',
    description: 'Advanced features for growing brands and serious sellers.',
    monthly: 2999,
    yearly: 29990,
    highlights: [
      'Up to 2,000 products & unlimited orders',
      '15 team members & 20 automations',
      '10,000 emails / mo & API access',
      'Priority support & audit logs',
    ],
  },
];

const HOSTING_PLANS: DisplayPlan[] = [
  {
    slug: 'hosting_starter',
    name: 'Hosting Starter',
    description: 'Fast hosted static sites & apps for small businesses.',
    monthly: 499,
    yearly: 4990,
    highlights: [
      'Global edge hosting with automatic SSL',
      'Custom domain mapping included',
      'Form submissions & SEO metadata',
      'Instant rollback deployments',
    ],
  },
  {
    slug: 'hosting_pro',
    name: 'Hosting Pro',
    description: 'More storage, bandwidth, and custom domains for brands.',
    monthly: 1499,
    yearly: 14990,
    popular: true,
    highlights: [
      'Multiple hosted sites & staging URLs',
      'Expanded storage & monthly bandwidth',
      'Priority edge caching & analytics',
      'Team access controls',
    ],
  },
  {
    slug: 'hosting_business',
    name: 'Hosting Business',
    description: 'High-traffic hosted web apps for agencies & growing teams.',
    monthly: 3999,
    yearly: 39990,
    highlights: [
      'High-volume traffic & custom SLAs',
      'Full team collaboration & audit trail',
      'Add extra sites & bandwidth anytime',
      'Priority engineering support',
    ],
  },
];

function formatInr(rupees: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(rupees);
}

export function PricingSection() {
  const [category, setCategory] = useState<ProductCategory>('ecom');
  const [cycle, setCycle] = useState<BillingCycle>('yearly');
  const plans = category === 'ecom' ? ECOM_PLANS : HOSTING_PLANS;

  return (
    <section id="pricing" className="border-t border-[#dedbd0] bg-[#f6f4ee] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full bg-[#e6eff0] px-3 py-1 text-[12px] font-medium text-[#064652]">
            Simple, transparent pricing
          </span>
          <h2 className="font-editorial mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.015em] text-[#1b1d1a] sm:text-[42px]">
            Pay for growth, not hidden transaction fees
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#646660]">
            Choose an Online Store or Hosting plan — add Counter (POS) or Appointments whenever you
            need them.
          </p>

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <div className="inline-flex rounded-[10px] border border-[#dedbd0] bg-[#eeebe2] p-1">
              <button
                type="button"
                onClick={() => setCategory('ecom')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-4 py-1.5 text-[13px] font-medium transition-colors',
                  category === 'ecom'
                    ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                    : 'text-[#4d4f4a] hover:text-[#1b1d1a]',
                )}
              >
                <Store className="h-3.5 w-3.5" /> Online Store
              </button>
              <button
                type="button"
                onClick={() => setCategory('hosting')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-4 py-1.5 text-[13px] font-medium transition-colors',
                  category === 'hosting'
                    ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                    : 'text-[#4d4f4a] hover:text-[#1b1d1a]',
                )}
              >
                <Globe className="h-3.5 w-3.5" /> Hosting
              </button>
            </div>

            <div className="inline-flex rounded-[10px] border border-[#dedbd0] bg-[#eeebe2] p-1">
              <button
                type="button"
                onClick={() => setCycle('yearly')}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-colors',
                  cycle === 'yearly'
                    ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                    : 'text-[#4d4f4a] hover:text-[#1b1d1a]',
                )}
              >
                Yearly
                <span className="rounded-full bg-[#ffecb3] px-2 py-0.5 text-[11px] font-semibold text-[#5d4a10]">
                  Save 16%
                </span>
              </button>
              <button
                type="button"
                onClick={() => setCycle('monthly')}
                className={cn(
                  'cursor-pointer rounded-[8px] px-3.5 py-1.5 text-[13px] font-medium transition-colors',
                  cycle === 'monthly'
                    ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                    : 'text-[#4d4f4a] hover:text-[#1b1d1a]',
                )}
              >
                Monthly
              </button>
            </div>
          </div>
        </div>

        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {plans.map((plan) => {
            const perMonth = cycle === 'yearly' ? Math.round(plan.yearly / 12) : plan.monthly;
            return (
              <div
                key={plan.slug}
                className={cn(
                  'flex flex-col rounded-[16px] border bg-white p-7 transition-shadow',
                  plan.popular
                    ? 'border-[#064652] ring-1 ring-[#064652]/15 shadow-[0_14px_34px_-12px_rgba(3,40,46,0.12)]'
                    : 'border-[#dedbd0] hover:border-[#c4c1b6]',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[18px] font-semibold text-[#1b1d1a]">{plan.name}</h3>
                  {plan.popular && (
                    <span className="rounded-full bg-[#ffbc11] px-2.5 py-0.5 text-[11.5px] font-semibold text-[#3a2a00]">
                      Most popular
                    </span>
                  )}
                </div>
                <p className="mt-1.5 min-h-[40px] text-[14px] text-[#646660]">{plan.description}</p>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="font-editorial text-[40px] font-medium leading-none tracking-[-0.015em] text-[#1b1d1a] tabular-nums">
                    {formatInr(perMonth)}
                  </span>
                  <span className="text-[13px] font-medium text-[#646660]">/ month</span>
                </div>
                <p className="mt-1.5 h-4 text-[12px] text-[#646660]">
                  {cycle === 'yearly'
                    ? `${formatInr(plan.yearly)} billed yearly`
                    : 'Billed monthly · excl. 18% GST'}
                </p>

                <a href={`${REGISTER_URL}?plan=${plan.slug}`} className="mt-6 block">
                  <button
                    type="button"
                    className={cn(
                      'inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-[8px] px-4 text-[14px] font-semibold transition-colors',
                      plan.popular
                        ? 'bg-[#ffbc11] text-[#3a2a00] hover:bg-[#e6a800]'
                        : 'bg-[#064652] text-white hover:bg-[#0f5563]',
                    )}
                  >
                    Start with {plan.name}
                  </button>
                </a>

                <ul className="mt-7 space-y-3 border-t border-[#eae8df] pt-6 text-[13.5px] text-[#3d3f3a]">
                  {plan.highlights.map((item) => (
                    <li key={item} className="flex items-start gap-2.5">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5a9a20]" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        {/* Minimal Add-On Apps Strip */}
        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between gap-4 rounded-[12px] border border-[#dedbd0] bg-white px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#e6eff0] text-[#064652]">
                <Store className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[14px] font-semibold text-[#1b1d1a]">Counter (POS) add-on</div>
                <div className="text-[12.5px] text-[#646660]">
                  Billing registers &amp; cashier seats
                </div>
              </div>
            </div>
            <div className="shrink-0 text-right text-[13px] font-semibold text-[#064652] tabular-nums">
              From {formatInr(cycle === 'yearly' ? 499 : 599)}/mo
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 rounded-[12px] border border-[#dedbd0] bg-white px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#e6eff0] text-[#064652]">
                <CalendarDays className="h-4 w-4" />
              </div>
              <div>
                <div className="text-[14px] font-semibold text-[#1b1d1a]">Appointments add-on</div>
                <div className="text-[12.5px] text-[#646660]">
                  Staff calendars, packages &amp; video calls
                </div>
              </div>
            </div>
            <div className="shrink-0 text-right text-[13px] font-semibold text-[#064652] tabular-nums">
              From {formatInr(cycle === 'yearly' ? 208 : 249)}/mo
            </div>
          </div>
        </div>

        <p className="mt-6 text-center text-[12px] text-[#646660]">
          Free, Scale &amp; Max store tiers are also available inside signup. Prices exclude GST
          (18% GST added at checkout).
        </p>
      </div>
    </section>
  );
}
