import type { HTMLAttributes } from 'react';
import { cn } from '../index';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-[18px] border border-[var(--bb-border-default)] bg-[var(--bb-surface)] p-6 shadow-[var(--bb-shadow-xs)] transition-shadow duration-150',
        className,
      )}
      {...props}
    />
  );
}

export function FeatureBanner({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'rounded-[18px] bg-[var(--bb-surface-dark)] p-7 text-[var(--bb-text-inverse)] shadow-[var(--bb-shadow-sm)]',
        className,
      )}
      {...props}
    />
  );
}
