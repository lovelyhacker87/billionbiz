'use client';

import { REGISTER_URL } from '@/lib/links';
import { cn } from '@billionbiz/ui';
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';

type BillingCycle = 'monthly' | 'yearly';

interface LivePlan {
  slug: string;
  name: string;
  description: string;
  priceMonthlyMinor: number;
  priceYearlyMinor: number;
  currency: string;
  limitsJson: {
    maxProducts: number;
    maxStaff: number;
    customDomain: boolean;
    staticExport: boolean;
  };
}

const FALLBACK_PLANS: LivePlan[] = [
  {
    slug: 'starter',
    name: 'Starter',
    description: 'Everything you need to launch your first online storefront.',
    priceMonthlyMinor: 49900,
    priceYearlyMinor: 499000,
    currency: 'INR',
    limitsJson: { maxProducts: 100, maxStaff: 2, customDomain: true, staticExport: false },
  },
  {
    slug: 'growth',
    name: 'Growth',
    description: 'Scale your catalog, team, and automations with lower friction.',
    priceMonthlyMinor: 149900,
    priceYearlyMinor: 1499000,
    currency: 'INR',
    limitsJson: { maxProducts: 2500, maxStaff: 10, customDomain: true, staticExport: true },
  },
  {
    slug: 'scale',
    name: 'Scale',
    description: 'High-volume commerce with unlimited catalog and priority infra.',
    priceMonthlyMinor: 399900,
    priceYearlyMinor: 3999000,
    currency: 'INR',
    limitsJson: { maxProducts: 50000, maxStaff: 50, customDomain: true, staticExport: true },
  },
];

function formatInr(minor: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(minor / 100);
}

export function PricingSection() {
  const [plans, setPlans] = useState<LivePlan[]>(FALLBACK_PLANS);
  const [cycle, setCycle] = useState<BillingCycle>('monthly');

  useEffect(() => {
    const configured = process.env.NEXT_PUBLIC_API_URL?.trim();
    const isLocalHost =
      window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1';
    const apiBase = configured || (isLocalHost ? 'http://localhost:8080' : '');
    if (!apiBase) return;
    if (!isLocalHost && /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/i.test(apiBase)) return;
    fetch(`${apiBase.replace(/\/$/, '')}/v1/billing/plans`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { plans?: LivePlan[] } | null) => {
        if (data?.plans && data.plans.length > 0) {
          setPlans(data.plans);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <section id="pricing" className="border-t border-[#dedbd0] bg-[#f6f4ee] py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <span className="inline-flex items-center rounded-full bg-[#e6eff0] px-3 py-1 text-[12px] font-medium text-[#064652]">
            Simple, transparent pricing
          </span>
          <h2 className="font-editorial mt-4 text-[34px] font-medium leading-[1.15] tracking-[-0.015em] text-[#1b1d1a] sm:text-[42px]">
            Pay for growth, not hidden transaction fees
          </h2>
          <p className="mt-3 text-[15px] leading-relaxed text-[#646660]">
            Connect your own Razorpay or Stripe account directly. Keep your margins as you scale.
          </p>

          <div className="mt-8 inline-flex rounded-[10px] border border-[#dedbd0] bg-[#eeebe2] p-1">
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={cn(
                'cursor-pointer rounded-[8px] px-4 py-1.5 text-[13px] font-medium transition-colors',
                cycle === 'monthly'
                  ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                  : 'text-[#4d4f4a] hover:text-[#1b1d1a]',
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={cn(
                'inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] px-4 py-1.5 text-[13px] font-medium transition-colors',
                cycle === 'yearly'
                  ? 'bg-white text-[#064652] shadow-[0_1px_2px_rgba(3,40,46,0.08)]'
                  : 'text-[#4d4f4a] hover:text-[#1b1d1a]',
              )}
            >
              Yearly
              <span className="rounded-full bg-[#ffecb3] px-2 py-0.5 text-[11px] font-semibold text-[#5d4a10]">
                2 mo free
              </span>
            </button>
          </div>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {plans.map((plan) => {
            const popular = plan.slug === 'growth';
            const priceMinor = cycle === 'yearly' ? plan.priceYearlyMinor : plan.priceMonthlyMinor;
            return (
              <div
                key={plan.slug}
                className={cn(
                  'flex flex-col rounded-[14px] border bg-white p-7 transition-shadow',
                  popular
                    ? 'border-[#064652] ring-1 ring-[#064652]/15'
                    : 'border-[#dedbd0] hover:border-[#c4c1b6]',
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-[18px] font-semibold text-[#1b1d1a]">{plan.name}</h3>
                  {popular && (
                    <span className="rounded-full bg-[#ffbc11] px-2.5 py-0.5 text-[12px] font-semibold text-[#3a2a00]">
                      Most popular
                    </span>
                  )}
                </div>
                <p className="mt-1.5 text-[14px] text-[#646660]">{plan.description}</p>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="font-editorial text-[38px] font-medium leading-none tracking-[-0.01em] text-[#1b1d1a] tabular-nums">
                    {formatInr(priceMinor)}
                  </span>
                  <span className="text-[13px] font-medium text-[#646660]">
                    / {cycle === 'yearly' ? 'year' : 'month'}
                  </span>
                </div>

                <a href={`${REGISTER_URL}?plan=${plan.slug}`} className="mt-6 block">
                  <button
                    type="button"
                    className={cn(
                      'inline-flex h-10 w-full cursor-pointer items-center justify-center rounded-[8px] px-4 text-[14px] font-semibold transition-colors',
                      popular
                        ? 'bg-[#ffbc11] text-[#3a2a00] hover:bg-[#e6a800]'
                        : 'bg-[#064652] text-white hover:bg-[#0f5563]',
                    )}
                  >
                    Start with {plan.name}
                  </button>
                </a>

                <ul className="mt-7 space-y-3 border-t border-[#eae8df] pt-6 text-[14px] text-[#3d3f3a]">
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5a9a20]" />
                    <span>Up to {plan.limitsJson.maxProducts.toLocaleString()} products</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5a9a20]" />
                    <span>Up to {plan.limitsJson.maxStaff} staff RBAC seats</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5a9a20]" />
                    <span>Custom domain with automatic SSL</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5a9a20]" />
                    <span>Live visual editor &amp; instant rollback</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#5a9a20]" />
                    <span>0% extra fee on your own Razorpay / Stripe</span>
                  </li>
                </ul>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
