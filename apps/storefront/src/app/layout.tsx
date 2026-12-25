import '@billionbiz/ui/styles.css';
import { Store } from 'lucide-react';
import { headers } from 'next/headers';
import type { ReactNode } from 'react';
import { StorefrontProvider } from '../components/StorefrontProvider';
import { StorefrontShell } from '../components/StorefrontShell';
import { fetchStorefront } from '../lib/storefront';

export const dynamic = 'force-dynamic';

export default async function RootLayout({ children }: { children: ReactNode }) {
  const h = await headers();
  const routedStoreHost = h.get('x-billionbiz-host');
  const initialData = await fetchStorefront();

  // For multi-tenant /stores/* requests, let the page route handle real HTTP 404 via notFound()
  if (!initialData && routedStoreHost) {
    return (
      <html lang="en">
        <body className="min-h-screen bg-[#f5f5ee] font-sans text-[#202019] antialiased">
          {children}
        </body>
      </html>
    );
  }

  if (!initialData) {
    return (
      <html lang="en">
        <body className="min-h-screen bg-[#f5f5ee] font-sans text-[#202019] antialiased">
          <main className="grid min-h-screen place-items-center px-6 py-16">
            <section className="w-full max-w-md rounded-[18px] border border-[#d9ddda] bg-white p-10 text-center shadow-[0_2px_6px_rgba(20,30,25,0.05)]">
              <span className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-[12px] bg-[#e3eeee] text-[#074653]">
                <Store className="h-6 w-6" strokeWidth={1.8} />
              </span>
              <h1 className="text-[24px] font-semibold tracking-tight text-[#202019]">
                Store unavailable
              </h1>
              <p className="mt-2 text-[14px] leading-relaxed text-[#767771]">
                This storefront doesn&apos;t exist yet, isn&apos;t published, or is temporarily
                offline. Check the store URL and try again.
              </p>
              <a
                href={process.env.NEXT_PUBLIC_MARKETING_URL || 'https://sterova.tech'}
                className="mt-6 inline-flex h-10 items-center justify-center rounded-[10px] bg-[#074653] px-5 text-[14px] font-semibold text-white transition-colors hover:bg-[#03313a]"
              >
                Create your store on BillionBiz
              </a>
            </section>
          </main>
        </body>
      </html>
    );
  }

  return (
    <html lang="en">
      <body className="antialiased">
        <StorefrontProvider initialData={initialData}>
          <StorefrontShell>{children}</StorefrontShell>
        </StorefrontProvider>
      </body>
    </html>
  );
}
