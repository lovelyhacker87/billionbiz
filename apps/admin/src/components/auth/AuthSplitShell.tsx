import type { ReactNode } from 'react';
import { BubuMascot3D } from '../brand/BubuMascot3D';

interface AuthSplitShellProps {
  children: ReactNode;
}

const MARKETING_URL = (
  (import.meta.env.VITE_MARKETING_URL as string | undefined) || 'https://billionbiz.store'
).replace(/\/$/, '');

const AUTH_UI_FONT = '"Geist", system-ui, -apple-system, sans-serif';

export function AuthSplitShell({ children }: AuthSplitShellProps) {
  return (
    <div
      className="grid min-h-screen grid-cols-1 bg-[#F6F4EE] text-[#1B1D1A] lg:grid-cols-2"
      style={{ fontFamily: AUTH_UI_FONT }}
    >
      {/* Left Column: Independently scrollable form area styled with BillionBiz Theme Kit */}
      <div className="flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-8 lg:px-10 lg:py-12">
        {/* Mobile brand logo + compact Bubu */}
        <div className="mb-4 flex w-full max-w-[420px] flex-col items-center lg:hidden">
          <a href={MARKETING_URL} className="mb-2 inline-flex items-center">
            <img
              src="/brand/bb-wordmark-light.svg"
              alt="BillionBiz"
              className="h-6 w-auto object-contain"
            />
          </a>
          <div className="mt-6 flex w-[132px] flex-col items-center">
            <BubuMascot3D interactive={false} showSpeechBubble compact className="w-full" />
          </div>
        </div>

        <main className="w-full max-w-[420px] rounded-[16px] border border-[#DEDBD0] bg-white px-7 py-8 shadow-[0_12px_36px_rgba(3,40,46,0.05)] sm:px-9 sm:py-10">
          {children}

          {/* Legal links with subtle vertical dividers inside card */}
          <footer className="mt-7 flex items-center justify-center border-t border-[#EAE8DF] pt-5 text-[12.5px] font-medium text-[#646660]">
            <a
              href={`${MARKETING_URL}/legal/privacy`}
              target="_blank"
              rel="noreferrer"
              className="px-3 transition-colors hover:text-[#064652]"
            >
              Privacy
            </a>
            <span aria-hidden="true" className="h-3 w-px bg-[#DEDBD0]" />
            <a
              href={`${MARKETING_URL}/legal/terms`}
              target="_blank"
              rel="noreferrer"
              className="px-3 transition-colors hover:text-[#064652]"
            >
              Terms
            </a>
            <span aria-hidden="true" className="h-3 w-px bg-[#DEDBD0]" />
            <a
              href={`${MARKETING_URL}/contact`}
              target="_blank"
              rel="noreferrer"
              className="px-3 transition-colors hover:text-[#064652]"
            >
              Support
            </a>
          </footer>
        </main>
      </div>

      {/* Right Column: Sticky full-viewport height panel — original #01414B + Lora Bubu theme preserved */}
      <div className="hidden lg:sticky lg:top-0 lg:block lg:h-screen lg:p-3">
        <aside className="relative flex h-full w-full flex-col justify-between overflow-hidden rounded-[20px] bg-[#01414B] p-9 text-white xl:p-11">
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

          {/* Center Hero: Bubu mascot + natural studio floor shadow */}
          <div className="relative z-10 my-auto flex flex-col items-center justify-center">
            <div className="relative flex w-full max-w-[460px] items-center justify-center pt-4">
              {/* Progressive Blender 3D Bubu Mascot (20 KB exact WebP poster -> 830 KB v13 15-clip GLB) */}
              <div className="relative z-10 flex w-[356px] flex-col items-center xl:w-[416px]">
                <BubuMascot3D
                  interactive
                  showSpeechBubble
                  showShadow
                  className="relative z-10 w-full"
                />
              </div>
            </div>

            {/* Centered Lora Serif Headline */}
            <h2
              className="mt-3 max-w-[460px] text-center text-[32px] font-normal leading-[1.22] tracking-[-0.01em] text-[#F4F6F6] xl:mt-4 xl:text-[39px]"
              style={{ fontFamily: "'Lora', Georgia, serif" }}
            >
              Everything you sell,
              <br />
              managed from one admin
            </h2>
          </div>

          <div className="h-4" aria-hidden="true" />
        </aside>
      </div>
    </div>
  );
}
