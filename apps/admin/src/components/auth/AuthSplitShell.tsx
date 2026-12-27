import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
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
const SWEEP_TOTAL_MS = 980;
const SWAP_AT_MS = 480;
const SWEEP_EASING = 'cubic-bezier(0.76, 0, 0.24, 1)';

const BASE_WAVE_RIGHT =
  'M 0 0 L 72 0 C 142 115, 162 230, 108 380 C 56 520, 26 675, 78 815 C 116 912, 168 965, 220 1000 L 0 1000 Z';
const BASE_WAVE_LEFT =
  'M 220 0 L 148 0 C 78 115, 58 230, 112 380 C 164 520, 194 675, 142 815 C 104 912, 52 965, 0 1000 L 220 1000 Z';

function buildWavePath(side: 'right' | 'left', t: number, pullY: number, pullAmt: number): string {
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

function computeBubuHomeRect(side: 'login' | 'register') {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  // Larger hero Bubu straddling the organic wave boundary (half inside teal, half out on cream!)
  const size = Math.round(vw >= 1536 ? 404 : vw >= 1280 ? 368 : 284);
  const panelW = vw * 0.42;
  const waveW = Math.min(190, Math.max(100, vw * 0.12));
  const waveEdgeCenterX = side === 'login' ? panelW + waveW * 0.16 : vw - panelW - waveW * 0.16;
  // Anchor shoes cleanly onto the lower diagonal wave shelf
  const topOffset = Math.round(vh - size * 0.88 - 8);
  return {
    left: Math.round(waveEdgeCenterX - size / 2),
    top: topOffset,
    size,
  };
}

export function AuthSplitShell({ mode, children }: AuthSplitShellProps) {
  const [displayMode, setDisplayMode] = useState<'login' | 'register'>(mode);
  const [sweep, setSweep] = useState<{
    active: boolean;
    dir: 'right' | 'left';
    phase: 'start' | 'cover' | 'reveal';
  }>({ active: false, dir: 'right', phase: 'start' });
  const [bubuRect, setBubuRect] = useState(() => computeBubuHomeRect(mode));
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  const bubu = useBubuController();
  const onRunSideSwitch = bubu?.onRunSideSwitch;
  const rightWavePathRef = useRef<SVGPathElement>(null);
  const leftWavePathRef = useRef<SVGPathElement>(null);
  const isRegister = displayMode === 'register';
  const isRegisterRef = useRef(isRegister);
  isRegisterRef.current = isRegister;
  const prevTargetModeRef = useRef<'login' | 'register'>(mode);
  const sweepTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);

  const clearSweepTimers = useCallback(() => {
    for (const id of sweepTimersRef.current) clearTimeout(id);
    sweepTimersRef.current = [];
  }, []);

  // Track viewport size cleanly so Bubu stays pixel-sharp and grounded on resize
  useLayoutEffect(() => {
    const syncLayout = () => {
      setIsDesktop(window.innerWidth >= 1024);
      setBubuRect(computeBubuHomeRect(isRegisterRef.current ? 'register' : 'login'));
    };
    syncLayout();
    window.addEventListener('resize', syncLayout);
    return () => window.removeEventListener('resize', syncLayout);
  }, []);

  // Full-viewport deep-teal liquid curtain sweep when switching /login <-> /register
  useEffect(() => {
    if (prevTargetModeRef.current === mode) return;
    prevTargetModeRef.current = mode;
    clearSweepTimers();

    const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const desktop = window.innerWidth >= 1024;
    if (reducedMotion || !desktop) {
      setDisplayMode(mode);
      setBubuRect(computeBubuHomeRect(mode));
      return;
    }

    const dir: 'right' | 'left' = mode === 'register' ? 'right' : 'left';
    setSweep({ active: true, dir, phase: 'start' });
    // Sync Bubu to turn right/left and sprint across the full-screen ocean curtain!
    onRunSideSwitch?.(dir, SWEEP_TOTAL_MS);

    // Double-rAF guarantees the browser paints the off-screen start position before sweeping in.
    let raf2 = 0;
    const raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setSweep({ active: true, dir, phase: 'cover' });
        setBubuRect(computeBubuHomeRect(mode));
      });
    });

    // At peak coverage: swap the underlying panel + form invisibly behind the curtain
    const swapTimer = setTimeout(() => {
      setDisplayMode(mode);
      setSweep({ active: true, dir, phase: 'reveal' });
    }, SWAP_AT_MS);

    // Finish sweep cleanly
    const endTimer = setTimeout(() => {
      setSweep({ active: false, dir, phase: 'start' });
    }, SWEEP_TOTAL_MS + 60);

    sweepTimersRef.current = [swapTimer, endTimer];
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
      clearSweepTimers();
    };
  }, [mode, onRunSideSwitch, clearSweepTimers]);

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

  // Full-screen liquid curtain transform:
  //   right (login -> register): enters from -118% -> covers 0% -> exits +118%
  //   left  (register -> login): enters from +118% -> covers 0% -> exits -118%
  const curtainTransform =
    sweep.phase === 'start'
      ? sweep.dir === 'right'
        ? 'translate3d(-118%, 0, 0)'
        : 'translate3d(118%, 0, 0)'
      : sweep.phase === 'cover'
        ? 'translate3d(0%, 0, 0)'
        : sweep.dir === 'right'
          ? 'translate3d(118%, 0, 0)'
          : 'translate3d(-118%, 0, 0)';

  return (
    <div
      className="relative min-h-screen w-full overflow-x-clip bg-[#F6F4EE] text-[#1B1D1A]"
      style={{ fontFamily: AUTH_UI_FONT }}
    >
      {/* Desktop Deep-Teal Liquid Wave Brand Panel (untransformed so fixed stacking stays clean) */}
      <aside
        aria-hidden={false}
        className={`fixed inset-y-0 z-10 hidden w-[42%] flex-col justify-between bg-[#02434B] text-white lg:flex ${
          isRegister ? 'right-0' : 'left-0'
        }`}
      >
        {/* Subtle deep-water ambient glow gradient — softly masked before the wave seam */}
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

        {/* Right-edge organic liquid wave (shown on /login) */}
        {!isRegister && (
          <svg
            aria-hidden="true"
            viewBox="0 0 220 1000"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-y-0 left-[calc(100%-3px)] z-[2] h-full w-[12vw] min-w-[100px] max-w-[190px]"
          >
            <path ref={rightWavePathRef} d={BASE_WAVE_RIGHT} fill="#02434B" />
          </svg>
        )}

        {/* Left-edge mirrored organic liquid wave (shown on /register) */}
        {isRegister && (
          <svg
            aria-hidden="true"
            viewBox="0 0 220 1000"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-y-0 right-[calc(100%-3px)] z-[2] h-full w-[12vw] min-w-[100px] max-w-[190px]"
          >
            <path ref={leftWavePathRef} d={BASE_WAVE_LEFT} fill="#02434B" />
          </svg>
        )}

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

          <div className="mt-8 xl:mt-11">
            {!isRegister ? (
              <>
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
              </>
            ) : (
              <>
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
              </>
            )}
          </div>
        </div>

        <div className="h-[260px] shrink-0" aria-hidden="true" />
      </aside>

      {/* Frameless Form Column sitting directly on #F6F4EE cream */}
      <div
        className={`relative z-0 flex min-h-screen w-full flex-col items-center justify-center px-6 py-10 sm:px-10 lg:fixed lg:inset-y-0 lg:min-h-0 lg:w-[50%] lg:overflow-y-auto lg:px-14 lg:py-12 ${
          isRegister ? 'lg:left-0' : 'lg:right-0'
        }`}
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
          {!isDesktop && (
            <div className="mt-4 flex w-[154px] flex-col items-center">
              <BubuMascot3D
                interactive={false}
                showSpeechBubble={false}
                compact
                className="w-full"
              />
            </div>
          )}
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

      {/* Full-Viewport Liquid Wave Curtain sweeping cleanly across the page on /login <-> /register */}
      {sweep.active && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-30 hidden lg:block"
          style={{
            transform: curtainTransform,
            transition:
              sweep.phase === 'start'
                ? 'none'
                : `transform ${sweep.phase === 'cover' ? SWAP_AT_MS : SWEEP_TOTAL_MS - SWAP_AT_MS}ms ${SWEEP_EASING}`,
            willChange: 'transform',
          }}
        >
          {/* Solid deep-teal ocean spanning full viewport */}
          <div className="relative h-full w-full bg-[#02434B]">
            <div
              className="absolute inset-0"
              style={{
                background:
                  'radial-gradient(ellipse 60% 70% at 50% 50%, rgba(16, 134, 142, 0.25) 0%, rgba(2, 67, 75, 0) 72%)',
              }}
            />
            <WaterBubblesCanvas />

            {/* Curved right edge */}
            <svg
              viewBox="0 0 220 1000"
              preserveAspectRatio="none"
              className="absolute inset-y-0 left-[calc(100%-3px)] h-full w-[16vw] max-w-[210px]"
            >
              <path d={BASE_WAVE_RIGHT} fill="#02434B" />
            </svg>

            {/* Curved left edge */}
            <svg
              viewBox="0 0 220 1000"
              preserveAspectRatio="none"
              className="absolute inset-y-0 right-[calc(100%-3px)] h-full w-[16vw] max-w-[210px]"
            >
              <path d={BASE_WAVE_LEFT} fill="#02434B" />
            </svg>
          </div>
        </div>
      )}

      {/* Desktop 3D Interactive Bubu — direct child of UNTRANSFORMED root so position:fixed drag
          coordinates are 100% exact (never disappears!), pixel-aligned (razor sharp!), and sprints
          right across the full-viewport liquid curtain on /login <-> /register! */}
      {isDesktop && (
        <div
          className="fixed z-40 hidden lg:block"
          style={{
            left: `${bubuRect.left}px`,
            top: `${bubuRect.top}px`,
            width: `${bubuRect.size}px`,
            height: `${bubuRect.size}px`,
            transition: sweep.active
              ? `left ${SWEEP_TOTAL_MS}ms cubic-bezier(0.42, 0, 0.2, 1)`
              : 'none',
          }}
        >
          <BubuMascot3D interactive showSpeechBubble={false} showShadow className="h-full w-full" />
        </div>
      )}
    </div>
  );
}
