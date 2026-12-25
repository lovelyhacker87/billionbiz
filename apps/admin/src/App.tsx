import type { PlanCode } from '@billionbiz/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  Outlet,
  RouterProvider,
  createRootRoute,
  createRoute,
  createRouter,
  useNavigate,
} from '@tanstack/react-router';
import { Loader2 } from 'lucide-react';
import { createContext, useContext, useEffect, useState } from 'react';
import { AdminLayout } from './components/layout/AdminLayout';
import { VisualEditorRoute } from './features/editor/VisualEditorRoute';
import { v1Api } from './lib/api';
import { OnboardingFlow } from './pages/OnboardingFlow';
import { AnalyticsPage } from './pages/admin/AnalyticsPage';
import { BillingPage } from './pages/admin/BillingPage';
import { CollectionsPage } from './pages/admin/CollectionsPage';
import { CustomersPage } from './pages/admin/CustomersPage';
import { DiscountsPage } from './pages/admin/DiscountsPage';
import { HomePage } from './pages/admin/HomePage';
import { InventoryPage } from './pages/admin/InventoryPage';
import {
  OnlineStoreOverviewPage,
  StorePagesListPage,
  ThemesEditorPage,
} from './pages/admin/OnlineStorePages';
import { OrdersPage } from './pages/admin/OrdersPage';
import { PluginDetailPage } from './pages/admin/PluginDetailPage';
import { PluginsPage } from './pages/admin/PluginsPage';
import { ProductsPage } from './pages/admin/ProductsPage';
import { SettingsPage } from './pages/admin/SettingsPage';
import { StoreOperationsPage } from './pages/admin/StoreOperationsPage';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

export interface ActiveStoreInfo {
  id?: string;
  name: string;
  slug: string;
  domain: string;
  planCode: PlanCode;
}

const AuthCtx = createContext<{
  store: ActiveStoreInfo | null;
  checking: boolean;
  setStore: (next: ActiveStoreInfo | null) => void;
}>({
  store: null,
  checking: true,
  setStore: () => {},
});

export function useActiveStore() {
  return useContext(AuthCtx);
}

/**
 * Strict session guard — NEVER allows anonymous access to Admin Portal or /editor.
 * Redirects unauthenticated visitors straight to /login.
 */
function RequireAuth({ children }: { children: (store: ActiveStoreInfo) => React.ReactNode }) {
  const { store, checking, setStore } = useActiveStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (checking) return;
    if (!store) {
      navigate({ to: '/login', replace: true });
    }
  }, [checking, store, navigate]);

  useEffect(() => {
    let active = true;
    if (store) return;
    v1Api
      .getMe()
      .then((me) => {
        if (!active) return;
        const activeStore = me.stores.find((s) => s.status === 'ACTIVE');
        if (activeStore) {
          setStore({
            id: activeStore.id,
            name: activeStore.name,
            slug: activeStore.slug,
            domain: activeStore.subdomainUrl,
            planCode: 'STARTER',
          });
        } else {
          navigate({ to: '/onboarding', replace: true });
        }
      })
      .catch(() => {
        if (active) navigate({ to: '/login', replace: true });
      });
    return () => {
      active = false;
    };
  }, [store, setStore, navigate]);

  if (checking || !store) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--bb-bg)] text-[var(--bb-text-secondary)]">
        <div className="flex items-center gap-2.5 text-[14px] font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-[var(--bb-primary)]" />
          <span>Verifying session...</span>
        </div>
      </div>
    );
  }

  return <>{children(store)}</>;
}

const rootRoute = createRootRoute({
  component: () => <Outlet />,
});

// Auth / Onboarding Routes
function LoginRouteComponent() {
  const navigate = useNavigate();
  const { setStore } = useActiveStore();
  return (
    <OnboardingFlow
      key="login"
      mode="login"
      onComplete={(nextStore) => {
        setStore(nextStore);
        navigate({ to: '/', replace: true });
      }}
    />
  );
}

function RegisterRouteComponent() {
  const navigate = useNavigate();
  const { setStore } = useActiveStore();
  return (
    <OnboardingFlow
      key="register"
      mode="register"
      onComplete={(nextStore) => {
        setStore(nextStore);
        navigate({ to: '/', replace: true });
      }}
    />
  );
}

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginRouteComponent,
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  component: RegisterRouteComponent,
});

const onboardingRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/onboarding',
  component: RegisterRouteComponent,
});

// Strict Authenticated Admin Shell (NO anonymous access!)
function AdminShellLayoutRoute() {
  const navigate = useNavigate();
  const { setStore } = useActiveStore();

  return (
    <RequireAuth>
      {(store) => (
        <AdminLayout
          store={store}
          onSignOut={() => {
            setStore(null);
            queryClient.clear();
            navigate({ to: '/login', replace: true });
          }}
        >
          <Outlet />
        </AdminLayout>
      )}
    </RequireAuth>
  );
}

const adminLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: 'admin-layout',
  component: AdminShellLayoutRoute,
});

const homeRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/',
  component: function HomeRoute() {
    const { store } = useActiveStore();
    return store ? <HomePage store={store} /> : null;
  },
});

const ordersRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/orders',
  component: OrdersPage,
});

const productsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/products',
  component: ProductsPage,
});

const collectionsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/products/collections',
  component: CollectionsPage,
});

const inventoryRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/products/inventory',
  component: InventoryPage,
});

const customersRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/customers',
  component: CustomersPage,
});

const discountsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/discounts',
  component: DiscountsPage,
});

const analyticsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/analytics',
  component: AnalyticsPage,
});

const onlineStoreRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/online-store',
  component: function OnlineStoreRoute() {
    const { store } = useActiveStore();
    return store ? <OnlineStoreOverviewPage storeSlug={store.slug} domain={store.domain} /> : null;
  },
});

const pagesRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/online-store/pages',
  component: StorePagesListPage,
});

const themesRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/online-store/themes',
  component: function ThemesRoute() {
    const { store } = useActiveStore();
    return store ? <ThemesEditorPage storeSlug={store.slug} /> : null;
  },
});

const pluginsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/plugins',
  component: PluginsPage,
});

const pluginDetailRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/plugins/$pluginKey',
  component: function PluginDetailRouteComponent() {
    const { pluginKey } = pluginDetailRoute.useParams();
    return <PluginDetailPage pluginKey={pluginKey} />;
  },
});

const settingsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/settings',
  component: function SettingsRoute() {
    const { store } = useActiveStore();
    return store ? <SettingsPage store={store} /> : null;
  },
});

// Canonical Blueprint Live Visual /editor Routes (60fps postMessage bridge -> real apps/storefront iframe)
const editorStoreRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/stores/$storeId/editor',
  component: function StoreEditorParamRoute() {
    const { storeId } = editorStoreRoute.useParams();
    return <RequireAuth>{() => <VisualEditorRoute storeId={storeId} />}</RequireAuth>;
  },
});

const storeDashboardRedirectRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/stores/$storeId/dashboard',
  component: function StoreDashboardParamRoute() {
    const navigate = useNavigate();
    useEffect(() => {
      navigate({ to: '/', replace: true });
    }, [navigate]);
    return null;
  },
});

const editorIndexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/editor',
  component: function EditorIndexRoute() {
    return (
      <RequireAuth>
        {(store) =>
          store.id ? (
            <VisualEditorRoute storeId={store.id} />
          ) : (
            <div className="p-8 text-sm">Loading store editor…</div>
          )
        }
      </RequireAuth>
    );
  },
});

const editorTabRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/editor/$tab',
  component: function EditorTabRoute() {
    return (
      <RequireAuth>
        {(store) =>
          store.id ? (
            <VisualEditorRoute storeId={store.id} />
          ) : (
            <div className="p-8 text-sm">Loading store editor…</div>
          )
        }
      </RequireAuth>
    );
  },
});

const billingRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/settings/billing',
  component: function BillingRoute() {
    const { store } = useActiveStore();
    return store?.id ? <BillingPage storeId={store.id} /> : null;
  },
});

const operationsRoute = createRoute({
  getParentRoute: () => adminLayoutRoute,
  path: '/operations',
  component: StoreOperationsPage,
});

const routeTree = rootRoute.addChildren([
  loginRoute,
  registerRoute,
  onboardingRoute,
  editorStoreRoute,
  storeDashboardRedirectRoute,
  editorIndexRoute,
  editorTabRoute,
  adminLayoutRoute.addChildren([
    homeRoute,
    ordersRoute,
    productsRoute,
    collectionsRoute,
    inventoryRoute,
    customersRoute,
    discountsRoute,
    analyticsRoute,
    onlineStoreRoute,
    pagesRoute,
    themesRoute,
    pluginsRoute,
    pluginDetailRoute,
    settingsRoute,
    billingRoute,
    operationsRoute,
  ]),
]);

const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}

export function App() {
  const [store, setStore] = useState<ActiveStoreInfo | null>(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    v1Api
      .getMe()
      .then((me) => {
        if (!active) return;
        const activeStore = me.stores.find((s) => s.status === 'ACTIVE');
        if (activeStore) {
          setStore({
            id: activeStore.id,
            name: activeStore.name,
            slug: activeStore.slug,
            domain: activeStore.subdomainUrl,
            planCode: 'STARTER',
          });
        } else {
          setStore(null);
        }
      })
      .catch(() => {
        if (active) setStore(null);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthCtx.Provider value={{ store, checking, setStore }}>
        <RouterProvider router={router} />
      </AuthCtx.Provider>
    </QueryClientProvider>
  );
}
