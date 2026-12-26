'use client';

import { REGISTER_URL } from '@/lib/links';
import { Badge, Button, cn } from '@billionbiz/ui';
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
    // Never fetch localhost from a public origin (triggers browser Local Network Access prompt)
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
    <section id="pricing" className="border-t border-slate-200 bg-slate-50/60 py-20 sm:py-24">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <Badge tone="emerald">Simple, Transparent Pricing</Badge>
          <h2 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
            Pay for growth, not hidden transaction fees
          </h2>
          <p className="mt-3 text-base text-slate-600">
            Connect your own Razorpay or Stripe account directly. Keep your margins as you scale.
          </p>

          <div className="mt-8 inline-flex rounded-lg border border-slate-200 bg-white p-1">
            <button
              type="button"
              onClick={() => setCycle('monthly')}
              className={cn(
                'cursor-pointer rounded-md px-4 py-1.5 text-xs font-semibold transition-colors',
                cycle === 'monthly'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCycle('yearly')}
              className={cn(
                'cursor-pointer inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors',
                cycle === 'yearly'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:text-slate-900',
              )}
            >
              Yearly
              <span
                className={cn(
                  'rounded px-1.5 py-0.5 text-[10px] font-bold',
                  cycle === 'yearly'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'bg-emerald-50 text-emerald-700',
                )}
              >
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
                  'flex flex-col rounded-2xl border bg-white p-7 transition-shadow hover:shadow-md',
                  popular
                    ? 'border-emerald-600 shadow-lg shadow-emerald-900/5 ring-1 ring-emerald-600/20'
                    : 'border-slate-200',
                )}
              >
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-slate-900">{plan.name}</h3>
                  {popular && <Badge tone="emerald">Most Popular</Badge>}
                </div>
                <p className="mt-1.5 text-sm text-slate-600">{plan.description}</p>

                <div className="mt-6 flex items-baseline gap-1.5">
                  <span className="tabular-nums text-4xl font-bold tracking-tight text-slate-900">
                    {formatInr(priceMinor)}
                  </span>
                  <span className="text-sm font-medium text-slate-500">
                    / {cycle === 'yearly' ? 'year' : 'month'}
                  </span>
                </div>

                <a href={`${REGISTER_URL}?plan=${plan.slug}`} className="mt-6 block">
                  <Button variant={popular ? 'accent' : 'primary'} size="lg" className="w-full">
                    Start with {plan.name}
                  </Button>
                </a>

                <ul className="mt-7 space-y-3 border-t border-slate-100 pt-6 text-sm text-slate-700">
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Up to {plan.limitsJson.maxProducts.toLocaleString()} products</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Up to {plan.limitsJson.maxStaff} staff RBAC seats</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Custom domain with automatic SSL</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>Live visual /editor &amp; instant rollback</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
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
