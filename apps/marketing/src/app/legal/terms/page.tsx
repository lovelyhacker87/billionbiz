import { Navbar } from '@/components/Navbar';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-4 px-6 py-16 text-sm leading-relaxed text-slate-700">
        <h1 className="text-3xl font-bold text-slate-950">Terms of Service</h1>
        <p>
          By creating a store on BillionBiz, you agree to comply with applicable e-commerce, tax,
          and consumer protection laws in your jurisdiction.
        </p>
        <p>
          Merchants remain solely responsible for fulfillment, refunds, and customer support on
          orders processed through their own connected payment providers.
        </p>
      </main>
    </div>
  );
}
