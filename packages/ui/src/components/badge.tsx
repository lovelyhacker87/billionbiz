import type { HTMLAttributes } from 'react';
import { cn } from '../index';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'emerald' | 'indigo' | 'accent';
}

const toneStyles: Record<NonNullable<BadgeProps['tone']>, string> = {
  neutral:
    'bg-[var(--bb-surface-muted)] text-[var(--bb-text-secondary)] border-[var(--bb-border-default)]',
  success: 'bg-[var(--bb-success-bg)] text-[var(--bb-success)] border-transparent',
  emerald: 'bg-[var(--bb-success-bg)] text-[var(--bb-success)] border-transparent',
  warning: 'bg-[var(--bb-warning-bg)] text-[var(--bb-warning)] border-transparent',
  accent: 'bg-[var(--bb-warning-bg)] text-[var(--bb-warning)] border-[var(--bb-accent-muted)]/40',
  danger: 'bg-[var(--bb-danger-bg)] text-[var(--bb-danger)] border-transparent',
  info: 'bg-[var(--bb-info-bg)] text-[var(--bb-info)] border-transparent',
  indigo: 'bg-[var(--bb-info-bg)] text-[var(--bb-info)] border-transparent',
};

export function Badge({ className, tone = 'neutral', ...props }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[12px] font-medium leading-[1.3]',
        toneStyles[tone],
        className,
      )}
      {...props}
    />
  );
}
