import { Navbar } from '@/components/Navbar';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-3xl space-y-4 px-6 py-16 text-sm leading-relaxed text-slate-700">
        <h1 className="text-3xl font-bold text-slate-950">Privacy Policy</h1>
        <p>
          BillionBiz respects your privacy. Account emails, store catalogs, and order records are
          isolated per tenant using PostgreSQL Row-Level Security.
        </p>
        <p>
          Individual merchant payment gateway credentials (such as Razorpay or Stripe keys) are
          encrypted at rest with AES-256-GCM and tenant-bound Additional Authenticated Data.
        </p>
        <p>For privacy inquiries, contact support@billionbiz.tech.</p>
      </main>
    </div>
  );
}
