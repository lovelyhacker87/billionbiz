import { useEffect, useRef } from 'react';
import { BUBU_MODEL_URL } from './bubuConstants';
import { type BubuApi, type BubuClickKind, type BubuMode, mountBubu } from './bubuEngine';

interface BubuSceneProps {
  modelUrl?: string;
  className?: string;
  sleepyTimeoutMs?: number;
  disableTabReturnGreeting?: boolean;
  disableClickReaction?: boolean;
  onStateChange?: (mode: BubuMode, reason: string | null) => void;
  onHoverChange?: (hovered: boolean) => void;
  onClickBubu?: (kind: BubuClickKind) => void;
  onTabReturn?: (kind: 'tab' | 'window') => void;
  onLandFinished?: () => void;
  externalPointerControl?: boolean;
  onReady?: (api: BubuApi) => void;
  onFallback?: () => void;
  onDispose?: () => void;
}

export default function BubuScene({
  modelUrl = BUBU_MODEL_URL,
  className = '',
  sleepyTimeoutMs = 20000,
  disableTabReturnGreeting = false,
  disableClickReaction = false,
  onStateChange,
  onHoverChange,
  onClickBubu,
  onTabReturn,
  onLandFinished,
  externalPointerControl = false,
  onReady,
  onFallback,
  onDispose,
}: BubuSceneProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const cbRef = useRef({
    onStateChange,
    onHoverChange,
    onClickBubu,
    onTabReturn,
    onLandFinished,
    onReady,
    onFallback,
    onDispose,
  });
  cbRef.current = {
    onStateChange,
    onHoverChange,
    onClickBubu,
    onTabReturn,
    onLandFinished,
    onReady,
    onFallback,
    onDispose,
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const handle = mountBubu(canvas, {
      modelUrl,
      greetingSpeed: 1.0,
      sleepyTimeoutMs,
      awayMinMs: 600,
      disableTabReturnGreeting,
      disableClickReaction,
      respectReducedMotion: true,
      faceCenterXFrac: 0.5,
      faceCenterYFrac: 0.5,
      cursorLookRadiusPx: 240,
      externalPointerControl,
      onStateChange: (mode, reason) => cbRef.current.onStateChange?.(mode, reason),
      onHoverChange: (hovered) => cbRef.current.onHoverChange?.(hovered),
      onClickBubu: (kind) => cbRef.current.onClickBubu?.(kind),
      onTabReturn: (kind) => cbRef.current.onTabReturn?.(kind),
      onLandFinished: () => cbRef.current.onLandFinished?.(),
      onReady: (api) => cbRef.current.onReady?.(api),
      onFallback: () => cbRef.current.onFallback?.(),
    });

    return () => {
      cbRef.current.onDispose?.();
      handle.dispose();
    };
  }, [
    modelUrl,
    externalPointerControl,
    sleepyTimeoutMs,
    disableTabReturnGreeting,
    disableClickReaction,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className={className}
      aria-label="Interactive 3D BillionBiz mascot Bubu"
    />
  );
}
