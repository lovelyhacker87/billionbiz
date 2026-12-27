import { type ReactNode, useEffect, useRef } from 'react';
import { useBubuController } from '../brand/BubuContext';
import { BubuMascot3D } from '../brand/BubuMascot3D';
import { WaterBubblesCanvas } from './WaterBubblesCanvas';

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

const BASE_WAVE_RIGHT =
  'M 0 0 L 72 0 C 142 115, 162 230, 108 380 C 56 520, 26 675, 78 815 C 116 912, 168 965, 220 1000 L 0 1000 Z';
const BASE_WAVE_LEFT =
  'M 220 0 L 148 0 C 78 115, 58 230, 112 380 C 164 520, 194 675, 142 815 C 104 912, 52 965, 0 1000 L 220 1000 Z';

function buildWavePath(side: 'right' | 'left', t: number, pullY: number, pullAmt: number): string {
  // Subtle organic liquid wave breathing + gentle cursor bulge near the wave boundary
  const b1 = Math.sin(t * 0.9) * 10 + Math.exp(-(((pullY - 230) / 180) ** 2)) * pullAmt;
  const b2 = Math.cos(t * 0.72 + 1.1) * 11 + Math.exp(-(((pullY - 540) / 210) ** 2)) * pullAmt;
  const b3 = Math.sin(t * 0.85 + 2.4) * 9 + Math.exp(-(((pullY - 820) / 170) ** 2)) * pullAmt;
  const top = 72 + Math.sin(t * 0.55) * 6;
  const c1x = 142 + b1;
  const c2x = 162 + b1 * 0.85;
  const p1x = 108 + (b1 + b2) * 0.5;
  const c3x = 56 + b2;
  const c4x = 26 + b2 * 0.9;
  const p2x = 78 + b3 * 0.6;
  const c5x = 116 + b3 * 0.7;
  const c6x = 168 + b3 * 0.4;

  if (side === 'right') {
    return `M 0 0 L ${top.toFixed(1)} 0 C ${c1x.toFixed(1)} 115, ${c2x.toFixed(1)} 230, ${p1x.toFixed(1)} 380 C ${c3x.toFixed(1)} 520, ${c4x.toFixed(1)} 675, ${p2x.toFixed(1)} 815 C ${c5x.toFixed(1)} 912, ${c6x.toFixed(1)} 965, 220 1000 L 0 1000 Z`;
  }
  const m = (x: number) => (220 - x).toFixed(1);
  return `M 220 0 L ${m(top)} 0 C ${m(c1x)} 115, ${m(c2x)} 230, ${m(p1x)} 380 C ${m(c3x)} 520, ${m(c4x)} 675, ${m(p2x)} 815 C ${m(c5x)} 912, ${m(c6x)} 965, 0 1000 L 220 1000 Z`;
}

