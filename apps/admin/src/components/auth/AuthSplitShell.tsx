import { Lock } from 'lucide-react';
import type { ReactNode } from 'react';

interface AuthSplitShellProps {
  stepLabel?: string;
  stepIndex?: number;
  totalSteps?: number;
  children: ReactNode;
}

const MARKETING_URL = (
  (import.meta.env.VITE_MARKETING_URL as string | undefined) || 'https://billionbiz.store'
).replace(/\/$/, '');

export function AuthSplitShell({
  stepLabel,
  stepIndex,
  totalSteps,
  children,
}: AuthSplitShellProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#F7F6F1] p-3 sm:p-4 lg:grid-cols-2 lg:gap-4 lg:p-3">
      {/* Left Column: Centered crisp white card matching reference 1:1 */}
      <div className="flex flex-col items-center justify-center px-2 py-8 sm:px-6">
        {/* Mobile brand logo */}
        <a href={MARKETING_URL} className="mb-6 inline-flex items-center lg:hidden">
          <img
            src="/brand/logo-light-bg.png"
            alt="BillionBiz"
            className="h-7 w-auto object-contain"
          />
        </a>

        <main className="w-full max-w-[420px] rounded-[24px] border border-[#EAEAE4] bg-white px-7 py-8 shadow-[0_12px_36px_rgba(1,65,75,0.055)] sm:px-9 sm:py-10">
          {/* Top badge row: Golden lock pill + optional step indicator */}
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#F2F2ED] py-1 pl-1 pr-3 text-[12.5px] font-semibold text-[#182026]">
              <span className="grid h-[22px] w-[22px] place-items-center rounded-full bg-[#F5D316] text-[#182026]">
                <Lock className="h-3 w-3" strokeWidth={2.3} />
              </span>
              <span className="tracking-[-0.01em]">admin.billionbiz.store</span>
            </div>

            {stepLabel && stepIndex !== undefined && totalSteps !== undefined && stepIndex > 1 && (
              <span className="rounded-full border border-[#BFD6DA] bg-[#EDF4F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#064653]">
                {stepLabel} · {stepIndex}/{totalSteps}
              </span>
            )}
          </div>

          {children}

          {/* Legal links with subtle vertical dividers inside card */}
          <footer className="mt-7 flex items-center justify-center border-t border-[#F0F1EE] pt-5 text-[12.5px] font-medium text-[#6B7280]">
            <a
              href={`${MARKETING_URL}/legal/privacy`}
              target="_blank"
              rel="noreferrer"
              className="px-3 transition-colors hover:text-[#111827]"
            >
              Privacy
            </a>
            <span aria-hidden="true" className="h-3 w-px bg-[#E5E7EB]" />
            <a
              href={`${MARKETING_URL}/legal/terms`}
              target="_blank"
              rel="noreferrer"
              className="px-3 transition-colors hover:text-[#111827]"
            >
              Terms
            </a>
            <span aria-hidden="true" className="h-3 w-px bg-[#E5E7EB]" />
            <a
              href={`${MARKETING_URL}/contact`}
              target="_blank"
              rel="noreferrer"
              className="px-3 transition-colors hover:text-[#111827]"
            >
              Support
            </a>
          </footer>
        </main>
      </div>

      {/* Right Column: Solid #01414B rounded showcase panel with bubu mascot */}
      <aside className="relative hidden flex-col justify-between overflow-hidden rounded-[20px] bg-[#01414B] p-9 text-white lg:flex xl:p-11">
        {/* Top-left BillionBiz logo */}
        <div className="relative z-10">
          <a href={MARKETING_URL} className="inline-flex items-center">
            <img
              src="/brand/logo-dark-bg.png"
              alt="BillionBiz"
              className="h-[30px] w-auto object-contain"
            />
          </a>
        </div>

        {/* Center Hero: Bubu mascot + "Hi!" vector speech bubble + ground shadow */}
        <div className="relative z-10 my-auto flex flex-col items-center justify-center">
          <div className="relative flex w-full max-w-[440px] items-center justify-center pt-6">
            {/* Tilted crisp white "Hi!" speech bubble with 3 sparkle lines */}
            <div className="pointer-events-none absolute left-[6%] top-[4%] z-20 -rotate-[12deg] xl:left-[8%] xl:top-[6%]">
              <svg
                aria-hidden="true"
                viewBox="0 0 36 36"
                className="absolute -left-6 -top-5 h-8 w-8 text-white"
                fill="none"
              >
                <line
                  x1="18"
                  y1="4"
                  x2="21"
                  y2="13"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <line
                  x1="6"
                  y1="14"
                  x2="14"
                  y2="18"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
                <line
                  x1="8"
                  y1="28"
                  x2="15"
                  y2="24"
                  stroke="currentColor"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </svg>

              <div className="relative rounded-full bg-white px-6 py-3 shadow-[0_10px_28px_rgba(0,0,0,0.16)]">
                <span className="block text-[32px] font-extrabold leading-none tracking-[-0.03em] text-[#01414B] xl:text-[36px]">
                  Hi!
                </span>
                {/* Curved speech bubble tail */}
                <svg
                  aria-hidden="true"
                  viewBox="0 0 28 24"
                  className="absolute -bottom-3 right-3 h-5 w-6 text-white"
                  fill="currentColor"
                >
                  <path d="M2 2 C10 4 18 10 24 22 C13 18 6 12 2 2 Z" />
                </svg>
              </div>
            </div>

            {/* Optimized Bubu Mascot (63 KB WebP with PNG fallback) */}
            <div className="relative z-10 ml-[10%] flex w-[300px] flex-col items-center xl:w-[360px]">
              <picture className="block w-full">
                <source srcSet="/brand/bubu.webp" type="image/webp" />
                <img
                  src="/brand/bubu.png"
                  alt="BillionBiz mascot saying Hi"
                  width={760}
                  height={679}
                  decoding="async"
                  fetchPriority="high"
                  className="relative z-10 h-auto w-full select-none object-contain"
                />
              </picture>
              {/* Subtle grounded contact shadow */}
              <div
                aria-hidden="true"
                className="-mt-3 h-5 w-[68%] rounded-full bg-[#001F24]/65 blur-[4px]"
              />
            </div>
          </div>

          {/* Centered Editorial Serif Headline */}
          <h2 className="mt-10 max-w-[460px] text-center font-display text-[32px] font-normal leading-[1.2] tracking-[-0.01em] text-[#F4F6F6] xl:mt-12 xl:text-[40px]">
            Everything you sell,
            <br />
            managed from one admin
          </h2>
        </div>

        <div className="h-4" aria-hidden="true" />
      </aside>
    </div>
  );
}
