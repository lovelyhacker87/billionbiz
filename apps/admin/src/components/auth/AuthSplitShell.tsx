import { CalendarCheck, Globe, Lock, ScanBarcode, Store } from 'lucide-react';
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

const PLATFORM_PILLARS = [
  { label: 'E-Commerce', icon: Store },
  { label: 'POS', icon: ScanBarcode },
  { label: 'Appointments', icon: CalendarCheck },
  { label: 'Hosting & Domains', icon: Globe },
] as const;

export function AuthSplitShell({
  stepLabel,
  stepIndex,
  totalSteps,
  children,
}: AuthSplitShellProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 bg-[#FAFAFA] p-4 sm:p-6 lg:grid-cols-12 lg:gap-8 lg:p-6 xl:p-8">
      {/* Left: Crisp centered white card matching BillionBiz Auth design */}
      <div className="flex flex-col items-center justify-center py-6 lg:col-span-5 xl:col-span-5">
        {/* Mobile brand header */}
        <a href={MARKETING_URL} className="mb-6 inline-flex items-center lg:hidden">
          <img
            src="/brand/logo-light-bg.png"
            alt="BillionBiz"
            className="h-7 w-auto object-contain"
          />
        </a>

        <main className="w-full max-w-[440px] rounded-[24px] border border-[#E5E8EA] bg-white p-7 shadow-[0_12px_40px_rgba(3,49,58,0.06)] sm:p-9">
          {/* Top badge row: Amber lock domain pill + optional step counter */}
          <div className="mb-6 flex items-center justify-between gap-3">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#E5E8EA] bg-[#F6F6F2] px-2.5 py-1 text-[12px] font-semibold text-[#111827]">
              <span className="grid h-5 w-5 place-items-center rounded-full bg-[#FFBC11] text-[#03313A]">
                <Lock className="h-3 w-3" strokeWidth={2.4} />
              </span>
              <span>admin.billionbiz.store</span>
            </div>

            {stepLabel && stepIndex !== undefined && totalSteps !== undefined && stepIndex > 1 && (
              <span className="rounded-full border border-[#BFD6DA] bg-[#EDF4F5] px-2.5 py-0.5 text-[11px] font-semibold text-[#064653]">
                {stepLabel} · {stepIndex}/{totalSteps}
              </span>
            )}
          </div>

          {children}

          {/* Clean bottom legal links inside the card */}
          <footer className="mt-7 flex items-center justify-center gap-5 border-t border-[#F0F2F3] pt-5 text-[12px] font-medium text-[#6B7280]">
            <a
              href={`${MARKETING_URL}/legal/privacy`}
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-[#03313A]"
            >
              Privacy
            </a>
            <a
              href={`${MARKETING_URL}/legal/terms`}
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-[#03313A]"
            >
              Terms
            </a>
            <a
              href={`${MARKETING_URL}/contact`}
              target="_blank"
              rel="noreferrer"
              className="transition-colors hover:text-[#03313A]"
            >
              Support
            </a>
          </footer>
        </main>
      </div>

      {/* Right: Deep Teal (#03313A) Rounded Brand Panel with 3D Mascot */}
      <aside className="relative hidden flex-col justify-between overflow-hidden rounded-[28px] bg-[#03313A] p-10 text-white lg:col-span-7 lg:flex xl:p-12">
        {/* Subtle organic flowing teal wave decorations */}
        <svg
          aria-hidden="true"
          viewBox="0 0 800 800"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-90"
          preserveAspectRatio="xMidYMid slice"
        >
          <path
            d="M540,-60 C660,10 610,160 720,250 C810,320 840,220 880,180 L880,-80 Z"
            fill="#0B5F47"
            fillOpacity="0.48"
          />
          <path
            d="M-60,590 C80,560 150,650 280,740 C340,780 390,830 430,860 L-80,860 Z"
            fill="#0A5C6B"
            fillOpacity="0.52"
          />
          <circle cx="390" cy="400" r="290" fill="#064653" fillOpacity="0.38" />
        </svg>

        {/* Top-left BillionBiz logo */}
        <div className="relative z-10 flex items-center justify-between">
          <a href={MARKETING_URL} className="inline-flex items-center">
            <img
              src="/brand/logo-dark-bg.png"
              alt="BillionBiz"
              className="h-8 w-auto object-contain"
            />
          </a>
        </div>

        {/* Center Hero: 3D Mascot + Headline */}
        <div className="relative z-10 my-auto flex flex-col items-center text-center">
          <div className="mb-4 flex h-[235px] w-[260px] items-center justify-center xl:h-[280px] xl:w-[310px]">
            <img
              src="/brand/billionbiz-mascot.png"
              alt="BillionBiz Mascot"
              className="h-full w-full object-contain drop-shadow-[0_24px_38px_rgba(0,0,0,0.3)]"
            />
          </div>

          <h2 className="max-w-[540px] text-[32px] font-bold leading-[1.16] tracking-[-0.025em] text-white xl:text-[40px]">
            Everything your business needs.
            <span className="mt-1 block text-[#FFBC11]">One powerful platform.</span>
          </h2>

          <p className="mt-4 max-w-[460px] text-[15px] leading-[1.55] text-white/75 xl:text-[16px]">
            Manage your e-commerce, POS, appointments, hosting and domains from one place.
          </p>
        </div>

        {/* Bottom 4-product capability strip with thin vertical dividers */}
        <div className="relative z-10 grid grid-cols-4 items-start pt-4">
          {PLATFORM_PILLARS.map((pillar, idx) => {
            const Icon = pillar.icon;
            return (
              <div
                key={pillar.label}
                className={`flex flex-col items-center gap-2.5 px-2 text-center ${
                  idx > 0 ? 'border-l border-white/15' : ''
                }`}
              >
                <div className="grid h-12 w-12 place-items-center rounded-[14px] border border-white/15 bg-white/[0.08] backdrop-blur-sm">
                  <Icon className="h-5 w-5 text-white" strokeWidth={1.85} />
                </div>
                <span className="text-[13px] font-medium leading-tight text-white/90">
                  {pillar.label}
                </span>
              </div>
            );
          })}
        </div>
      </aside>
    </div>
  );
}
