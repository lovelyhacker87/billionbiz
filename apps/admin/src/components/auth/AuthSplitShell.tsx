import {
  type ReactNode,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { useBubuController } from '../brand/BubuContext';
import { BubuMascot3D } from '../brand/BubuMascot3D';
import { WaterBubblesCanvas } from './WaterBubblesCanvas';

interface AuthSplitShellProps {
  mode: 'login' | 'register';
  onDisplayModeChange?: (mode: 'login' | 'register') => void;
  children: ReactNode;
}

const MARKETING_URL = (
  (import.meta.env.VITE_MARKETING_URL as string | undefined) || 'https://billionbiz.store'
).replace(/\/$/, '');

const AUTH_UI_FONT = '"Geist", system-ui, -apple-system, sans-serif';
const SWEEP_TOTAL_MS = 1080;
const SWAP_PROGRESS = 0.455;
const MOBILE_SWAP_MS = 220;
const SAMPLE_COUNT = 24;

interface Point {
  x: number;
  y: number;
}

interface SurgeBubble {
  x: number;
  y: number;
  r: number;
  vxFactor: number;
  vy: number;
  alpha: number;
  hollow: boolean;
  phase: number;
  delay: number;
}

/**
 * Smooth viewport-width control points for the sweeping S-curve on `/login`
 * (teal on left, cream on right). Evaluated with a C²-continuous uniform cubic
 * B-spline so curvature never kinks or bends sharply at any screen size.
 * `/register` mirrors every knot symmetrically (`1 - u`).
 */
const REF_LOGIN_CURVE_X: ReadonlyArray<number> = [
  0.416, // y = 0.000
  0.448, // y = 0.125
  0.464, // y = 0.250 — lush rounded upper belly
  0.448, // y = 0.375
  0.416, // y = 0.500 — smooth S-inflection
  0.382, // y = 0.625
  0.362, // y = 0.750 — broad rounded scoop behind Bubu
  0.402, // y = 0.875 — smooth sweeping cradle under Bubu
  0.486, // y = 1.000 — silky bottom anchor
];

/** Brand sea colors from billionbiz-theme-kit (`STAGE_SEA.brand` in authStageTokens.ts). */
const SEA_PANEL = '#064652';
const SEA_BAND_LIGHT = '#0B5260';
const SEA_BUBBLE_LIGHT = '#2F7D8A';
const SEA_BUBBLE_DEEP = '#04333C';

/** Mobile curved banner bottom edge (0..400 × 0..220 viewBox), gentle left dip matching reference. */
const MOBILE_WAVE_PATH =
  'M 0 0 L 400 0 L 400 176 C 352 146, 304 132, 248 148 C 192 164, 146 194, 92 198 C 52 201, 22 192, 0 178 Z';

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
}

/** Ultra-smooth fluid settle with zero harsh snap or double bounce. */
function easeFluidSettle(t: number): number {
  const x = clamp01(t);
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  return 1 - (1 - x) ** 3.4;
}

/**
 * Evaluates REF_LOGIN_CURVE_X with a C²-continuous clamped uniform cubic B-spline
 * (end knots duplicated cleanly) so the wave curve is guaranteed silky with zero sharp bends.
 */
function sampleRefLoginXRatio(yNorm: number): number {
  const knots = REF_LOGIN_CURVE_X;
  const last = knots.length - 1;
  const u = clamp01(yNorm) * last;
  const seg = Math.min(last - 1, Math.floor(u));
  const t = u - seg;

  // Duplicate boundary control points for smooth natural endpoint adherence
  const p0 = knots[Math.max(0, seg - 1)]!;
  const p1 = knots[seg]!;
  const p2 = knots[Math.min(last, seg + 1)]!;
  const p3 = knots[Math.min(last, seg + 2)]!;

  // Endpoint blend factor ensures y=0 and y=1 still hug the intended edge coordinates
  const t2 = t * t;
  const t3 = t2 * t;
  const b0 = (1 - t) ** 3 / 6;
  const b1 = (3 * t3 - 6 * t2 + 4) / 6;
  const b2 = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6;
  const b3 = t3 / 6;

  return b0 * p0 + b1 * p1 + b2 * p2 + b3 * p3;
}

/**
 * Computes the exact live wave X position (in viewport px) at vertical fraction `yNorm`.
 * Driven gently and smoothly by global cursor movement & position across the entire page.
 */
function sampleCurveEdgePx(
  side: 'right' | 'left',
  yNorm: number,
  vw: number,
  t: number,
  cursorXNorm: number,
  cursorYNorm: number,
  cursorWaveAmpPx: number,
  sloshPosPx: number,
): number {
  const baseRatio = sampleRefLoginXRatio(yNorm);
  const env = 0.25 + 0.75 * Math.sin(clamp01(yNorm) * Math.PI);

  // Barely perceptible calm water breathing
  const liveRipple =
    (Math.sin(t * 0.38 + yNorm * 2.8) * 1.8 + Math.cos(t * 0.26 - yNorm * 2.0) * 1.2) * env;

  // Very gentle broad horizontal nudge following cursor Y softly
  const distY = yNorm - cursorYNorm;
  const cursorCrest = Math.exp(-((distY / 0.42) ** 2)) * cursorWaveAmpPx;

  // Primary smooth horizontal sway tracking cursor X across the viewport
  const horizFollow = (cursorXNorm - 0.5) * 9 * env;

  // Subtle heavily-damped horizontal velocity inertia (no bouncy wobble)
  const slosh = sloshPosPx * Math.sin(yNorm * Math.PI * 1.15 - t * 1.8) * (0.4 + 0.6 * env);

  const delta = liveRipple + cursorCrest + slosh;
  if (side === 'right') {
    return baseRatio * vw + delta + horizFollow;
  }
  return (1 - baseRatio) * vw - delta + horizFollow;
}

