import type { InputHTMLAttributes, SelectHTMLAttributes, TextareaHTMLAttributes } from 'react';
import { cn } from '../index';

const fieldBase =
  'w-full rounded-[10px] border border-[var(--bb-border-default)] bg-[var(--bb-surface)] text-[14px] text-[var(--bb-text-primary)] placeholder:text-[var(--bb-text-tertiary)] transition-colors duration-150 focus:border-[var(--bb-primary-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--bb-primary-muted)]/20 disabled:bg-[var(--bb-surface-muted)] disabled:opacity-60';

export function Input({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={cn(fieldBase, 'h-[42px] px-3', className)} {...props} />;
}

export function Select({ className, ...props }: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={cn(fieldBase, 'h-[42px] px-3', className)} {...props} />;
}

export function Textarea({ className, ...props }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={cn(fieldBase, 'min-h-[100px] p-3', className)} {...props} />;
}
