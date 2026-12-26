import { LOGIN_URL, REGISTER_URL, SUPPORT_EMAIL } from '@/lib/links';
import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="border-t border-[#dedbd0] bg-[#eeebe2] py-14">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-3">
            <img
              src="/brand/bb-wordmark-light.svg"
              alt="BillionBiz"
              className="h-7 w-auto object-contain"
            />
            <p className="text-[13px] leading-relaxed text-[#4d4f4a]">
              BillionBiz is a multi-tenant e-commerce SaaS platform. Build, customize, and scale
              your online storefront with isolated data and transparent INR pricing.
            </p>
            <p className="text-[13px] text-[#646660]">
              Support:{' '}
              <a
                href={`mailto:${SUPPORT_EMAIL}`}
                className="font-medium text-[#064652] hover:underline"
              >
                {SUPPORT_EMAIL}
              </a>
            </p>
          </div>

          <div>
            <h3 className="text-[13px] font-semibold text-[#1b1d1a]">Product</h3>
            <ul className="mt-4 space-y-2.5 text-[14px] text-[#4d4f4a]">
              <li>
                <Link href="/features" className="hover:text-[#064652]">
                  Features
                </Link>
              </li>
              <li>
                <Link href="/templates" className="hover:text-[#064652]">
                  Templates
                </Link>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-[#064652]">
                  Pricing (INR)
                </Link>
              </li>
              <li>
                <a href={LOGIN_URL} className="hover:text-[#064652]">
                  Merchant login
                </a>
              </li>
              <li>
                <a href={REGISTER_URL} className="font-medium text-[#064652] hover:underline">
                  Start free
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-semibold text-[#1b1d1a]">Policies &amp; legal</h3>
            <ul className="mt-4 space-y-2.5 text-[14px] text-[#4d4f4a]">
              <li>
                <Link href="/legal/terms" className="hover:text-[#064652]">
                  Terms &amp; conditions
                </Link>
              </li>
              <li>
                <Link href="/legal/privacy" className="hover:text-[#064652]">
                  Privacy policy
                </Link>
              </li>
              <li>
                <Link href="/legal/refunds" className="hover:text-[#064652]">
                  Cancellation &amp; refund policy
                </Link>
              </li>
              <li>
                <Link href="/legal/shipping" className="hover:text-[#064652]">
                  Shipping &amp; delivery policy
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-[13px] font-semibold text-[#1b1d1a]">Contact &amp; support</h3>
            <ul className="mt-4 space-y-2.5 text-[14px] text-[#4d4f4a]">
              <li>
                <Link href="/contact" className="hover:text-[#064652]">
                  Contact us
                </Link>
              </li>
              <li className="text-[13px] leading-relaxed text-[#646660]">
                Mon–Sat: 9:30 AM – 6:30 PM IST
                <br />
                Response SLA: within 24–48 business hours
              </li>
              <li className="text-[13px] text-[#646660]">Payments secured by Razorpay</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#dedbd0] pt-6 text-[13px] text-[#646660] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} BillionBiz. All rights reserved.</p>
          <p>Operating under the laws of India · Prices listed in INR (₹).</p>
        </div>
      </div>
    </footer>
  );
}