/** Converts a densely-sampled array of points into a silky SVG polyline/quadratic curve path. */
function appendUltraSmoothCurve(pts: Point[], startWithLine = false): string {
  if (pts.length < 2) return '';
  if (pts.length === 2) {
    return `${startWithLine ? 'L' : 'M'} ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)} L ${pts[1]!.x.toFixed(1)} ${pts[1]!.y.toFixed(1)}`;
  }
  // Midpoint quadratic B-spline chaining: guaranteed C¹/smooth at every vertex with zero overshoot spikes!
  let d = `${startWithLine ? 'L' : 'M'} ${pts[0]!.x.toFixed(1)} ${pts[0]!.y.toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const midX = (pts[i]!.x + pts[i + 1]!.x) * 0.5;
    const midY = (pts[i]!.y + pts[i + 1]!.y) * 0.5;
    d += ` Q ${pts[i]!.x.toFixed(1)} ${pts[i]!.y.toFixed(1)}, ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  const last = pts[pts.length - 1]!;
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

/** Builds ONE seamless closed SVG path filling the resting teal panel from the outer wall to the curve. */
function buildUnifiedPanelPath(
  isRegister: boolean,
  vw: number,
  vh: number,
  t: number,
  cursorXNorm: number,
  cursorYNorm: number,
  cursorWaveAmpPx: number,
  sloshPosPx: number,
): string {
  const pts: Point[] = [];
  const side = isRegister ? 'left' : 'right';
  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const yNorm = i / SAMPLE_COUNT;
    pts.push({
      x: sampleCurveEdgePx(
        side,
        yNorm,
        vw,
        t,
        cursorXNorm,
        cursorYNorm,
        cursorWaveAmpPx,
        sloshPosPx,
      ),
      y: yNorm * vh,
    });
  }
  if (!isRegister) {
    return `${appendUltraSmoothCurve(pts)} L 0 ${vh.toFixed(1)} L 0 0 Z`;
  }
  return `${appendUltraSmoothCurve(pts)} L ${vw.toFixed(1)} ${vh.toFixed(1)} L ${vw.toFixed(1)} 0 Z`;
}

/**
 * Builds ONE pure, smooth, solid liquid sheet sweeping across the viewport.
 * No double outlines, no ghost stroke, and long-wavelength curves so the edge stays silky.
 */
function buildFluidSweepPath(
  dir: 'right' | 'left',
  pRaw: number,
  vw: number,
  vh: number,
  elapsedSec: number,
  cursorXNorm: number,
  cursorYNorm: number,
  startWaveAmp: number,
  startSloshPos: number,
): string {
  const p = clamp01(pRaw);
  const floodSpan = 0.44;
  const peelStart = 0.47;
  const peelSpan = 0.53;
  const overEdge = Math.max(140, vw * 0.14);

  const floodBase = clamp01(p / floodSpan);
  const peelBase = clamp01((p - peelStart) / peelSpan);

  // Smoothly blend starting resting cursor/slosh offset to 0 at landing so handoff is pixel-exact
  const restCarry = (1 - p) ** 2;
  const leftPts: Point[] = [];
  const rightPts: Point[] = [];

  for (let i = 0; i <= SAMPLE_COUNT; i++) {
    const yNorm = i / SAMPLE_COUNT;
    const y = yNorm * vh;

    // Gentle single-lobe liquid belly (no choppy multi-frequency spikes!)
    const floodLag = Math.sin(yNorm * Math.PI) * 0.16 - 0.04;
    const floodBell = Math.sin(floodBase * Math.PI);
    const localFlood = easeInOutCubic(clamp01(floodBase + floodLag * floodBell));

    const peelLag = Math.sin((yNorm - 0.08) * Math.PI) * 0.13 - 0.03;
    const peelBell = Math.sin(peelBase * Math.PI);
    const localPeel = easeFluidSettle(clamp01(peelBase + peelLag * peelBell));

    // Broad, silky low-frequency ocean swell while moving
    const softSwell =
      Math.sin(yNorm * Math.PI * 1.45 - elapsedSec * 3.4) * (16 * Math.sin(yNorm * Math.PI));

    const restRightX = sampleCurveEdgePx(
      'right',
      yNorm,
      vw,
      elapsedSec,
      cursorXNorm,
      cursorYNorm,
      startWaveAmp * restCarry,
      startSloshPos * restCarry,
    );
    const restLeftX = sampleCurveEdgePx(
      'left',
      yNorm,
      vw,
      elapsedSec,
      cursorXNorm,
      cursorYNorm,
      0,
      0,
    );

    if (dir === 'right') {
      const leadX =
        floodBase >= 1
          ? vw + overEdge
          : restRightX + (vw + overEdge - restRightX) * localFlood + softSwell * floodBell;
      const trailX =
        peelBase <= 0
          ? -overEdge
          : -overEdge + (restLeftX + overEdge) * localPeel + softSwell * 0.75 * peelBell;
      leftPts.push({ x: trailX, y });
      rightPts.push({ x: leadX, y });
    } else {
      const leadX =
        floodBase >= 1
          ? -overEdge
          : restLeftX + (-overEdge - restLeftX) * localFlood - softSwell * floodBell;
      const trailX =
        peelBase <= 0
          ? vw + overEdge
          : vw +
            overEdge +
            (restRightX - (vw + overEdge)) * localPeel -
            softSwell * 0.75 * peelBell;
      leftPts.push({ x: leadX, y });
      rightPts.push({ x: trailX, y });
    }
  }

  const rightReversed = [...rightPts].reverse();
  return `${appendUltraSmoothCurve(leftPts)} ${appendUltraSmoothCurve(rightReversed, true)} Z`;
}

