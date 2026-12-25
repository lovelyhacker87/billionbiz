'use client';

import { REGISTER_URL } from '@/lib/links';
import { Badge, Button, cn } from '@billionbiz/ui';
import { Check } from 'lucide-react';
import { useState } from 'react';

type Currency = 'INR' | 'USD';
type BillingCycle = 'monthly' | 'yearly';

interface Tier {
  name: string;
  tagline: string;
  popular?: boolean;
  price: Record<Currency, Record<BillingCycle, string>>;
  cta: string;
  features: string[];
}

const TIERS: Tier[] = [
  {
    name: 'Starter',
    tagline: 'Launch your first store with zero upfront risk.',
    price: {
      INR: { monthly: '₹0', yearly: '₹0' },
      USD: { monthly: '$0', yearly: '$0' },
    },
    cta: 'Start Free',
    features: [
      'Free trial storefront on *.billionbiz.com',
      'Full visual /editor & starter themes',
      'Up to 100 products & unlimited pages',
      'Your own Razorpay & Shiprocket keys (encrypted)',
      'Resend OTP & transactional order emails',
    ],
  },
  {
    name: 'Growth',
    tagline: 'For scaling D2C brands leaving Shopify fees behind.',
    popular: true,
    price: {
      INR: { monthly: '₹1,999', yearly: '₹1,599' },
      USD: { monthly: '$24', yearly: '$19' },
    },
    cta: 'Start Growth Trial',
    features: [
      'Unlimited products, variants & collections',
      'Custom domain with automatic Cloudflare SSL',
      '0% extra platform transaction fee',
      'Meilisearch instant storefront search',
      'Staff RBAC, abandoned cart recovery & analytics',
    ],
  },
  {
    name: 'Scale',
    tagline: 'High-concurrency brands with flash sales & custom APIs.',
    price: {
      INR: { monthly: '₹5,999', yearly: '₹4,799' },
      USD: { monthly: '$69', yearly: '$55' },
    },
    cta: 'Start Scale Trial',
    features: [
      'Everything in Growth plus multi-store orgs',
      'Strict ACID flash-sale inventory locking',
      'Scoped API keys & signed webhook delivery',
      'Priority BullMQ worker queues & R2 backups',
      'Optional POS & Appointments capability packs',
    ],
  },
];

export function PricingSection() {
  const [currency, setCurrency] = useState<Currency>('INR');
  const [cycle, setCycle] = useState<BillingCycle>('monthly');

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

          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {/* Currency toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
              {(['INR', 'USD'] as const).map((curr) => (
                <button
                  key={curr}
                  type="button"
                  onClick={() => setCurrency(curr)}
                  className={cn(
                    'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
                    currency === curr
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:text-slate-900',
                  )}
                >
                  {curr === 'INR' ? 'INR (₹)' : 'USD ($)'}
                </button>
              ))}
            </div>

            {/* Billing cycle toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setCycle('monthly')}
                className={cn(
                  'rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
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
                  'inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer',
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
                  -20%
                </span>
              </button>
            </div>
          </div>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {TIERS.map((tier) => (
            <div
              key={tier.name}
              className={cn(
                'flex flex-col rounded-2xl border bg-white p-7 transition-shadow hover:shadow-md',
                tier.popular
                  ? 'border-emerald-600 shadow-lg shadow-emerald-900/5 ring-1 ring-emerald-600/20'
                  : 'border-slate-200',
              )}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-slate-900">{tier.name}</h3>
                {tier.popular && <Badge tone="emerald">Most Popular</Badge>}
              </div>
              <p className="mt-1.5 text-sm text-slate-600">{tier.tagline}</p>

              <div className="mt-6 flex items-baseline gap-1.5">
                <span className="text-4xl font-bold tracking-tight text-slate-900">
                  {tier.price[currency][cycle]}
                </span>
                <span className="text-sm font-medium text-slate-500">
                  / month{cycle === 'yearly' && tier.name !== 'Starter' ? ' billed yearly' : ''}
                </span>
              </div>

              <a href={REGISTER_URL} className="mt-6 block">
                <Button variant={tier.popular ? 'accent' : 'primary'} size="lg" className="w-full">
                  {tier.cta}
                </Button>
              </a>

              <ul className="mt-7 space-y-3 border-t border-slate-100 pt-6 text-sm text-slate-700">
                {tier.features.map((feat) => (
                  <li key={feat} className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <span>{feat}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
