'use client';

import type { v2 } from '@billionbiz/theme-sdk';
import { v2 as themeV2 } from '@billionbiz/theme-sdk';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

type WidgetId = v2.FloatingWidgetId;
type WidgetMetrics = v2.FloatingWidgetMetrics;
type ComputedOffset = v2.ComputedWidgetOffset;

interface FloatingCollisionContextValue {
  registerWidget: (metrics: WidgetMetrics) => void;
  unregisterWidget: (id: WidgetId) => void;
  getOffset: (id: WidgetId) => ComputedOffset | undefined;
  bottomFloorPx: number;
}

const FloatingCollisionContext = createContext<FloatingCollisionContextValue | null>(null);

export function FloatingCollisionProvider({ children }: { children: ReactNode }) {
  const [widgets, setWidgets] = useState<Partial<Record<WidgetId, WidgetMetrics>>>({});
  const [safeAreaBottom, setSafeAreaBottom] = useState(0);
  const probeRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = probeRef.current;
    if (!el) return;
    const measure = () => {
      const h = el.getBoundingClientRect().height;
      if (Number.isFinite(h)) setSafeAreaBottom(Math.max(0, Math.round(h)));
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, []);

  const registerWidget = useCallback((metrics: WidgetMetrics) => {
    setWidgets((prev) => {
      const existing = prev[metrics.id];
      if (
        existing &&
        existing.visible === metrics.visible &&
        existing.corner === metrics.corner &&
        existing.heightPx === metrics.heightPx &&
        existing.widthPx === metrics.widthPx &&
        existing.baseEdgeOffsetPx === metrics.baseEdgeOffsetPx
      ) {
        return prev;
      }
      return { ...prev, [metrics.id]: metrics };
    });
  }, []);

  const unregisterWidget = useCallback((id: WidgetId) => {
    setWidgets((prev) => {
      if (!prev[id]) return prev;
      const next = { ...prev };
      delete next[id];
      return next;
    });
  }, []);

  const offsets = useMemo(() => {
    const list = Object.values(widgets).filter((w): w is WidgetMetrics => Boolean(w));
    return themeV2.resolveFloatingOffsets(list, safeAreaBottom);
  }, [widgets, safeAreaBottom]);

  const bottomFloorPx = useMemo(() => {
    let floor = safeAreaBottom;
    const bar = widgets['mobile-bottom-bar'];
    if (bar?.visible) floor += bar.heightPx;
    return floor;
  }, [widgets, safeAreaBottom]);

  const getOffset = useCallback((id: WidgetId) => offsets[id], [offsets]);

  const value = useMemo<FloatingCollisionContextValue>(
    () => ({ registerWidget, unregisterWidget, getOffset, bottomFloorPx }),
    [registerWidget, unregisterWidget, getOffset, bottomFloorPx],
  );

  return (
    <FloatingCollisionContext.Provider value={value}>
      {children}
      <div
        ref={probeRef}
        aria-hidden="true"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          width: 0,
          height: 'env(safe-area-inset-bottom, 0px)',
          pointerEvents: 'none',
          visibility: 'hidden',
        }}
      />
    </FloatingCollisionContext.Provider>
  );
}

export function useFloatingWidget(
  id: WidgetId,
  options: Omit<WidgetMetrics, 'id'>,
): ComputedOffset | undefined {
  const ctx = useContext(FloatingCollisionContext);
  const { visible, corner, heightPx, widthPx, baseEdgeOffsetPx } = options;

  useEffect(() => {
    if (!ctx) return;
    if (!visible) {
      ctx.unregisterWidget(id);
      return;
    }
    ctx.registerWidget({ id, visible, corner, heightPx, widthPx, baseEdgeOffsetPx });
  }, [ctx, id, visible, corner, heightPx, widthPx, baseEdgeOffsetPx]);

  useEffect(() => {
    if (!ctx) return;
    return () => ctx.unregisterWidget(id);
  }, [ctx, id]);

  return ctx?.getOffset(id);
}

export function useFloatingBottomFloor(): number {
  const ctx = useContext(FloatingCollisionContext);
  return ctx?.bottomFloorPx ?? 0;
}
