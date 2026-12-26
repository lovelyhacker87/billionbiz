import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useEffect } from 'react';

export type AuthToastTone = 'info' | 'success' | 'error';

export interface AuthToastItem {
  id: number;
  tone: AuthToastTone;
  message: string;
}

interface AuthToastStackProps {
  toasts: AuthToastItem[];
  onDismiss: (id: number) => void;
}

export function AuthToastStack({ toasts, onDismiss }: AuthToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <output
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 right-5 z-50 flex w-[calc(100vw-2.5rem)] max-w-[360px] flex-col gap-2.5"
    >
      {toasts.map((toast) => (
        <ToastCard key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </output>
  );
}

function ToastCard({
  toast,
  onDismiss,
}: { toast: AuthToastItem; onDismiss: (id: number) => void }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), 4200);
    return () => clearTimeout(timer);
  }, [toast.id, onDismiss]);

  const toneStyles =
    toast.tone === 'error'
      ? {
          border: 'border-red-200',
          iconWrap: 'bg-red-50 text-red-600',
          Icon: AlertCircle,
        }
      : toast.tone === 'success'
        ? {
            border: 'border-emerald-200',
            iconWrap: 'bg-emerald-50 text-emerald-700',
            Icon: CheckCircle2,
          }
        : {
            border: 'border-[#BFD6DA]',
            iconWrap: 'bg-[#EDF4F5] text-[#01414B]',
            Icon: Info,
          };

  const Icon = toneStyles.Icon;

  return (
    <div
      className={`pointer-events-auto flex items-start gap-3 rounded-[14px] border bg-white px-3.5 py-3 shadow-[0_12px_32px_rgba(1,65,75,0.14)] transition-all duration-200 animate-in fade-in slide-in-from-bottom-2 ${toneStyles.border}`}
    >
      <span
        className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full ${toneStyles.iconWrap}`}
      >
        <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
      </span>
      <p className="flex-1 text-[13px] font-medium leading-snug text-[#111827]">{toast.message}</p>
      <button
        type="button"
        aria-label="Dismiss notification"
        onClick={() => onDismiss(toast.id)}
        className="shrink-0 rounded-md p-0.5 text-[#9CA3AF] transition-colors hover:bg-[#F3F4F6] hover:text-[#111827] cursor-pointer"
      >
        <X className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
