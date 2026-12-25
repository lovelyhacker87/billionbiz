import type { PlanCode } from '@billionbiz/contracts';
import { cn } from '@billionbiz/ui';
import { Link, useRouterState } from '@tanstack/react-router';
import {
  BarChart3,
  Bell,
  Blocks,
  ChevronRight,
  ExternalLink,
  Globe,
  HelpCircle,
  Home,
  Inbox,
  LogOut,
  Menu,
  Package,
  Palette,
  Percent,
  Search,
  Settings,
  SlidersHorizontal,
  Store,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { authClient, buildLiveStoreUrl } from '../../lib/authClient';

interface AdminLayoutProps {
  store: {
    name: string;
    slug: string;
    domain: string;
    planCode: PlanCode;
  };
  onSignOut: () => void;
  children: ReactNode;
}

const NAV_ITEMS = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'Orders', to: '/orders', icon: Inbox },
  {
    label: 'Products',
    to: '/products',
    icon: Package,
    children: [
      { label: 'All products', to: '/products' },
      { label: 'Collections', to: '/products/collections' },
      { label: 'Inventory', to: '/products/inventory' },
    ],
  },
  { label: 'Customers', to: '/customers', icon: Users },
  { label: 'Discounts', to: '/discounts', icon: Percent },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
];

const CHANNEL_ITEMS = [
  {
    label: 'Online Store',
    to: '/online-store',
    icon: Store,
    children: [
      { label: 'Overview', to: '/online-store' },
      { label: 'Pages', to: '/online-store/pages' },
      { label: 'Themes & /editor', to: '/online-store/themes' },
    ],
  },
  { label: 'Plugins & Vault', to: '/plugins', icon: Blocks },
  { label: 'Operations', to: '/operations', icon: SlidersHorizontal },
];

