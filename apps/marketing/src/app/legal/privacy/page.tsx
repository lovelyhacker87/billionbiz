import { Navbar } from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteFooter';
import { PLATFORM_DOMAIN, SUPPORT_EMAIL } from '@/lib/links';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Privacy Policy | BillionBiz',
  description: 'How BillionBiz collects, protects, and processes personal and payment data.',
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#f6f4ee] text-[#1b1d1a]">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-6 px-6 py-16 text-sm leading-relaxed text-[#3d3f3a]">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-editorial font-medium text-[#1b1d1a]">
            Privacy Policy
          </h1>
          <p className="mt-2 text-xs text-[#646660]">Last updated: December 25, 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">1. Information We Collect</h2>
          <p>
            When you create a BillionBiz account or store, we collect account identifiers (such as
            your email address and optional name), store configuration details (store name,
            subdomain, currency), product catalog content, and order/customer records uploaded to
            your workspace.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">2. Payment Information</h2>
          <p>
            BillionBiz SaaS subscription payments are processed securely by{' '}
            <strong>Razorpay</strong>. We do <strong>not</strong> store your full credit/debit card
            numbers, CVV, bank account passwords, or UPI PINs on our servers. We store only
            non-sensitive payment reference IDs and subscription status for billing records and
            invoicing.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">
            3. Data Isolation &amp; Security
          </h2>
          <p>
            Every merchant store is isolated using PostgreSQL Row-Level Security (RLS) enforced via
            a restricted non-superuser database role. Individual merchant integration credentials
            (such as Razorpay, Stripe, or Shiprocket keys) are encrypted at rest with AES-256-GCM
            and tenant-bound Additional Authenticated Data. All network traffic is encrypted using
            HTTPS/TLS.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">4. How We Use Your Information</h2>
          <ul className="list-disc space-y-1 pl-5">
            <li>To authenticate users (6-digit email OTP, Google OAuth, or backup password).</li>
            <li>To provision, host, and operate your isolated online storefront.</li>
            <li>To process platform subscription billing and send transactional emails.</li>
            <li>To prevent fraud, abuse, and unauthorized access.</li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">5. Cookies &amp; Sessions</h2>
          <p>
            We use secure, <code>HttpOnly</code> session cookies on <code>.{PLATFORM_DOMAIN}</code>{' '}
            to keep you signed in safely across the Merchant Admin portal and visual store editor.
            We do not sell personal data to third parties.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">
            6. Your Rights &amp; Data Deletion
          </h2>
          <p>
            In accordance with the Digital Personal Data Protection Act (DPDP Act, 2023) and
            applicable privacy laws, you may request access, correction, or deletion of your account
            data by emailing{' '}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-[#064652] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
            . We respond to verified requests within 24–48 business hours.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