function makeSurgeBubbles(dir: 'right' | 'left', vw: number, vh: number): SurgeBubble[] {
  const out: SurgeBubble[] = [];
  for (let i = 0; i < 18; i++) {
    const roll = Math.random();
    const r =
      roll < 0.22
        ? 15 + Math.random() * 12
        : roll < 0.6
          ? 8 + Math.random() * 8
          : 3.5 + Math.random() * 4;
    out.push({
      x: dir === 'right' ? vw * (0.06 + Math.random() * 0.36) : vw * (0.58 + Math.random() * 0.36),
      y: vh * (0.2 + Math.random() * 0.72),
      r,
      vxFactor: 0.7 + Math.random() * 0.6,
      vy: 18 + Math.random() * 32,
      alpha: 0.13 + Math.random() * 0.16,
      hollow: Math.random() < 0.45,
      phase: Math.random() * Math.PI * 2,
      delay: Math.random() * 0.16,
    });
  }
  return out;
}

/** Slightly larger hero Bubu on desktop, cleanly straddling the rounded concave scoop. */
function computeBubuHomeRect(side: 'login' | 'register') {
  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const size = Math.round(Math.max(316, Math.min(vw * 0.27, vh * 0.46, 448)));
  const centerX = side === 'login' ? vw * 0.366 : vw * 0.634;
  const topOffset = Math.round(vh - size * 0.94 - 8);
  return {
    left: Math.round(centerX - size / 2),
    top: topOffset,
    size,
  };
}