export function AdminLayout({ store, onSignOut, children }: AdminLayoutProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);

  const liveStoreUrl = buildLiveStoreUrl(store.slug);
  const isSectionActive = (to: string) =>
    to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

  const initials =
    store.name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? '')
      .join('') || 'BB';

  const renderNavGroup = (items: typeof NAV_ITEMS, heading?: string) => (
    <div className="space-y-0.5">
      {heading && (
        <div className="mb-1.5 px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--bb-text-tertiary)]">
          {heading}
        </div>
      )}
      <nav className="space-y-0.5" aria-label={heading || 'Primary navigation'}>
        {items.map((item) => {
          const Icon = item.icon;
          const active = isSectionActive(item.to);
          return (
            <div key={item.to}>
              <Link
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'group relative flex h-[38px] items-center gap-2.5 rounded-[10px] px-3 text-[13.5px] font-medium transition-all duration-150 ease-out border',
                  active
                    ? 'bg-[var(--bb-surface)] text-[var(--bb-text-primary)] font-semibold border-[var(--bb-border-default)] shadow-[var(--bb-shadow-xs)]'
                    : 'bg-transparent border-transparent text-[var(--bb-text-primary)]/80 hover:bg-[var(--bb-surface)]/55 hover:text-[var(--bb-text-primary)]',
                )}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--bb-primary)]"
                  />
                )}
                <Icon
                  strokeWidth={1.8}
                  className={cn(
                    'h-[17px] w-[17px] shrink-0 transition-colors',
                    active
                      ? 'text-[var(--bb-primary)]'
                      : 'text-[var(--bb-text-secondary)] group-hover:text-[var(--bb-text-primary)]',
                  )}
                />
                <span className="flex-1 truncate">{item.label}</span>
                {item.children && (
                  <ChevronRight
                    strokeWidth={1.8}
                    className={cn(
                      'h-3.5 w-3.5 text-[var(--bb-text-tertiary)] transition-transform duration-150',
                      active && 'rotate-90 text-[var(--bb-primary)]',
                    )}
                  />
                )}
              </Link>

              {item.children && active && (
                <div className="ml-[22px] mt-1 mb-1.5 space-y-0.5 border-l border-[var(--bb-border-default)] pl-3">
                  {item.children.map((sub) => {
                    const exactActive = pathname === sub.to;
                    return (
                      <Link
                        key={sub.to}
                        to={sub.to}
                        onClick={() => setMobileOpen(false)}
                        className={cn(
                          'flex h-[32px] items-center rounded-[8px] px-2.5 text-[12.5px] font-medium transition-colors',
                          exactActive
                            ? 'bg-[var(--bb-primary-soft)] text-[var(--bb-primary)] font-semibold'
                            : 'text-[var(--bb-text-secondary)] hover:bg-[var(--bb-surface)]/55 hover:text-[var(--bb-text-primary)]',
                        )}
                      >
                        {sub.label}
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>
    </div>
  );

  const renderSidebar = () => (
    <div className="flex h-full flex-col bg-[var(--bb-sidebar-bg)] border-r border-[var(--bb-border-subtle)]">
      {/* Mobile drawer brand strip */}
      <div className="flex h-[64px] items-center justify-between bg-[var(--bb-primary)] px-4 lg:hidden">
        <img src="/brand/logo-dark-bg.png" alt="BillionBiz" className="h-6 w-auto object-contain" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-[8px] p-1.5 text-white/80 hover:bg-white/10 hover:text-white cursor-pointer"
          aria-label="Close navigation"
        >
          <X className="h-4 w-4" strokeWidth={1.8} />
        </button>
      </div>

      {/* Store Identity Card inside Sidebar */}
      <div className="px-3 pt-4 pb-2">
        <div className="flex items-center gap-2.5 rounded-[12px] border border-[var(--bb-border-default)] bg-[var(--bb-surface)]/75 px-3 py-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[8px] bg-[var(--bb-primary)] text-[11px] font-bold text-white">
            {initials}
          </span>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold text-[var(--bb-text-primary)]">
              {store.name}
            </div>
            <div className="flex items-center gap-1.5 text-[11px] text-[var(--bb-text-secondary)]">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--bb-success)]" />
              <span className="truncate">{store.domain}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
        {renderNavGroup(NAV_ITEMS)}
        {renderNavGroup(CHANNEL_ITEMS, 'Sales Channels')}

        <div className="pt-1">
          <Link
            to="/editor/$tab"
            params={{ tab: 'pages' }}
            className="flex h-[38px] w-full items-center justify-center gap-2 rounded-[10px] bg-[var(--bb-accent)] px-3 text-[13px] font-semibold text-[var(--bb-text-primary)] shadow-[var(--bb-shadow-xs)] transition-colors hover:bg-[var(--bb-accent-deep)]"
          >
            <Palette className="h-4 w-4" strokeWidth={1.8} />
            Open Visual /editor
          </Link>
        </div>
      </div>

      {/* Anchored bottom settings & account */}
      <div className="border-t border-[var(--bb-border-default)]/80 p-3 space-y-0.5">
        <Link
          to="/settings"
          onClick={() => setMobileOpen(false)}
          className={cn(
            'flex h-[38px] items-center gap-2.5 rounded-[10px] px-3 text-[13.5px] font-medium transition-all border',
            isSectionActive('/settings')
              ? 'bg-[var(--bb-surface)] text-[var(--bb-text-primary)] border-[var(--bb-border-default)] shadow-[var(--bb-shadow-xs)]'
              : 'border-transparent text-[var(--bb-text-primary)]/80 hover:bg-[var(--bb-surface)]/55',
          )}
        >
          <Settings
            strokeWidth={1.8}
            className="h-[17px] w-[17px] text-[var(--bb-text-secondary)]"
          />
          <span>Settings</span>
        </Link>

        <button
          type="button"
          onClick={async () => {
            await authClient.signOut().catch(() => {});
            onSignOut();
          }}
          className="flex h-[38px] w-full items-center gap-2.5 rounded-[10px] px-3 text-[13.5px] font-medium text-[var(--bb-text-secondary)] transition-colors hover:bg-[var(--bb-danger-bg)] hover:text-[var(--bb-danger)] cursor-pointer"
        >
          <LogOut strokeWidth={1.8} className="h-[17px] w-[17px]" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col bg-[var(--bb-bg)] text-[var(--bb-text-primary)]">
      {/* 1. COMPACT 64px DEEP TEAL TOP BAR (#03313A) */}
      <header className="sticky top-0 z-40 flex h-[64px] shrink-0 items-center justify-between gap-4 bg-[var(--bb-primary)] px-4 text-white border-b border-[var(--bb-primary-deep)]/40 sm:px-6">
        <div className="flex items-center gap-3 shrink-0 lg:w-[232px]">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-white/15 text-white/90 hover:bg-white/10 lg:hidden cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" strokeWidth={1.8} />
          </button>
          <Link to="/" className="flex items-center gap-2">
            <img
              src="/brand/logo-dark-bg.png"
              alt="BillionBiz"
              className="h-6.5 w-auto object-contain"
            />
          </Link>
        </div>

        {/* Centered Command Search */}
        <div className="relative hidden max-w-lg flex-1 md:block">
          <Search
            strokeWidth={1.8}
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-white/55"
          />
          <input
            type="search"
            placeholder="Search orders, products, customers, settings..."
            className="h-[38px] w-full rounded-[10px] border border-white/15 bg-white/10 pl-10 pr-14 text-[13.5px] text-white placeholder:text-white/55 transition-colors focus:border-[var(--bb-accent)] focus:bg-white/15 focus:outline-none"
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded-[5px] border border-white/20 bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold text-white/75">
            ⌘K
          </span>
        </div>

        {/* Right Utility Controls */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          <Link
            to="/plugins"
            title="Payments & Wallet"
            aria-label="Payments & Wallet"
            className="hidden h-9 w-9 items-center justify-center rounded-[9px] text-white/75 transition-colors hover:bg-white/10 hover:text-white sm:inline-flex"
          >
            <Wallet className="h-[17px] w-[17px]" strokeWidth={1.8} />
          </Link>
          <button
            type="button"
            title="Language"
            aria-label="Language"
            className="hidden h-9 w-9 items-center justify-center rounded-[9px] text-white/75 transition-colors hover:bg-white/10 hover:text-white md:inline-flex cursor-pointer"
          >
            <Globe className="h-[17px] w-[17px]" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            title="Help"
            aria-label="Help"
            className="hidden h-9 w-9 items-center justify-center rounded-[9px] text-white/75 transition-colors hover:bg-white/10 hover:text-white md:inline-flex cursor-pointer"
          >
            <HelpCircle className="h-[17px] w-[17px]" strokeWidth={1.8} />
          </button>
          <button
            type="button"
            title="Notifications"
            aria-label="Notifications"
            className="relative inline-flex h-9 w-9 items-center justify-center rounded-[9px] text-white/75 transition-colors hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <Bell className="h-[17px] w-[17px]" strokeWidth={1.8} />
            <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[var(--bb-accent)]" />
          </button>

          <div className="mx-1 hidden h-5 w-px bg-white/15 sm:block" />

          <a href={liveStoreUrl} target="_blank" rel="noreferrer" className="hidden sm:inline-flex">
            <span className="inline-flex h-8.5 items-center gap-1.5 rounded-[9px] border border-white/20 bg-white/10 px-3 text-[12.5px] font-semibold text-white transition-colors hover:bg-white/20">
              View Store <ExternalLink className="h-3.5 w-3.5 opacity-80" strokeWidth={1.8} />
            </span>
          </a>

          <span className="ml-1 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[var(--bb-primary-deep)] py-1 pl-1 pr-2.5">
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[var(--bb-accent)] text-[10px] font-bold text-[var(--bb-text-primary)]">
              {initials}
            </span>
            <span className="hidden text-[12px] font-semibold text-white/95 xl:inline">
              {store.planCode}
            </span>
          </span>
        </div>
      </header>

      {/* 2. BODY: 256px Beige Sidebar + Warm Ivory Workspace */}
      <div className="flex flex-1 min-h-0">
        <aside className="hidden w-[256px] shrink-0 lg:sticky lg:top-[64px] lg:block lg:h-[calc(100vh-64px)]">
          {renderSidebar()}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <button
              type="button"
              aria-label="Close navigation menu"
              className="fixed inset-0 border-0 bg-[#03313a]/45 cursor-pointer"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 h-full w-[256px] shadow-[var(--bb-shadow-lg)]">
              {renderSidebar()}
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-[28px] lg:py-[24px]">
          <div className="mx-auto max-w-[1260px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
