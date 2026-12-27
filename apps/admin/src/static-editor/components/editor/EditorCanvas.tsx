import React, { useRef, useState, useEffect, Suspense, lazy } from 'react';
import { useLandingEditorStore } from '../../store/landingEditorStore';
import { useSiteStore } from '../../store/siteStore';
import { PageLoaderRenderer } from './ui/PageLoaderRenderer';
import styles from '../../pages/editor/EditorLayout.module.css';

const SettingsRenderer = lazy(() =>
  import('./SettingsRenderer').then((m) => ({ default: m.SettingsRenderer })),
);
const StoreBrandRenderer = lazy(() =>
  import('./StoreBrandRenderer').then((m) => ({ default: m.StoreBrandRenderer })),
);
const SeoGrowthRenderer = lazy(() =>
  import('./SeoGrowthRenderer').then((m) => ({ default: m.SeoGrowthRenderer })),
);

import { AddComponentModal } from './engine/AddComponentModal';
import { PresetModal } from './engine/PresetModal';

function resolveStorefrontBaseUrl(): string {
  const configured = (
    import.meta as unknown as { env?: { VITE_STOREFRONT_URL?: string } }
  ).env?.VITE_STOREFRONT_URL?.trim();
  if (configured) return configured.replace(/\/$/, '');
  if (typeof window !== 'undefined') {
    const { hostname } = window.location;
    if (hostname === 'localhost' || hostname === '127.0.0.1') {
      return 'http://localhost:3001';
    }
    if (hostname.startsWith('admin.')) {
      return `https://shop.${hostname.slice('admin.'.length)}`;
    }
  }
  return '';
}

const STOREFRONT_BASE_URL = resolveStorefrontBaseUrl();

/**
 * Exact EditorCanvas shell from old/billionbiz-static wired to preview the REAL
 * multi-tenant e-commerce storefront project (`apps/storefront`) inside a live
 * iframe with instant 0ms postMessage synchronization.
 */
