import type { PlanCode } from '@billionbiz/contracts';
import { cn } from '@billionbiz/ui';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import {
  BarChart3,
  Bell,
  Blocks,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  ExternalLink,
  Globe,
  HelpCircle,
  Home,
  Inbox,
  LogOut,
  Menu,
  Package,
  Percent,
  Search,
  Settings,
  SlidersHorizontal,
  Store,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { adminV1Api, formatAdminMoney } from '../../lib/adminV1Api';
import { v1Api } from '../../lib/api';
import { authClient, buildLiveStoreUrl } from '../../lib/authClient';

const MARKETING_URL = (
  (import.meta.env.VITE_MARKETING_URL as string | undefined) || 'https://billionbiz.store'
).replace(/\/$/, '');

const RAIL_STORAGE_KEY = 'bb_admin_rail_collapsed';

interface AdminLayoutProps {
  store: {
    id?: string;
    name: string;
    slug: string;
    domain: string;
    planCode: PlanCode;
  };
  userEmail?: string | null;
  onSignOut: () => void;
  children: ReactNode;
}

interface NavItemDef {
  label: string;
  to: string;
  icon: typeof Home;
  children?: Array<{ label: string; to: string }>;
}

const PRIMARY_NAV: NavItemDef[] = [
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
  {
    label: 'Storefront',
    to: '/online-store',
    icon: Store,
    children: [
      { label: 'Overview', to: '/online-store' },
      { label: 'Pages', to: '/online-store/pages' },
      { label: 'Themes & Editor', to: '/online-store/themes' },
    ],
  },
  { label: 'Customers', to: '/customers', icon: Users },
  { label: 'Discounts', to: '/discounts', icon: Percent },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
];

const SECONDARY_NAV: NavItemDef[] = [
  { label: 'Plugins', to: '/plugins', icon: Blocks },
  { label: 'Operations', to: '/operations', icon: SlidersHorizontal },
  { label: 'Billing & plans', to: '/settings/billing', icon: CreditCard },
];

export function AdminLayout({ store, userEmail = null, onSignOut, children }: AdminLayoutProps) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navigate = useNavigate();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(RAIL_STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });
  const [searchQuery, setSearchQuery] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [grossSalesMinor, setGrossSalesMinor] = useState<number>(0);

  const searchInputRef = useRef<HTMLInputElement>(null);

  const liveStoreUrl = buildLiveStoreUrl(store.slug);

  useEffect(() => {
    if (!store.id) return;
    adminV1Api
      .getOverview(store.id)
      .then((res) => setGrossSalesMinor(res.kpis.grossSalesMinor))
      .catch(() => {});
  }, [store.id]);

  const isSectionActive = (to: string) => {
    if (to === '/') return pathname === '/';
    if (to === '/settings') return pathname === '/settings';
    return pathname === to || pathname.startsWith(`${to}/`);
  };

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(RAIL_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        searchInputRef.current?.focus();
      } else if (event.key === 'Escape') {
        setProfileOpen(false);
      }
    };
    const onMouseDown = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      if (!target?.closest('[data-profile-menu="true"]')) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onMouseDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onMouseDown);
    };
  }, []);

  const displayName = useMemo(() => {
    if (userEmail) {
      const local = userEmail.split('@')[0] ?? '';
      return local
        .replace(/[._-]+/g, ' ')
        .split(' ')
        .filter(Boolean)
        .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
        .join(' ');
    }
    return store.name;
  }, [userEmail, store.name]);

  const userInitial = (displayName || store.name).trim().charAt(0).toUpperCase() || 'B';
  const storeInitial = store.name.trim().charAt(0).toUpperCase() || 'S';

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const searchResults = useMemo(() => {
    if (!normalizedQuery) return [];
    const all = [
      ...PRIMARY_NAV,
      ...SECONDARY_NAV,
      { label: 'Settings', to: '/settings', icon: Settings },
    ];
    return all.filter(
      (item) =>
        item.label.toLowerCase().includes(normalizedQuery) ||
        item.children?.some((c) => c.label.toLowerCase().includes(normalizedQuery)),
    );
  }, [normalizedQuery]);

  const handleSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    setProfileOpen(false);
    try {
      // Revoke BOTH bbiz_session (Postgres + Valkey) AND Better Auth (Google OAuth) sessions
      await Promise.allSettled([v1Api.logout(), authClient.signOut()]);
    } finally {
      setSigningOut(false);
      onSignOut();
    }
  };

  const formatPlanLabel = (code: PlanCode) => code.charAt(0) + code.slice(1).toLowerCase();

  const renderNavList = (items: NavItemDef[], isCompact: boolean) => (
    <nav className="space-y-0.5">
      {items.map((item) => {
        const Icon = item.icon;
        const active = isSectionActive(item.to);
        const showChildren = Boolean(item.children && active && !isCompact);

        return (
          <div key={item.to}>
            <Link
              to={item.to}
              title={isCompact ? item.label : undefined}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'group flex h-[36px] items-center rounded-[10px] text-[13.5px] transition-all duration-150',
                isCompact ? 'justify-center px-0' : 'gap-2.5 px-3',
                active
                  ? 'bg-white font-semibold text-[#1B1D1A] shadow-[0_1px_0_rgba(27,29,26,0.04),0_1px_3px_rgba(27,29,26,0.06)] ring-1 ring-[#DEDBD0]/80'
                  : 'font-medium text-[#3D3F3A] hover:bg-[#F6F4EE]/80 hover:text-[#1B1D1A]',
              )}
            >
              <Icon
                strokeWidth={active ? 1.95 : 1.65}
                className={cn(
                  'h-[16px] w-[16px] shrink-0 transition-colors',
                  active ? 'text-[#064652]' : 'text-[#4D4F4A] group-hover:text-[#1B1D1A]',
                )}
              />
              {!isCompact && <span className="flex-1 truncate">{item.label}</span>}
            </Link>

            {showChildren && item.children && (
              <div className="ml-[20px] mt-1 mb-1.5 space-y-0.5 border-l border-[#D5D2C7] pl-3">
                {item.children.map((sub) => {
                  const exactActive = pathname === sub.to;
                  return (
                    <Link
                      key={sub.to}
                      to={sub.to}
                      onClick={() => setMobileOpen(false)}
                      className={cn(
                        'flex h-[30px] items-center rounded-[8px] px-2.5 text-[12.5px] transition-colors',
                        exactActive
                          ? 'bg-[#E3ECEA] font-semibold text-[#064652]'
                          : 'font-medium text-[#4D4F4A] hover:bg-[#F6F4EE]/80 hover:text-[#1B1D1A]',
                      )}
                    >
                      <span className="truncate">{sub.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </nav>
  );

  const renderSidebarBody = (isDrawer: boolean) => {
    const isCompact = !isDrawer && collapsed;

    return (
      <div className="flex h-full flex-col border-r border-[#DEDBD0] bg-[#EEEBE2]">
        {/* Mobile Drawer Header */}
        {isDrawer && (
          <div className="flex h-[52px] shrink-0 items-center justify-between bg-[#064652] px-4">
            <img
              src="/brand/bb-wordmark-on-teal.svg"
              alt="BillionBiz"
              className="h-5.5 w-auto object-contain"
            />
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation"
              className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-white/80 hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Navigation Links */}
        <div className={cn('flex-1 overflow-y-auto pt-3 pb-4', isCompact ? 'px-2' : 'px-3')}>
          {renderNavList(PRIMARY_NAV, isCompact)}

          <div className="my-3 border-t border-[#DEDBD0]" />

          {renderNavList(SECONDARY_NAV, isCompact)}
        </div>

        {/* Pinned Bottom Dock: Settings, Plan Strip, Store Identity */}
        <div
          className={cn(
            'shrink-0 border-t border-[#DEDBD0] pt-2.5 pb-3',
            isCompact ? 'px-2 space-y-2' : 'px-3 space-y-2',
          )}
        >
          <Link
            to="/settings"
            title={isCompact ? 'Settings' : undefined}
            onClick={() => setMobileOpen(false)}
            className={cn(
              'group flex h-[34px] items-center rounded-[9px] text-[13px] transition-colors',
              isCompact ? 'justify-center px-0' : 'gap-2.5 px-2.5',
              isSectionActive('/settings')
                ? 'bg-white font-semibold text-[#1B1D1A] ring-1 ring-[#DEDBD0]/80'
                : 'font-medium text-[#3D3F3A] hover:bg-[#F6F4EE]/80 hover:text-[#1B1D1A]',
            )}
          >
            <Settings
              strokeWidth={1.7}
              className={cn(
                'h-[16px] w-[16px] shrink-0',
                isSectionActive('/settings') ? 'text-[#064652]' : 'text-[#4D4F4A]',
              )}
            />
            {!isCompact && <span>Settings</span>}
          </Link>

          {!isCompact && (
            <div className="flex items-center justify-between gap-2 px-2.5 text-[12px]">
              <span className="truncate text-[#4D4F4A]">
                <strong className="font-semibold text-[#1B1D1A]">
                  {formatPlanLabel(store.planCode)}
                </strong>{' '}
                · Active
              </span>
              <Link
                to="/settings/billing"
                className="shrink-0 font-semibold text-[#064652] hover:underline"
              >
                Upgrade
              </Link>
            </div>
          )}

          <a
            href={liveStoreUrl}
            target="_blank"
            rel="noreferrer"
            title={isCompact ? `${store.name} — Open live store` : 'Open live store'}
            className={cn(
              'flex items-center rounded-[10px] px-2 py-1.5 transition-colors hover:bg-[#F6F4EE]/90',
              isCompact ? 'justify-center' : 'gap-2.5',
            )}
          >
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] bg-[#064652] text-[11px] font-bold text-white">
              {storeInitial}
            </span>
            {!isCompact && (
              <>
                <span className="flex-1 truncate text-[12.5px] font-medium text-[#1B1D1A]">
                  {store.name}
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#646660]" />
              </>
            )}
          </a>
        </div>
      </div>
    );
  };

  return (
    <div className="bb-admin-portal flex min-h-screen flex-col bg-[#F6F4EE] text-[#1B1D1A]">
      {/* 1. COMPACT 52px SOLID DEEP TEAL TOP BAR (#064652) */}
      <header className="sticky top-0 z-40 flex h-[52px] shrink-0 items-center justify-between gap-3 bg-[#064652] px-3 text-white sm:px-5">
        {/* Left: Mobile trigger + Logo */}
        <div className="flex shrink-0 items-center gap-2.5 lg:w-[216px]">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-white/85 hover:bg-white/10 lg:hidden"
          >
            <Menu className="h-4.5 w-4.5" />
          </button>
          <Link to="/" className="inline-flex items-center">
            <img
              src="/brand/bb-wordmark-on-teal.svg"
              alt="BillionBiz"
              className="h-6 w-auto object-contain"
            />
          </Link>
        </div>

        {/* Center: Quick Find Search */}
        <div className="relative hidden max-w-[380px] flex-1 md:block">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (searchResults[0]) {
                navigate({ to: searchResults[0].to });
                setSearchQuery('');
              }
            }}
            className="relative"
          >
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A8CAD0]" />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Quick find…"
              aria-label="Quick find pages"
              className="bb-topbar-search h-[34px] w-full rounded-[9px] border border-white/[0.15] bg-white/[0.08] pl-9 pr-11 text-[13px] text-white placeholder:text-[#B5D0D5] transition-colors focus:border-white/35 focus:bg-white/[0.13] focus:outline-none"
            />
            {searchQuery ? (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer text-[#B5D0D5] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : (
              <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-[5px] border border-white/[0.16] bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-medium text-[#C8DCDE]">
                ⌘K
              </span>
            )}
          </form>

          {normalizedQuery && (
            <div className="absolute left-0 right-0 top-full z-50 mt-1.5 overflow-hidden rounded-[12px] border border-[#DEDBD0] bg-white p-1.5 text-[#1B1D1A] shadow-[0_14px_34px_-12px_rgba(3,40,46,0.28)]">
              {searchResults.length === 0 ? (
                <p className="px-3 py-2 text-[12.5px] text-[#646660]">No matching pages</p>
              ) : (
                searchResults.map((res) => {
                  const Icon = res.icon;
                  return (
                    <button
                      key={res.to}
                      type="button"
                      onClick={() => {
                        navigate({ to: res.to });
                        setSearchQuery('');
                      }}
                      className="flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-medium text-[#1B1D1A] hover:bg-[#F6F4EE]"
                    >
                      <Icon className="h-4 w-4 text-[#064652]" />
                      <span>{res.label}</span>
                    </button>
                  );
                })
              )}
            </div>
          )}
        </div>

        {/* Right: Utilities + Profile Menu */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-2">
          <Link
            to="/analytics"
            title="Store revenue"
            className="hidden h-8 items-center gap-1.5 rounded-[8px] border border-white/[0.16] bg-white/[0.08] px-2.5 text-[12px] font-medium text-white transition-colors hover:bg-white/[0.14] lg:inline-flex"
          >
            <Wallet className="h-3.5 w-3.5 text-[#C8DCDE]" />
            <span className="tabular-nums">{formatAdminMoney(grossSalesMinor)}</span>
          </Link>

          <button
            type="button"
            title="Language: English"
            className="hidden h-8 cursor-pointer items-center gap-1 rounded-[8px] px-2 text-[12px] font-medium text-white/85 hover:bg-white/10 hover:text-white xl:inline-flex"
          >
            <Globe className="h-3.5 w-3.5" />
            <span>EN</span>
          </button>

          <a
            href={`${MARKETING_URL}/contact`}
            target="_blank"
            rel="noreferrer"
            title="Help & support"
            aria-label="Help & support"
            className="hidden h-8 w-8 items-center justify-center rounded-[8px] text-white/85 hover:bg-white/10 hover:text-white sm:inline-flex"
          >
            <HelpCircle className="h-4 w-4" />
          </a>

          <button
            type="button"
            title="Notifications"
            aria-label="Notifications"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] text-white/85 hover:bg-white/10 hover:text-white"
          >
            <Bell className="h-4 w-4" />
          </button>

          <div className="mx-0.5 hidden h-5 w-px bg-white/18 sm:block" />

          <div data-profile-menu="true" className="relative">
            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              onClick={() => setProfileOpen((v) => !v)}
              className="flex cursor-pointer items-center gap-2 rounded-[9px] px-1.5 py-1 text-left transition-colors hover:bg-white/10"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F6F4EE] text-[11.5px] font-bold text-[#064652]">
                {userInitial}
              </span>
              <span className="hidden leading-tight sm:block">
                <span className="block max-w-[120px] truncate text-[12px] font-semibold text-white">
                  {displayName}
                </span>
                <span className="block text-[10.5px] text-[#BDD6DA]">Store Owner</span>
              </span>
              <ChevronDown className="hidden h-3.5 w-3.5 text-[#BDD6DA] sm:block" />
            </button>

            {profileOpen && (
              <div
                role="menu"
                aria-label="Account options"
                className="absolute right-0 top-full z-50 mt-2 w-[244px] overflow-hidden rounded-[12px] border border-[#DEDBD0] bg-white p-1.5 text-[#1B1D1A] shadow-[0_16px_36px_-12px_rgba(3,40,46,0.28)]"
              >
                <div className="rounded-[8px] bg-[#FAF8F3] px-3 py-2">
                  <p className="truncate text-[13px] font-semibold text-[#1B1D1A]">{store.name}</p>
                  {userEmail && (
                    <p className="mt-0.5 truncate text-[11.5px] text-[#646660]">{userEmail}</p>
                  )}
                </div>

                <div className="mt-1 space-y-0.5">
                  <a
                    href={liveStoreUrl}
                    target="_blank"
                    rel="noreferrer"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[#1B1D1A] hover:bg-[#F6F4EE]"
                  >
                    <ExternalLink className="h-4 w-4 text-[#646660]" />
                    View live store
                  </a>
                  <Link
                    to="/settings/billing"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[#1B1D1A] hover:bg-[#F6F4EE]"
                  >
                    <CreditCard className="h-4 w-4 text-[#646660]" />
                    Billing &amp; plan
                  </Link>
                  <Link
                    to="/settings"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[#1B1D1A] hover:bg-[#F6F4EE]"
                  >
                    <Settings className="h-4 w-4 text-[#646660]" />
                    Store settings
                  </Link>
                </div>

                <div className="my-1 border-t border-[#EAE8DF]" />

                <button
                  type="button"
                  role="menuitem"
                  disabled={signingOut}
                  onClick={() => void handleSignOut()}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-semibold text-[#A8341F] hover:bg-[#F4DBD3]/60 disabled:opacity-60"
                >
                  <LogOut className="h-4 w-4" />
                  {signingOut ? 'Signing out…' : 'Sign out'}
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 2. BODY: Cream-2 Sidebar (#EEEBE2) + Warm Cream Workspace (#F6F4EE) */}
      <div className="flex min-h-0 flex-1">
        <aside
          className={cn(
            'relative hidden shrink-0 transition-[width] duration-200 ease-out lg:sticky lg:top-[52px] lg:block lg:h-[calc(100vh-52px)]',
            collapsed ? 'w-[66px]' : 'w-[228px]',
          )}
        >
          {renderSidebarBody(false)}

          {/* Edge-mounted Circular Collapse Chevron (exact reference style) */}
          <button
            type="button"
            onClick={toggleCollapsed}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="absolute -right-3 top-4 z-20 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-[#DEDBD0] bg-white text-[#4D4F4A] shadow-[0_2px_6px_rgba(27,29,26,0.08)] transition-colors hover:border-[#064652] hover:text-[#064652]"
          >
            {collapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <button
              type="button"
              aria-label="Close navigation menu"
              className="fixed inset-0 cursor-pointer border-0 bg-[#03282e]/45"
              onClick={() => setMobileOpen(false)}
            />
            <aside className="relative z-10 h-full w-[252px] shadow-[0_20px_50px_rgba(3,40,46,0.3)]">
              {renderSidebarBody(true)}
            </aside>
          </div>
        )}

        <main className="min-w-0 flex-1 px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
          <div className="mx-auto max-w-[1260px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
