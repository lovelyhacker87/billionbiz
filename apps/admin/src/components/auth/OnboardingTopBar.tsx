import { cn } from '@billionbiz/ui';
import { ChevronDown, HelpCircle, LogOut } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export const MARKETING_URL = (
  (import.meta.env.VITE_MARKETING_URL as string | undefined) || 'https://billionbiz.store'
).replace(/\/$/, '');

interface OnboardingTopBarProps {
  email: string | null;
  busy?: boolean;
  onSignOut: () => void;
}

export function OnboardingTopBar({ email, busy = false, onSignOut }: OnboardingTopBarProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const initial = email?.trim().charAt(0).toUpperCase() || 'B';

  return (
    <header className="sticky top-0 z-30 border-b border-[#DEDBD0]/85 bg-[#F6F4EE]/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-[1400px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6 lg:px-8">
        <a
          href={MARKETING_URL}
          className="inline-flex shrink-0 items-center rounded-[6px] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064652]/30"
          aria-label="BillionBiz home"
        >
          <img
            src="/brand/bb-wordmark-light.svg"
            alt="BillionBiz"
            className="h-6 w-auto object-contain"
          />
        </a>

        <div className="flex items-center gap-2 sm:gap-3">
          <a
            href={`${MARKETING_URL}/contact`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-9 items-center gap-1.5 rounded-[9px] px-2.5 text-[13px] font-medium text-[#4D4F4A] transition-colors hover:bg-[#EAE8DF] hover:text-[#1B1D1A] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064652]/30 sm:px-3"
          >
            <HelpCircle className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">Get help</span>
          </a>

          {email && (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                disabled={busy}
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen((v) => !v)}
                className={cn(
                  'inline-flex h-9 max-w-[260px] cursor-pointer items-center gap-2 rounded-full border border-[#DEDBD0] bg-white pl-1 pr-2.5 text-[13px] font-medium text-[#1B1D1A] transition-colors hover:border-[#C4C1B6] hover:bg-[#FAF8F3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#064652]/30 disabled:cursor-not-allowed disabled:opacity-60',
                  menuOpen && 'border-[#064652] ring-2 ring-[#064652]/10',
                )}
              >
                <span
                  aria-hidden="true"
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#064652] text-[12px] font-semibold text-white"
                >
                  {initial}
                </span>
                <span className="hidden max-w-[180px] truncate sm:inline">{email}</span>
                <ChevronDown
                  className={cn(
                    'h-3.5 w-3.5 shrink-0 text-[#646660] transition-transform',
                    menuOpen && 'rotate-180',
                  )}
                />
              </button>

              {menuOpen && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 mt-2 w-60 overflow-hidden rounded-[12px] border border-[#DEDBD0] bg-white p-1.5 shadow-[0_14px_34px_-12px_rgba(3,40,46,0.22)]"
                >
                  <div className="border-b border-[#EAE8DF] px-3 py-2">
                    <p className="text-[11px] font-medium uppercase tracking-[0.04em] text-[#646660]">
                      Signed in as
                    </p>
                    <p className="mt-0.5 truncate text-[13px] font-semibold text-[#1B1D1A]">
                      {email}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={busy}
                    onClick={() => {
                      setMenuOpen(false);
                      onSignOut();
                    }}
                    className="mt-1 flex w-full cursor-pointer items-center gap-2 rounded-[8px] px-3 py-2 text-left text-[13px] font-medium text-[#A8341F] transition-colors hover:bg-[#FDECE8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#A8341F]/25 disabled:opacity-60"
                  >
                    <LogOut className="h-4 w-4 shrink-0" />
                    Sign out
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
