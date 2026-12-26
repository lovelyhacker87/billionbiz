import { useEffect, useRef } from 'react';
import { BUBU_MODEL_URL } from './bubuConstants';
import { type BubuApi, type BubuMode, mountBubu } from './bubuEngine';

interface BubuSceneProps {
  modelUrl?: string;
  className?: string;
  onStateChange?: (mode: BubuMode, reason: string | null) => void;
  onHoverChange?: (hovered: boolean) => void;
  onReady?: (api: BubuApi) => void;
  onFallback?: () => void;
  onDispose?: () => void;
}

export default function BubuScene({
  modelUrl = BUBU_MODEL_URL,
  className = '',
  onStateChange,
  onHoverChange,
  onReady,
  onFallback,
  onDispose,
}: BubuSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cbRef = useRef({ onStateChange, onHoverChange, onReady, onFallback, onDispose });
  cbRef.current = { onStateChange, onHoverChange, onReady, onFallback, onDispose };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handle = mountBubu(canvas, {
      modelUrl,
      sleepyTimeoutMs: 20000,
      onStateChange: (mode, reason) => cbRef.current.onStateChange?.(mode, reason),
      onHoverChange: (hovered) => cbRef.current.onHoverChange?.(hovered),
      onReady: (api) => cbRef.current.onReady?.(api),
      onFallback: () => cbRef.current.onFallback?.(),
    });

    return () => {
      cbRef.current.onDispose?.();
      handle.dispose();
    };
  }, [modelUrl]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-label="Interactive 3D BillionBiz mascot Bubu"
    />
  );
}