export function AuthSplitShell({ mode, onDisplayModeChange, children }: AuthSplitShellProps) {
  const clipId = useId().replace(/:/g, '');
  const sweepClipId = useId().replace(/:/g, '');
  const [displayMode, setDisplayMode] = useState<'login' | 'register'>(mode);
  const [sweepActive, setSweepActive] = useState(false);
  const [mobileTransitioning, setMobileTransitioning] = useState(false);
  const [brandMotion, setBrandMotion] = useState<{
    x: number;
    opacity: number;
    durationMs: number;
    easing: string;
  }>({ x: 0, opacity: 1, durationMs: 0, easing: 'ease-out' });
  const [formMotion, setFormMotion] = useState<{
    x: number;
    opacity: number;
    durationMs: number;
  }>({ x: 0, opacity: 1, durationMs: 0 });
  const [bubuRect, setBubuRect] = useState(() => computeBubuHomeRect(mode));
  const [isDesktop, setIsDesktop] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );
  const [brandBottomPx, setBrandBottomPx] = useState(360);

  const bubu = useBubuController();
  const onRunSideSwitch = bubu?.onRunSideSwitch;

  const asideRef = useRef<HTMLElement>(null);
  const brandCopyRef = useRef<HTMLDivElement>(null);

  const bgSvgRef = useRef<SVGSVGElement>(null);
  const bgClipPathRef = useRef<SVGPathElement>(null);
  const bgMainPathRef = useRef<SVGPathElement>(null);
  const bgGlow1Ref = useRef<SVGCircleElement>(null);
  const bgGlow2Ref = useRef<SVGCircleElement>(null);

  const sweepSvgRef = useRef<SVGSVGElement>(null);
  const sweepMainPathRef = useRef<SVGPathElement>(null);
  const sweepClipPathRef = useRef<SVGPathElement>(null);
  const sweepCanvasRef = useRef<HTMLCanvasElement>(null);

  const isRegister = displayMode === 'register';
  const isRegisterRef = useRef(isRegister);
  isRegisterRef.current = isRegister;

  const prevTargetModeRef = useRef<'login' | 'register'>(mode);
  const sweepRafRef = useRef<number>(0);
  const mobileTimersRef = useRef<Array<ReturnType<typeof setTimeout>>>([]);
  const sloshPosRef = useRef<number>(0);
  const sloshVelRef = useRef<number>(0);
  const cursorStateRef = useRef({ nx: 0.5, ny: 0.5, waveAmp: 0 });
  const baseStartedAtRef = useRef<number>(0);

  // Measure the exact bottom of the brand copy so rising bubbles fade cleanly below the text
  useLayoutEffect(() => {
    const measureBrandBottom = () => {
      if (!asideRef.current || !brandCopyRef.current) return;
      const asideRect = asideRef.current.getBoundingClientRect();
      const copyRect = brandCopyRef.current.getBoundingClientRect();
      if (copyRect.height > 0) {
        setBrandBottomPx(Math.round(copyRect.bottom - asideRect.top));
      }
    };
    measureBrandBottom();
    const ro =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(measureBrandBottom) : null;
    if (brandCopyRef.current) ro?.observe(brandCopyRef.current);
    if (asideRef.current) ro?.observe(asideRef.current);
    window.addEventListener('resize', measureBrandBottom);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', measureBrandBottom);
    };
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

  const stopSweep = useCallback(() => {
    if (sweepRafRef.current) {
      cancelAnimationFrame(sweepRafRef.current);
      sweepRafRef.current = 0;
    }
    for (const id of mobileTimersRef.current) clearTimeout(id);
    mobileTimersRef.current = [];
  }, []);

  // Single seamless morphing liquid switch on desktop + smooth soft crossfade on mobile
  useEffect(() => {
    if (prevTargetModeRef.current === mode) return;
    prevTargetModeRef.current = mode;
    stopSweep();

    const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const desktop = window.innerWidth >= 1024;

    if (reducedMotion) {
      setDisplayMode(mode);
      onDisplayModeChange?.(mode);
      setBrandMotion({ x: 0, opacity: 1, durationMs: 0, easing: 'ease-out' });
      setFormMotion({ x: 0, opacity: 1, durationMs: 0 });
      setBubuRect(computeBubuHomeRect(mode));
      return;
    }

    const dir: 'right' | 'left' = mode === 'register' ? 'right' : 'left';
    const exitSign = dir === 'right' ? 1 : -1;

    if (!desktop) {
      setMobileTransitioning(true);
      setBrandMotion({ x: exitSign * 14, opacity: 0, durationMs: 180, easing: 'ease-in' });
      const tSwap = setTimeout(() => {
        setDisplayMode(mode);
        onDisplayModeChange?.(mode);
        setBubuRect(computeBubuHomeRect(mode));
        setBrandMotion({ x: -exitSign * 14, opacity: 0, durationMs: 0, easing: 'ease-out' });
        const tEnter = setTimeout(() => {
          setMobileTransitioning(false);
          setBrandMotion({
            x: 0,
            opacity: 1,
            durationMs: 280,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          });
        }, 30);
        mobileTimersRef.current.push(tEnter);
      }, MOBILE_SWAP_MS);
      mobileTimersRef.current = [tSwap];
      return stopSweep;
    }

    setSweepActive(true);
    onRunSideSwitch?.(dir, SWEEP_TOTAL_MS - 120);
    // Gently glide the outgoing logo & copy along with the incoming liquid wave
    setBrandMotion({
      x: exitSign * 26,
      opacity: 0,
      durationMs: 240,
      easing: 'cubic-bezier(0.4, 0, 1, 1)',
    });

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const surgeBubbles = makeSurgeBubbles(dir, vw, vh);
    const sweepStart = performance.now();
    const startWaveAmp = cursorStateRef.current.waveAmp;
    const startSloshPos = sloshPosRef.current;
    let swapped = false;
    let enteredBrand = false;
    let movedBubu = false;

    const tickSweep = (now: number) => {
      if (!movedBubu) {
        movedBubu = true;
        setBubuRect(computeBubuHomeRect(mode));
      }
      const elapsedMs = now - sweepStart;
      const p = clamp01(elapsedMs / SWEEP_TOTAL_MS);
      const elapsedSec = (now - baseStartedAtRef.current) / 1000;
      const curVw = window.innerWidth;
      const curVh = window.innerHeight;
      const { nx, ny } = cursorStateRef.current;

      if (sweepSvgRef.current) {
        sweepSvgRef.current.setAttribute('viewBox', `0 0 ${curVw} ${curVh}`);
      }

      // Single pure solid liquid sheet — ZERO second outline, ZERO ghost edge
      const mainPath = buildFluidSweepPath(
        dir,
        p,
        curVw,
        curVh,
        elapsedSec,
        nx,
        ny,
        startWaveAmp,
        startSloshPos,
      );
      sweepMainPathRef.current?.setAttribute('d', mainPath);
      sweepClipPathRef.current?.setAttribute('d', mainPath);

      // Soft water bubbles strictly inside the moving liquid body
      const canvas = sweepCanvasRef.current;
      if (canvas) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(curVw * dpr);
        const targetH = Math.round(curVh * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          ctx.clearRect(0, 0, curVw, curVh);

          const envelope = Math.sin(p * Math.PI);
          for (const b of surgeBubbles) {
            const localP = clamp01((p - b.delay) / Math.max(0.2, 1 - b.delay));
            const travel =
              (dir === 'right' ? 1 : -1) * curVw * 0.4 * b.vxFactor * easeInOutCubic(localP);
            const bx = b.x + travel + Math.sin(elapsedSec * 3.4 + b.phase) * 10 * envelope;
            const by = b.y - b.vy * (elapsedMs / 1000) * 1.2;
            const bAlpha = b.alpha * Math.sin(localP * Math.PI) * envelope;
            if (bAlpha <= 0.008) continue;

            ctx.save();
            ctx.globalAlpha = bAlpha;
            ctx.beginPath();
            ctx.arc(bx, by, b.r * (0.9 + localP * 0.22), 0, Math.PI * 2);
            if (b.hollow) {
              ctx.strokeStyle = 'rgba(185, 207, 210, 0.85)';
              ctx.lineWidth = Math.max(1, b.r * 0.07);
              ctx.stroke();
            } else {
              ctx.fillStyle = 'rgba(47, 125, 138, 0.52)';
              ctx.fill();
            }
            ctx.restore();
          }
        }
      }

      if (!swapped && p >= SWAP_PROGRESS) {
        swapped = true;
        // Zero resting slosh so the landing handoff matches the single sheet to the sub-pixel
        sloshPosRef.current = 0;
        sloshVelRef.current = 0;
        setDisplayMode(mode);
        onDisplayModeChange?.(mode);
        // Park incoming brand copy & form slightly offset in the fluid's wake (hidden behind full teal cover)
        setBrandMotion({ x: -exitSign * 30, opacity: 0, durationMs: 0, easing: 'ease-out' });
        setFormMotion({ x: -exitSign * 16, opacity: 0, durationMs: 0 });
      }

      if (!enteredBrand && p >= 0.56) {
        enteredBrand = true;
        // Glide the new logo, headline & form smoothly into rest as the fluid peels open
        setBrandMotion({
          x: 0,
          opacity: 1,
          durationMs: 420,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        });
        setFormMotion({ x: 0, opacity: 1, durationMs: 360 });
      }

      if (p < 1) {
        sweepRafRef.current = requestAnimationFrame(tickSweep);
      } else {
        sweepRafRef.current = 0;
        setBrandMotion({ x: 0, opacity: 1, durationMs: 0, easing: 'ease-out' });
        setFormMotion({ x: 0, opacity: 1, durationMs: 0 });
        setSweepActive(false);
      }
    };

    sweepRafRef.current = requestAnimationFrame(() => {
      sweepRafRef.current = requestAnimationFrame(tickSweep);
    });

    return stopSweep;
  }, [mode, onDisplayModeChange, onRunSideSwitch, stopSweep]);

  // Gentle, silky global cursor-driven fluid physics on desktop resting panel
  useEffect(() => {
    baseStartedAtRef.current = performance.now();
    const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    const drawStatic = () => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      if (bgSvgRef.current) bgSvgRef.current.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
      const d = buildUnifiedPanelPath(isRegisterRef.current, vw, vh, 0, 0.5, 0.5, 0, 0);
      bgMainPathRef.current?.setAttribute('d', d);
      bgClipPathRef.current?.setAttribute('d', d);
    };

    drawStatic();
    if (reducedMotion) {
      window.addEventListener('resize', drawStatic);
      return () => window.removeEventListener('resize', drawStatic);
    }

    let rafId = 0;
    let targetNx = 0.5;
    let targetNy = 0.5;
    let smoothNx = 0.5;
    let smoothNy = 0.5;
    let smoothWaveAmp = 0;
    let targetWaveAmp = 0;
    let prevPointerX = 0;
    let hasPointer = false;
    let lastNow = performance.now();

    const onMove = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);
      const nx = clamp01(e.clientX / vw);
      const ny = clamp01(e.clientY / vh);

      if (hasPointer) {
        const vx = Math.max(-40, Math.min(40, e.clientX - prevPointerX));
        const signedImpulse = isRegisterRef.current ? -vx : vx;
        sloshVelRef.current = Math.max(
          -18,
          Math.min(18, sloshVelRef.current + signedImpulse * 0.14),
        );
      }
      prevPointerX = e.clientX;
      hasPointer = true;

      targetNx = nx;
      targetNy = ny;

      const curveCenter = isRegisterRef.current ? 0.58 : 0.42;
      const proximity = Math.exp(-(((nx - curveCenter) / 0.55) ** 2));
      const outwardSign = isRegisterRef.current
        ? nx < curveCenter
          ? 1
          : -0.35
        : nx > curveCenter
          ? 1
          : -0.35;
      targetWaveAmp = outwardSign * 3.5 * proximity;
      cursorStateRef.current = { nx, ny, waveAmp: targetWaveAmp };
    };

    const onLeave = () => {
      hasPointer = false;
      targetNx = isRegisterRef.current ? 0.78 : 0.22;
      targetNy = 0.55;
      targetWaveAmp = 0;
      cursorStateRef.current = { nx: targetNx, ny: targetNy, waveAmp: 0 };
    };

    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);

    const tick = (now: number) => {
      rafId = requestAnimationFrame(tick);
      if (document.hidden) {
        lastNow = now;
        return;
      }
      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      lastNow = now;

      const t = (now - baseStartedAtRef.current) / 1000;
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);

      const lerp = 1 - Math.exp(-2.0 * dt);
      smoothNx += (targetNx - smoothNx) * lerp;
      smoothNy += (targetNy - smoothNy) * lerp;
      smoothWaveAmp += (targetWaveAmp - smoothWaveAmp) * lerp;

      // Heavily damped horizontal spring — glides calmly with cursor, zero wobble
      const stiffness = 10;
      const damping = 7.4;
      const accel = -stiffness * sloshPosRef.current - damping * sloshVelRef.current;
      sloshVelRef.current += accel * dt;
      sloshPosRef.current = Math.max(-5.5, Math.min(5.5, sloshPosRef.current + sloshVelRef.current * dt));

      if (bgSvgRef.current) {
        bgSvgRef.current.setAttribute('viewBox', `0 0 ${vw} ${vh}`);
      }

      const d = buildUnifiedPanelPath(
        isRegisterRef.current,
        vw,
        vh,
        t,
        smoothNx,
        smoothNy,
        smoothWaveAmp,
        sloshPosRef.current,
      );
      bgMainPathRef.current?.setAttribute('d', d);
      bgClipPathRef.current?.setAttribute('d', d);

      const panelAnchorX = isRegisterRef.current ? vw * 0.78 : vw * 0.22;
      const glow1X = panelAnchorX + (smoothNx - 0.5) * vw * 0.05;
      const glow1Y = vh * 0.8 + (smoothNy - 0.5) * vh * 0.04;
      const glow2X = (isRegisterRef.current ? vw * 0.68 : vw * 0.32) - (smoothNx - 0.5) * vw * 0.04;
      const glow2Y = vh * 0.28 + (smoothNy - 0.5) * vh * 0.04;

      bgGlow1Ref.current?.setAttribute('cx', glow1X.toFixed(1));
      bgGlow1Ref.current?.setAttribute('cy', glow1Y.toFixed(1));
      bgGlow2Ref.current?.setAttribute('cx', glow2X.toFixed(1));
      bgGlow2Ref.current?.setAttribute('cy', glow2Y.toFixed(1));
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  const bubbleFadeTop = Math.max(0, brandBottomPx + 8);
  const bubbleFadeBand = 110;
  const initVw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const initVh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const initPath = buildUnifiedPanelPath(isRegister, initVw, initVh, 0, 0.5, 0.5, 0, 0);

  return (
    <div
      className="relative flex min-h-[100dvh] w-full flex-col overflow-x-hidden bg-[#F6F4EE] text-[#1B1D1A] lg:block lg:min-h-screen lg:overflow-x-clip"
      style={{ fontFamily: AUTH_UI_FONT }}
    >
      {/* Desktop: Unified Seamless Full-Viewport Brand Teal Curve SVG (#064652 from theme-kit) */}
      <svg
        ref={bgSvgRef}
        aria-hidden="true"
        viewBox={`0 0 ${initVw} ${initVh}`}
        preserveAspectRatio="none"
        className="pointer-events-none fixed inset-0 z-10 hidden h-full w-full lg:block"
      >
        <defs>
          <clipPath id={`bb-teal-clip-${clipId}`}>
            <path ref={bgClipPathRef} d={initPath} />
          </clipPath>
          <radialGradient id={`bb-glow-1-${clipId}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={SEA_BUBBLE_LIGHT} stopOpacity="0.34" />
            <stop offset="100%" stopColor={SEA_PANEL} stopOpacity="0" />
          </radialGradient>
          <radialGradient id={`bb-glow-2-${clipId}`} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={SEA_BAND_LIGHT} stopOpacity="0.55" />
            <stop offset="100%" stopColor={SEA_PANEL} stopOpacity="0" />
          </radialGradient>
        </defs>
        <path ref={bgMainPathRef} d={initPath} fill={SEA_PANEL} />
        <g clipPath={`url(#bb-teal-clip-${clipId})`}>
          <circle
            ref={bgGlow1Ref}
            cx={isRegister ? initVw * 0.78 : initVw * 0.22}
            cy={initVh * 0.8}
            r={Math.max(initVw * 0.28, 320)}
            fill={`url(#bb-glow-1-${clipId})`}
          />
          <circle
            ref={bgGlow2Ref}
            cx={isRegister ? initVw * 0.68 : initVw * 0.32}
            cy={initVh * 0.28}
            r={Math.max(initVw * 0.22, 260)}
            fill={`url(#bb-glow-2-${clipId})`}
          />
        </g>
      </svg>

      {/* Desktop Brand Copy + Lower-Zone Water Bubbles Layer */}
      <aside
        ref={asideRef}
        aria-hidden={false}
        className={`pointer-events-none fixed inset-y-0 z-[12] hidden flex-col justify-between text-white lg:flex ${
          isRegister ? 'right-0 w-[45%]' : 'left-0 w-[45%]'
        }`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[1] overflow-hidden"
          style={{
            maskImage: isRegister
              ? 'linear-gradient(to left, black 0%, black 64%, transparent 78%)'
              : 'linear-gradient(to right, black 0%, black 64%, transparent 78%)',
            WebkitMaskImage: isRegister
              ? 'linear-gradient(to left, black 0%, black 64%, transparent 78%)'
              : 'linear-gradient(to right, black 0%, black 64%, transparent 78%)',
          }}
        >
          <div
            className="h-full w-full"
            style={{
              maskImage: `linear-gradient(to bottom, transparent 0px, transparent ${bubbleFadeTop}px, black ${bubbleFadeTop + bubbleFadeBand}px, black 100%)`,
              WebkitMaskImage: `linear-gradient(to bottom, transparent 0px, transparent ${bubbleFadeTop}px, black ${bubbleFadeTop + bubbleFadeBand}px, black 100%)`,
            }}
          >
            <WaterBubblesCanvas fadeTopPx={bubbleFadeTop} fadeBandPx={bubbleFadeBand} />
          </div>
        </div>

        <div
          ref={brandCopyRef}
          className={`pointer-events-auto relative z-10 flex flex-col pt-10 xl:pt-14 2xl:pt-[76px] ${
            isRegister
              ? 'pl-[13%] pr-8 xl:pl-[14%] xl:pr-12 2xl:pl-[15%]'
              : 'pl-9 pr-[14%] xl:pl-14 xl:pr-[16%] 2xl:pl-[74px]'
          }`}
          style={{
            transform: `translate3d(${brandMotion.x}px, 0, 0)`,
            opacity: brandMotion.opacity,
            transition:
              brandMotion.durationMs > 0
                ? `transform ${brandMotion.durationMs}ms ${brandMotion.easing}, opacity ${brandMotion.durationMs}ms ${brandMotion.easing}`
                : 'none',
            willChange: sweepActive ? 'transform, opacity' : undefined,
          }}
        >
          <a href={MARKETING_URL} className="inline-flex w-fit items-center">
            <img
              src="/brand/logo-dark-bg.png"
              alt="BillionBiz"
              className="h-[38px] w-auto object-contain xl:h-[44px] 2xl:h-[48px]"
            />
          </a>

          <div className="mt-9 xl:mt-12 2xl:mt-14">
            {!isRegister ? (
              <>
                <h2
                  className="max-w-[560px] text-[46px] font-normal leading-[1.06] tracking-[-0.022em] text-white xl:text-[62px] 2xl:text-[72px]"
                  style={{ fontFamily: "'Lora', Georgia, serif" }}
                >
                  Everything you
                  <br />
                  sell, managed
                  <br />
                  from one admin
                </h2>
                <p className="mt-5 max-w-[390px] text-[15.5px] leading-[1.52] text-[#E4EDEE] xl:mt-6 xl:max-w-[420px] xl:text-[17px] 2xl:max-w-[450px] 2xl:text-[18.5px]">
                  Sell online, bill at the counter, take bookings, host your site and register
                  domains.
                </p>
              </>
            ) : (
              <>
                <h2
                  className="max-w-[500px] text-[38px] font-normal leading-[1.09] tracking-[-0.02em] text-white xl:text-[50px] 2xl:text-[58px]"
                  style={{ fontFamily: "'Lora', Georgia, serif" }}
                >
                  Everything your
                  <br />
                  business runs on.
                </h2>
                <p className="mt-5 max-w-[390px] text-[15.5px] leading-[1.52] text-[#E4EDEE] xl:mt-6 xl:max-w-[420px] xl:text-[17px] 2xl:max-w-[450px] 2xl:text-[18.5px]">
                  Sell online, bill at the counter, take bookings, host your site and register
                  domains.
                </p>
              </>
            )}
          </div>
        </div>

        <div className="h-[260px] shrink-0" aria-hidden="true" />
      </aside>

      {/* Mobile: Full-Bleed Curved Brand Teal (#064652) Header — balanced size & gentle left dip */}
      <header className="relative w-full shrink-0 overflow-x-clip bg-[#F6F4EE] lg:hidden">
        <div className="relative h-[208px] w-full sm:h-[234px]">
          <svg
            aria-hidden="true"
            viewBox="0 0 400 220"
            preserveAspectRatio="none"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <defs>
              <clipPath id={`bb-mob-clip-${clipId}`}>
                <path d={MOBILE_WAVE_PATH} />
              </clipPath>
              <radialGradient id={`bb-mob-glow-${clipId}`} cx="26%" cy="74%" r="60%">
                <stop offset="0%" stopColor={SEA_BUBBLE_LIGHT} stopOpacity="0.34" />
                <stop offset="100%" stopColor={SEA_BUBBLE_DEEP} stopOpacity="0" />
              </radialGradient>
            </defs>
            <path d={MOBILE_WAVE_PATH} fill={SEA_PANEL} />
            <rect
              x="0"
              y="0"
              width="400"
              height="220"
              fill={`url(#bb-mob-glow-${clipId})`}
              clipPath={`url(#bb-mob-clip-${clipId})`}
            />
          </svg>

          {/* Subtle calm bubbles tucked cleanly inside the teal belly under the heading */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 left-0 w-[62%] overflow-hidden"
            style={{
              maskImage:
                'linear-gradient(to bottom, transparent 0%, transparent 56%, black 74%, black 80%, transparent 90%)',
              WebkitMaskImage:
                'linear-gradient(to bottom, transparent 0%, transparent 56%, black 74%, black 80%, transparent 90%)',
            }}
          >
            <WaterBubblesCanvas fadeTopPx={116} fadeBandPx={30} />
          </div>

          {/* Left: BillionBiz logo + compact Lora headline */}
          <div
            className="relative z-10 flex flex-col pl-6 pr-[42%] pt-6 sm:pl-9 sm:pt-7"
            style={{
              transform: `translate3d(${brandMotion.x}px, 0, 0)`,
              opacity: mobileTransitioning ? 0 : brandMotion.opacity,
              transition:
                brandMotion.durationMs > 0
                  ? `transform ${brandMotion.durationMs}ms ${brandMotion.easing}, opacity ${brandMotion.durationMs}ms ${brandMotion.easing}`
                  : 'none',
            }}
          >
            <a href={MARKETING_URL} className="inline-flex w-fit items-center">
              <img
                src="/brand/logo-dark-bg.png"
                alt="BillionBiz"
                className="h-[29px] w-auto object-contain sm:h-[33px]"
              />
            </a>
            <h2
              className="mt-3.5 max-w-[230px] text-[22px] font-normal leading-[1.15] tracking-[-0.015em] text-white sm:mt-4 sm:max-w-[270px] sm:text-[25px]"
              style={{ fontFamily: "'Lora', Georgia, serif" }}
            >
              {isRegister ? (
                <>
                  Everything your
                  <br />
                  business runs on.
                </>
              ) : (
                <>
                  Everything you sell,
                  <br />
                  one admin.
                </>
              )}
            </h2>
          </div>

          {/* Right: Live 3D Bubu (animated WebGL, non-drag so phone scrolling stays smooth!) */}
          {!isDesktop && (
            <div className="pointer-events-none absolute right-[2%] top-[22px] z-20 w-[166px] sm:right-[5%] sm:top-[24px] sm:w-[186px]">
              <BubuMascot3D
                interactive={false}
                enable3D
                showSpeechBubble={false}
                compact
                className="w-full"
              />
            </div>
          )}
        </div>
      </header>

      {/* Frameless Form Column sitting directly on #F6F4EE cream */}
      <div
        className={`relative z-0 flex w-full flex-1 flex-col items-center px-6 pb-8 pt-4 sm:px-10 sm:pb-10 sm:pt-5 lg:fixed lg:inset-y-0 lg:min-h-0 lg:w-[50%] lg:flex-none lg:justify-center lg:overflow-y-auto lg:px-14 lg:py-12 ${
          isRegister ? 'lg:left-0' : 'lg:right-0'
        }`}
      >
        <main
          className={`w-full min-w-0 max-w-[400px] lg:my-auto ${
            mobileTransitioning ? 'opacity-0' : 'opacity-100'
          }`}
          style={
            isDesktop
              ? {
                  transform: `translate3d(${formMotion.x}px, 0, 0)`,
                  opacity: formMotion.opacity,
                  transition:
                    formMotion.durationMs > 0
                      ? `transform ${formMotion.durationMs}ms cubic-bezier(0.22, 1, 0.36, 1), opacity ${formMotion.durationMs}ms cubic-bezier(0.22, 1, 0.36, 1)`
                      : 'none',
                }
              : { transition: 'opacity 200ms ease-out' }
          }
        >
          {children}

          {/* Clean left-aligned legal footer sitting directly on cream */}
          <footer className="mt-6 flex flex-wrap items-center gap-4 text-[13px] font-medium text-[#646660] sm:mt-7">
            <a
              href={`${MARKETING_URL}/legal/privacy`}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#DEDBD0] underline-offset-4 transition-colors hover:text-[#064652] hover:decoration-[#064652]"
            >
              Privacy
            </a>
            <a
              href={`${MARKETING_URL}/legal/terms`}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#DEDBD0] underline-offset-4 transition-colors hover:text-[#064652] hover:decoration-[#064652]"
            >
              Terms
            </a>
            <a
              href={`${MARKETING_URL}/contact`}
              target="_blank"
              rel="noreferrer"
              className="underline decoration-[#DEDBD0] underline-offset-4 transition-colors hover:text-[#064652] hover:decoration-[#064652]"
            >
              Support
            </a>
          </footer>
        </main>
      </div>

      {/* Single Pure Solid Fluid Sheet on /login <-> /register (#064652 from theme-kit) */}
      {sweepActive && (
        <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-30 hidden lg:block">
          <svg
            ref={sweepSvgRef}
            className="absolute inset-0 h-full w-full"
            preserveAspectRatio="none"
          >
            <defs>
              <clipPath id={`bb-sweep-clip-${sweepClipId}`}>
                <path ref={sweepClipPathRef} />
              </clipPath>
            </defs>
            <path ref={sweepMainPathRef} fill={SEA_PANEL} />
          </svg>
          <div
            className="absolute inset-0"
            style={{
              clipPath: `url(#bb-sweep-clip-${sweepClipId})`,
              WebkitClipPath: `url(#bb-sweep-clip-${sweepClipId})`,
            }}
          >
            <canvas ref={sweepCanvasRef} className="h-full w-full" />
          </div>
        </div>
      )}

      {/* Desktop 3D Interactive Bubu — outside any transform so drag coordinates stay exact */}
      {isDesktop && (
        <div
          className="fixed z-40 hidden lg:block"
          style={{
            left: `${bubuRect.left}px`,
            top: `${bubuRect.top}px`,
            width: `${bubuRect.size}px`,
            height: `${bubuRect.size}px`,
            transition: sweepActive
              ? `left ${SWEEP_TOTAL_MS - 120}ms cubic-bezier(0.38, 0.05, 0.22, 1)`
              : 'none',
          }}
        >
          <BubuMascot3D interactive showSpeechBubble={false} showShadow className="h-full w-full" />
        </div>
      )}
    </div>
  );
}
