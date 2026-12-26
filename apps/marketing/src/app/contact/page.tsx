import { Navbar } from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteFooter';
import { PLATFORM_DOMAIN, SUPPORT_EMAIL } from '@/lib/links';
import { Clock, Mail, MapPin, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Contact Us | BillionBiz',
  description: 'Contact BillionBiz support for account, billing, refund, and technical assistance.',
};

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[#f6f4ee] text-[#1b1d1a]">
      <Navbar />
      <main className="mx-auto max-w-4xl px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-[12px] font-semibold text-[#7a5d00]">Support &amp; grievances</p>
          <h1 className="font-editorial mt-2 text-[38px] font-medium leading-[1.12] tracking-[-0.015em] text-[#1b1d1a] sm:text-[44px]">
            Contact us
          </h1>
          <p className="mt-3 text-[14px] leading-relaxed text-[#646660]">
            Need help with your BillionBiz store, SaaS subscription billing, refunds, or account
            security? Reach out to our team using the details below.
          </p>
        </div>

        <div className="mt-10 grid gap-5 sm:grid-cols-2">
          <div className="rounded-[12px] border border-[#dedbd0] bg-white p-6">
            <Mail className="h-5 w-5 text-[#064652]" />
            <h2 className="mt-3 text-[15px] font-semibold text-[#1b1d1a]">Email support</h2>
            <p className="mt-1 text-[14px] text-[#646660]">
              General, technical, and billing inquiries:
            </p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-2 inline-block text-[14px] font-medium text-[#064652] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>

          <div className="rounded-[12px] border border-[#dedbd0] bg-white p-6">
            <Clock className="h-5 w-5 text-[#064652]" />
            <h2 className="mt-3 text-[15px] font-semibold text-[#1b1d1a]">Support hours</h2>
            <p className="mt-1 text-[14px] text-[#646660]">
              Monday – Saturday, 9:30 AM – 6:30 PM IST
            </p>
            <p className="mt-1 text-[13px] text-[#646660]">
              Standard response time: within 24–48 business hours.
            </p>
          </div>

          <div className="rounded-[12px] border border-[#dedbd0] bg-white p-6">
            <MapPin className="h-5 w-5 text-[#064652]" />
            <h2 className="mt-3 text-[15px] font-semibold text-[#1b1d1a]">Operating entity</h2>
            <p className="mt-1 text-[14px] text-[#646660]">
              BillionBiz Platform
              <br />
              Website: <span className="font-medium text-[#1b1d1a]">https://{PLATFORM_DOMAIN}</span>
              <br />
              Country: India
            </p>
          </div>

          <div className="rounded-[12px] border border-[#dedbd0] bg-white p-6">
            <ShieldCheck className="h-5 w-5 text-[#064652]" />
            <h2 className="mt-3 text-[15px] font-semibold text-[#1b1d1a]">Grievance redressal</h2>
            <p className="mt-1 text-[14px] text-[#646660]">
              For billing disputes, privacy requests, or legal grievances, email{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-medium text-[#064652] hover:underline"
              >
                {SUPPORT_EMAIL}
              </a>{' '}
              with the subject line <strong>&ldquo;Grievance&rdquo;</strong> and your registered
              email/order ID.
            </p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
