import '@billionbiz/ui/styles.css';
import './theme.css';
import type { Metadata } from 'next';
import { Geist, Geist_Mono, Newsreader } from 'next/font/google';
import type { ReactNode } from 'react';

const geist = Geist({
  subsets: ['latin'],
  variable: '--font-geist',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin'],
  variable: '--font-newsreader',
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
  display: 'swap',
});

const geistMono = Geist_Mono({
  subsets: ['latin'],
  variable: '--font-geist-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'BillionBiz — The Modern Commerce Platform Built to Outperform Shopify',
  description:
    'Launch sub-second e-commerce storefronts with React Server Components, a visual drag-and-drop builder, encrypted per-store Razorpay & Shiprocket plugins, and strict multi-tenant security.',
  icons: {
    icon: [
      { url: '/brand/bb-favicon.svg?v=2', type: 'image/svg+xml' },
      { url: '/favicon.ico?v=2', sizes: '32x32' },
      { url: '/favicon.png?v=2', sizes: '512x512', type: 'image/png' },
    ],
    shortcut: '/favicon.ico?v=2',
    apple: '/apple-touch-icon.png?v=2',
  },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${geist.variable} ${newsreader.variable} ${geistMono.variable}`}>
      <body className="min-h-screen bg-[#f6f4ee] font-sans text-[#1b1d1a] antialiased selection:bg-[#ffecb3] selection:text-[#3a2a00]">
        {children}
      </body>
    </html>
  );
}
