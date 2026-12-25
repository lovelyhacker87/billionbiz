import type { ButtonHTMLAttributes } from 'react';
import { cn } from '../index';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'tertiary' | 'ghost' | 'danger' | 'accent';
  size?: 'sm' | 'md' | 'lg';
}

const variantStyles: Record<NonNullable<ButtonProps['variant']>, string> = {
  // Primary action: Golden Yellow (#FCBB14) with Charcoal text (#202019)
  primary:
    'bg-[var(--bb-accent)] text-[var(--bb-text-primary)] border border-[var(--bb-accent)] hover:bg-[var(--bb-accent-deep)] hover:border-[var(--bb-accent-deep)] active:scale-[0.99]',
  // Secondary action: White with Border Strong (#C0C4C3)
  secondary:
    'bg-[var(--bb-surface)] text-[var(--bb-text-primary)] border border-[var(--bb-border-strong)] hover:bg-[var(--bb-surface-muted)] hover:border-[var(--bb-primary-muted)]',
  // Deep teal branded CTA (alias for branded dark buttons)
  accent:
    'bg-[var(--bb-primary)] text-[var(--bb-text-inverse)] border border-[var(--bb-primary)] hover:bg-[var(--bb-primary-deep)]',
  // Tertiary / link-like action
  tertiary:
    'bg-transparent text-[var(--bb-text-link)] border border-transparent hover:bg-[var(--bb-primary-soft)]',
  ghost:
    'bg-transparent text-[var(--bb-text-secondary)] border border-transparent hover:bg-[var(--bb-surface-muted)] hover:text-[var(--bb-text-primary)]',
  danger:
    'bg-[var(--bb-danger)] text-[var(--bb-text-inverse)] border border-[var(--bb-danger)] hover:opacity-90',
};

const sizeStyles: Record<NonNullable<ButtonProps['size']>, string> = {
  sm: 'h-9 px-3.5 text-[13px] font-semibold rounded-[10px] gap-1.5',
  md: 'h-10 px-5 text-[14px] font-semibold rounded-[10px] gap-2',
  lg: 'h-11 px-6 text-[14px] font-semibold rounded-[10px] gap-2',
};

export function Button({
  className,
  variant = 'primary',
  size = 'md',
  type = 'button',
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex items-center justify-center whitespace-nowrap transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--bb-primary-muted)]/35 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        variantStyles[variant],
        sizeStyles[size],
        className,
      )}
      {...props}
    />
  );
}
