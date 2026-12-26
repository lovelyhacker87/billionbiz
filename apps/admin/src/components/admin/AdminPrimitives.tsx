import { cn } from '@billionbiz/ui';
import type { LucideIcon } from 'lucide-react';
import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { ReactNode } from 'react';

interface AdminPageHeaderProps {
  title: string;
  description?: ReactNode;
  eyebrow?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function AdminPageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: AdminPageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col gap-4 border-b border-[#DEDBD0]/80 pb-5 sm:flex-row sm:items-end sm:justify-between',
        className,
      )}
    >
      <div className="min-w-0 space-y-1">
        {eyebrow && <div className="mb-1.5">{eyebrow}</div>}
        <h1 className="font-display text-[30px] leading-[1.12] tracking-[-0.02em] text-[#1B1D1A] sm:text-[34px]">
          {title}
        </h1>
        {description && (
          <p className="max-w-2xl text-[13.5px] leading-relaxed text-[#646660]">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}

interface AdminStatCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  className?: string;
}

export function AdminStatCard({ label, value, hint, icon: Icon, className }: AdminStatCardProps) {
  return (
    <div
      className={cn(
        'rounded-[14px] border border-[#DEDBD0] bg-white p-5 transition-colors hover:border-[#C4C1B6]',
        className,
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] font-medium text-[#646660]">{label}</span>
        {Icon && <Icon className="h-4 w-4 shrink-0 text-[#646660]" strokeWidth={1.75} />}
      </div>
      <div className="mt-2.5 font-display text-[32px] font-medium leading-none tracking-[-0.02em] text-[#1B1D1A] tabular-nums">
        {value}
      </div>
      {hint && <p className="mt-2 text-[12px] text-[#646660]">{hint}</p>}
    </div>
  );
}

interface AdminEmptyStateProps {
  icon: LucideIcon;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function AdminEmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: AdminEmptyStateProps) {
  return (
    <div
      className={cn('flex flex-col items-center justify-center px-6 py-14 text-center', className)}
    >
      <span className="flex h-11 w-11 items-center justify-center rounded-full border border-[#EAE8DF] bg-[#F6F4EE] text-[#646660]">
        <Icon className="h-5 w-5" strokeWidth={1.75} />
      </span>
      <h3 className="mt-3.5 text-[14.5px] font-semibold text-[#1B1D1A]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-[13px] leading-relaxed text-[#646660]">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

interface AdminNoticeBannerProps {
  tone: 'success' | 'error' | 'info';
  children: ReactNode;
  className?: string;
}

export function AdminNoticeBanner({ tone, children, className }: AdminNoticeBannerProps) {
  const Icon = tone === 'success' ? CheckCircle2 : tone === 'error' ? AlertCircle : Info;
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 rounded-[12px] border px-4 py-3 text-[13px] font-medium',
        tone === 'success' && 'border-[#CDE2B3] bg-[#E4F0D6] text-[#2C4F0C]',
        tone === 'error' && 'border-[#E5BFB3] bg-[#F4DBD3] text-[#A8341F]',
        tone === 'info' && 'border-[#CDDEE2] bg-[#E6EFF0] text-[#064652]',
        className,
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
