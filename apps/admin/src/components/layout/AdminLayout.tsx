import type { PlanCode } from '@billionbiz/contracts';
import { cn } from '@billionbiz/ui';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import {
  BarChart3,
  Blocks,
  CreditCard,
  ExternalLink,
  HelpCircle,
  Home,
  Inbox,
  LogOut,
  Menu,
  Package,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Percent,
  Search,
  Settings,
  SlidersHorizontal,
  Store,
  Users,
  X,
} from 'lucide-react';
import { type ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { authClient, buildLiveStoreUrl } from '../../lib/authClient';

const MARKETING_URL = (
  (import.meta.env.VITE_MARKETING_URL as string | undefined) || 'https://billionbiz.store'
).replace(/\/$/, '');

const RAIL_STORAGE_KEY = 'bb_admin_rail_collapsed';

interface AdminLayoutProps {
  store: {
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
  { label: 'Customers', to: '/customers', icon: Users },
  { label: 'Discounts', to: '/discounts', icon: Percent },
  { label: 'Analytics', to: '/analytics', icon: BarChart3 },
];

const CHANNEL_NAV: NavItemDef[] = [
  {
    label: 'Online Store',
    to: '/online-store',
    icon: Store,
    children: [
      { label: 'Overview', to: '/online-store' },
      { label: 'Pages', to: '/online-store/pages' },
      { label: 'Themes & Editor', to: '/online-store/themes' },
    ],
  },
  { label: 'Plugins', to: '/plugins', icon: Blocks },
  { label: 'Operations', to: '/operations', icon: SlidersHorizontal },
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

  const searchInputRef = useRef<HTMLInputElement>(null);

  const liveStoreUrl = buildLiveStoreUrl(store.slug);

  const isSectionActive = (to: string) =>
    to === '/' ? pathname === '/' : pathname === to || pathname.startsWith(`${to}/`);

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(RAIL_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  // Close profile menu on Escape / outside click & support Cmd/Ctrl+K search shortcut
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCollapsed(false);
        setTimeout(() => searchInputRef.current?.focus(), 60);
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

  const initials =
    (userEmail || store.name)
      .split(/[\s@._-]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'BB';

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredPrimary = useMemo(() => {
    if (!normalizedQuery) return PRIMARY_NAV;
    return PRIMARY_NAV.filter(
      (item) =>
        item.label.toLowerCase().includes(normalizedQuery) ||
        item.children?.some((sub) => sub.label.toLowerCase().includes(normalizedQuery)),
    );
  }, [normalizedQuery]);

  const filteredChannels = useMemo(() => {
    if (!normalizedQuery) return CHANNEL_NAV;
    return CHANNEL_NAV.filter(
      (item) =>
        item.label.toLowerCase().includes(normalizedQuery) ||
        item.children?.some((sub) => sub.label.toLowerCase().includes(normalizedQuery)),
    );
  }, [normalizedQuery]);

  const firstMatch = filteredPrimary[0] ?? filteredChannels[0] ?? null;

  const handleSignOut = async () => {
    setProfileOpen(false);
    await authClient.signOut().catch(() => {});
    onSignOut();
  };

  const renderNavSection = (items: NavItemDef[], heading?: string, isCompact?: boolean) => {
    if (items.length === 0) return null;
    return (
      <div className="space-y-0.5">
        {heading &&
          (isCompact ? (
            <div className="mx-2 my-2 border-t border-white/12" />
          ) : (
            <div className="mb-1.5 px-3 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-[#9CC0C6]">
              {heading}
            </div>
          ))}

        <nav className="space-y-0.5" aria-label={heading || 'Primary navigation'}>
          {items.map((item) => {
            const Icon = item.icon;
            const active = isSectionActive(item.to);
            // Shopify-style: NO chevron icon — sub-links appear ONLY when section is active
            const showChildren = Boolean(
              item.children && (active || normalizedQuery) && !isCompact,
            );

            return (
              <div key={item.to}>
                <Link
                  to={item.to}
                  title={isCompact ? item.label : undefined}
                  onClick={() => {
                    setMobileOpen(false);
                    if (normalizedQuery) setSearchQuery('');
                  }}
                  className={cn(
                    'group relative flex h-[40px] items-center rounded-[12px] text-[13.5px] transition-all duration-150',
                    isCompact ? 'justify-center px-0' : 'gap-2.5 px-2.5',
                    active
                      ? 'bb-rail-glass-active font-semibold text-white'
                      : 'border border-transparent font-medium text-[#C3D8DC] hover:border-white/[0.08] hover:bg-white/[0.06] hover:text-white',
                  )}
                >
                  <span
                    className={cn(
                      'flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] transition-all duration-150',
                      active
                        ? 'bg-[#FFBC11]/18 text-[#FFBC11] ring-1 ring-[#FFBC11]/35 shadow-[inset_0_1px_0_rgba(255,236,179,0.28)]'
                        : 'text-[#8BB1B9] group-hover:bg-white/[0.07] group-hover:text-[#F6F4EE]',
                    )}
                  >
                    <Icon strokeWidth={active ? 2.1 : 1.75} className="h-[16px] w-[16px]" />
                  </span>
                  {!isCompact && <span className="flex-1 truncate">{item.label}</span>}
                </Link>

                {showChildren && item.children && (
                  <div className="ml-[24px] mt-1 mb-1.5 space-y-0.5 border-l border-white/[0.14] pl-3">
                    {item.children.map((sub) => {
                      const exactActive = pathname === sub.to;
                      return (
                        <Link
                          key={sub.to}
                          to={sub.to}
                          onClick={() => {
                            setMobileOpen(false);
                            if (normalizedQuery) setSearchQuery('');
                          }}
                          className={cn(
                            'flex h-[32px] items-center gap-2 rounded-[9px] px-2.5 text-[12.5px] transition-all duration-150',
                            exactActive
                              ? 'bb-rail-glass-sub font-semibold text-white'
                              : 'border border-transparent font-medium text-[#9FC0C6] hover:bg-white/[0.05] hover:text-white',
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              'h-1.5 w-1.5 shrink-0 rounded-full transition-colors',
                              exactActive ? 'bg-[#FFBC11]' : 'bg-white/25',
                            )}
                          />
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
      </div>
    );
  };

  const renderRailContent = (isDrawer: boolean) => {
    const isCompact = !isDrawer && collapsed;

    return (
      <div className="bb-rail-surface flex h-full flex-col overflow-visible rounded-tr-[24px] rounded-br-[24px] text-white">
        {/* Top Row: Logo Left + Collapse Icon Right */}
        <div
          className={cn(
            'flex h-[62px] shrink-0 items-center',
            isCompact ? 'justify-center px-2' : 'justify-between gap-2 px-4',
          )}
        >
          {isCompact ? (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-[10px] transition-colors hover:bg-white/10"
            >
              <img
                src="/brand/bb-icon-mark-white.svg"
                alt="BillionBiz"
                className="h-6 w-6 object-contain"
              />
            </button>
          ) : (
            <>
              <Link
                to="/"
                onClick={() => setMobileOpen(false)}
                className="inline-flex min-w-0 items-center"
              >
                <img
                  src="/brand/bb-wordmark-on-teal.svg"
                  alt="BillionBiz"
                  className="h-6 w-auto object-contain"
                />
              </Link>
              {isDrawer ? (
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close navigation"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-[#BDD6DA] transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={toggleCollapsed}
                  title="Collapse sidebar"
                  aria-label="Collapse sidebar"
                  className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-[8px] text-[#BDD6DA] transition-colors hover:bg-white/10 hover:text-white"
                >
                  <PanelLeftClose className="h-4 w-4" />
                </button>
              )}
            </>
          )}
        </div>

        {/* Search Bar */}
        <div className={cn('shrink-0 pb-3', isCompact ? 'px-2.5' : 'px-3')}>
          {isCompact ? (
            <button
              type="button"
              title="Search (⌘K)"
              aria-label="Search navigation"
              onClick={() => {
                setCollapsed(false);
                setTimeout(() => searchInputRef.current?.focus(), 80);
              }}
              className="flex h-[36px] w-full cursor-pointer items-center justify-center rounded-[10px] border border-white/15 bg-white/8 text-[#C8DCDE] transition-colors hover:bg-white/14 hover:text-white"
            >
              <Search className="h-4 w-4" />
            </button>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (firstMatch) {
                  navigate({ to: firstMatch.to });
                  setSearchQuery('');
                  setMobileOpen(false);
                }
              }}
              className="relative"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#A8CAD0]" />
              <input
                ref={isDrawer ? undefined : searchInputRef}
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search…"
                aria-label="Search pages"
                className="bb-rail-search h-[38px] w-full rounded-[11px] border border-white/[0.11] bg-[#022026]/55 pl-8.5 pr-11 text-[13px] text-white shadow-[inset_0_1px_3px_rgba(0,0,0,0.28)] backdrop-blur-sm placeholder:text-[#8BB1B9] transition-all focus:border-[#FFBC11]/55 focus:bg-[#022026]/75 focus:outline-none"
              />
              {searchQuery ? (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-[#8BB1B9] hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              ) : (
                <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-[6px] border border-white/[0.12] bg-white/[0.07] px-1.5 py-0.5 text-[10px] font-medium text-[#BDD6DA]">
                  ⌘K
                </span>
              )}
            </form>
          )}
        </div>

        {/* Vertically Scrollable Navigation List */}
        <div
          className={cn(
            'bb-rail-scroll flex-1 space-y-5 overflow-y-auto py-1',
            isCompact ? 'px-2.5' : 'px-3',
          )}
        >
          {renderNavSection(filteredPrimary, undefined, isCompact)}
          {renderNavSection(filteredChannels, 'Channels', isCompact)}

          {normalizedQuery && filteredPrimary.length === 0 && filteredChannels.length === 0 && (
            <p className="px-2 py-4 text-center text-[12px] text-[#A8CAD0]">No matching pages</p>
          )}

          {/* Quick Studio Actions inside rail */}
          {!normalizedQuery && (
            <div
              className={cn('space-y-1.5 pt-2', isCompact && 'border-t border-white/[0.09] pt-3')}
            >
              <Link
                to="/editor/$tab"
                params={{ tab: 'pages' }}
                title={isCompact ? 'Open Visual Editor' : undefined}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex h-[38px] items-center justify-center gap-2 rounded-[11px] bg-gradient-to-b from-[#ffcd4d] to-[#ffbc11] text-[13px] font-semibold text-[#03282e] shadow-[inset_0_1px_0_rgba(255,255,255,0.5),0_8px_20px_-8px_rgba(255,188,17,0.52)] transition-all hover:brightness-105 active:scale-[0.99]',
                  isCompact ? 'w-full px-0' : 'w-full px-3',
                )}
              >
                <Palette className="h-4 w-4 shrink-0" />
                {!isCompact && <span>Open Editor</span>}
              </Link>

              <a
                href={liveStoreUrl}
                target="_blank"
                rel="noreferrer"
                title={isCompact ? 'View live store' : undefined}
                className={cn(
                  'flex h-[36px] items-center rounded-[11px] border border-white/[0.11] bg-white/[0.06] text-[12.5px] font-medium text-[#D5E6E9] backdrop-blur-sm transition-all hover:border-white/[0.2] hover:bg-white/[0.11] hover:text-white',
                  isCompact ? 'justify-center px-0' : 'justify-between px-3',
                )}
              >
                <span className="flex min-w-0 items-center gap-2">
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[#9FC0C6]" />
                  {!isCompact && <span className="truncate">View live store</span>}
                </span>
                {!isCompact && (
                  <span
                    className="h-2 w-2 shrink-0 rounded-full bg-[#6bc324] shadow-[0_0_8px_rgba(107,195,36,0.75)]"
                    aria-hidden
                  />
                )}
              </a>
            </div>
          )}
        </div>

        {/* Bottom Dock: Settings + Expand Trigger (when collapsed) + Profile Floating Menu */}
        <div
          className={cn(
            'shrink-0 space-y-1 border-t border-white/12 py-3',
            isCompact ? 'px-2.5' : 'px-3',
          )}
        >
          {isCompact && !isDrawer && (
            <button
              type="button"
              onClick={toggleCollapsed}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="flex h-[36px] w-full cursor-pointer items-center justify-center rounded-[10px] text-[#A8CAD0] transition-colors hover:bg-white/10 hover:text-white"
            >
              <PanelLeftOpen className="h-[17px] w-[17px]" />
            </button>
          )}

          <Link
            to="/settings"
            title={isCompact ? 'Settings' : undefined}
            onClick={() => setMobileOpen(false)}
            className={cn(
              'group relative flex h-[40px] items-center rounded-[12px] text-[13.5px] transition-all duration-150',
              isCompact ? 'justify-center px-0' : 'gap-2.5 px-2.5',
              isSectionActive('/settings')
                ? 'bb-rail-glass-active font-semibold text-white'
                : 'border border-transparent font-medium text-[#C3D8DC] hover:border-white/[0.08] hover:bg-white/[0.06] hover:text-white',
            )}
          >
            <span
              className={cn(
                'flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] transition-all duration-150',
                isSectionActive('/settings')
                  ? 'bg-[#FFBC11]/18 text-[#FFBC11] ring-1 ring-[#FFBC11]/35 shadow-[inset_0_1px_0_rgba(255,236,179,0.28)]'
                  : 'text-[#8BB1B9] group-hover:bg-white/[0.07] group-hover:text-[#F6F4EE]',
              )}
            >
              <Settings
                strokeWidth={isSectionActive('/settings') ? 2.1 : 1.75}
                className="h-[16px] w-[16px]"
              />
            </span>
            {!isCompact && <span>Settings</span>}
          </Link>

          {/* Profile Trigger + Floating Widget Above */}
          <div data-profile-menu="true" className="relative">
            {profileOpen && (
              <div
                role="menu"
                aria-label="Account options"
                className={cn(
                  'absolute bottom-full z-50 mb-2.5 w-[248px] overflow-hidden rounded-[14px] border border-[#DEDBD0] bg-white p-1.5 text-[#1B1D1A] shadow-[0_18px_40px_-12px_rgba(3,40,46,0.32)]',
                  isCompact ? 'left-0' : 'left-0 right-0 w-auto min-w-[228px]',
                )}
              >
                <div className="rounded-[10px] bg-[#FAF8F3] px-3 py-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[13px] font-semibold text-[#1B1D1A]">
                      {store.name}
                    </span>
                    <span className="shrink-0 rounded-full bg-[#E6EFF0] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.03em] text-[#064652]">
                      {store.planCode}
                    </span>
                  </div>
                  {userEmail && (
                    <p className="mt-0.5 truncate text-[11.5px] text-[#646660]">{userEmail}</p>
                  )}
                  <p className="mt-1 truncate font-mono text-[10.5px] text-[#646660]">
                    {store.domain}
                  </p>
                </div>

                <div className="mt-1 space-y-0.5">
                  <a
                    href={liveStoreUrl}
                    target="_blank"
                    rel="noreferrer"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[#1B1D1A] transition-colors hover:bg-[#F6F4EE]"
                  >
                    <ExternalLink className="h-4 w-4 text-[#646660]" />
                    View live store
                  </a>
                  <Link
                    to="/settings/billing"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      setMobileOpen(false);
                    }}
                    className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[#1B1D1A] transition-colors hover:bg-[#F6F4EE]"
                  >
                    <CreditCard className="h-4 w-4 text-[#646660]" />
                    Billing &amp; plan
                  </Link>
                  <Link
                    to="/settings"
                    role="menuitem"
                    onClick={() => {
                      setProfileOpen(false);
                      setMobileOpen(false);
                    }}
                    className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[#1B1D1A] transition-colors hover:bg-[#F6F4EE]"
                  >
                    <Settings className="h-4 w-4 text-[#646660]" />
                    Store settings
                  </Link>
                  <a
                    href={`${MARKETING_URL}/contact`}
                    target="_blank"
                    rel="noreferrer"
                    role="menuitem"
                    onClick={() => setProfileOpen(false)}
                    className="flex items-center gap-2.5 rounded-[8px] px-3 py-2 text-[13px] font-medium text-[#1B1D1A] transition-colors hover:bg-[#F6F4EE]"
                  >
                    <HelpCircle className="h-4 w-4 text-[#646660]" />
                    Help &amp; support
                  </a>
                </div>

                <div className="my-1 border-t border-[#EAE8DF]" />

                <button
                  type="button"
                  role="menuitem"
                  onClick={() => void handleSignOut()}
                  className="flex w-full cursor-pointer items-center gap-2.5 rounded-[8px] px-3 py-2 text-left text-[13px] font-semibold text-[#A8341F] transition-colors hover:bg-[#FDECE8]"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            )}

            <button
              type="button"
              aria-haspopup="menu"
              aria-expanded={profileOpen}
              title={isCompact ? `${store.name}${userEmail ? ` · ${userEmail}` : ''}` : undefined}
              onClick={() => setProfileOpen((prev) => !prev)}
              className={cn(
                'flex w-full cursor-pointer items-center rounded-[13px] border border-white/[0.11] bg-white/[0.06] p-1.5 text-left backdrop-blur-md transition-all hover:border-white/[0.18] hover:bg-white/[0.11]',
                isCompact ? 'justify-center' : 'gap-2.5 pr-2.5',
                profileOpen && 'bb-rail-glass-active border-[#FFBC11]/45',
              )}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-gradient-to-br from-[#ffcd4d] to-[#ffbc11] text-[12px] font-bold text-[#03282e] shadow-[inset_0_1px_0_rgba(255,255,255,0.5)]">
                {initials}
              </span>
              {!isCompact && (
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] font-semibold leading-tight text-white">
                    {store.name}
                  </div>
                  <div className="truncate text-[11px] leading-tight text-[#A6C4CA]">
                    {userEmail || store.domain}
                  </div>
                </div>
              )}
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="bb-admin-portal flex min-h-screen bg-[#F6F4EE] text-[#1B1D1A]">
      {/* Desktop Full-Height Brand Teal Left Rail (NO Top Bar!) */}
      <aside
        className={cn(
          'hidden shrink-0 transition-[width] duration-200 ease-out lg:sticky lg:top-0 lg:block lg:h-screen',
          collapsed ? 'w-[70px]' : 'w-[252px]',
        )}
      >
        {renderRailContent(false)}
      </aside>

      {/* Mobile Drawer Backdrop + Rail */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            className="fixed inset-0 cursor-pointer border-0 bg-[#03282e]/50 backdrop-blur-[2px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[262px]">{renderRailContent(true)}</aside>
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile-only compact trigger strip (hidden on desktop — ZERO desktop top bar!) */}
        <div className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-[#DEDBD0] bg-[#F6F4EE]/95 px-3 backdrop-blur-md lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation menu"
            className="inline-flex h-8 w-8 cursor-pointer items-center justify-center rounded-[8px] border border-[#DEDBD0] bg-white text-[#064652]"
          >
            <Menu className="h-4 w-4" />
          </button>
          <img
            src="/brand/bb-wordmark-light.svg"
            alt="BillionBiz"
            className="h-5 w-auto object-contain"
          />
          <a
            href={liveStoreUrl}
            target="_blank"
            rel="noreferrer"
            aria-label="View live store"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#DEDBD0] bg-white text-[#064652]"
          >
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-9 lg:py-8">
          <div className="mx-auto max-w-[1320px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
