import { type ReactNode, useEffect, useRef } from 'react';
import { useBubuController } from '../brand/BubuContext';
import { BubuMascot3D } from '../brand/BubuMascot3D';

interface AuthSplitShellProps {
  mode: 'login' | 'register';
  children: ReactNode;
}

const MARKETING_URL = (
  (import.meta.env.VITE_MARKETING_URL as string | undefined) || 'https://billionbiz.store'
).replace(/\/$/, '');

const AUTH_UI_FONT = '"Geist", system-ui, -apple-system, sans-serif';
const SLIDE_DURATION_MS = 820;
const SLIDE_EASING = 'cubic-bezier(0.65, 0, 0.35, 1)';

const WAVE_PATH_RIGHT =
  'M 0 0 L 72 0 C 142 115, 162 230, 108 380 C 56 520, 26 675, 78 815 C 116 912, 168 965, 220 1000 L 0 1000 Z';
const WAVE_PATH_LEFT =
  'M 220 0 L 148 0 C 78 115, 58 230, 112 380 C 164 520, 194 675, 142 815 C 104 912, 52 965, 0 1000 L 220 1000 Z';

export function AuthSplitShell({ mode, children }: AuthSplitShellProps) {
  const isRegister = mode === 'register';
  const bubu = useBubuController();
  const prevModeRef = useRef<'login' | 'register'>(mode);
  const onRunSideSwitch = bubu?.onRunSideSwitch;

  // Trigger Bubu to turn and run left/right in sync with the sliding wave panel
  useEffect(() => {
    if (prevModeRef.current === mode) return;
    prevModeRef.current = mode;
    const direction = mode === 'register' ? 'right' : 'left';
    onRunSideSwitch?.(direction, SLIDE_DURATION_MS);
  }, [mode, onRunSideSwitch]);

  return (
    <div
      className="relative min-h-screen w-full overflow-x-clip bg-[#F6F4EE] text-[#1B1D1A]"
      style={{ fontFamily: AUTH_UI_FONT }}
    >
      {/* Desktop Sliding Deep-Teal Wave Brand Panel (persistent across /login <-> /register) */}
      <aside
        aria-hidden={false}
        className="fixed inset-y-0 left-0 z-20 hidden w-[42%] flex-col justify-between bg-[#02434B] text-white lg:flex"
        style={{
          transform: isRegister ? 'translate3d(calc(100vw - 100%), 0, 0)' : 'translate3d(0, 0, 0)',
          transition: `transform ${SLIDE_DURATION_MS}ms ${SLIDE_EASING}`,
          willChange: 'transform',
        }}
      >
        {/* Right-edge organic wave (active on /login) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 1000"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-y-0 left-[calc(100%-1px)] h-full w-[12vw] min-w-[100px] max-w-[190px] origin-left"
          style={{
            transform: isRegister ? 'scaleX(0)' : 'scaleX(1)',
            opacity: isRegister ? 0 : 1,
            transition: `transform ${SLIDE_DURATION_MS}ms ${SLIDE_EASING}, opacity 420ms ease`,
          }}
        >
          <path d={WAVE_PATH_RIGHT} fill="#02434B" />
        </svg>

        {/* Left-edge mirrored organic wave (active on /register) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 1000"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-y-0 right-[calc(100%-1px)] h-full w-[12vw] min-w-[100px] max-w-[190px] origin-right"
          style={{
            transform: isRegister ? 'scaleX(1)' : 'scaleX(0)',
            opacity: isRegister ? 1 : 0,
            transition: `transform ${SLIDE_DURATION_MS}ms ${SLIDE_EASING}, opacity 420ms ease`,
          }}
        >
          <path d={WAVE_PATH_LEFT} fill="#02434B" />
        </svg>

        {/* Subtle decorative translucent bubbles/rings matching reference design */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden"
          style={{
            transform: isRegister ? 'scaleX(-1)' : 'scaleX(1)',
            transition: `transform ${SLIDE_DURATION_MS}ms ${SLIDE_EASING}`,
          }}
        >
          <span className="absolute left-[11%] bottom-[29%] h-8 w-8 rounded-full bg-white/[0.06]" />
          <span className="absolute left-[19%] bottom-[28%] h-10 w-10 rounded-full bg-white/[0.07]" />
          <span className="absolute left-[31%] bottom-[27%] h-7 w-7 rounded-full border border-white/[0.15]" />
          <span className="absolute left-[22%] bottom-[21%] h-3.5 w-3.5 rounded-full bg-white/[0.09]" />
          <span className="absolute left-[44%] bottom-[17%] h-2.5 w-2.5 rounded-full bg-white/[0.1]" />
          <span className="absolute right-[2%] top-[24%] h-3 w-3 rounded-full border border-white/[0.16]" />
        </div>

        {/* Brand Copy (top section) */}
        <div
          className={`relative z-10 flex flex-col pt-9 xl:pt-12 ${
            isRegister ? 'pl-10 pr-10 xl:pl-14 xl:pr-14' : 'pl-10 pr-8 xl:pl-14 xl:pr-10'
          }`}
        >
          <a href={MARKETING_URL} className="inline-flex w-fit items-center">
            <img
              src="/brand/logo-dark-bg.png"
              alt="BillionBiz"
              className="h-[32px] w-auto object-contain xl:h-[36px]"
            />
          </a>

          <div className="relative mt-8 min-h-[170px] xl:mt-11 xl:min-h-[200px]">
            {/* Login Copy */}
            <div
              className={`transition-all duration-500 ease-out ${
                isRegister
                  ? 'pointer-events-none absolute inset-x-0 top-0 -translate-x-4 opacity-0'
                  : 'relative translate-x-0 opacity-100 delay-150'
              }`}
            >
              <h2
                className="max-w-[420px] text-[38px] font-normal leading-[1.08] tracking-[-0.02em] text-[#F7F9F8] xl:text-[50px]"
                style={{ fontFamily: "'Lora', Georgia, serif" }}
              >
                Everything you
                <br />
                sell, managed
                <br />
                from one admin
              </h2>
              <p className="mt-4 max-w-[380px] text-[14.5px] leading-[1.52] text-white/82 xl:mt-5 xl:text-[16px]">
                Sell online, bill at the counter, take bookings, host your site and register
                domains.
              </p>
            </div>

            {/* Register Copy */}
            <div
              className={`transition-all duration-500 ease-out ${
                isRegister
                  ? 'relative translate-x-0 opacity-100 delay-150'
                  : 'pointer-events-none absolute inset-x-0 top-0 translate-x-4 opacity-0'
              }`}
            >
              <h2
                className="max-w-[440px] text-[38px] font-normal leading-[1.08] tracking-[-0.02em] text-[#F7F9F8] xl:text-[50px]"
                style={{ fontFamily: "'Lora', Georgia, serif" }}
              >
                Everything your business runs on.
              </h2>
              <p className="mt-4 max-w-[380px] text-[14.5px] leading-[1.52] text-white/82 xl:mt-5 xl:text-[16px]">
                Sell online, bill at the counter, take bookings, host your site and register
                domains.
              </p>
            </div>
          </div>
        </div>

        {/* Bottom Wave-Shelf 3D Bubu Mascot — runs right/left synced with the panel slide */}
        <div className="pointer-events-none relative z-30 h-[270px] w-full shrink-0 xl:h-[316px]">
          <div
            className="pointer-events-auto absolute bottom-[2px] left-1/2 w-[238px] xl:bottom-[4px] xl:w-[290px] 2xl:w-[308px]"
            style={{
              transform: isRegister ? 'translate3d(-104%, 0, 0)' : 'translate3d(4%, 0, 0)',
              transition: `transform ${SLIDE_DURATION_MS}ms ${SLIDE_EASING}`,
              willChange: 'transform',
            }}
          >
            <BubuMascot3D
              interactive
              showSpeechBubble
              showShadow
              className="relative z-10 w-full"
            />
          </div>
        </div>
      </aside>

      {/* Form Column: Smoothly slides to the opposite half on desktop ONLY (never shifts mobile!) */}
      <div
        className={`relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-4 py-8 sm:px-8 lg:fixed lg:inset-y-0 lg:left-0 lg:min-h-0 lg:w-[50%] lg:overflow-y-auto lg:px-10 lg:py-10 lg:transition-transform lg:duration-[820ms] lg:will-change-transform ${
          isRegister ? 'lg:translate-x-0' : 'lg:translate-x-full'
        }`}
        style={{
          transitionTimingFunction: SLIDE_EASING,
        }}
      >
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

        <main className="my-auto w-full max-w-[420px] rounded-[16px] border border-[#DEDBD0] bg-white px-7 py-8 shadow-[0_12px_36px_rgba(3,40,46,0.05)] sm:px-9 sm:py-10">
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
    </div>
  );
}
