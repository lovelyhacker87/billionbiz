import { Navbar } from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteFooter';
import { STOREFRONT_DOMAIN, SUPPORT_EMAIL } from '@/lib/links';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Cancellation & Refund Policy | BillionBiz',
  description:
    'Cancellation rules, refund eligibility, and processing timelines for BillionBiz SaaS plans.',
};

export default function RefundsPage() {
  return (
    <div className="min-h-screen bg-[#f6f4ee] text-[#1b1d1a]">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-6 px-6 py-16 text-sm leading-relaxed text-[#3d3f3a]">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-editorial font-medium text-[#1b1d1a]">
            Cancellation &amp; Refund Policy
          </h1>
          <p className="mt-2 text-xs text-[#646660]">Last updated: December 25, 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">1. Subscription Cancellation</h2>
          <p>
            You may cancel your BillionBiz SaaS subscription at any time prior to the next billing
            cycle from your Merchant Admin settings or by emailing{' '}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-[#064652] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
            . Upon cancellation, your store remains accessible through the end of the current paid
            billing period, and no further renewal charges will be billed.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">2. Refund Eligibility</h2>
          <p>Refunds are approved within 7 days of the charge date in the following cases:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Duplicate or accidental platform subscription charges.</li>
            <li>
              Technical failure preventing workspace provisioning that our team cannot resolve.
            </li>
            <li>Verified unauthorized or erroneous billing transactions.</li>
          </ul>
          <p>
            Partial-month usage refunds for active, successfully provisioned subscriptions are
            generally non-refundable once the billing period has commenced.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">3. Refund Processing Timeline</h2>
          <p>
            Once a refund request is approved, the refund is initiated immediately via Razorpay and
            credited back to your <strong>original payment method within 5–7 business days</strong>{' '}
            (subject to your bank or card issuer&apos;s settlement schedule).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">
            4. Orders Placed on Merchant Storefronts
          </h2>
          <p>
            This policy applies solely to <strong>BillionBiz platform SaaS subscriptions</strong>.
            Refunds or cancellations for physical or digital products purchased from an individual
            merchant&apos;s storefront (<code>*.{STOREFRONT_DOMAIN}</code> or custom domain) are
            governed by that merchant&apos;s own refund policy and handled directly by the merchant.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">5. How to Request a Refund</h2>
          <p>
            Email{' '}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-[#064652] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>{' '}
            with your registered email address, Razorpay payment ID, and reason for the request. Our
            team responds within 24–48 business hours.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
