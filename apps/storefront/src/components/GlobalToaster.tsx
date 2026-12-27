'use client';

import type { ToasterConfig, ToasterVariant } from '@billionbiz/theme-sdk';
import { AlertCircle, CheckCircle2, Heart, ShoppingBag, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFloatingWidget } from './FloatingCollisionProvider';

export interface StoreToastEventDetail {
  variant: ToasterVariant;
  message?: string;
}

interface ActiveToast {
  id: string;
  variant: ToasterVariant;
  message: string;
}

const DEFAULT_MESSAGES: Record<ToasterVariant, string> = {
  cart_added: 'Added to your cart',
  wishlist: 'Saved to Wishlist',
  success: 'Done! Your request succeeded.',
  error: 'Something went wrong. Please try again.',
};

const VARIANT_STYLES: Record<
  ToasterVariant,
  { border: string; bg: string; fg: string; Icon: typeof CheckCircle2 }
> = {
  cart_added: {
    border: '#BFD6DA',
    bg: '#FFFFFF',
    fg: '#03313A',
    Icon: ShoppingBag,
  },
  wishlist: {
    border: '#FBCFE8',
    bg: '#FFFFFF',
    fg: '#9D174D',
    Icon: Heart,
  },
  success: {
    border: '#BBF7D0',
    bg: '#F0FDF4',
    fg: '#166534',
    Icon: CheckCircle2,
  },
  error: {
    border: '#FECACA',
    bg: '#FEF2F2',
    fg: '#991B1B',
    Icon: AlertCircle,
  },
};

export function dispatchStoreToast(detail: StoreToastEventDetail) {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent<StoreToastEventDetail>('bb:toast', { detail }));
}

export function GlobalToaster({ config }: { config: ToasterConfig }) {
  const [toasts, setToasts] = useState<ActiveToast[]>([]);

  useEffect(() => {
    if (!config.enabled) return;
    const onToast = (event: Event) => {
      const detail = (event as CustomEvent<StoreToastEventDetail>).detail;
      if (!detail?.variant) return;
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const toast: ActiveToast = {
        id,
        variant: detail.variant,
        message: detail.message || DEFAULT_MESSAGES[detail.variant],
      };
      setToasts((prev) => [...prev.slice(-(config.maxVisible - 1)), toast]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, config.durationMs);
    };
    window.addEventListener('bb:toast', onToast);
    return () => window.removeEventListener('bb:toast', onToast);
  }, [config.enabled, config.durationMs, config.maxVisible]);

  const offset = useFloatingWidget('toaster', {
    visible: config.enabled && toasts.length > 0,
    corner: config.position,
    heightPx: toasts.length * 56,
    widthPx: 320,
    baseEdgeOffsetPx: 16,
  });

  if (!config.enabled || toasts.length === 0) return null;

  const isCenter = config.position === 'top-center' || config.position === 'bottom-center';

  return (
    <output
      aria-live="polite"
      style={{
        position: 'fixed',
        zIndex: offset?.zIndex ?? 55,
        ...(offset?.topPx !== undefined ? { top: `${offset.topPx}px` } : {}),
        ...(offset?.bottomPx !== undefined ? { bottom: `${offset.bottomPx}px` } : {}),
        ...(isCenter
          ? { left: '50%', transform: 'translateX(-50%)' }
          : offset?.rightPx !== undefined
            ? { right: `${offset.rightPx}px` }
            : { right: '16px' }),
      }}
      className="flex w-[min(92vw,320px)] flex-col gap-2 transition-[bottom,top] duration-200"
    >
      {toasts.map((toast) => {
        const meta = VARIANT_STYLES[toast.variant];
        const Icon = meta.Icon;
        return (
          <div
            key={toast.id}
            style={{
              borderColor: meta.border,
              backgroundColor: meta.bg,
              color: meta.fg,
            }}
            className="flex items-center gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs font-medium shadow-lg"
          >
            <Icon className="h-4 w-4 shrink-0" />
            <span className="flex-1">{toast.message}</span>
            {toast.variant === 'cart_added' && (
              <a href="/cart" className="shrink-0 font-semibold underline">
                View Cart
              </a>
            )}
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
              className="rounded p-0.5 opacity-60 hover:opacity-100"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </output>
  );
}
