import { useEffect, useRef } from 'react';

interface Bubble {
  x: number;
  y: number;
  baseR: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  swayPhase: number;
  alpha: number;
  hollow: boolean;
  vxPush: number;
  vyPush: number;
  driftFactor: number;
  life: number;
  maxLife: number;
  growthFactor: number;
  isTrail: boolean;
}

interface Ripple {
  x: number;
  y: number;
  r: number;
  maxR: number;
  alpha: number;
}

interface WaterBubblesCanvasProps {
  className?: string;
  /** Y coordinate (px from canvas top) above which bubbles must be completely invisible. */
  fadeTopPx?: number;
  /** Soft fade-out distance (px) below `fadeTopPx` where bubbles smoothly dissolve to 0. */
  fadeBandPx?: number;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Calm deep-water bubble canvas matching the BillionBiz editorial aesthetic.
 * - Responds globally to mouse movement across the entire viewport: cursor velocity
 *   creates a silky underwater current that gently drifts and tilts every bubble,
 *   plus soft local parting when the cursor sweeps nearby.
 * - Spawns ambient bubbles strictly in the lower water zone below `fadeTopPx` and
 *   smoothly fades out before reaching the logo, heading, or subtitle text.
 * - Respects `prefers-reduced-motion: reduce`.
 */
export function WaterBubblesCanvas({
  className = '',
  fadeTopPx = 0,
  fadeBandPx = 110,
}: WaterBubblesCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const fadeRef = useRef({ top: fadeTopPx, band: fadeBandPx });
  fadeRef.current = { top: fadeTopPx, band: fadeBandPx };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    let width = 1;
    let height = 1;
    let dpr = 1;

    const getSpawnZone = () => {
      const { top, band } = fadeRef.current;
      const safeMinY = top > 0 ? Math.min(height * 0.88, top + band * 0.45) : height * 0.5;
      const maxY = height * 0.96;
      return { minY: Math.min(safeMinY, maxY - 24), maxY };
    };

    const makeAmbientBubble = (randomStartAge = false): Bubble => {
      const { minY, maxY } = getSpawnZone();
      const roll = Math.random();
      const baseR =
        roll < 0.28
          ? 16 + Math.random() * 14
          : roll < 0.64
            ? 8.5 + Math.random() * 7.5
            : 4 + Math.random() * 4;
      const maxLife = 6.8 + Math.random() * 5.2;
      const span = Math.max(28, maxY - minY);
      const startY = randomStartAge
        ? minY + Math.random() * span
        : minY + span * (0.45 + Math.random() * 0.52);

      return {
        x: width * (0.06 + Math.random() * 0.88),
        y: startY,
        baseR,
        vy: 11 + Math.random() * 14,
        swayAmp: 5 + Math.random() * 9,
        swayFreq: 0.36 + Math.random() * 0.42,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: Math.random() < 0.45 ? 0.16 + Math.random() * 0.12 : 0.11 + Math.random() * 0.08,
        hollow: Math.random() < 0.42,
        vxPush: 0,
        vyPush: 0,
        driftFactor: 0.45 + Math.random() * 0.95,
        life: randomStartAge ? Math.random() * maxLife : 0,
        maxLife,
        growthFactor: 0.26 + Math.random() * 0.22,
        isTrail: false,
      };
    };

    const bubbles: Bubble[] = [];
    const ripples: Ripple[] = [];

    // Global viewport pointer state drives the fluid current everywhere on the screen
    const pointer = {
      x: -9999,
      y: -9999,
      clientX: -9999,
      clientY: -9999,
      nx: 0.5,
      ny: 0.5,
      vx: 0,
      vy: 0,
      flowX: 0,
      flowY: 0,
      active: false,
      inside: false,
      lastSpawnAt: 0,
    };

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, rect.width);
      height = Math.max(1, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    for (let i = 0; i < 9; i++) {
      bubbles.push(makeAmbientBubble(true));
    }

    const drawBubble = (b: Bubble, radius: number, opacity: number) => {
      if (opacity <= 0.004 || radius <= 0.4) return;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.beginPath();
      ctx.arc(b.x, b.y, radius, 0, Math.PI * 2);

      if (b.hollow) {
        const grad = ctx.createRadialGradient(
          b.x - radius * 0.28,
          b.y - radius * 0.28,
          radius * 0.05,
          b.x,
          b.y,
          radius,
        );
        grad.addColorStop(0, 'rgba(185, 207, 210, 0.04)');
        grad.addColorStop(0.75, 'rgba(47, 125, 138, 0.08)');
        grad.addColorStop(1, 'rgba(185, 207, 210, 0.16)');
        ctx.fillStyle = grad;
        ctx.fill();

        ctx.strokeStyle = 'rgba(185, 207, 210, 0.78)';
        ctx.lineWidth = Math.max(0.9, Math.min(1.4, radius * 0.058));
        ctx.stroke();

        if (radius >= 9) {
          ctx.beginPath();
          ctx.arc(b.x, b.y, radius * 0.7, Math.PI * 1.12, Math.PI * 1.48);
          ctx.strokeStyle = 'rgba(228, 237, 238, 0.56)';
          ctx.lineWidth = Math.max(0.85, Math.min(1.4, radius * 0.065));
          ctx.lineCap = 'round';
          ctx.stroke();
        }
      } else {
        // Brand sea bubbles from billionbiz-theme-kit (`#2F7D8A` light / `#04333C` deep)
        const grad = ctx.createRadialGradient(
          b.x - radius * 0.22,
          b.y - radius * 0.22,
          radius * 0.08,
          b.x,
          b.y,
          radius,
        );
        grad.addColorStop(0, 'rgba(47, 125, 138, 0.78)');
        grad.addColorStop(0.74, 'rgba(47, 125, 138, 0.48)');
        grad.addColorStop(1, 'rgba(4, 51, 60, 0.34)');
        ctx.fillStyle = grad;
        ctx.fill();
      }
      ctx.restore();
    };

    const spawnTrailBubble = (x: number, y: number, speed: number) => {
      const { top, band } = fadeRef.current;
      if (top > 0 && y < top + Math.max(14, band * 0.18)) return;
      const trailCount = bubbles.reduce((acc, b) => acc + (b.isTrail ? 1 : 0), 0);
      if (trailCount >= 10) return;
      const baseR = 3 + Math.random() * 5.2;
      bubbles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 14,
        baseR,
        vy: 18 + Math.random() * 20,
        swayAmp: 4 + Math.random() * 7,
        swayFreq: 0.72 + Math.random() * 0.65,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: Math.min(0.28, 0.13 + speed * 0.0024),
        hollow: Math.random() < 0.52,
        vxPush: pointer.vx * 0.55 + (Math.random() - 0.5) * 14,
        vyPush: pointer.vy * 0.4 - 6 - Math.random() * 10,
        driftFactor: 0.8 + Math.random() * 0.6,
        life: 0,
        maxLife: 1.65 + Math.random() * 1.15,
        growthFactor: 0.38,
        isTrail: true,
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      const vw = Math.max(1, window.innerWidth);
      const vh = Math.max(1, window.innerHeight);

      if (pointer.active) {
        pointer.vx = Math.max(-90, Math.min(90, e.clientX - pointer.clientX));
        pointer.vy = Math.max(-90, Math.min(90, e.clientY - pointer.clientY));
      } else {
        pointer.vx = 0;
        pointer.vy = 0;
      }

      pointer.clientX = e.clientX;
      pointer.clientY = e.clientY;
      pointer.nx = e.clientX / vw;
      pointer.ny = e.clientY / vh;
      pointer.active = true;

      // Feed calm, subtle underwater current from ANY mouse movement on the screen
      pointer.flowX = Math.max(-28, Math.min(28, pointer.flowX + pointer.vx * 0.18));
      pointer.flowY = Math.max(-18, Math.min(18, pointer.flowY + pointer.vy * 0.12));

      const rect = canvas.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left - 16 &&
        e.clientX <= rect.right + 16 &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      pointer.inside = inside;
      pointer.x = e.clientX - rect.left;
      pointer.y = e.clientY - rect.top;

      if (!reducedMotion && inside) {
        const now = performance.now();
        const speed = Math.hypot(pointer.vx, pointer.vy);
        if (speed > 4 && now - pointer.lastSpawnAt > 150) {
          pointer.lastSpawnAt = now;
          spawnTrailBubble(pointer.x, pointer.y, speed);
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (reducedMotion) return;
      const rect = canvas.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left &&
        e.clientX <= rect.right &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (!inside) return;
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const { top, band } = fadeRef.current;
      if (top > 0 && y < top + band * 0.25) return;
      if (ripples.length < 4) {
        ripples.push({ x, y, r: 10, maxR: 78 + Math.random() * 24, alpha: 0.24 });
      }
      spawnTrailBubble(x, y, 22);
      spawnTrailBubble(x + 12, y - 6, 18);
    };

    const onPointerLeave = () => {
      pointer.active = false;
      pointer.inside = false;
    };

    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(resize) : null;
    ro?.observe(canvas);
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointerleave', onPointerLeave);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;
    let smoothParallaxX = 0;
    let smoothParallaxY = 0;

    const getVerticalFade = (y: number, radius: number) => {
      const { top, band } = fadeRef.current;
      if (top <= 0) return 1;
      return smoothstep(top, top + band, y - radius * 0.85);
    };

    const renderStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const b of bubbles) {
        if (!b.isTrail) {
          const vMask = getVerticalFade(b.y, b.baseR);
          drawBubble(b, b.baseR, b.alpha * 0.85 * vMask);
        }
      }
    };

    if (reducedMotion) {
      renderStatic();
    } else {
      const tick = (now: number) => {
        rafId = requestAnimationFrame(tick);
        if (document.hidden) {
          lastTime = now;
          return;
        }
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        elapsed += dt;

        // Smooth slow decay for the calm global fluid current
        const flowDamp = Math.exp(-1.5 * dt);
        pointer.flowX *= flowDamp;
        pointer.flowY *= flowDamp;
        pointer.vx *= Math.exp(-6 * dt);
        pointer.vy *= Math.exp(-6 * dt);

        // Subtle, refined depth parallax from global cursor position
        const targetPx = (pointer.nx - 0.5) * 10;
        const targetPy = (pointer.ny - 0.5) * 7;
        smoothParallaxX += (targetPx - smoothParallaxX) * Math.min(1, dt * 2.1);
        smoothParallaxY += (targetPy - smoothParallaxY) * Math.min(1, dt * 2.1);

        ctx.clearRect(0, 0, width, height);

        const { top, band } = fadeRef.current;

        // 1. Soft expanding click ripple (masked strictly below brand copy)
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i]!;
          rp.r += dt * 92;
          rp.alpha -= dt * 0.32;
          if (rp.alpha <= 0 || rp.r >= rp.maxR) {
            ripples.splice(i, 1);
            continue;
          }
          const vMask = top > 0 ? smoothstep(top, top + band, rp.y - rp.r * 0.65) : 1;
          if (vMask <= 0.01) continue;
          ctx.save();
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(185, 207, 210, ${(rp.alpha * vMask).toFixed(3)})`;
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ctx.restore();
        }

        // 2. Ambient & trail bubbles driven by the global fluid current + soft wake
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i]!;
          b.life += dt;
          const t = b.life / b.maxLife;

          // Calm global current nudges every bubble softly as the cursor moves anywhere
          const currentVx = pointer.flowX * 0.42 * b.driftFactor;
          const currentVy = pointer.flowY * 0.26 * b.driftFactor;

          // Gentle local wake when cursor glides near a bubble
          if (pointer.inside) {
            const dx = b.x - pointer.x;
            const dy = b.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            const influenceR = 140 + b.baseR;
            if (dist > 0.5 && dist < influenceR) {
              const strength = (1 - dist / influenceR) ** 1.6;
              b.vxPush += ((dx / dist) * 42 * strength + pointer.vx * 0.1 * strength) * dt;
              b.vyPush += ((dy / dist) * 42 * strength + pointer.vy * 0.1 * strength) * dt;
            }
          }

          const damp = Math.exp(-3.1 * dt);
          b.vxPush *= damp;
          b.vyPush *= damp;

          b.y -= b.vy * dt;
          b.y += (b.vyPush + currentVy) * dt;
          b.x +=
            (Math.sin(elapsed * b.swayFreq + b.swayPhase) * b.swayAmp + b.vxPush + currentVx) * dt;

          // Gently wrap horizontally inside the water tank so global motion never empties it
          if (b.x < -b.baseR) b.x = width + b.baseR;
          if (b.x > width + b.baseR) b.x = -b.baseR;

          const radius = b.baseR * (1 + t * b.growthFactor);
          const aboveTextCutoff = top > 0 && b.y + radius <= top;

          if (t >= 1 || aboveTextCutoff) {
            if (b.isTrail) {
              bubbles.splice(i, 1);
            } else {
              bubbles[i] = makeAmbientBubble(false);
            }
            continue;
          }

          const fadeIn = smoothstep(0, 0.22, t);
          const fadeOut = 1 - smoothstep(0.68, 1, t);
          const renderX = b.x + smoothParallaxX * b.driftFactor * 0.35;
          const renderY = b.y + smoothParallaxY * b.driftFactor * 0.35;
          const vMask = getVerticalFade(renderY, radius);

          const savedX = b.x;
          const savedY = b.y;
          b.x = renderX;
          b.y = renderY;
          drawBubble(b, radius, b.alpha * fadeIn * fadeOut * vMask);
          b.x = savedX;
          b.y = savedY;
        }
      };
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('pointerleave', onPointerLeave);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      tabIndex={-1}
      className={`pointer-events-none h-full w-full ${className}`}
    />
  );
}
