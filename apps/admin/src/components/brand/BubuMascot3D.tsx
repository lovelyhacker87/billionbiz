import { Suspense, lazy, useEffect, useState } from 'react';

const BubuScene = lazy(() => import('./BubuScene'));

interface BubuMascot3DProps {
  /** Enable interactive 3D WebGL model (falls back to 44 KB poster when disabled or unavailable) */
  interactive?: boolean;
  className?: string;
  alt?: string;
}

/**
 * Progressive BillionBiz Bubu mascot component:
 * 1. Paints the 44 KB transparent `bubu-poster.webp` immediately at 0ms.
 * 2. Streams Three.js + `bubu-opt.glb` (379 KB Meshopt) asynchronously.
 * 3. Smoothly cross-fades to the live 3D waving, blinking, eye-tracking mascot.
 * Respects `prefers-reduced-motion` and gracefully falls back on WebGL errors.
 */
export function BubuMascot3D({
  interactive = true,
  className = '',
  alt = 'BillionBiz mascot Bubu saying Hi',
}: BubuMascot3DProps) {
  const [allow3D, setAllow3D] = useState(false);
  const [ready3D, setReady3D] = useState(false);
  const [failed3D, setFailed3D] = useState(false);

  useEffect(() => {
    if (!interactive || typeof window === 'undefined') return;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;
    setAllow3D(true);
  }, [interactive]);

  const show3D = allow3D && !failed3D;

  return (
    <div className={`relative aspect-square select-none ${className}`}>
      {/* Instant-load transparent 44 KB WebP poster (always first paint) */}
      <picture
        className={`pointer-events-none block h-full w-full transition-opacity duration-500 ease-out ${
          ready3D && show3D ? 'opacity-0' : 'opacity-100'
        }`}
      >
        <source srcSet="/brand/bubu-poster.webp" type="image/webp" />
        <img
          src="/brand/bubu-poster.png"
          alt={alt}
          width={768}
          height={768}
          decoding="async"
          fetchPriority="high"
          className="h-full w-full object-contain"
        />
      </picture>

      {/* Lazy-loaded WebGL 3D scene cross-fading in seamlessly */}
      {show3D && (
        <Suspense fallback={null}>
          <BubuScene
            className={`absolute inset-0 h-full w-full transition-opacity duration-500 ease-out ${
              ready3D ? 'opacity-100' : 'opacity-0'
            }`}
            onReady={() => setReady3D(true)}
            onFallback={() => setFailed3D(true)}
          />
        </Suspense>
      )}
    </div>
  );
}
