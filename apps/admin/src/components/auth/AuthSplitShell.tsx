import { CheckCircle2, Lock, ShieldCheck, Zap } from 'lucide-react';
import type { ReactNode } from 'react';

interface AuthSplitShellProps {
  stepLabel?: string;
  stepIndex?: number;
  totalSteps?: number;
  children: ReactNode;
}

export function AuthSplitShell({
  stepLabel,
  stepIndex,
  totalSteps,
  children,
}: AuthSplitShellProps) {
  return (
    <div className="grid min-h-screen grid-cols-1 lg:grid-cols-12">
      {/* Left: Warm ivory/white centered form column */}
      <div className="flex flex-col justify-between bg-[var(--bb-surface)] px-6 py-8 sm:px-10 lg:col-span-7 xl:col-span-6">
        <div className="flex items-center justify-between">
          <a
            href={import.meta.env.VITE_MARKETING_URL || 'http://localhost:3000'}
            className="inline-flex items-center"
          >
            <img
              src="/brand/logo-light-bg.png"
              alt="BillionBiz"
              className="h-7 w-auto object-contain"
            />
          </a>

          {stepLabel && (
            <div className="flex items-center gap-2 text-[12px] font-medium text-[var(--bb-text-secondary)]">
              <span>{stepLabel}</span>
              {stepIndex !== undefined && totalSteps !== undefined && (
                <span className="rounded-full border border-[var(--bb-border-default)] bg-[var(--bb-surface-muted)] px-2.5 py-0.5 font-semibold text-[var(--bb-primary)]">
                  {stepIndex}/{totalSteps}
                </span>
              )}
            </div>
          )}
        </div>

        <main className="mx-auto my-8 w-full max-w-[460px]">{children}</main>

        <footer className="flex items-center justify-between text-[12px] text-[var(--bb-text-tertiary)]">
          <span>© {new Date().getFullYear()} BillionBiz</span>
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5 text-[var(--bb-primary)]" strokeWidth={1.8} /> Secured with
            TLS &amp; RLS
          </span>
        </footer>
      </div>

      {/* Right: Deep Teal (#03313A) editorial brand panel */}
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-[var(--bb-surface-dark)] p-10 text-white lg:col-span-5 lg:flex xl:col-span-6 xl:p-14">
        <div className="relative z-10 flex items-center justify-between">
          <img
            src="/brand/logo-dark-bg.png"
            alt="BillionBiz"
            className="h-7 w-auto object-contain"
          />
          <span className="rounded-full border border-[var(--bb-accent)]/35 bg-[var(--bb-accent)]/12 px-3 py-1 text-[11px] font-semibold text-[var(--bb-accent)]">
            Editorial Commerce OS
          </span>
        </div>

        <div className="relative z-10 my-auto space-y-8 py-12">
          <div className="space-y-4">
            <h2 className="font-display text-[36px] leading-[1.15] text-white xl:text-[42px]">
              Your own fast, isolated store — live in minutes.
            </h2>
            <p className="max-w-md text-[15px] leading-[1.6] text-white/70">
              Built on React Server Components, PostgreSQL Row-Level Security, and BullMQ workers so
              your storefront stays calm and instant under flash-sale traffic.
            </p>
          </div>

          <div className="rounded-[18px] border border-white/12 bg-[var(--bb-primary)]/55 p-6">
            <div className="mb-4 flex items-center justify-between text-[13px]">
              <span className="font-semibold text-white">Store provisioning engine</span>
              <span className="inline-flex items-center gap-1 font-medium text-[var(--bb-accent)]">
                <Zap className="h-3.5 w-3.5" strokeWidth={1.8} /> ~1.4s avg
              </span>
            </div>
            <ul className="space-y-3 text-[13px] text-white/80">
              <li className="flex items-center gap-2.5">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[var(--bb-accent)]"
                  strokeWidth={1.8}
                />
                Isolated PostgreSQL RLS workspace per store
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[var(--bb-accent)]"
                  strokeWidth={1.8}
                />
                Instant visual /editor with atomic release snapshots
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[var(--bb-accent)]"
                  strokeWidth={1.8}
                />
                Per-store AES-256-GCM Razorpay &amp; Shiprocket vault
              </li>
            </ul>
          </div>
        </div>

        <div className="relative z-10 flex items-center gap-2 text-[13px] text-white/70">
          <ShieldCheck className="h-4 w-4 text-[var(--bb-accent)]" strokeWidth={1.8} />
          <span>0% extra platform transaction fee on your own payment gateway.</span>
        </div>
      </aside>
    </div>
  );
}
