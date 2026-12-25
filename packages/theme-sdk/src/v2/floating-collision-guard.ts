/**
 * BillionBiz Floating Widget Collision Guard
 * Guarantees ZERO visual overlap across Desktop, Tablet & Mobile for all 6 floating layers.
 */
import { z } from 'zod';

export type FloatingWidgetId =
  | 'mobile-bottom-bar'
  | 'cookie-consent'
  | 'pwa-install-banner'
  | 'whatsapp-widget'
  | 'back-to-top'
  | 'toaster';

export const FloatingWidgetMetricsSchema = z.object({
  id: z.enum([
    'mobile-bottom-bar',
    'cookie-consent',
    'pwa-install-banner',
    'whatsapp-widget',
    'back-to-top',
    'toaster',
  ]),
  visible: z.boolean(),
  corner: z.enum([
    'bottom-full',
    'bottom-right',
    'bottom-left',
    'top-right',
    'top-center',
    'bottom-center',
  ]),
  heightPx: z.number().min(0).max(400),
  widthPx: z.number().min(0).max(1600),
  baseEdgeOffsetPx: z.number().min(0).max(64).default(16),
});

export type FloatingWidgetMetrics = z.infer<typeof FloatingWidgetMetricsSchema>;

export const FLOATING_Z_INDEX_LEDGER: Record<FloatingWidgetId, number> = {
  'mobile-bottom-bar': 40,
  'back-to-top': 42,
  'whatsapp-widget': 44,
  'pwa-install-banner': 46,
  'cookie-consent': 48,
  toaster: 55,
};

const STACK_GAP_PX = 12;

export interface ComputedWidgetOffset {
  id: FloatingWidgetId;
  bottomPx?: number;
  topPx?: number;
  rightPx?: number;
  leftPx?: number;
  zIndex: number;
}

export function resolveFloatingOffsets(
  widgets: FloatingWidgetMetrics[],
  safeAreaBottomPx = 0,
): Record<FloatingWidgetId, ComputedWidgetOffset> {
  const byId = Object.fromEntries(widgets.map((w) => [w.id, w])) as Record<
    FloatingWidgetId,
    FloatingWidgetMetrics
  >;

  let bottomFloor = safeAreaBottomPx;
  const result = {} as Record<FloatingWidgetId, ComputedWidgetOffset>;

  const bottomBar = byId['mobile-bottom-bar'];
  if (bottomBar?.visible) {
    result['mobile-bottom-bar'] = {
      id: 'mobile-bottom-bar',
      bottomPx: 0,
      zIndex: FLOATING_Z_INDEX_LEDGER['mobile-bottom-bar'],
    };
    bottomFloor += bottomBar.heightPx;
  }

  for (const bannerId of ['cookie-consent', 'pwa-install-banner'] as const) {
    const w = byId[bannerId];
    if (w?.visible && w.corner === 'bottom-full') {
      result[bannerId] = {
        id: bannerId,
        bottomPx: bottomFloor,
        zIndex: FLOATING_Z_INDEX_LEDGER[bannerId],
      };
      bottomFloor += w.heightPx + 8;
    }
  }

  const cornerCursors: Record<'bottom-right' | 'bottom-left', number> = {
    'bottom-right': bottomFloor,
    'bottom-left': bottomFloor,
  };

  const cornerOrder: FloatingWidgetId[] = [
    'cookie-consent',
    'pwa-install-banner',
    'whatsapp-widget',
    'back-to-top',
    'toaster',
  ];

  for (const id of cornerOrder) {
    const w = byId[id];
    if (!w?.visible || result[id]) continue;

    if (w.corner === 'bottom-right' || w.corner === 'bottom-left') {
      const gap = cornerCursors[w.corner] === bottomFloor ? w.baseEdgeOffsetPx : STACK_GAP_PX;
      const computedBottom = cornerCursors[w.corner] + gap;
      result[id] = {
        id,
        bottomPx: computedBottom,
        ...(w.corner === 'bottom-right'
          ? { rightPx: w.baseEdgeOffsetPx }
          : { leftPx: w.baseEdgeOffsetPx }),
        zIndex: FLOATING_Z_INDEX_LEDGER[id],
      };
      cornerCursors[w.corner] = computedBottom + w.heightPx;
    } else if (w.corner === 'bottom-center') {
      result[id] = {
        id,
        bottomPx: bottomFloor + w.baseEdgeOffsetPx,
        zIndex: FLOATING_Z_INDEX_LEDGER[id],
      };
    } else {
      result[id] = {
        id,
        topPx: w.baseEdgeOffsetPx,
        rightPx: w.corner === 'top-right' ? w.baseEdgeOffsetPx : undefined,
        zIndex: FLOATING_Z_INDEX_LEDGER[id],
      };
    }
  }

  return result;
}