export function AuthSplitShell({ mode, children }: AuthSplitShellProps) {
  const isRegister = mode === 'register';
  const bubu = useBubuController();
  const prevModeRef = useRef<'login' | 'register'>(mode);
  const onRunSideSwitch = bubu?.onRunSideSwitch;
  const rightWavePathRef = useRef<SVGPathElement>(null);
  const leftWavePathRef = useRef<SVGPathElement>(null);
  const isRegisterRef = useRef(isRegister);
  isRegisterRef.current = isRegister;

  // Trigger Bubu to turn and run left/right in sync with the sliding wave panel
  useEffect(() => {
    if (prevModeRef.current === mode) return;
    prevModeRef.current = mode;
    const direction = mode === 'register' ? 'right' : 'left';
    onRunSideSwitch?.(direction, SLIDE_DURATION_MS);
  }, [mode, onRunSideSwitch]);

  // Subtle living water oscillation on the SVG wave edge + soft liquid bulge toward cursor
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let rafId = 0;
    let targetPullY = 500;
    let targetPullAmt = 0;
    let smoothPullY = 500;
    let smoothPullAmt = 0;
    const startedAt = performance.now();

    const onMove = (e: PointerEvent) => {
      const h = Math.max(1, window.innerHeight);
      const w = Math.max(1, window.innerWidth);
      const edgeX = isRegisterRef.current ? w * 0.56 : w * 0.44;
      const dist = Math.abs(e.clientX - edgeX);
      if (dist < 220) {
        const strength = (1 - dist / 220) ** 1.5;
        targetPullY = (e.clientY / h) * 1000;
        const outward = isRegisterRef.current ? e.clientX < edgeX : e.clientX > edgeX;
        targetPullAmt = (outward ? 24 : -14) * strength;
      } else {
        targetPullAmt = 0;
      }
    };

    const onLeave = () => {
      targetPullAmt = 0;
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) return;
      const t = (now - startedAt) / 1000;
      smoothPullY += (targetPullY - smoothPullY) * 0.08;
      smoothPullAmt += (targetPullAmt - smoothPullAmt) * 0.08;

      if (rightWavePathRef.current) {
        rightWavePathRef.current.setAttribute(
          'd',
          buildWavePath('right', t, smoothPullY, smoothPullAmt),
        );
      }
      if (leftWavePathRef.current) {
        leftWavePathRef.current.setAttribute(
          'd',
          buildWavePath('left', t, smoothPullY, smoothPullAmt),
        );
      }
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return (
    <div
      className="relative min-h-screen w-full overflow-x-clip bg-[#F6F4EE] text-[#1B1D1A]"
      style={{ fontFamily: AUTH_UI_FONT }}
    >
      {/* Desktop Sliding Deep-Teal Liquid Wave Brand Panel (persistent across /login <-> /register) */}
      <aside
        aria-hidden={false}
        className="fixed inset-y-0 left-0 z-20 hidden w-[42%] flex-col justify-between bg-[#02434B] text-white lg:flex"
        style={{
          transform: isRegister ? 'translate3d(calc(100vw - 100%), 0, 0)' : 'translate3d(0, 0, 0)',
          transition: `transform ${SLIDE_DURATION_MS}ms ${SLIDE_EASING}`,
          willChange: 'transform',
        }}
      >
        {/* Subtle deep-water ambient glow gradient — softly masked before the wave seam for zero visible edge */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 72% 58% at 24% 84%, rgba(16, 126, 134, 0.28) 0%, rgba(2, 67, 75, 0) 68%), radial-gradient(ellipse 52% 40% at 46% 20%, rgba(26, 138, 146, 0.16) 0%, rgba(2, 67, 75, 0) 68%)',
            maskImage: isRegister
              ? 'linear-gradient(to left, black 0%, black 55%, transparent 96%)'
              : 'linear-gradient(to right, black 0%, black 55%, transparent 96%)',
            WebkitMaskImage: isRegister
              ? 'linear-gradient(to left, black 0%, black 55%, transparent 96%)'
              : 'linear-gradient(to right, black 0%, black 55%, transparent 96%)',
          }}
        />

        {/* Living Water Bubbles rising bottom -> top with interactive cursor physics */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
          style={{
            maskImage: isRegister
              ? 'linear-gradient(to left, black 0%, black 75%, transparent 98%)'
              : 'linear-gradient(to right, black 0%, black 75%, transparent 98%)',
            WebkitMaskImage: isRegister
              ? 'linear-gradient(to left, black 0%, black 75%, transparent 98%)'
              : 'linear-gradient(to right, black 0%, black 75%, transparent 98%)',
          }}
        >
          <WaterBubblesCanvas />
        </div>

        {/* Right-edge organic liquid wave (active on /login) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 1000"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-y-0 left-[calc(100%-3px)] z-[2] h-full w-[12vw] min-w-[100px] max-w-[190px] origin-left"
          style={{
            transform: isRegister ? 'scaleX(0)' : 'scaleX(1)',
            opacity: isRegister ? 0 : 1,
            transition: `transform ${SLIDE_DURATION_MS}ms ${SLIDE_EASING}, opacity 420ms ease`,
          }}
        >
          <path ref={rightWavePathRef} d={BASE_WAVE_RIGHT} fill="#02434B" />
        </svg>

        {/* Left-edge mirrored organic liquid wave (active on /register) */}
        <svg
          aria-hidden="true"
          viewBox="0 0 220 1000"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-y-0 right-[calc(100%-3px)] z-[2] h-full w-[12vw] min-w-[100px] max-w-[190px] origin-right"
          style={{
            transform: isRegister ? 'scaleX(1)' : 'scaleX(0)',
            opacity: isRegister ? 1 : 0,
            transition: `transform ${SLIDE_DURATION_MS}ms ${SLIDE_EASING}, opacity 420ms ease`,
          }}
        >
          <path ref={leftWavePathRef} d={BASE_WAVE_LEFT} fill="#02434B" />
        </svg>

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

      {/* Frameless Form Column sitting directly on #F6F4EE cream (matches reference!) */}
      <div
        className={`relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-6 py-10 sm:px-10 lg:fixed lg:inset-y-0 lg:left-0 lg:min-h-0 lg:w-[50%] lg:overflow-y-auto lg:px-14 lg:py-12 lg:transition-transform lg:duration-[820ms] lg:will-change-transform ${
          isRegister ? 'lg:translate-x-0' : 'lg:translate-x-full'
        }`}
        style={{
          transitionTimingFunction: SLIDE_EASING,
        }}
      >
        {/* Mobile brand logo + compact Bubu */}
        <div className="mb-6 flex w-full max-w-[400px] flex-col items-center lg:hidden">
          <a href={MARKETING_URL} className="mb-2 inline-flex items-center">
            <img
              src="/brand/bb-wordmark-light.svg"
              alt="BillionBiz"
              className="h-6 w-auto object-contain"
            />
          </a>
          <div className="mt-5 flex w-[132px] flex-col items-center">
            <BubuMascot3D interactive={false} showSpeechBubble compact className="w-full" />
          </div>
        </div>

        <main className="my-auto w-full max-w-[400px]">
          {children}

          {/* Clean left-aligned legal footer sitting directly on cream */}
          <footer className="mt-7 flex items-center gap-4 text-[13px] font-medium text-[#5A5F5D]">
            <a
              href={`${MARKETING_URL}/legal/privacy`}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#B8BEB9] underline-offset-4 transition-colors hover:text-[#02434B] hover:decoration-[#02434B]"
            >
              Privacy
            </a>
            <a
              href={`${MARKETING_URL}/legal/terms`}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#B8BEB9] underline-offset-4 transition-colors hover:text-[#02434B] hover:decoration-[#02434B]"
            >
              Terms
            </a>
            <a
              href={`${MARKETING_URL}/contact`}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#B8BEB9] underline-offset-4 transition-colors hover:text-[#02434B] hover:decoration-[#02434B]"
            >
              Support
            </a>
          </footer>
        </main>
      </div>
    </div>
  );
}
