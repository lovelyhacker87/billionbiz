import '@billionbiz/ui/styles.css';
import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import type { ReactNode } from 'react';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BillionBiz — The Modern Commerce Platform Built to Outperform Shopify',
  description:
    'Launch sub-second e-commerce storefronts with React Server Components, a visual drag-and-drop builder, encrypted per-store Razorpay & Shiprocket plugins, and strict multi-tenant security.',
  icons: {
    icon: '/favicon.png',
    shortcut: '/favicon.png',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-white font-sans text-slate-900 antialiased selection:bg-emerald-100 selection:text-emerald-900">
        {children}
      </body>
    </html>
  );
}
