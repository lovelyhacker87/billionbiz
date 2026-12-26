import { Navbar } from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteFooter';
import { PLATFORM_DOMAIN, STOREFRONT_DOMAIN, SUPPORT_EMAIL } from '@/lib/links';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Terms & Conditions | BillionBiz',
  description: 'Terms and conditions governing use of the BillionBiz e-commerce SaaS platform.',
};

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#f6f4ee] text-[#1b1d1a]">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-6 px-6 py-16 text-sm leading-relaxed text-[#3d3f3a]">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-editorial font-medium text-[#1b1d1a]">
            Terms &amp; Conditions
          </h1>
          <p className="mt-2 text-xs text-[#646660]">Last updated: December 25, 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">1. Acceptance of Terms</h2>
          <p>
            By accessing <strong>BillionBiz</strong> (<code>{PLATFORM_DOMAIN}</code>), creating an
            account on the BillionBiz Merchant Admin, or purchasing a BillionBiz subscription plan,
            you agree to be bound by these Terms &amp; Conditions and all applicable Indian laws and
            regulations.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">2. Description of Service</h2>
          <p>
            BillionBiz provides a cloud-based, multi-tenant Software-as-a-Service (SaaS) platform
            that enables merchants to create, customize, host, and manage online storefronts on{' '}
            <code>*.{STOREFRONT_DOMAIN}</code> subdomains or connected custom domains.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">3. Subscription &amp; Billing</h2>
          <p>
            Platform subscription plans (Starter, Growth, and Scale) are billed monthly or annually
            in Indian Rupees (INR) at the rates displayed on our{' '}
            <a href="/pricing" className="font-medium text-[#064652] hover:underline">
              Pricing page
            </a>
            . Payments are processed securely through Razorpay. You are responsible for maintaining
            accurate billing information and paying all applicable taxes (including GST where
            applicable).
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">
            4. Merchant Responsibilities &amp; Acceptable Use
          </h2>
          <p>
            Each merchant is solely responsible for the products, content, pricing, taxes, shipping,
            customer support, and refunds on their own storefront, including transactions processed
            through their own connected payment gateways (such as Razorpay or Stripe).
          </p>
          <p>
            You agree not to use BillionBiz to sell illegal, counterfeit, prohibited, fraudulent, or
            infringing goods or services, nor to attempt to bypass platform security, tenant
            isolation, or rate limits. We reserve the right to suspend accounts that violate this
            policy.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">5. Intellectual Property</h2>
          <p>
            BillionBiz retains all rights to the underlying platform software, templates, and brand
            assets. Merchants retain full ownership of their product catalogs, uploaded media, brand
            logos, and customer records.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">6. Limitation of Liability</h2>
          <p>
            To the maximum extent permitted by applicable law, BillionBiz is provided on an
            &ldquo;as is&rdquo; basis and shall not be liable for indirect, incidental, or
            consequential damages, or for disputes between a merchant and their end customers. Our
            total aggregate liability for any claim shall not exceed the subscription fees paid by
            you in the three (3) months preceding the claim.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">
            7. Cancellation, Refunds &amp; Delivery
          </h2>
          <p>
            Please review our{' '}
            <a href="/legal/refunds" className="font-medium text-[#064652] hover:underline">
              Cancellation &amp; Refund Policy
            </a>{' '}
            and{' '}
            <a href="/legal/shipping" className="font-medium text-[#064652] hover:underline">
              Shipping &amp; Delivery Policy
            </a>{' '}
            for details on plan cancellation, refunds, and digital service provisioning.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">8. Governing Law &amp; Contact</h2>
          <p>
            These Terms are governed by the laws of India. Any disputes shall be subject to the
            exclusive jurisdiction of the competent courts in India. For questions, contact{' '}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-[#064652] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
