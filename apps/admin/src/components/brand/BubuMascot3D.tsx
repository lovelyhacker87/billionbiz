import { Suspense, lazy, useEffect, useState } from 'react';
import { useBubuController } from './BubuContext';
import { BUBU_POSTER_PNG, BUBU_POSTER_WEBP } from './bubuConstants';

const BubuScene = lazy(() => import('./BubuScene'));

interface BubuMascot3DProps {
  /** Enable interactive 3D WebGL model (falls back to 24 KB poster when disabled or unavailable) */
  interactive?: boolean;
  /** Show the dynamic floating speech bubble above Bubu (driven by BubuProvider) */
  showSpeechBubble?: boolean;
  /** Compact variant for mobile header */
  compact?: boolean;
  className?: string;
  alt?: string;
}

/**
 * Progressive BillionBiz Bubu mascot component:
 * 1. Paints the exact frame-0 transparent `/models/bubu-poster.webp` immediately at 0ms.
 * 2. Streams Three.js + `/models/bubu-opt.glb` (627 KB, 12 clips, 20 morph meshes) asynchronously.
 * 3. Smoothly cross-fades to the live interactive 3D mascot with zero brightness or layout shift.
 */
export function BubuMascot3D({
  interactive = true,
  showSpeechBubble = false,
  compact = false,
  className = '',
  alt = 'BillionBiz mascot Bubu',
}: BubuMascot3DProps) {
  const controller = useBubuController();
  const [allow3D, setAllow3D] = useState(false);
  const [ready3D, setReady3D] = useState(false);
  const [failed3D, setFailed3D] = useState(false);

  useEffect(() => {
    if (!interactive || typeof window === 'undefined') return;
    setAllow3D(true);
  }, [interactive]);

  const show3D = allow3D && !failed3D;
  const speech = controller?.speech;

  return (
    <div className={`relative select-none ${className}`}>
      {/* Dynamic Floating Speech Bubble directly above Bubu */}
      {showSpeechBubble && speech && (
        <div
          aria-live="polite"
          className={`pointer-events-none absolute left-1/2 z-30 -translate-x-1/2 ${
            compact ? '-top-11 max-w-[230px]' : '-top-14 max-w-[290px]'
          }`}
        >
          <div
            key={speech.key}
            className={`relative whitespace-nowrap rounded-2xl border border-white/80 bg-white font-semibold text-[#01414B] shadow-[0_12px_30px_rgba(0,22,26,0.22)] transition-all duration-250 ease-out ${
              compact ? 'px-3 py-1.5 text-[12px]' : 'px-4 py-2 text-[13.5px]'
            } ${
              speech.visible && speech.text
                ? 'translate-y-0 scale-100 opacity-100'
                : 'translate-y-1.5 scale-95 opacity-0'
            }`}
          >
            {speech.text || ' '}
            {/* Downward speech bubble tail */}
            <span
              aria-hidden="true"
              className="absolute -bottom-[6px] left-1/2 h-3 w-3 -translate-x-1/2 rotate-45 rounded-[2px] border-b border-r border-white/80 bg-white"
            />
          </div>
        </div>
      )}

      <div className="relative aspect-square w-full">
        {/* Instant-load transparent frame-0 WebP poster (always first paint) */}
        <picture
          className={`pointer-events-none block h-full w-full transition-opacity duration-500 ease-out ${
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
              onStateChange={controller?.handleStateChange}
              onHoverChange={controller?.handleHoverChange}
              onReady={(api) => {
                controller?.registerApi(api);
                setReady3D(true);
              }}
              onDispose={() => controller?.registerApi(null)}
              onFallback={() => {
                controller?.registerApi(null);
                setFailed3D(true);
              }}
            />
          </Suspense>
        )}
      </div>
    </div>
  );
}
