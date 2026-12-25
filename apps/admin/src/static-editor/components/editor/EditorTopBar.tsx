import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ArrowLeft, LogOut, Undo, Redo, Monitor, Tablet, Smartphone, Columns,
  Sparkles, Save, ExternalLink, UploadCloud, ChevronDown,
  CheckCircle2, Palette, Settings, Store, History,
  Maximize2, Minimize2, Library, LayoutTemplate
} from 'lucide-react';
import { useLandingEditorStore } from '../../store/landingEditorStore';
import {
  useSiteStore,
  isHeaderComponent,
  isFooterComponent,
  isHomepageBodySection
} from '../../store/siteStore';
import { useThemeHistoryStore } from '../../store/themeHistoryStore';
import { useSiteHistoryStore } from '../../store/siteHistoryStore';
import { CommandPaletteModal } from './topbar/CommandPaletteModal';
import { AiAssistantDrawer } from './topbar/AiAssistantDrawer';
import { GuidedSetupModal } from './topbar/GuidedSetupModal';
import { PublishModal } from './topbar/PublishModal';
import { HistoryModal } from './topbar/HistoryModal';
import { HealthScorePopovers } from './topbar/HealthScorePopovers';
import { PageSelectorDropdown } from './topbar/PageSelectorDropdown';
import { MoreOptionsMenu } from './topbar/MoreOptionsMenu';
import { useEditorContextStore } from '../../store/editorContextStore';
import { AuditButton } from './topbar/AuditButton';
import { VersionCompareModal } from './engine/VersionCompareModal';
import { usePdpStore } from './pdp/pdpStore';
import { StoreTemplatesGallery } from './templates/StoreTemplatesGallery';
import { ExitEditorConfirmModal } from './ui/ExitEditorConfirmModal';
import styles from './topbar/topbar.module.css';

const PdpTopbarProductSelector: React.FC = () => {
  const { products, selectedProductId, selectProduct } = usePdpStore();

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginLeft: '4px' }}>
      <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 600 }}>Product:</span>
      <select
        value={selectedProductId}
        onChange={(e) => selectProduct(e.target.value)}
        style={{
          padding: '2px 6px',
          borderRadius: '4px',
          border: '1px solid #cbd5e1',
          background: '#ffffff',
          fontSize: '11px',
          fontWeight: 600,
          color: '#0f172a',
          outline: 'none',
          cursor: 'pointer',
          maxWidth: '130px',
        }}
        title="Switch product to test dynamic content rendering"
      >
        {products.map(p => (
          <option key={p.id} value={p.id}>
            {p.name}
          </option>
        ))}
      </select>
    </div>
  );
};

