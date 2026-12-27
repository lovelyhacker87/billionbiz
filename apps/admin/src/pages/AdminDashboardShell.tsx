import type { PlanCode } from '@billionbiz/contracts';
import { Badge, Button } from '@billionbiz/ui';
import { CheckCircle2, ExternalLink, Layers, LogOut, Store } from 'lucide-react';
import { v1Api } from '../lib/api';
import { STOREFRONT_ROOT_DOMAIN, authClient, buildLiveStoreUrl } from '../lib/authClient';

interface AdminDashboardShellProps {
  store: {
    name: string;
    slug: string;
    domain: string;
    planCode: PlanCode;
  } | null;
  onSignOut: () => void;
}

export function AdminDashboardShell({ store, onSignOut }: AdminDashboardShellProps) {
  const storefrontPreviewUrl = store
    ? buildLiveStoreUrl(store.slug)
    : `https://${STOREFRONT_ROOT_DOMAIN}`;

  return (
    <div className="min-h-screen bg-slate-50/70">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-6">
        <div className="flex items-center gap-3">
          <img
            src="/brand/logo-light-bg.png"
            alt="BillionBiz"
            className="h-7 w-auto object-contain"
          />
          {store && (
            <>
              <span className="text-slate-300">/</span>
              <span className="text-sm font-semibold text-slate-900">{store.name}</span>
              <Badge tone="emerald">{store.planCode}</Badge>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <a href={storefrontPreviewUrl} target="_blank" rel="noreferrer">
            <Button variant="secondary" size="sm">
              Live Store Preview <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </a>
          <Button
            variant="ghost"
            size="sm"
            onClick={async () => {
              await Promise.allSettled([v1Api.logout(), authClient.signOut()]);
              onSignOut();
            }}
          >
            <LogOut className="h-3.5 w-3.5" /> Sign out
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-xs sm:p-10">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="emerald">
              <CheckCircle2 className="h-3.5 w-3.5" /> Store Provisioned
            </Badge>
            <Badge tone="neutral">Ready for Phase 3 &amp; 4</Badge>
          </div>

          <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-950">
            {store ? `${store.name} is live` : 'Merchant Admin Portal'}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-600">
            {store
              ? `Your isolated store workspace is active at ${store.domain}. The full Shopify-grade admin portal (Phase 4) and visual /editor (Phase 5) will plug right in here after your UI approval.`
              : 'Your authenticated admin shell is ready. Sign in via /login to launch or resume a store.'}
          </p>

          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            <a
              href={storefrontPreviewUrl}
              target="_blank"
              rel="noreferrer"
              className="flex items-center justify-between rounded-xl border border-slate-200 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-900">
                  <Store className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-semibold text-slate-900">Open Live Store</div>
                  <div className="text-xs text-slate-500">
                    {store?.domain || 'Multi-tenant preview runtime'}
                  </div>
                </div>
              </div>
              <ExternalLink className="h-4 w-4 text-slate-400" />
            </a>

            <div className="flex items-center gap-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white text-slate-600 border border-slate-200">
                <Layers className="h-5 w-5" />
              </span>
              <div>
                <div className="text-sm font-semibold text-slate-900">Visual /editor (Phase 5)</div>
                <div className="text-xs text-slate-500">
                  Based on old/billionbiz-static prototype
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
