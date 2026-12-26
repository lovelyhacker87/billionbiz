'use client';

import { LOGIN_URL, REGISTER_URL } from '@/lib/links';
import { Button } from '@billionbiz/ui';
import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

const NAV_LINKS = [
  { label: 'Features', href: '/features' },
  { label: 'Templates', href: '/templates' },
  { label: 'Pricing', href: '/pricing' },
  { label: 'Contact', href: '/contact' },
];

export function Navbar() {
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-50 border-b border-[#dedbd0] bg-[#f6f4ee]/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link href="/" className="flex shrink-0 items-center gap-2.5">
          <img
            src="/brand/bb-wordmark-light.svg"
            alt="BillionBiz"
            className="h-7 w-auto object-contain"
          />
        </Link>

        <nav className="hidden items-center gap-8 md:flex" aria-label="Primary">
          {NAV_LINKS.map((link) => (
            <a
              key={link.label}
              href={link.href}
              className="text-[14px] font-medium text-[#4d4f4a] transition-colors hover:text-[#064652]"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <a href={LOGIN_URL}>
            <Button variant="ghost" size="md" className="text-[#1b1d1a] hover:bg-[#eae8df]">
              Log in
            </Button>
          </a>
          <a href={REGISTER_URL}>
            <Button
              variant="accent"
              size="md"
              className="rounded-[8px] border-[#064652] bg-[#064652] text-white hover:border-[#0f5563] hover:bg-[#0f5563]"
            >
              Start free
            </Button>
          </a>
        </div>

        <button
          type="button"
          className="inline-flex h-9 w-9 items-center justify-center rounded-[8px] border border-[#dedbd0] bg-white text-[#1b1d1a] md:hidden"
          onClick={() => setOpen((prev) => !prev)}
          aria-label="Toggle menu"
          aria-expanded={open}
        >
          {open ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {open && (
        <div className="border-t border-[#dedbd0] bg-[#f6f4ee] px-4 pb-5 pt-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            {NAV_LINKS.map((link) => (
              <a
                key={link.label}
                href={link.href}
                onClick={() => setOpen(false)}
                className="rounded-[8px] px-3 py-2 text-sm font-medium text-[#2a2c28] hover:bg-[#eae8df]"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2 border-t border-[#dedbd0] pt-4">
            <a href={LOGIN_URL} className="w-full">
              <Button
                variant="secondary"
                size="md"
                className="w-full rounded-[8px] border-[#dedbd0] bg-white text-[#1b1d1a]"
              >
                Log in
              </Button>
            </a>
            <a href={REGISTER_URL} className="w-full">
              <Button
                variant="accent"
                size="md"
                className="w-full rounded-[8px] border-[#064652] bg-[#064652] text-white"
              >
                Start free
              </Button>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