export const EditorCanvas: React.FC = () => {
  const {
    isRightSidebarOpen,
    isLeftSidebarCollapsed,
    isFullPageMode,
    activePanel,
    device,
    selectedPageId,
    designSection,
    pagesNavLevel,
  } = useLandingEditorStore();
  const { pages, theme, settings } = useSiteStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const [containerSize, setContainerSize] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  useEffect(() => {
    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerSize({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    if (containerRef.current) resizeObserver.observe(containerRef.current);
    return () => resizeObserver.disconnect();
  }, []);

  const activeStore =
    (typeof window !== 'undefined'
      ? (window as unknown as { __BILLIONBIZ_ACTIVE_STORE__?: { slug: string; name: string } })
          .__BILLIONBIZ_ACTIVE_STORE__
      : undefined) || null;

  const isGlobalComponent = Boolean(selectedPageId && selectedPageId.endsWith('-global'));
  const homePage = pages.find((p) => p.id === 'landing-page') || pages[0];
  const previewPage =
    pagesNavLevel === 'list' ||
    !selectedPageId ||
    activePanel === 'design' ||
    activePanel === 'design-experience' ||
    isGlobalComponent
      ? homePage
      : pages.find((p) => p.id === selectedPageId) || homePage;

  const targetPath = previewPage?.path || '/';
  const storeSlug = activeStore?.slug || '';
  const iframeSrc = storeSlug
    ? `${STOREFRONT_BASE_URL}${targetPath}?store=${encodeURIComponent(storeSlug)}&preview=draft`
    : `${STOREFRONT_BASE_URL}${targetPath}?preview=draft`;

  const targetOrigin = (() => {
    try {
      return STOREFRONT_BASE_URL ? new URL(STOREFRONT_BASE_URL).origin : '*';
    } catch {
      return '*';
    }
  })();

  const syncToStorefront = () => {
    const win = iframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      {
        type: 'BILLIONBIZ_EDITOR:THEME',
        theme: {
          colors: {
            primary: theme?.colors?.primary || '#03313A',
            accent: theme?.colors?.secondary || '#FFBC11',
            background: theme?.colors?.background || '#FFFFFF',
            heading: theme?.colors?.text || '#111827',
            body: theme?.colors?.text || '#111827',
          },
        },
      },
      targetOrigin,
    );
    win.postMessage(
      {
        type: 'BILLIONBIZ_EDITOR:HEADER',
        header: {
          logoText: settings?.brandName || activeStore?.name,
          announcementEnabled: settings?.announcementBarEnabled !== false,
          announcementText: settings?.announcementBarText || '',
        },
      },
      targetOrigin,
    );
    win.postMessage(
      {
        type: 'BILLIONBIZ_EDITOR:FOOTER',
        footer: {
          tagline: settings?.footerTagline,
          copyright: settings?.footerCopyright,
        },
      },
      targetOrigin,
    );
  };

  // Live 0ms push on every theme/settings change inside /editor
  useEffect(() => {
    syncToStorefront();
  }, [theme, settings, selectedPageId]);

  const renderRealStorefrontFrame = (deviceType: 'desktop' | 'tablet' | 'mobile') => {
    const isExpandedMode = isFullPageMode || (!isRightSidebarOpen && isLeftSidebarCollapsed);
    const availableWidth = isExpandedMode
      ? containerSize.width
      : Math.max(containerSize.width - (containerSize.width <= 1024 ? 12 : 24), 320);

    const frameWidth =
      deviceType === 'mobile'
        ? '375px'
        : deviceType === 'tablet'
          ? '768px'
          : `${Math.min(Math.max(availableWidth, 320), 1440)}px`;

    return (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'stretch',
          padding: isFullPageMode ? 0 : '12px',
          background: 'var(--bb-bg-stage, #F3F4F6)',
          boxSizing: 'border-box',
        }}
      >
        <div
          style={{
            position: 'relative',
            width: frameWidth,
            maxWidth: '100%',
            height: '100%',
            background: '#ffffff',
            borderRadius: isFullPageMode ? 0 : '14px',
            border: isFullPageMode ? 'none' : '1px solid #d9ddda',
            boxShadow: isFullPageMode ? 'none' : '0 4px 12px rgba(20,30,25,0.07)',
            overflow: 'hidden',
          }}
        >
          <iframe
            ref={iframeRef}
            title="Real Storefront Preview"
            src={iframeSrc}
            onLoad={syncToStorefront}
            style={{ width: '100%', height: '100%', border: 0, background: '#ffffff' }}
          />
          {(activePanel === 'design' || activePanel === 'design-experience') &&
            designSection === 'loader' &&
            settings.loaderEnabled !== false && (
              <PageLoaderRenderer
                settings={settings}
                mode="canvas"
                deviceWidth={
                  deviceType === 'mobile'
                    ? 'mobile'
                    : deviceType === 'tablet'
                      ? 'tablet'
                      : 'desktop'
                }
              />
            )}
        </div>
      </div>
    );
  };

  const renderCanvasContent = () => {
    const renderFallback = (
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          height: '100%',
          minHeight: '300px',
          color: '#767771',
          fontSize: '13px',
        }}
      >
        Loading view...
      </div>
    );

    switch (activePanel) {
      case 'settings':
        return (
          <Suspense fallback={renderFallback}>
            <SettingsRenderer />
          </Suspense>
        );
      case 'brand':
      case 'store-brand':
        return (
          <Suspense fallback={renderFallback}>
            <StoreBrandRenderer />
          </Suspense>
        );
      case 'seo-growth':
        return (
          <Suspense fallback={renderFallback}>
            <SeoGrowthRenderer />
          </Suspense>
        );
      default:
        return renderRealStorefrontFrame(
          device === 'mobile' ? 'mobile' : device === 'tablet' ? 'tablet' : 'desktop',
        );
    }
  };

  return (
    <div
      ref={containerRef}
      className={`${styles.canvasArea} ${isRightSidebarOpen ? styles.canvasShrink : ''}`}
    >
      {renderCanvasContent()}
      <AddComponentModal />
      <PresetModal />
    </div>
  );
};
