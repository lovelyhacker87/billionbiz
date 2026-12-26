import type { ReactNode } from 'react';
import { BubuMascot3D } from '../brand/BubuMascot3D';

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
      {/* Left Column: Centered crisp white card */}
      <div className="flex flex-col items-center justify-center px-2 py-8 sm:px-6">
        {/* Mobile brand logo + compact interactive Bubu */}
        <div className="mb-4 flex w-full max-w-[420px] flex-col items-center lg:hidden">
          <a href={MARKETING_URL} className="mb-2 inline-flex items-center">
            <img
              src="/brand/logo-light-bg.png"
              alt="BillionBiz"
              className="h-6 w-auto object-contain"
            />
          </a>
          <div className="mt-10 flex w-[112px] flex-col items-center">
            <BubuMascot3D interactive={false} showSpeechBubble compact className="w-full" />
          </div>
        </div>

        <main className="w-full max-w-[420px] rounded-[24px] border border-[#EAEAE4] bg-white px-7 py-8 shadow-[0_12px_36px_rgba(1,65,75,0.055)] sm:px-9 sm:py-10">
          {/* Optional step indicator only on steps 2+ (no domain pill) */}
          {stepLabel && stepIndex !== undefined && totalSteps !== undefined && stepIndex > 1 && (
            <div className="mb-5 flex justify-end">
              <span className="rounded-full border border-[#BFD6DA] bg-[#EDF4F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#064653]">
                {stepLabel} · {stepIndex}/{totalSteps}
              </span>
            </div>
          )}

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

        {/* Center Hero: Bubu mascot + natural studio floor shadow */}
        <div className="relative z-10 my-auto flex flex-col items-center justify-center">
          <div className="relative flex w-full max-w-[440px] items-center justify-center pt-12">
            {/* Progressive Blender 3D Bubu Mascot (21 KB exact WebP poster -> 826 KB v9 15-clip GLB) */}
            <div className="relative z-10 flex w-[320px] flex-col items-center xl:w-[375px]">
              <BubuMascot3D interactive showSpeechBubble className="relative z-10 w-full" />
              {/* Soft studio radial elliptical contact shadow right beneath sneakers */}
              <div
                aria-hidden="true"
                className="pointer-events-none relative z-0 -mt-[56px] h-[20px] w-[44%] rounded-[100%] xl:-mt-[66px]"
                style={{
                  background:
                    'radial-gradient(ellipse at center, rgba(0, 20, 24, 0.56) 0%, rgba(0, 20, 24, 0.28) 42%, rgba(0, 20, 24, 0.0) 72%)',
                }}
              />
            </div>
          </div>

          {/* Centered Lora Serif Headline */}
          <h2
            className="mt-9 max-w-[460px] text-center text-[32px] font-normal leading-[1.22] tracking-[-0.01em] text-[#F4F6F6] xl:mt-11 xl:text-[39px]"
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
  );
}
