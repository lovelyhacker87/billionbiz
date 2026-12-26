import { Navbar } from '@/components/Navbar';
import { SiteFooter } from '@/components/SiteFooter';
import { NOREPLY_EMAIL, STOREFRONT_DOMAIN, SUPPORT_EMAIL } from '@/lib/links';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Shipping & Delivery Policy | BillionBiz',
  description:
    'Digital service delivery timelines for BillionBiz SaaS subscriptions and storefronts.',
};

export default function ShippingPage() {
  return (
    <div className="min-h-screen bg-[#f6f4ee] text-[#1b1d1a]">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-6 px-6 py-16 text-sm leading-relaxed text-[#3d3f3a]">
        <div>
          <h1 className="text-3xl font-bold tracking-tight font-editorial font-medium text-[#1b1d1a]">
            Shipping &amp; Delivery Policy
          </h1>
          <p className="mt-2 text-xs text-[#646660]">Last updated: December 25, 2026</p>
        </div>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">
            1. Digital SaaS Delivery (No Physical Shipping)
          </h2>
          <p>
            BillionBiz provides cloud-based e-commerce software subscriptions. No physical goods are
            shipped by BillionBiz for platform subscription orders, and no physical shipping fees
            apply.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">2. Activation Timeline</h2>
          <p>
            Immediately after your subscription payment is confirmed via Razorpay, our automated
            provisioning system creates your isolated merchant workspace, database environment,
            default storefront release, and <code>*.{STOREFRONT_DOMAIN}</code> subdomain.
          </p>
          <ul className="list-disc space-y-1 pl-5">
            <li>
              <strong>Standard delivery time:</strong> Instant to 5 minutes after payment
              confirmation.
            </li>
            <li>
              <strong>Confirmation:</strong> Access instructions and your live storefront URL are
              displayed on screen and sent to your registered email address from{' '}
              <code>{NOREPLY_EMAIL}</code>.
            </li>
          </ul>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">3. Delays or Access Issues</h2>
          <p>
            If your store is not provisioned within 15 minutes of a successful payment, please
            contact{' '}
            <a
              href={`mailto:${SUPPORT_EMAIL}`}
              className="font-medium text-[#064652] hover:underline"
            >
              {SUPPORT_EMAIL}
            </a>{' '}
            with your Razorpay payment ID and registered email so we can resolve activation
            immediately or issue a full refund under our Refund Policy.
          </p>
        </section>

        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#1b1d1a]">
            4. Physical Goods Sold by Merchants
          </h2>
          <p>
            Physical products sold through independent merchant storefronts hosted on BillionBiz are
            packed, shipped, and delivered directly by the respective merchant (for example, via
            Shiprocket or other courier partners). Shipping timelines and rates for buyer orders are
            set by each individual store.
          </p>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
