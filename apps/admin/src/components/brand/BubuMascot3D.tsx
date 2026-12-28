import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { useBubuController } from './BubuContext';
import { BUBU_POSTER_PNG, BUBU_POSTER_WEBP } from './bubuConstants';
import type { BubuApi } from './bubuEngine';

const BubuScene = lazy(() => import('./BubuScene'));

interface BubuMascot3DProps {
  /** Enable interactive pointer/drag 3D model (falls back to 24 KB poster when disabled or unavailable) */
  interactive?: boolean;
  /** Load and animate the live 3D WebGL model even when drag interaction is disabled (e.g. mobile header) */
  enable3D?: boolean;
  /** Show the dynamic floating speech bubble above Bubu (driven by BubuProvider) */
  showSpeechBubble?: boolean;
  /** Render a subtle studio contact shadow anchored to Bubu's sneaker soles */
  showShadow?: boolean;
  /** Paint the static WebP poster before the live 3D model is ready */
  showPoster?: boolean;
  /** Compact variant for mobile header */
  compact?: boolean;
  className?: string;
  alt?: string;
}

type DragPhase = 'resting' | 'dragging' | 'landing' | 'running-back';

const DRAG_THRESHOLD_PX = 7;
const HOLD_DRAG_MS = 220;
const HOLD_DRAG_MOVE_PX = 3;

/**
 * Progressive BillionBiz Bubu mascot component (v16):
 * 1. Paints the transparent `/models/bubu-poster.webp` immediately at 0ms.
 * 2. Streams Three.js + `/models/bubu-opt.glb` (1.13 MB, 25 clips, 40 meshes) asynchronously.
 * 3. Smoothly cross-fades to the live interactive 3D mascot with zero layout shift.
 * 4. Supports click-and-hold viewport drag-and-drop with cute landing + run-back home animation.
 */
