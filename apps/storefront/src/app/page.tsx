export default function StorefrontRuntimeHome() {
  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-bold text-slate-900">BillionBiz Multi-Tenant Storefront</h1>
      <p className="mt-3 text-sm text-slate-600">
        Visit your isolated store project at{' '}
        <code className="rounded bg-slate-100 px-2 py-0.5 text-slate-900">
          http://&lt;your-slug&gt;.lvh.me:3001
        </code>
        .
      </p>
      <a
        href={process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:5173'}
        className="mt-6 rounded-lg bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:opacity-90"
      >
        Open Merchant Admin
      </a>
    </main>
  );
}