export const EditorTopBar: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const {
    device,
    setDevice,
    activePanel,
    selectedPageId,
    pagesNavLevel,
    isFullPageMode,
    setFullPageMode,
    setActivePanel,
    isRightSidebarOpen,
    setRightSidebarOpen,
    setAddSectionWidgetOpen,
  } = useLandingEditorStore();

  const {
    pages,
    theme,
    settings,
    undoTheme,
    redoTheme,
    undoSite,
    redoSite,
    hasUnsavedChanges,
    markSaved,
    lastPublishedSnapshots,
    publishPage,
  } = useSiteStore();
  const { canUndo: canUndoTheme, canRedo: canRedoTheme } = useThemeHistoryStore();
  const { canUndo: canUndoSite, canRedo: canRedoSite } = useSiteHistoryStore();
  const pdpStore = usePdpStore();

  // Dialog & Drawer States
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isAiDrawerOpen, setIsAiDrawerOpen] = useState(false);
  const [isSetupModalOpen, setIsSetupModalOpen] = useState(false);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isHistoryModalOpen, setIsHistoryModalOpen] = useState(false);
  const [isVersionCompareOpen, setIsVersionCompareOpen] = useState(false);
  const [isTemplatesModalOpen, setIsTemplatesModalOpen] = useState(false);
  const [isExitConfirmOpen, setIsExitConfirmOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const activePage = pages.find((p) => p.id === selectedPageId) || pages[0];
  const isPages = activePanel === 'pages';
  const isPagesList = isPages && pagesNavLevel === 'list';
  const isPageEditor = isPages && pagesNavLevel === 'page-detail';
  const isTheme = activePanel === 'design' || activePanel === 'design-experience';
  const isStoreBrand = activePanel === 'brand' || activePanel === 'store-brand';
  const isSettings = activePanel === 'settings';
  const isLandingPageEditor =
    !location.pathname.startsWith('/editor/pages') &&
    (location.pathname.startsWith('/editor/landing-page') || (isPageEditor && selectedPageId === 'landing-page'));

  // Helper to determine status and baseline per editing scope
  const getPublishScopeState = () => {
    const landingPage = pages.find((p) => p.id === 'landing-page') || pages[0];

    if (selectedPageId === 'header-global') {
      const currentSections = (landingPage?.sections || []).filter(isHeaderComponent);
      const snapshot = lastPublishedSnapshots?.['header-global'];
      const hasBaseline = Boolean(snapshot?.publishedAt && Array.isArray(snapshot?.sections));
      const hasUnpublished = Boolean(
        !hasBaseline ||
        JSON.stringify(currentSections) !== JSON.stringify(snapshot?.sections || [])
      );
      const isLive = Boolean(hasBaseline && !hasUnpublished && !hasUnsavedChanges);
      const isSavedDraft = Boolean(!isLive && !hasUnsavedChanges);
      return { isLive, isSavedDraft, hasUnpublished, name: 'Global Header' };
    }

    if (selectedPageId === 'footer-global') {
      const currentSections = (landingPage?.sections || []).filter(isFooterComponent);
      const snapshot = lastPublishedSnapshots?.['footer-global'];
      const hasBaseline = Boolean(snapshot?.publishedAt && Array.isArray(snapshot?.sections));
      const hasUnpublished = Boolean(
        !hasBaseline ||
        JSON.stringify(currentSections) !== JSON.stringify(snapshot?.sections || [])
      );
      const isLive = Boolean(hasBaseline && !hasUnpublished && !hasUnsavedChanges);
      const isSavedDraft = Boolean(!isLive && !hasUnsavedChanges);
      return { isLive, isSavedDraft, hasUnpublished, name: 'Global Footer' };
    }

    if (selectedPageId === 'landing-page') {
      const currentSections = (landingPage?.sections || []).filter(isHomepageBodySection);
      const snapshot = landingPage?.lastPublishedSnapshot || lastPublishedSnapshots?.['landing-page'];
      const hasBaseline = Boolean(snapshot?.publishedAt && Array.isArray(snapshot?.sections));
      const hasUnpublished = Boolean(
        !hasBaseline ||
        JSON.stringify(currentSections) !== JSON.stringify(snapshot?.sections || []) ||
        JSON.stringify(landingPage?.pageProps || {}) !== JSON.stringify(snapshot?.pageProps || {})
      );
      const isLive = Boolean(landingPage?.status === 'published' && hasBaseline && !hasUnpublished && !hasUnsavedChanges);
      const isSavedDraft = Boolean(!isLive && !hasUnsavedChanges);
      return { isLive, isSavedDraft, hasUnpublished, name: 'Homepage' };
    }

    const targetPage = pages.find((p) => p.id === selectedPageId) || landingPage;
    const snapshot = targetPage?.lastPublishedSnapshot || (targetPage ? lastPublishedSnapshots?.[targetPage.id] : null);
    const hasBaseline = Boolean(snapshot?.publishedAt && Array.isArray(snapshot?.sections));
    const hasUnpublished = Boolean(
      !hasBaseline ||
      (targetPage && (
        JSON.stringify(targetPage.sections) !== JSON.stringify(snapshot?.sections) ||
        JSON.stringify(targetPage.pageProps || {}) !== JSON.stringify(snapshot?.pageProps || {})
      ))
    );
    const isLive = Boolean(targetPage?.status === 'published' && hasBaseline && !hasUnpublished && !hasUnsavedChanges);
    const isSavedDraft = Boolean(!isLive && !hasUnsavedChanges);
    return { isLive, isSavedDraft, hasUnpublished, name: targetPage?.name || 'Page' };
  };

  const { name: activeScopeName } = getPublishScopeState();

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((current) => (current === msg ? null : current));
    }, 3200);
  };

  const handleSave = () => {
    // Sync composable Header state to siteStore
    try {
      useEditorContextStore.getState().syncHeaderToSiteStore();
    } catch (e) {
      console.warn('Could not sync header state:', e);
    }

    if (isTheme) {
      markSaved();
      showToast('Design system changes saved');
      return;
    }
    if (isStoreBrand) {
      markSaved();
      showToast('Brand settings saved');
      return;
    }
    if (isSettings) {
      markSaved();
      showToast('System settings saved successfully');
      return;
    }
    if (isPageEditor) {
      markSaved();
      showToast(`${activeScopeName} draft saved successfully`);
      return;
    }
    if (!hasUnsavedChanges) {
      showToast('All changes already saved to draft');
      return;
    }
    markSaved();
    showToast('Draft edits saved successfully');
  };

  // Auto-save effect
  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const autoSaveTimer = setTimeout(() => {
      try {
        useEditorContextStore.getState().syncHeaderToSiteStore();
      } catch (e) {
        console.warn('Could not sync header state:', e);
      }
      markSaved();
      if (isTheme) {
        showToast('Design auto-saved');
      } else if (isStoreBrand) {
        showToast('Brand settings auto-saved');
      } else if (isSettings) {
        showToast('Settings auto-saved');
      } else if (isPageEditor) {
        showToast(`${activeScopeName} auto-saved`);
      } else {
        showToast('Draft auto-saved');
      }
    }, 4000);

    return () => clearTimeout(autoSaveTimer);
  }, [hasUnsavedChanges, pages, theme, settings, markSaved, isTheme, isStoreBrand, isSettings, isPageEditor, activeScopeName]);

  const editorEngineStore = useEditorContextStore();
  const isGlobalHeaderOrFooter = selectedPageId === 'header-global' || selectedPageId === 'footer-global';

  // Keyboard Shortcuts: Ctrl/Cmd+K for Command Palette, Ctrl+S for Save, Ctrl+Z/Y for undo/redo, Alt+1..4 for tabs, Escape for panels/modals
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const isMac = typeof navigator !== 'undefined' && navigator.platform?.toUpperCase().includes('MAC');
      const modifier = isMac ? e.metaKey : e.ctrlKey;

      if (e.key === 'Escape') {
        if (isCommandPaletteOpen) {
          setIsCommandPaletteOpen(false);
          return;
        }
        if (isAiDrawerOpen) {
          setIsAiDrawerOpen(false);
          return;
        }
        if (isHistoryModalOpen) {
          setIsHistoryModalOpen(false);
          return;
        }
        if (isPublishModalOpen) {
          setIsPublishModalOpen(false);
          return;
        }
        if (isSetupModalOpen) {
          setIsSetupModalOpen(false);
          return;
        }
        if (isRightSidebarOpen) {
          setRightSidebarOpen(false);
          return;
        }
      }

      // Quick tab switching: Alt+1 (Pages), Alt+2 (Brand), Alt+3 (Design), Alt+4 (Settings)
      if (e.altKey && !modifier && !e.shiftKey) {
        if (e.key === '1') {
          e.preventDefault();
          setActivePanel('pages');
          return;
        }
        if (e.key === '2') {
          e.preventDefault();
          setActivePanel('brand');
          return;
        }
        if (e.key === '3') {
          e.preventDefault();
          setActivePanel('design');
          return;
        }
        if (e.key === '4') {
          e.preventDefault();
          setActivePanel('settings');
          return;
        }
      }

      if (modifier && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
        return;
      }

      const target = e.target as HTMLElement | null;
      if (target) {
        const tagName = target.tagName?.toLowerCase();
        if (tagName === 'textarea') return;
        if (tagName === 'input') {
          const inputType = (target as HTMLInputElement).type?.toLowerCase();
          if (['text', 'password', 'search', 'email', 'url', 'number'].includes(inputType)) {
            return;
          }
        }
      }

      if (modifier) {
        if (e.key.toLowerCase() === 's') {
          e.preventDefault();
          handleSave();
          return;
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    undoTheme, redoTheme, hasUnsavedChanges, isSettings, isStoreBrand,
    isCommandPaletteOpen, isAiDrawerOpen, isHistoryModalOpen, isPublishModalOpen, isSetupModalOpen,
    isRightSidebarOpen, setRightSidebarOpen, setActivePanel, isGlobalHeaderOrFooter, selectedPageId, editorEngineStore
  ]);

  const handlePublish = () => {
    if (selectedPageId === 'header-global') {
      try {
        useEditorContextStore.getState().syncHeaderToSiteStore();
      } catch (error) {
        console.warn('Could not sync header state before publish:', error);
      }
    }
    if (selectedPageId === 'landing-page') {
      setIsPublishModalOpen(true);
    } else {
      const targetId = selectedPageId === 'header-global'
        ? 'header-global'
        : selectedPageId === 'footer-global'
          ? 'footer-global'
          : activePage?.id;
      if (targetId) {
        publishPage(targetId);
        showToast(`Published "${activeScopeName}" to live storefront!`);
      }
    }
  };

  const handlePreview = () => {
    const previewPath = activePage?.path || '/';
    window.open(previewPath, '_blank');
    showToast('Opening storefront preview in new tab...');
  };

  const storeName = settings.storeName || settings.siteName || 'Shoum';
  const cleanStoreName = storeName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'shoum';
  const storeUrl = settings.storeUrl || settings.storeDomain || `${cleanStoreName}.billionbiz.store`;

  const isPdpEditor = isPageEditor && selectedPageId === 'product-details-page';

  const undoDisabled = isTheme
    ? !canUndoTheme
    : isGlobalHeaderOrFooter
    ? editorEngineStore.history.past.length === 0
    : isPdpEditor
    ? pdpStore.history.past.length === 0
    : !canUndoSite;

  const redoDisabled = isTheme
    ? !canRedoTheme
    : isGlobalHeaderOrFooter
    ? editorEngineStore.history.future.length === 0
    : isPdpEditor
    ? pdpStore.history.future.length === 0
    : !canRedoSite;

  const handleTopBarUndo = () => {
    if (isTheme) {
      undoTheme();
      showToast('Undone design change');
    } else if (isGlobalHeaderOrFooter) {
      editorEngineStore.undo();
      showToast(`Undone ${selectedPageId === 'header-global' ? 'header' : 'footer'} edit`);
    } else if (isPdpEditor) {
      pdpStore.undo();
      showToast('Undone PDP change');
    } else if (canUndoSite) {
      undoSite();
      showToast(`Undone ${isSettings ? 'settings' : isStoreBrand ? 'brand' : 'page'} edit`);
    }
  };

  const handleTopBarRedo = () => {
    if (isTheme) {
      redoTheme();
      showToast('Redone design change');
    } else if (isGlobalHeaderOrFooter) {
      editorEngineStore.redo();
      showToast(`Redone ${selectedPageId === 'header-global' ? 'header' : 'footer'} edit`);
    } else if (isPdpEditor) {
      pdpStore.redo();
      showToast('Redone PDP change');
    } else if (canRedoSite) {
      redoSite();
      showToast(`Redone ${isSettings ? 'settings' : isStoreBrand ? 'brand' : 'page'} edit`);
    }
  };

  // Keyboard shortcuts (Ctrl+Z / Cmd+Z for Undo, Ctrl+Shift+Z / Ctrl+Y / Cmd+Shift+Z for Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) {
        if (!undoDisabled) {
          e.preventDefault();
          handleTopBarUndo();
        }
      } else if ((e.key.toLowerCase() === 'z' && e.shiftKey) || e.key.toLowerCase() === 'y') {
        if (!redoDisabled) {
          e.preventDefault();
          handleTopBarRedo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  return (
    <>
      <header className={styles.topBarContainer}>
        {/* ============================================================
            ZONE LEFT: Navigation Cluster, Context Cluster, History Cluster
           ============================================================ */}
        <div className={styles.zoneLeft}>
          {/* Cluster 1: Navigation & Store Identity */}
          <div className={styles.navCluster}>
            <button
              className={styles.backNavBtn}
              onClick={() => {
                if (isPageEditor) {
                  useLandingEditorStore.getState().navigateToPagesList();
                  navigate('/editor/pages');
                } else {
                  setIsExitConfirmOpen(true);
                }
              }}
              title={isPageEditor ? "Back to All Pages" : "Exit Editor"}
              aria-label={isPageEditor ? "Back to all pages" : "Exit editor"}
            >
              {isPageEditor ? (
                <>
                  <ArrowLeft size={15} />
                  <span>All Pages</span>
                </>
              ) : (
                <LogOut size={15} style={{ transform: 'rotate(180deg)' }} />
              )}
            </button>

            {isPagesList && (
              <div className={styles.domainBadge}>
                <span className={styles.domainLiveDot} />
                <span className={styles.domainNameText} title={storeUrl}>
                  {storeUrl}
                </span>
              </div>
            )}

            {isPages && <PageSelectorDropdown />}

            {isLandingPageEditor && (
              <button
                id="topbar-library-btn"
                className={styles.btnLibrary}
                onClick={() => setAddSectionWidgetOpen(true)}
                title="Sections Library (Browse & Add Sections)"
                aria-label="Sections Library"
              >
                <Library size={13} />
                <span>Library</span>
              </button>
            )}
          </div>

          {!isPagesList && !isSettings && (!isPageEditor || selectedPageId === 'product-details-page') && (
            <div className={styles.divider} />
          )}

          {/* Cluster 2: Dynamic Context per Tab */}
          {(!isPageEditor || selectedPageId === 'product-details-page') && (
            <div className={styles.contextCluster}>
              {isSettings ? (
                <div className={styles.contextTag}>
                  <Settings size={14} color="#64748b" />
                  <span>Store Settings</span>
                </div>
              ) : isStoreBrand ? (
                <div className={styles.contextTag}>
                  <Store size={14} color="#d97706" />
                  <span>Brand & Identity</span>
                </div>
              ) : isTheme ? (
                <div className={styles.contextTag}>
                  <Palette size={14} color="#2563eb" />
                  <span>Design: {theme?.presetName || 'Modern'}</span>
                </div>
              ) : isPageEditor && selectedPageId === 'product-details-page' ? (
                <PdpTopbarProductSelector />
              ) : null}
            </div>
          )}

          {(isTheme || isPageEditor || isStoreBrand || isSettings) && <div className={styles.divider} />}

          {/* Cluster 3: Unified Undo & Redo Across All Editors */}
          {(isTheme || isPageEditor || isStoreBrand || isSettings) && (
            <div className={styles.historyCluster}>
              <button
                className={styles.iconBtn}
                onClick={handleTopBarUndo}
                disabled={undoDisabled}
                title={undoDisabled ? 'Undo (nothing to undo)' : 'Undo last change (Ctrl+Z)'}
                aria-label="Undo"
              >
                <Undo size={14} />
              </button>
              <button
                className={styles.iconBtn}
                onClick={handleTopBarRedo}
                disabled={redoDisabled}
                title={redoDisabled ? 'Redo (nothing to redo)' : 'Redo change (Ctrl+Shift+Z / Ctrl+Y)'}
                aria-label="Redo"
              >
                <Redo size={14} />
              </button>
              {isPages && (
                <button
                  className={styles.iconBtn}
                  onClick={() => {
                    if (isGlobalHeaderOrFooter) {
                      setIsVersionCompareOpen(true);
                    } else {
                      setIsHistoryModalOpen(true);
                    }
                  }}
                  title="Edit History & Versioning (Releases & Rollbacks)"
                >
                  <History size={14} />
                </button>
              )}
            </div>
          )}
        </div>

        {/* ============================================================
            ZONE CENTER: Viewport Modes, Global Search Bar
           ============================================================ */}
        <div className={styles.zoneCenter}>
          {/* Viewport Modes (Shown on Pages and Design where live previews exist) */}
          {(isPages || isTheme) && (
            <div className={styles.deviceToggles}>
              <button
                className={`${styles.deviceBtn} ${device === 'desktop' ? styles.activeDevice : ''}`}
                onClick={() => {
                  setDevice('desktop');
                  if (isFullPageMode) setFullPageMode(false);
                }}
                title="Desktop View (1280px - 1440px)"
              >
                <Monitor size={13} />
              </button>
              <button
                className={`${styles.deviceBtn} ${device === 'tablet' ? styles.activeDevice : ''}`}
                onClick={() => {
                  setDevice('tablet');
                  if (isFullPageMode) setFullPageMode(false);
                }}
                title="Tablet View (768px)"
              >
                <Tablet size={13} />
              </button>
              <button
                className={`${styles.deviceBtn} ${device === 'mobile' ? styles.activeDevice : ''}`}
                onClick={() => {
                  setDevice('mobile');
                  if (isFullPageMode) setFullPageMode(false);
                }}
                title="Mobile View (375px)"
              >
                <Smartphone size={13} />
              </button>
              <div style={{ width: '1px', height: '14px', backgroundColor: '#e2e8f0', margin: '0 1px' }} />
              <button
                className={`${styles.deviceBtn} ${device === 'all' ? styles.activeDevice : ''}`}
                onClick={() => {
                  setDevice('all');
                  setFullPageMode(true);
                  showToast('Compare Mode enabled (Focus Mode on)');
                }}
                title="Compare View (Mobile, Tablet, Desktop)"
              >
                <Columns size={13} />
              </button>
            </div>
          )}

          {/* Command Palette Trigger */}
          <button
            className={styles.searchTriggerBar}
            onClick={() => setIsCommandPaletteOpen(true)}
            title="Search pages, sections, themes & settings (Ctrl+K)"
          >
            <span className={styles.searchPlaceholder}>Search...</span>
            <span className={styles.shortcutKey}>⌘K</span>
          </button>
        </div>

        {/* ============================================================
            ZONE RIGHT: Tools Cluster & Actions Cluster
           ============================================================ */}
        <div className={styles.zoneRight}>
          {/* Cluster 4: Optimization & View Tools */}
          <div className={styles.toolsCluster}>
            {/* Unified Store Readiness (Health + Guided Setup Group) — ONLY shown in /editor/pages list, NOT in page editors */}
            {isPagesList && (
              <HealthScorePopovers onOpenSetup={() => setIsSetupModalOpen(true)} />
            )}

            {/* Audit status is shared by page, header, and footer editors. */}
            {(isPageEditor || isGlobalHeaderOrFooter) && <AuditButton />}

            {/* Full Page / Focus Mode Toggle — transforms directly between Expand and Exit Focus */}
            {(isPages || isTheme) && (
              isFullPageMode ? (
                <button
                  className={styles.focusModePill}
                  onClick={() => {
                    setFullPageMode(false);
                    showToast('Exited Focus Mode');
                  }}
                  title="Exit Focus Mode (Show sidebars)"
                >
                  <Minimize2 size={13} />
                  <span>Exit Focus</span>
                </button>
              ) : (
                <button
                  className={styles.iconBtn}
                  onClick={() => {
                    setFullPageMode(true);
                    showToast('Focus Mode enabled (Sidebars hidden)');
                  }}
                  title="Focus Mode (Maximize canvas preview)"
                >
                  <Maximize2 size={14} />
                </button>
              )
            )}
          </div>

          <div className={styles.divider} />

          {/* Cluster 5: Preview & Publishing Actions */}
          <div className={styles.actionsCluster}>
            {/* Store Templates Browser Button (shown only on /editor/pages) */}
            {isPagesList && (
              <button
                className={styles.btnGhost}
                onClick={() => setIsTemplatesModalOpen(true)}
                title="Browse & apply storefront templates"
              >
                <LayoutTemplate size={13} />
                <span className={styles.btnLabel}>Templates</span>
              </button>
            )}

            {/* Storefront Preview Button */}
            {!isSettings && (
              <button
                className={styles.btnGhost}
                onClick={handlePreview}
                title="Preview storefront in new tab"
              >
                <ExternalLink size={13} />
                <span className={styles.btnLabel}>Preview</span>
              </button>
            )}

            {/* AI Assistant Button */}
            <button
              className={styles.btnAi}
              onClick={() => setIsAiDrawerOpen(true)}
              title="Open BillionBiz AI Copilot"
            >
              <Sparkles size={13} />
              <span className={styles.btnLabel}>AI</span>
            </button>

            {/* Primary Action Button based on Tab & View Mode */}
            {isTheme ? (
              <button
                className={styles.btnPrimarySave}
                onClick={handleSave}
                disabled={!hasUnsavedChanges}
                style={!hasUnsavedChanges ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
                title={hasUnsavedChanges ? "Save theme customizations" : "Theme is up to date"}
              >
                <Save size={13} />
                <span>Save Theme</span>
              </button>
            ) : isStoreBrand ? (
              <button
                className={styles.btnPrimarySave}
                onClick={handleSave}
                disabled={!hasUnsavedChanges}
                style={!hasUnsavedChanges ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
                title={hasUnsavedChanges ? "Save store & brand details" : "All brand details saved"}
              >
                <Save size={13} />
                <span>Save Brand</span>
              </button>
            ) : isSettings ? (
              <button
                className={styles.btnPrimarySave}
                onClick={handleSave}
                disabled={!hasUnsavedChanges}
                style={!hasUnsavedChanges ? { opacity: 0.5, cursor: 'not-allowed' } : undefined}
                title={hasUnsavedChanges ? "Save store settings" : "Settings up to date"}
              >
                <Save size={13} />
                <span>Save Settings</span>
              </button>
            ) : isPageEditor ? (
              /* Inside any page's editor: Save / Saved button + Publish */
              <>
                <button
                  className={styles.btnGhost}
                  onClick={handleSave}
                  disabled={!hasUnsavedChanges}
                  style={!hasUnsavedChanges ? { opacity: 0.55, cursor: 'default' } : undefined}
                  title={hasUnsavedChanges ? `Save ${activeScopeName} changes (Ctrl+S)` : `All ${activeScopeName} edits saved`}
                >
                  {hasUnsavedChanges ? <Save size={13} /> : <CheckCircle2 size={13} />}
                  <span className={styles.btnLabel}>{hasUnsavedChanges ? 'Save' : 'Saved'}</span>
                </button>

                <button
                  className={styles.btnPrimary}
                  onClick={handlePublish}
                  title={selectedPageId === 'landing-page' ? `Review & publish ${activeScopeName} changes to live storefront` : `Publish ${activeScopeName} directly to live storefront`}
                >
                  <UploadCloud size={13} />
                  <span>Publish</span>
                  {selectedPageId === 'landing-page' && <ChevronDown size={11} style={{ opacity: 0.8 }} />}
                </button>
              </>
            ) : null /* In /editor/pages list view: hide save and publish buttons */}

            {/* Three-Dot More Menu */}
            <MoreOptionsMenu onNotify={showToast} />
          </div>
        </div>
      </header>

      {/* Modals & Slide-overs */}
      <HistoryModal
        isOpen={isHistoryModalOpen}
        onClose={() => setIsHistoryModalOpen(false)}
        onRestoreSuccess={(ver) => showToast(`Successfully restored layout to ${ver}`)}
      />

      <VersionCompareModal
        isOpen={isVersionCompareOpen}
        onClose={() => setIsVersionCompareOpen(false)}
      />

      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onSave={handleSave}
        onPublish={handlePublish}
        onPreview={handlePreview}
      />

      <PublishModal
        isOpen={isPublishModalOpen}
        onClose={() => setIsPublishModalOpen(false)}
        onSuccess={showToast}
      />

      <AiAssistantDrawer
        isOpen={isAiDrawerOpen}
        onClose={() => setIsAiDrawerOpen(false)}
      />

      <GuidedSetupModal
        isOpen={isSetupModalOpen}
        onClose={() => setIsSetupModalOpen(false)}
      />

      {isTemplatesModalOpen && (
        <div
          onClick={() => setIsTemplatesModalOpen(false)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 99990,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '24px',
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '100%',
              maxWidth: '1160px',
              maxHeight: '88vh',
              overflowY: 'auto',
              backgroundColor: '#f8fafc',
              borderRadius: '16px',
              padding: '24px',
              boxShadow: '0 24px 60px rgba(15, 23, 42, 0.25)',
            }}
          >
            <StoreTemplatesGallery
              mode="modal"
              onClose={() => setIsTemplatesModalOpen(false)}
              onApplied={(tmpl) => {
                setIsTemplatesModalOpen(false);
                showToast(`Applied "${tmpl.name}" storefront template`);
              }}
            />
          </div>
        </div>
      )}

      {isExitConfirmOpen && (
        <ExitEditorConfirmModal
          hasUnsavedChanges={hasUnsavedChanges}
          onCancel={() => setIsExitConfirmOpen(false)}
          onSaveAndExit={() => {
            handleSave();
            setIsExitConfirmOpen(false);
            navigate('/pages');
          }}
          onConfirm={() => {
            setIsExitConfirmOpen(false);
            navigate('/pages');
          }}
        />
      )}

      {/* Toast Feedback Notification */}
      {toastMessage && (
        <div className={styles.topbarToast}>
          <CheckCircle2 size={16} color="#10b981" />
          <span>{toastMessage}</span>
        </div>
      )}
    </>
  );
};
