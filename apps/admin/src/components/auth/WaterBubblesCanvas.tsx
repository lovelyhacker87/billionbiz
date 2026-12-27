import { useEffect, useRef } from 'react';

interface Bubble {
  x: number;
  y: number;
  r: number;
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
 * Interactive deep-water bubble canvas rendered inside the BillionBiz auth brand panel.
 * - Ambient translucent spheres & hollow rings rise smoothly bottom -> top and fade out.
 * - Hovering / moving the cursor gently parts nearby bubbles and leaves delicate rising micro-bubbles.
 * - Clicking emits a soft expanding water ripple ring and a burst of tiny bubbles.
 * - Automatically respects `prefers-reduced-motion: reduce`.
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

    const makeAmbientBubble = (spawnAnywhere: boolean): Bubble => {
      const r =
        Math.random() < 0.22
          ? 12 + Math.random() * 14
          : Math.random() < 0.55
            ? 5 + Math.random() * 7
            : 2.2 + Math.random() * 3.5;
      return {
        x: Math.random() * width,
        y: spawnAnywhere ? Math.random() * height : height + r + Math.random() * height * 0.25,
        r,
        vy: 18 + Math.random() * 34 + (26 / (r + 4)) * 4,
        swayAmp: 6 + Math.random() * 16,
        swayFreq: 0.45 + Math.random() * 0.75,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: 0.14 + Math.random() * 0.22,
        hollow: Math.random() < 0.34,
        vxPush: 0,
        vyPush: 0,
        life: 0,
        maxLife: 1,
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
    for (let i = 0; i < 30; i++) {
      bubbles.push(makeAmbientBubble(true));
    }

    const drawBubble = (b: Bubble, opacity: number) => {
      if (opacity <= 0.005 || b.r <= 0.3) return;
      ctx.save();
      ctx.globalAlpha = opacity;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);

      if (b.hollow) {
        ctx.strokeStyle = 'rgba(220, 248, 246, 0.9)';
        ctx.lineWidth = Math.max(1, Math.min(1.8, b.r * 0.08));
        ctx.stroke();
      } else {
        const grad = ctx.createRadialGradient(
          b.x - b.r * 0.32,
          b.y - b.r * 0.35,
          b.r * 0.08,
          b.x,
          b.y,
          b.r,
        );
        grad.addColorStop(0, 'rgba(215, 248, 245, 0.42)');
        grad.addColorStop(0.55, 'rgba(130, 210, 214, 0.16)');
        grad.addColorStop(1, 'rgba(170, 234, 234, 0.08)');
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.strokeStyle = 'rgba(215, 248, 245, 0.34)';
        ctx.lineWidth = 0.85;
        ctx.stroke();
      }

      // Tiny glossy water highlight crescent on larger bubbles
      if (b.r >= 5.5) {
        ctx.beginPath();
        ctx.arc(b.x - b.r * 0.3, b.y - b.r * 0.32, b.r * 0.19, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.fill();
      }
      ctx.restore();
    };

    const spawnTrailBubble = (x: number, y: number, speed: number) => {
      if (bubbles.length > 78) return;
      const r = 2 + Math.random() * 5.2;
      bubbles.push({
        x: x + (Math.random() - 0.5) * 18,
        y: y + (Math.random() - 0.5) * 14,
        r,
        vy: 38 + Math.random() * 44,
        swayAmp: 5 + Math.random() * 10,
        swayFreq: 1.1 + Math.random() * 1.1,
        swayPhase: Math.random() * Math.PI * 2,
        alpha: Math.min(0.55, 0.22 + speed * 0.004),
        hollow: Math.random() < 0.45,
        vxPush: (Math.random() - 0.5) * 28,
        vyPush: -12 - Math.random() * 18,
        life: 0,
        maxLife: 1.5 + Math.random() * 1.3,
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
        if (speed > 2.5 && now - pointer.lastSpawnAt > 48) {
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
      if (ripples.length < 6) {
        ripples.push({ x, y, r: 8, maxR: 86 + Math.random() * 28, alpha: 0.4 });
      }
      for (let i = 0; i < 4; i++) {
        spawnTrailBubble(x, y, 24);
      }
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
          const yNorm = b.y / height;
          const fade = Math.min(1, yNorm / 0.28) * Math.min(1, (1.02 - yNorm) / 0.14);
          drawBubble(b, b.alpha * Math.max(0, fade));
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

        // 1. Expanding water ripples on click/tap
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i]!;
          rp.r += dt * 115;
          rp.alpha -= dt * 0.48;
          if (rp.alpha <= 0 || rp.r >= rp.maxR) {
            ripples.splice(i, 1);
            continue;
          }
          ctx.save();
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, rp.r, 0, Math.PI * 2);
          ctx.strokeStyle = `rgba(215, 248, 245, ${rp.alpha.toFixed(3)})`;
          ctx.lineWidth = 1.4;
          ctx.stroke();
          ctx.restore();
        }

        // 2. Ambient + cursor trail bubbles rising smoothly from bottom -> top
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i]!;
          b.life += dt;

          // Subtle liquid repulsion when cursor hovers/moves near a bubble
          if (pointer.active) {
            const dx = b.x - pointer.x;
            const dy = b.y - pointer.y;
            const dist = Math.hypot(dx, dy);
            const influenceR = 115 + b.r;
            if (dist > 0.5 && dist < influenceR) {
              const force = (1 - dist / influenceR) * 145 * dt;
              b.vxPush += (dx / dist) * force + pointer.vx * 0.04;
              b.vyPush += (dy / dist) * force + pointer.vy * 0.04;
            }
          }

          // Smooth damping on interaction impulse
          const damp = Math.exp(-3.4 * dt);
          b.vxPush *= damp;
          b.vyPush *= damp;

          // Rise upward with sinusoidal water drift
          b.y -= b.vy * dt;
          b.y += b.vyPush * dt;
          b.x += (Math.sin(elapsed * b.swayFreq + b.swayPhase) * b.swayAmp + b.vxPush) * dt;

          if (b.isTrail) {
            const t = b.life / b.maxLife;
            if (t >= 1 || b.y < -b.r * 2) {
              bubbles.splice(i, 1);
              continue;
            }
            const fade = Math.min(1, t / 0.12) * (1 - t * t);
            drawBubble(b, b.alpha * Math.max(0, fade));
          } else {
            // Recycle cleanly when leaving the top of the panel
            if (b.y < -b.r * 2) {
              bubbles[i] = makeAmbientBubble(false);
              continue;
            }
            const yNorm = b.y / height;
            // Smooth fade-in near bottom and long silky fade-out toward the top
            const fadeIn = Math.min(1, Math.max(0, (1.06 - yNorm) / 0.18));
            const fadeOut = Math.min(1, Math.max(0, yNorm / 0.42));
            drawBubble(b, b.alpha * fadeIn * fadeOut * fadeOut);
          }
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
