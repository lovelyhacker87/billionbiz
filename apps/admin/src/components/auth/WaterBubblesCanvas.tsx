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
}

/**
 * Calm, minimal deep-water bubble canvas matching the BillionBiz editorial aesthetic.
 * - Shows only a small curated set (~9) of soft translucent circles & thin rings.
 * - Bubbles softly fade IN anywhere inside the panel, drift gently upward while slowly
 *   growing larger, and smoothly fade OUT before reappearing elsewhere.
 * - Hovering / moving the cursor gently parts nearby bubbles and spawns a few delicate
 *   micro-bubbles; clicking triggers a soft expanding water ripple.
 * - Respects `prefers-reduced-motion: reduce`.
 */
export function WaterBubblesCanvas({ className = '' }: WaterBubblesCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    let width = 1;
    let height = 1;
    let dpr = 1;

    const makeAmbientBubble = (randomStartAge = false): Bubble => {
      const roll = Math.random();
      const baseR =
        roll < 0.28
          ? 16 + Math.random() * 14
          : roll < 0.65
            ? 9 + Math.random() * 8
            : 4 + Math.random() * 4;
      const maxLife = 6.5 + Math.random() * 5.5;
      return {
        x: width * (0.08 + Math.random() * 0.84),
        y: height * (0.18 + Math.random() * 0.72),
        baseR,
        vy: 10 + Math.random() * 14,
        swayAmp: 5 + Math.random() * 10,
        swayFreq: 0.35 + Math.random() * 0.45,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: Math.random() < 0.45 ? 0.14 + Math.random() * 0.12 : 0.1 + Math.random() * 0.08,
        hollow: Math.random() < 0.36,
        vxPush: 0,
        vyPush: 0,
        life: randomStartAge ? Math.random() * maxLife : 0,
        maxLife,
        growthFactor: 0.28 + Math.random() * 0.22,
        isTrail: false,
      };
    };

    const bubbles: Bubble[] = [];
    const ripples: Ripple[] = [];
    const pointer = { x: -9999, y: -9999, vx: 0, vy: 0, active: false, lastSpawnAt: 0 };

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
    // Small, calm curated count matching reference screenshot aesthetic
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
        ctx.strokeStyle = 'rgba(178, 224, 226, 0.85)';
        ctx.lineWidth = Math.max(1, Math.min(1.6, radius * 0.065));
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(98, 174, 180, 0.72)';
        ctx.fill();
      }
      ctx.restore();
    };

    const spawnTrailBubble = (x: number, y: number, speed: number) => {
      const trailCount = bubbles.reduce((acc, b) => acc + (b.isTrail ? 1 : 0), 0);
      if (trailCount >= 10) return;
      const baseR = 3.2 + Math.random() * 5.4;
      bubbles.push({
        x: x + (Math.random() - 0.5) * 16,
        y: y + (Math.random() - 0.5) * 14,
        baseR,
        vy: 18 + Math.random() * 22,
        swayAmp: 4 + Math.random() * 7,
        swayFreq: 0.75 + Math.random() * 0.7,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: Math.min(0.28, 0.14 + speed * 0.0025),
        hollow: Math.random() < 0.5,
        vxPush: (Math.random() - 0.5) * 18,
        vyPush: -8 - Math.random() * 12,
        life: 0,
        maxLife: 1.6 + Math.random() * 1.1,
        growthFactor: 0.45,
        isTrail: true,
      });
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      const inside =
        e.clientX >= rect.left - 16 &&
        e.clientX <= rect.right + 16 &&
        e.clientY >= rect.top &&
        e.clientY <= rect.bottom;
      if (!inside) {
        pointer.active = false;
        return;
      }
      const nx = e.clientX - rect.left;
      const ny = e.clientY - rect.top;
      if (pointer.active) {
        pointer.vx = nx - pointer.x;
        pointer.vy = ny - pointer.y;
      } else {
        pointer.vx = 0;
        pointer.vy = 0;
      }
      pointer.x = nx;
      pointer.y = ny;
      pointer.active = true;

      if (!reducedMotion) {
        const now = performance.now();
        const speed = Math.hypot(pointer.vx, pointer.vy);
        if (speed > 4 && now - pointer.lastSpawnAt > 140) {
          pointer.lastSpawnAt = now;
          spawnTrailBubble(nx, ny, speed);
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
      if (ripples.length < 4) {
        ripples.push({ x, y, r: 10, maxR: 78 + Math.random() * 24, alpha: 0.28 });
      }
      spawnTrailBubble(x, y, 22);
      spawnTrailBubble(x + 12, y - 6, 18);
    };

    const onPointerLeave = () => {
      pointer.active = false;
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

    const renderStatic = () => {
      ctx.clearRect(0, 0, width, height);
      for (const b of bubbles) {
        if (!b.isTrail) {
          drawBubble(b, b.baseR, b.alpha * 0.85);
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

        ctx.clearRect(0, 0, width, height);

        // 1. Soft expanding water ripple on click/tap
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i]!;
          rp.r += dt * 95;
          rp.alpha -= dt * 0.34;
          if (rp.alpha <= 0 || rp.r >= rp.maxR) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(182, 228, 230, ${rp.alpha.toFixed(3)})`;
          ctx.lineWidth = 1.2;
          ctx.stroke();
          ctx.restore();
        }

        // 2. Ambient bubbles fade in anywhere, drift softly upward growing slightly, and fade out
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i]!;
          b.life += dt;
          const t = b.life / b.maxLife;

          if (t >= 1) {
            if (b.isTrail) {
              bubbles.splice(i, 1);
            } else {
              bubbles[i] = makeAmbientBubble(false);
            }
            continue;
          }

          // Gentle liquid parting when cursor moves near a bubble
          if (pointer.active) {
            const dx = b.x - pointer.x;
            const dy = b.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            const influenceR = 110 + b.baseR;
            if (dist > 0.5 && dist < influenceR) {
              const force = (1 - dist / influenceR) * 115 * dt;
              b.vxPush += (dx / dist) * force + pointer.vx * 0.03;
              b.vyPush += (dy / dist) * force + pointer.vy * 0.03;
            }
          }

          const damp = Math.exp(-3.4 * dt);
          b.vxPush *= damp;
          b.vyPush *= damp;

          // Gently rise upward while swaying smoothly
          b.y -= b.vy * dt;
          b.y += b.vyPush * dt;
          b.x += (Math.sin(elapsed * b.swayFreq + b.swayPhase) * b.swayAmp + b.vxPush) * dt;

          // Smooth bell-shaped fade in -> hold -> fade out, growing slightly as it rises!
          const fadeIn = Math.min(1, t / 0.22);
          const fadeOut = Math.min(1, (1 - t) / 0.34);
          const smoothFade =
            fadeIn * fadeIn * (3 - 2 * fadeIn) * (fadeOut * fadeOut * (3 - 2 * fadeOut));
          const radius = b.baseR * (1 + t * b.growthFactor);

          drawBubble(b, radius, b.alpha * smoothFade);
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
