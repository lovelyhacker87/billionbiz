import { Navbar } from '@/components/Navbar';

export default function RefundsPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-4 px-6 py-16 text-sm leading-relaxed text-slate-700">
        <h1 className="text-3xl font-bold text-slate-950">Refund &amp; Cancellation Policy</h1>
        <p>
          BillionBiz SaaS subscriptions may be canceled anytime prior to the next billing cycle from
          your Merchant Admin settings.
        </p>
        <p>
          Duplicate or erroneous platform subscription charges are refunded within 5–7 business days
          after verification via support@billionbiz.tech.
        </p>
      </main>
    </div>
  );
}
