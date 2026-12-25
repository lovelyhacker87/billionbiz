import { LOGIN_URL, REGISTER_URL } from '@/lib/links';
import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="border-t border-slate-200 bg-white py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <img
              src="/brand/logo-light-bg.png"
              alt="BillionBiz"
              className="h-7 w-auto object-contain"
            />
            <p className="text-xs leading-relaxed text-slate-600">
              Multi-tenant e-commerce SaaS platform operated at <strong>sterova.tech</strong>.
              Build, customize, and scale your online storefront with isolated data and transparent
              INR pricing.
            </p>
            <p className="text-xs text-slate-500">
              Support:{' '}
              <a
                href="mailto:support@sterova.tech"
                className="font-medium text-slate-800 hover:underline"
              >
                support@sterova.tech
              </a>
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Product
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/features" className="hover:text-slate-900">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/templates" className="hover:text-slate-900">
                  Templates
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-slate-900">
                  Pricing (INR)
                </Link>
              </li>
              <li>
                <a href={LOGIN_URL} className="hover:text-slate-900">
                  Merchant Login
                </a>
              </li>
              <li>
                <a href={REGISTER_URL} className="font-medium text-emerald-700 hover:underline">
                  Start Free
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Policies &amp; Legal
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/legal/terms" className="hover:text-slate-900">
                  Terms &amp; Conditions
                </Link>
              </li>
              <li>
                <Link href="/legal/privacy" className="hover:text-slate-900">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link href="/legal/refunds" className="hover:text-slate-900">
                  Cancellation &amp; Refund Policy
                </Link>
              </li>
              <li>
                <Link href="/legal/shipping" className="hover:text-slate-900">
                  Shipping &amp; Delivery Policy
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-900">
              Contact &amp; Support
            </h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/contact" className="hover:text-slate-900">
                  Contact Us
                </Link>
              </li>
              <li className="text-xs leading-relaxed text-slate-500">
                Mon–Sat: 9:30 AM – 6:30 PM IST
                <br />
                Response SLA: within 24–48 business hours
              </li>
              <li className="text-xs text-slate-500">Payments secured by Razorpay</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-slate-100 pt-6 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} BillionBiz (sterova.tech). All rights reserved.</p>
          <p>Operating under the laws of India · Prices listed in INR (₹).</p>
        </div>
      </div>
    </footer>
  );
}