export function BubuMascot3D({
  interactive = true,
  enable3D,
  showSpeechBubble = false,
  showShadow = false,
  showPoster = true,
  compact = false,
  className = '',
  alt = 'BillionBiz mascot Bubu',
}: BubuMascot3DProps) {
  const shouldLoad3D = enable3D ?? interactive;
  const controller = useBubuController();
  const [allow3D, setAllow3D] = useState(false);
  const [ready3D, setReady3D] = useState(false);
  const [failed3D, setFailed3D] = useState(false);
  const [dragPhase, setDragPhase] = useState<DragPhase>('resting');

  const placeholderRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const apiRef = useRef<BubuApi | null>(null);
  const phaseRef = useRef<DragPhase>('resting');
  const activePointerIdRef = useRef<number | null>(null);
  const pendingDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startAt: number;
    grabOffsetX: number;
    grabOffsetY: number;
    homeLeft: number;
    homeTop: number;
    width: number;
    height: number;
  } | null>(null);
  const posRef = useRef({
    curX: 0,
    curY: 0,
    targetX: 0,
    targetY: 0,
    prevX: 0,
    width: 0,
    height: 0,
    homeLeft: 0,
    homeTop: 0,
  });
  const dragRafRef = useRef(0);
  const runRafRef = useRef(0);
  const landFallbackTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const setPhase = useCallback((next: DragPhase) => {
    phaseRef.current = next;
    setDragPhase(next);
  }, []);

  useEffect(() => {
    if (!shouldLoad3D || typeof window === 'undefined') return;
    setAllow3D(true);
  }, [shouldLoad3D]);

  const applyStageFixedPos = useCallback(
    (left: number, top: number, width: number, height: number) => {
      const el = stageRef.current;
      if (!el) return;
      el.style.position = 'fixed';
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
      el.style.width = `${width}px`;
      el.style.height = `${height}px`;
      el.style.zIndex = '9999';
      el.style.margin = '0';
      el.style.willChange = 'transform';
      el.style.transform = 'translate3d(0px, 0px, 0px)';
    },
    [],
  );

  const clearStageFixedPos = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    el.style.position = '';
    el.style.left = '';
    el.style.top = '';
    el.style.width = '';
    el.style.height = '';
    el.style.zIndex = '';
    el.style.margin = '';
    el.style.willChange = '';
    el.style.transform = '';
  }, []);

  const clampToViewport = useCallback((x: number, y: number, w: number, h: number) => {
    // Tight visual silhouette bounds so Bubu's body & shoes stay cleanly inside the browser window
    const padL = w * 0.14;
    const padR = w * 0.14;
    const padT = h * 0.08;
    const padB = h * 0.14;
    const minX = -padL;
    const maxX = Math.max(minX, window.innerWidth - w + padR);
    const minY = -padT;
    const maxY = Math.max(minY, window.innerHeight - h + padB);
    return {
      x: Math.min(maxX, Math.max(minX, x)),
      y: Math.min(maxY, Math.max(minY, y)),
    };
  }, []);

  const stopLoops = useCallback(() => {
    cancelAnimationFrame(dragRafRef.current);
    cancelAnimationFrame(runRafRef.current);
    dragRafRef.current = 0;
    runRafRef.current = 0;
    clearTimeout(landFallbackTimerRef.current);
  }, []);

  const startRunBackSequence = useCallback(() => {
    const api = apiRef.current;
    const el = stageRef.current;
    const placeholder = placeholderRef.current;
    if (!api || !el || !placeholder) {
      clearStageFixedPos();
      setPhase('resting');
      api?.finishRunHome();
      return;
    }

    const startX = posRef.current.curX;
    const startY = posRef.current.curY;
    const homeNow = placeholder.getBoundingClientRect();
    const dist = Math.hypot(homeNow.left - startX, homeNow.top - startY);

    if (dist < 4) {
      clearStageFixedPos();
      setPhase('resting');
      api.finishRunHome();
      return;
    }

    const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    const tinyNudge = dist < 55;
    const isShortJog = !tinyNudge && dist < 210;

    // Ground-matched trapezoid velocity profile: brief 12% ramp-in, steady 70% cruise, gentle 18% brake.
    // Eliminates cubic ease-in-out "running in place then darting fast".
    const A = 0.12;
    const D = 0.18;
    const AREA = 1 - 0.5 * (A + D); // exact integral of normalized trapezoid speed
    const evalTrapezoid = (p: number): { progress: number; normVel: number } => {
      if (p <= 0) return { progress: 0, normVel: 0 };
      if (p >= 1) return { progress: 1, normVel: 0 };
      if (p < A) {
        const v = p / A;
        return { progress: (0.5 * p * v) / AREA, normVel: v };
      }
      if (p < 1 - D) {
        return { progress: (0.5 * A + (p - A)) / AREA, normVel: 1 };
      }
      const rem = 1 - p;
      const v = rem / D;
      return { progress: 1 - (0.5 * rem * v) / AREA, normVel: v };
    };

    // Distance-aware pace & gait with a true 2-beat sequence:
    //   Beat 1: Turn Bubu's body FIRST in place to face the exact home position direction.
    //   Beat 2: Run straight toward home with ground-matched stride speed.
    //   Beat 3: Smoothly turn back forward (0°) while slowing into home.
    const initialDx = homeNow.left - startX;
    const initialDy = homeNow.top - startY;
    const turnBiasDx = Math.abs(initialDx) < 2 ? 0.5 : initialDx;
    const travelYaw = Math.atan2(turnBiasDx, initialDy); // exact 360° ground heading!
    const absYaw = Math.abs(travelYaw);
    const turnDurationMs =
      reducedMotion || tinyNudge ? 0 : Math.min(360, Math.max(150, (absYaw / Math.PI) * 340));
    const cruisePxPerSec = isShortJog ? 175 : 260;
    const peakRunScale = isShortJog
      ? Math.min(0.88, Math.max(0.68, dist / 210))
      : Math.min(1.16, Math.max(0.92, dist / 380));

    const runDurationMs = reducedMotion
      ? 320
      : tinyNudge
        ? Math.max(260, (dist / 130) * 1000)
        : Math.min(2800, Math.max(520, (dist / AREA / cruisePxPerSec) * 1000));

    setPhase('running-back');
    let runStarted = false;
    if (!reducedMotion && !tinyNudge) {
      // Beat 1: Turn in place FIRST before moving horizontally/vertically!
      api.setRunYaw(travelYaw);
      if (turnDurationMs < 60) {
        api.startRunBack(peakRunScale * 0.45);
        runStarted = true;
      }
    }

    const startTime = performance.now();

    const step = (now: number) => {
      const elapsed = now - startTime;
      // Dynamically track placeholder rect so window resizes never cause Bubu to miss home
      const targetRect = placeholder.getBoundingClientRect();
      const dx = targetRect.left - startX;
      const dy = targetRect.top - startY;

      // Beat 1: pivot in place to face home (zero sideways sliding while turning!)
      if (elapsed < turnDurationMs) {
        const curDx = Math.abs(dx) < 2 ? 0.5 : dx;
        api.setRunYaw(Math.atan2(curDx, dy));
        // Kick off run pose slightly before turn completes for a fluid anticipation frame
        if (!runStarted && elapsed >= Math.max(0, turnDurationMs - 80)) {
          api.startRunBack(peakRunScale * 0.45);
          runStarted = true;
        }
        el.style.left = `${startX}px`;
        el.style.top = `${startY}px`;
        el.style.width = `${targetRect.width}px`;
        el.style.height = `${targetRect.height}px`;
        runRafRef.current = requestAnimationFrame(step);
        return;
      }

      if (!reducedMotion && !tinyNudge && !runStarted) {
        api.startRunBack(peakRunScale * 0.45);
        runStarted = true;
      }

      // Beat 2 & 3: Run straight home with trapezoid speed, then smoothly pivot forward (0°)
      const p = Math.min(1, (elapsed - turnDurationMs) / runDurationMs);
      const { progress, normVel } =
        reducedMotion || tinyNudge
          ? { progress: 1 - (1 - p) ** 2, normVel: 1 - p }
          : evalTrapezoid(p);

      const nx = startX + dx * progress;
      const ny = startY + dy * progress;

      el.style.left = `${nx}px`;
      el.style.top = `${ny}px`;
      el.style.width = `${targetRect.width}px`;
      el.style.height = `${targetRect.height}px`;
      posRef.current.curX = nx;
      posRef.current.curY = ny;

      if (!reducedMotion && !tinyNudge) {
        api.setRunTimeScale(peakRunScale * (0.35 + 0.65 * normVel));
        if (p < 1 - D) {
          const curDx = Math.abs(dx) < 2 ? 0.5 : dx;
          api.setRunYaw(Math.atan2(curDx, dy));
        } else {
          api.setRunYaw(0);
        }
      }

      if (p < 1) {
        runRafRef.current = requestAnimationFrame(step);
      } else {
        runRafRef.current = 0;
        clearStageFixedPos();
        setPhase('resting');
        api.finishRunHome();
      }
    };

    runRafRef.current = requestAnimationFrame(step);
  }, [clearStageFixedPos, setPhase]);

  const handleLandFinished = useCallback(() => {
    clearTimeout(landFallbackTimerRef.current);
    if (phaseRef.current !== 'landing') return;
    startRunBackSequence();
  }, [startRunBackSequence]);

  const beginActualDrag = useCallback(() => {
    const p = pendingDragRef.current;
    const api = apiRef.current;
    if (!p || !api) return;

    stopLoops();
    posRef.current = {
      curX: p.homeLeft,
      curY: p.homeTop,
      targetX: p.homeLeft,
      targetY: p.homeTop,
      prevX: p.homeLeft,
      width: p.width,
      height: p.height,
      homeLeft: p.homeLeft,
      homeTop: p.homeTop,
    };

    applyStageFixedPos(p.homeLeft, p.homeTop, p.width, p.height);
    setPhase('dragging');
    api.startDrag();

    const tick = () => {
      if (phaseRef.current !== 'dragging') return;
      const st = posRef.current;
      st.prevX = st.curX;
      st.curX += (st.targetX - st.curX) * 0.34;
      st.curY += (st.targetY - st.curY) * 0.34;

      const el = stageRef.current;
      if (el) {
        el.style.left = `${st.curX}px`;
        el.style.top = `${st.curY}px`;
      }
      // Subtle velocity-based inertia tilt while carried left/right
      const vx = st.curX - st.prevX;
      api.setDragTilt(Math.max(-0.22, Math.min(0.22, -vx * 0.012)));

      dragRafRef.current = requestAnimationFrame(tick);
    };
    dragRafRef.current = requestAnimationFrame(tick);
  }, [applyStageFixedPos, setPhase, stopLoops]);

  useEffect(() => {
    if (!interactive || !ready3D) return;
    const stage = stageRef.current;
    if (!stage) return;

    const canStartDragMode = () => {
      const m = apiRef.current?.getMode();
      return (
        phaseRef.current === 'resting' &&
        m !== 'covering' &&
        m !== 'covered' &&
        m !== 'peeking' &&
        m !== 'uncovering' &&
        m !== 'thinking' &&
        m !== 'error' &&
        m !== 'error-enter' &&
        m !== 'error-loop'
      );
    };

    const onPointerDown = (e: PointerEvent) => {
      if (phaseRef.current !== 'resting') return;
      if (activePointerIdRef.current !== null) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const api = apiRef.current;
      const placeholder = placeholderRef.current;
      if (!api || !placeholder) return;
      const mode = api.getMode();
      if (mode === 'running-back' || mode === 'landing' || mode === 'dragging') return;
      if (!api.hitTestClient(e.clientX, e.clientY)) return;

      activePointerIdRef.current = e.pointerId;
      const rect = placeholder.getBoundingClientRect();
      pendingDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startAt: performance.now(),
        grabOffsetX: e.clientX - rect.left,
        grabOffsetY: e.clientY - rect.top,
        homeLeft: rect.left,
        homeTop: rect.top,
        width: rect.width,
        height: rect.height,
      };
    };

    const onWindowPointerMove = (e: PointerEvent) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      const p = pendingDragRef.current;
      if (!p) return;

      if (phaseRef.current === 'resting') {
        const dist = Math.hypot(e.clientX - p.startX, e.clientY - p.startY);
        const heldMs = performance.now() - p.startAt;
        const shouldDrag =
          dist >= DRAG_THRESHOLD_PX || (heldMs >= HOLD_DRAG_MS && dist >= HOLD_DRAG_MOVE_PX);
        if (shouldDrag && canStartDragMode()) {
          e.preventDefault();
          window.getSelection?.()?.removeAllRanges();
          beginActualDrag();
        }
      }

      if (phaseRef.current === 'dragging') {
        e.preventDefault();
        const rawX = e.clientX - p.grabOffsetX;
        const rawY = e.clientY - p.grabOffsetY;
        const clamped = clampToViewport(rawX, rawY, p.width, p.height);
        posRef.current.targetX = clamped.x;
        posRef.current.targetY = clamped.y;
      }
    };

    const finishPointer = (e: PointerEvent) => {
      if (activePointerIdRef.current !== e.pointerId) return;
      const wasDragging = phaseRef.current === 'dragging';
      activePointerIdRef.current = null;
      pendingDragRef.current = null;

      if (!wasDragging) {
        if (phaseRef.current !== 'resting') return;
        // Normal quick click — preserve existing jump/happy/spin/dance cycle!
        apiRef.current?.triggerClickReaction();
        return;
      }

      // End drag -> play cute landing -> run back home!
      cancelAnimationFrame(dragRafRef.current);
      dragRafRef.current = 0;

      const reducedMotion = Boolean(
        window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
      );
      if (reducedMotion) {
        startRunBackSequence();
        return;
      }

      setPhase('landing');
      apiRef.current?.playLand();
      // Safety fallback in case a 'finished' event is skipped
      clearTimeout(landFallbackTimerRef.current);
      landFallbackTimerRef.current = setTimeout(() => {
        if (phaseRef.current === 'landing') startRunBackSequence();
      }, 1100);
    };

    stage.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onWindowPointerMove, { passive: false });
    window.addEventListener('pointerup', finishPointer);
    window.addEventListener('pointercancel', finishPointer);

    return () => {
      stage.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onWindowPointerMove);
      window.removeEventListener('pointerup', finishPointer);
      window.removeEventListener('pointercancel', finishPointer);
    };
  }, [interactive, ready3D, beginActualDrag, clampToViewport, setPhase, startRunBackSequence]);

  useEffect(() => {
    return () => {
      stopLoops();
    };
  }, [stopLoops]);

  const show3D = allow3D && !failed3D;
  const speech = controller?.speech;
  const isSideSwitching = Boolean(controller?.isRunningSideSwitch);
  const isQuietPose = dragPhase !== 'resting' || isSideSwitching;

  return (
    <div ref={placeholderRef} className={`relative aspect-square select-none ${className}`}>
      {/* Inner visual stage — stays in place when resting, floats fixed during drag/land/run-back */}
      <div
        ref={stageRef}
        className={`relative h-full w-full overflow-visible ${
          dragPhase === 'dragging'
            ? 'cursor-grabbing select-none'
            : dragPhase === 'landing' || dragPhase === 'running-back'
              ? 'pointer-events-none select-none'
              : ''
        }`}
        style={{ touchAction: interactive ? 'none' : undefined }}
      >
        {/* Dynamic Floating Speech Bubble rides directly above Bubu's head (hidden while dragging, landing, or running) */}
        {showSpeechBubble && speech && !isQuietPose && (
          <div
            aria-live="polite"
            className={`pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 ${
              compact
                ? 'bottom-[82%] w-max max-w-[min(230px,calc(100vw-2rem))]'
                : 'bottom-[82%] w-max max-w-[min(290px,calc(100vw-2rem))]'
            }`}
          >
            <div
              key={speech.key}
              className={`relative rounded-2xl border border-white/80 bg-white text-center font-semibold leading-snug text-[#01414B] shadow-[0_12px_30px_rgba(0,22,26,0.22)] transition-all duration-250 ease-out ${
                compact ? 'px-3 py-1.5 text-[12px]' : 'px-4 py-2 text-[13.5px]'
              } ${
                speech.visible && speech.text
                  ? 'translate-y-0 scale-100 opacity-100'
                  : 'translate-y-1.5 scale-95 opacity-0'
              }`}
            >
              {speech.text || ' '}
              <span
                aria-hidden="true"
                className="absolute -bottom-[6px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] border-b border-r border-white/80 bg-white"
              />
            </div>
          </div>
        )}

        <div className="relative h-full w-full overflow-visible">
          {/* Soft studio radial elliptical contact shadow anchored to sneaker soles (hidden while dragging, landing, or running) */}
          {showShadow && (
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute left-1/2 z-0 h-[5.2%] w-[44%] -translate-x-1/2 rounded-[100%] transition-opacity duration-300 ${
                isQuietPose || (!showPoster && !ready3D) ? 'opacity-0' : 'opacity-100'
              }`}
              style={{
                top: '79.8%',
                background:
                  'radial-gradient(ellipse at center, rgba(0, 20, 24, 0.56) 0%, rgba(0, 20, 24, 0.28) 42%, rgba(0, 20, 24, 0.0) 72%)',
              }}
            />
          )}

          {/* Instant-load transparent frame-0 WebP poster (only when enabled) */}
          {showPoster && (
            <picture
              className={`pointer-events-none relative z-10 block h-full w-full transition-opacity duration-500 ease-out ${
                ready3D && show3D ? 'opacity-0' : 'opacity-100'
              }`}
            >
              <source srcSet={BUBU_POSTER_WEBP} type="image/webp" />
              <img
                src={BUBU_POSTER_PNG}
                alt={alt}
                width={768}
                height={768}
                decoding="async"
                fetchPriority="high"
                draggable={false}
                className="h-full w-full -translate-y-[1.1%] object-contain"
              />
            </picture>
          )}

          {/* Lazy-loaded WebGL 3D scene cross-fading in seamlessly */}
          {show3D && (
            <Suspense fallback={null}>
              <BubuScene
                className={`absolute inset-0 z-10 h-full w-full transition-opacity duration-500 ease-out ${
                  ready3D ? 'opacity-100' : 'opacity-0'
                }`}
                sleepyTimeoutMs={compact ? 0 : 20000}
                disableTabReturnGreeting={compact}
                disableClickReaction={compact || !interactive}
                externalPointerControl
                onStateChange={controller?.handleStateChange}
                onHoverChange={controller?.handleHoverChange}
                onClickBubu={controller?.handleClickBubu}
                onTabReturn={controller?.handleTabReturn}
                onLandFinished={handleLandFinished}
                onReady={(api) => {
                  apiRef.current = api;
                  controller?.registerApi(api);
                  setReady3D(true);
                }}
                onDispose={() => {
                  apiRef.current = null;
                  controller?.registerApi(null);
                }}
                onFallback={() => {
                  apiRef.current = null;
                  controller?.registerApi(null);
                  setFailed3D(true);
                }}
              />
            </Suspense>
          )}
        </div>
      </div>
    </div>
  );
}
