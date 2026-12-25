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
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-4xl px-6 py-16">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
            Support &amp; Grievances
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
            Contact Us
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-slate-600">
            Need help with your BillionBiz store, SaaS subscription billing, refunds, or account
            security? Reach out to our team using the details below.
          </p>
        </div>

        <div className="mt-10 grid gap-6 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
            <Mail className="h-5 w-5 text-emerald-700" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">Email Support</h2>
            <p className="mt-1 text-sm text-slate-600">
              General, technical, and billing inquiries:
            </p>
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="mt-2 inline-block text-sm font-semibold text-emerald-700 hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
            <Clock className="h-5 w-5 text-emerald-700" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">Support Hours</h2>
            <p className="mt-1 text-sm text-slate-600">Monday – Saturday, 9:30 AM – 6:30 PM IST</p>
            <p className="mt-1 text-xs text-slate-500">
              Standard response time: within 24–48 business hours.
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
            <MapPin className="h-5 w-5 text-emerald-700" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">Operating Entity</h2>
            <p className="mt-1 text-sm text-slate-600">
              BillionBiz Platform
              <br />
              Website: <span className="font-medium text-slate-800">https://{PLATFORM_DOMAIN}</span>
              <br />
              Country: India
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6">
            <ShieldCheck className="h-5 w-5 text-emerald-700" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">Grievance Redressal</h2>
            <p className="mt-1 text-sm text-slate-600">
              For billing disputes, privacy requests, or legal grievances, email{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-medium text-emerald-700 hover:underline"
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
