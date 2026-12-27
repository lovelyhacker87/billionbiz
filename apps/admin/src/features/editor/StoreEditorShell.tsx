import {
  BRIDGE_CHANNEL,
  PreviewToEditorMessageSchema,
  type StoreProjectManifest,
  type StoreSection,
  isTrustedPlatformOrigin,
} from '@billionbiz/theme-sdk';
import '../../static-editor/staticEditorTokens.css';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Columns3,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  History,
  Layers,
  LayoutPanelTop,
  Loader2,
  Maximize2,
  Minimize2,
  Monitor,
  Palette,
  Plus,
  Redo2,
  RotateCcw,
  Search,
  Settings,
  Smartphone,
  Store,
  Tablet,
  Trash2,
  Undo2,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BrandIdentityPanel } from './brand/BrandIdentityPanel';
import { GlobalChromePanel } from './chrome/GlobalChromePanel';
import { DesignSystemPanel } from './design/DesignSystemPanel';
import { StoreSettingsPanel } from './settings/StoreSettingsPanel';
import { CommandPaletteModal } from './shell/CommandPaletteModal';
import { ContextSwitcherPill } from './shell/ContextSwitcherPill';
import { PublishModal } from './shell/PublishModal';
import { useEditorHistory } from './useEditorHistory';

export interface ReleaseSummary {
  id: string;
  version: number;
  note: string | null;
  createdAt: string;
}

interface StoreEditorShellProps {
  storeId: string;
  storeName: string;
  primaryHost: string;
  previewHost: string;
  previewToken: string;
  initialManifest: StoreProjectManifest;
  initialReleases: ReleaseSummary[];
  initialDraftRevision?: number;
  initialPublishedReleaseId: string | null;
  apiBaseUrl: string;
  rootDomain: string;
  onExit: () => void;
}

const VIEWPORT_WIDTHS = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
} as const;

type EditorViewport = keyof typeof VIEWPORT_WIDTHS | 'compare';

function createDefaultSection(type: StoreSection['type']): StoreSection {
  const id = `sec-${type}-${Date.now().toString(36)}`;
  switch (type) {
    case 'hero_banner':
      return {
        id,
        type,
        visible: true,
        props: {
          eyebrow: 'NEW SEASON',
          headline: 'Crafted for everyday living',
          subheadline: 'Discover our curated collection built to last.',
          primaryCtaLabel: 'Shop Now',
          primaryCtaHref: '/collections/all',
          alignment: 'split',
          overlayOpacity: 0.2,
          imageUrl: '',
        },
      };
    case 'featured_products':
      return {
        id,
        type,
        visible: true,
        props: {
          title: 'Featured Products',
          subtitle: 'Hand-picked favorites from our catalog.',
          collectionHandle: 'all',
          limit: 4,
          columns: '4',
          showQuickAdd: true,
        },
      };
    case 'collection_grid':
      return {
        id,
        type,
        visible: true,
        props: {
          title: 'Shop by Collection',
          subtitle: 'Browse categories curated for you.',
          columns: '3',
          collectionHandles: [],
        },
      };
    case 'image_with_text':
      return {
        id,
        type,
        visible: true,
        props: {
          eyebrow: 'Our Story',
          heading: 'Thoughtful design, honest materials',
          body: 'Share your brand story, sourcing philosophy, and what makes your products unique.',
          imageUrl: '',
          imagePosition: 'left',
          ctaLabel: 'Learn more',
          ctaHref: '/pages/about',
        },
      };
    case 'trust_badges':
      return {
        id,
        type,
        visible: true,
        props: {
          items: [
            { icon: 'truck', title: 'Fast Shipping', description: 'Tracked dispatch within 24h.' },
            { icon: 'shield', title: 'Secure Checkout', description: 'Protected transactions.' },
            { icon: 'refresh', title: 'Easy Returns', description: 'Hassle-free 14-day returns.' },
          ],
        },
      };
    case 'testimonials':
      return {
        id,
        type,
        visible: true,
        props: {
          title: 'Loved by customers',
          items: [
            {
              quote: 'Amazing quality and super quick delivery!',
              author: 'Meera K.',
              role: 'Verified Buyer',
              rating: 5,
            },
          ],
        },
      };
    case 'faq_accordion':
      return {
        id,
        type,
        visible: true,
        props: {
          title: 'Frequently Asked Questions',
          items: [
            {
              question: 'How long does shipping take?',
              answer: 'Most orders arrive within 3–5 business days.',
            },
          ],
        },
      };
    case 'rich_text':
      return {
        id,
        type,
        visible: true,
        props: {
          heading: 'Editorial note',
          bodyMarkdown: 'Write a short announcement, brand story, or policy detail here.',
          alignment: 'center',
        },
      };
    case 'newsletter_signup':
      return {
        id,
        type,
        visible: true,
        props: {
          heading: 'Join our newsletter',
          subtext: 'Get early access to drops and exclusive offers.',
          buttonLabel: 'Subscribe',
        },
      };
    case 'contact_form':
      return {
        id,
        type,
        visible: true,
        props: {
          heading: 'Get in touch',
          subtext: 'We typically reply within 24 business hours.',
          buttonLabel: 'Send Message',
        },
      };
  }
}

const ADDABLE_SECTION_TYPES: Array<{ type: StoreSection['type']; label: string }> = [
  { type: 'hero_banner', label: 'Hero Banner' },
  { type: 'featured_products', label: 'Featured Products' },
  { type: 'collection_grid', label: 'Collection Grid' },
  { type: 'image_with_text', label: 'Image with Text' },
  { type: 'trust_badges', label: 'Trust Badges' },
  { type: 'testimonials', label: 'Testimonials' },
  { type: 'faq_accordion', label: 'FAQ Accordion' },
  { type: 'rich_text', label: 'Rich Text' },
  { type: 'newsletter_signup', label: 'Newsletter Signup' },
  { type: 'contact_form', label: 'Contact Form' },
];

export function StoreEditorShell({
  storeId,
  storeName,
  primaryHost,
  previewHost,
  previewToken,
  initialManifest,
  initialReleases,
  initialDraftRevision = 1,
  initialPublishedReleaseId,
  apiBaseUrl,
  rootDomain,
  onExit,
}: StoreEditorShellProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const compareTabletRef = useRef<HTMLIFrameElement | null>(null);
  const compareDesktopRef = useRef<HTMLIFrameElement | null>(null);
  const [iframeReady, setIframeReady] = useState(false);
  const [activePageSlug, setActivePageSlug] = useState('home');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    initialManifest.pages.home?.sections[0]?.id ?? null,
  );
  const [viewport, setViewport] = useState<EditorViewport>('desktop');
  const [focusMode, setFocusMode] = useState(false);
  const [showPalette, setShowPalette] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [leftTab, setLeftTab] = useState<'sections' | 'chrome' | 'theme' | 'brand' | 'settings'>(
    'sections',
  );
  const [previewUrlOverride, setPreviewUrlOverride] = useState<string | null>(null);
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [showReleases, setShowReleases] = useState(false);
  const [releases, setReleases] = useState<ReleaseSummary[]>(initialReleases);
  const [publishedReleaseId, setPublishedReleaseId] = useState<string | null>(
    initialPublishedReleaseId,
  );
  const [publishing, setPublishing] = useState(false);
  const [rollingBackId, setRollingBackId] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);
  const [copyingLink, setCopyingLink] = useState(false);
  const draftRevisionRef = useRef(initialDraftRevision);
  const [conflict, setConflict] = useState<{
    serverRevision: number;
    serverManifest: StoreProjectManifest;
  } | null>(null);

  const handleCopyPreviewLink = async () => {
    setCopyingLink(true);
    try {
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/preview-link`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttlSeconds: 86400 }),
      });
      if (!res.ok) throw new Error('Could not generate preview link');
      const { token } = (await res.json()) as { token: string };
      const url = `${protocol}://${previewHost}/?preview=draft&token=${encodeURIComponent(token)}`;
      await navigator.clipboard.writeText(url);
      setBanner('24-hour shareable preview link copied to clipboard.');
      setTimeout(() => setBanner(null), 3500);
    } catch {
      setBanner('Could not copy preview link.');
      setTimeout(() => setBanner(null), 3000);
    } finally {
      setCopyingLink(false);
    }
  };

  const saveDraft = useCallback(
    async (draft: StoreProjectManifest, forceOverwrite = false) => {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (!forceOverwrite && draftRevisionRef.current > 0) {
        headers['If-Match'] = `"${draftRevisionRef.current}"`;
      }
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/draft`, {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          manifest: draft,
          ...(forceOverwrite ? {} : { draftRevision: draftRevisionRef.current }),
        }),
      });
      if (res.status === 409) {
        const payload = (await res.json()) as {
          serverRevision: number;
          serverManifest: StoreProjectManifest;
        };
        setConflict({
          serverRevision: payload.serverRevision,
          serverManifest: payload.serverManifest,
        });
        throw new Error('Draft conflict');
      }
      if (!res.ok) throw new Error('Autosave failed');
      const data = (await res.json()) as { draftRevision?: number };
      if (typeof data.draftRevision === 'number') {
        draftRevisionRef.current = data.draftRevision;
      }
      setConflict(null);
    },
    [apiBaseUrl, storeId],
  );

  const handleAutoSave = useCallback(
    (draft: StoreProjectManifest) => saveDraft(draft, false),
    [saveDraft],
  );

  const { manifest, commit, replaceAll, undo, redo, canUndo, canRedo, saveState } =
    useEditorHistory(initialManifest, handleAutoSave);

  const protocol =
    previewHost.includes('lvh.me') || previewHost.includes('localhost') ? 'http' : 'https';
  const defaultIframeSrc = `${protocol}://${previewHost}/?preview=draft&token=${encodeURIComponent(previewToken)}`;
  const iframeSrc = previewUrlOverride ?? defaultIframeSrc;
  const liveUrl = `${protocol}://${previewHost}`;

  const postToAllFrames = useCallback((payload: unknown) => {
    for (const ref of [iframeRef, compareTabletRef, compareDesktopRef]) {
      ref.current?.contentWindow?.postMessage(payload, '*');
    }
  }, []);

  // Stream manifest changes to live storefront iframe(s) at 60fps — ZERO reload!
  useEffect(() => {
    if (!iframeReady) return;
    postToAllFrames({ channel: BRIDGE_CHANNEL, type: 'EDITOR_PATCH_MANIFEST', manifest });
  }, [manifest, iframeReady, postToAllFrames]);

  // Switch active page inside iframe(s) smoothly
  useEffect(() => {
    if (!iframeReady) return;
    postToAllFrames({
      channel: BRIDGE_CHANNEL,
      type: 'EDITOR_NAVIGATE_PAGE',
      pageSlug: activePageSlug,
    });
  }, [activePageSlug, iframeReady, postToAllFrames]);

  // Global keyboard shortcuts (⌘K Command Palette, ⌘S Save, ⌘⇧F Focus Mode, Alt+1..5 tabs)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette((v) => !v);
      } else if (mod && e.key.toLowerCase() === 's') {
        e.preventDefault();
        void saveDraft(manifest, false).catch(() => {});
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        setFocusMode((v) => !v);
      } else if (e.altKey && !mod) {
        const map: Record<string, typeof leftTab> = {
          '1': 'sections',
          '2': 'chrome',
          '3': 'theme',
          '4': 'brand',
          '5': 'settings',
        };
        const target = map[e.key];
        if (target) {
          e.preventDefault();
          setFocusMode(false);
          setLeftTab(target);
        }
      } else if (e.key === 'Escape') {
        setShowAddMenu(false);
        setShowReleases(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [manifest, saveDraft]);

  const handleSectionAction = useCallback(
    (sectionId: string, action: 'move_up' | 'move_down' | 'duplicate' | 'delete') => {
      commit((curr) => {
        const page = curr.pages[activePageSlug];
        if (!page) return curr;
        const list = [...page.sections];
        const idx = list.findIndex((s) => s.id === sectionId);
        if (idx === -1) return curr;

        if (action === 'move_up' && idx > 0) {
          const prev = list[idx - 1]!;
          list[idx - 1] = list[idx]!;
          list[idx] = prev;
        } else if (action === 'move_down' && idx < list.length - 1) {
          const next = list[idx + 1]!;
          list[idx + 1] = list[idx]!;
          list[idx] = next;
        } else if (action === 'duplicate') {
          const clone = { ...structuredClone(list[idx]!), id: `sec-${Date.now().toString(36)}` };
          list.splice(idx + 1, 0, clone);
          setSelectedSectionId(clone.id);
        } else if (action === 'delete') {
          list.splice(idx, 1);
          setSelectedSectionId(list[0]?.id ?? null);
        }

        return {
          ...curr,
          pages: { ...curr.pages, [activePageSlug]: { ...page, sections: list } },
        };
      });
    },
    [activePageSlug, commit],
  );

  // Listen for clicks & quick actions originating inside the storefront preview iframe
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!isTrustedPlatformOrigin(event.origin, rootDomain)) return;
      const parsed = PreviewToEditorMessageSchema.safeParse(event.data);
      if (!parsed.success) return;

      const msg = parsed.data;
      if (msg.type === 'PREVIEW_READY') {
        setIframeReady(true);
      } else if (msg.type === 'PREVIEW_SELECT_SECTION') {
        setSelectedSectionId(msg.sectionId);
      } else if (msg.type === 'PREVIEW_QUICK_ACTION') {
        handleSectionAction(msg.sectionId, msg.action);
      }
    };

    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [rootDomain, handleSectionAction]);

  const activePage = manifest.pages[activePageSlug] ?? manifest.pages.home!;
  const selectedSection = activePage.sections.find((s) => s.id === selectedSectionId) ?? null;

  const toggleSectionVisibility = (sectionId: string) => {
    commit((curr) => {
      const page = curr.pages[activePageSlug];
      if (!page) return curr;
      return {
        ...curr,
        pages: {
          ...curr.pages,
          [activePageSlug]: {
            ...page,
            sections: page.sections.map((s) =>
              s.id === sectionId ? { ...s, visible: !s.visible } : s,
            ),
          },
        },
      };
    });
  };

  const addSection = (type: StoreSection['type']) => {
    const nextSec = createDefaultSection(type);
    commit((curr) => {
      const page = curr.pages[activePageSlug];
      if (!page) return curr;
      return {
        ...curr,
        pages: {
          ...curr.pages,
          [activePageSlug]: { ...page, sections: [...page.sections, nextSec] },
        },
      };
    });
    setSelectedSectionId(nextSec.id);
    setShowAddMenu(false);
    setTimeout(() => {
      iframeRef.current?.contentWindow?.postMessage(
        {
          channel: BRIDGE_CHANNEL,
          type: 'EDITOR_SELECT_SECTION',
          sectionId: nextSec.id,
          scrollIntoView: true,
        },
        '*',
      );
    }, 80);
  };

  const updateSelectedProp = (key: string, value: unknown) => {
    if (!selectedSection) return;
    commit((curr) => {
      const page = curr.pages[activePageSlug];
      if (!page) return curr;
      const nextSections = page.sections.map((s) =>
        s.id === selectedSection.id
          ? ({ ...s, props: { ...s.props, [key]: value } } as StoreSection)
          : s,
      );
      return {
        ...curr,
        pages: { ...curr.pages, [activePageSlug]: { ...page, sections: nextSections } },
      };
    });
  };

  const handlePublish = async (note = 'Published from Visual Editor') => {
    setPublishing(true);
    setBanner(null);
    try {
      await handleAutoSave(manifest);
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/publish`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note }),
      });
      if (!res.ok) throw new Error('Publish failed');
      const data = (await res.json()) as {
        releaseId: string;
        version: number;
        note: string;
        createdAt: string;
      };
      setPublishedReleaseId(data.releaseId);
      setReleases((prev) => [
        { id: data.releaseId, version: data.version, note: data.note, createdAt: data.createdAt },
        ...prev,
      ]);
      setShowPublishModal(false);
      setBanner(`Published release v${data.version} live to ${primaryHost}`);
    } catch {
      setBanner('Publish failed — please check your session and try again.');
    } finally {
      setPublishing(false);
    }
  };

  const handleRollback = async (releaseId: string) => {
    setRollingBackId(releaseId);
    setBanner(null);
    try {
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/rollback/${releaseId}`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Rollback failed');
      const data = (await res.json()) as {
        releaseId: string;
        version: number;
        draftRevision?: number;
        manifest: StoreProjectManifest;
      };
      if (typeof data.draftRevision === 'number') {
        draftRevisionRef.current = data.draftRevision;
      }
      setConflict(null);
      replaceAll(data.manifest);
      setPublishedReleaseId(data.releaseId);
      setShowReleases(false);
      setBanner(`Rolled back live store to v${data.version}`);
    } catch {
      setBanner('Rollback failed — please try again.');
    } finally {
      setRollingBackId(null);
    }
  };

  return (
    <div className="bb-static-editor-root flex h-screen w-screen flex-col overflow-hidden bg-[var(--bb-bg-canvas)] text-[var(--bb-text-primary)]">
      {/* Top Toolbar */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-[var(--bb-border-default)] bg-[var(--bb-primary)] px-4 text-white">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onExit}
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white/85 hover:bg-white/10 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Exit
          </button>
          <div className="h-4 w-px bg-white/20" />
          <span className="hidden text-xs font-semibold text-white sm:inline">{storeName}</span>
          <select
            aria-label="Active page"
            value={activePageSlug}
            onChange={(e) => {
              const slug = e.target.value;
              setPreviewUrlOverride(null);
              setActivePageSlug(slug);
              setSelectedSectionId(manifest.pages[slug]?.sections[0]?.id ?? null);
            }}
            className="rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-xs font-medium text-white focus:outline-none"
          >
            {Object.values(manifest.pages).map((p) => (
              <option key={p.slug} value={p.slug} className="text-slate-900">
                Page: {p.title}
              </option>
            ))}
          </select>
          <ContextSwitcherPill
            storeId={storeId}
            apiBaseUrl={apiBaseUrl}
            previewHost={previewHost}
            previewToken={previewToken}
            onNavigateUrl={(url) => setPreviewUrlOverride(url)}
          />
        </div>

        {/* Viewport Switcher + Command Palette */}
        <div className="hidden items-center gap-2 md:flex">
          <div className="flex items-center gap-1 rounded-lg bg-black/20 p-1 text-xs">
            {(
              [
                { id: 'desktop', label: 'Desktop', Icon: Monitor },
                { id: 'tablet', label: 'Tablet', Icon: Tablet },
                { id: 'mobile', label: 'Mobile', Icon: Smartphone },
                { id: 'compare', label: 'Compare', Icon: Columns3 },
              ] as const
            ).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setViewport(id);
                  if (id === 'compare') setFocusMode(true);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1 transition-colors ${
                  viewport === id
                    ? 'bg-white font-semibold text-[var(--bb-primary)]'
                    : 'text-white/75 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => setShowPalette(true)}
            title="Command Palette (Ctrl/Cmd+K)"
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white/90 hover:bg-white/15"
          >
            <Search className="h-3 w-3" />
            <span className="hidden xl:inline">Search…</span>
            <kbd className="rounded bg-black/25 px-1 py-0.5 text-[9.5px] font-semibold">⌘K</kbd>
          </button>
        </div>

        {/* History, Save, Releases & Publish */}
        <div className="flex items-center gap-2">
          <span className="hidden text-[11px] text-white/75 sm:inline">
            {saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Save failed' : 'Saved'}
          </span>
          <button
            type="button"
            title="Undo (Ctrl+Z)"
            disabled={!canUndo}
            onClick={undo}
            className="rounded-md p-1.5 text-white/85 hover:bg-white/10 disabled:opacity-35"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Redo (Ctrl+Shift+Z)"
            disabled={!canRedo}
            onClick={redo}
            className="rounded-md p-1.5 text-white/85 hover:bg-white/10 disabled:opacity-35"
          >
            <Redo2 className="h-4 w-4" />
          </button>

          <button
            type="button"
            disabled={copyingLink}
            onClick={handleCopyPreviewLink}
            className="hidden items-center gap-1 rounded-md border border-white/20 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10 disabled:opacity-50 sm:inline-flex"
          >
            <span>{copyingLink ? 'Copying…' : 'Copy Preview Link'}</span>
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setShowReleases((v) => !v)}
              className="inline-flex items-center gap-1 rounded-md border border-white/20 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
            >
              <History className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">History</span>
            </button>
            {showReleases && (
              <div className="absolute right-0 top-10 z-40 w-72 rounded-xl border border-[var(--bb-border-default)] bg-white p-3 text-[var(--bb-text-primary)] shadow-lg">
                <div className="mb-2 text-xs font-bold uppercase tracking-wider text-[var(--bb-text-secondary)]">
                  Release History
                </div>
                <ul className="max-h-60 space-y-1.5 overflow-y-auto text-xs">
                  {releases.map((rel) => {
                    const isLive = rel.id === publishedReleaseId;
                    return (
                      <li
                        key={rel.id}
                        className="flex items-center justify-between rounded-lg border border-[var(--bb-border-subtle)] p-2"
                      >
                        <div>
                          <div className="font-semibold">
                            v{rel.version}{' '}
                            {isLive && (
                              <span className="ml-1 rounded-full bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                                Live
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-[var(--bb-text-tertiary)]">
                            {new Date(rel.createdAt).toLocaleString()}
                          </div>
                        </div>
                        {!isLive && (
                          <button
                            type="button"
                            disabled={rollingBackId === rel.id}
                            onClick={() => void handleRollback(rel.id)}
                            className="inline-flex items-center gap-1 rounded-md border border-[var(--bb-border-default)] px-2 py-1 text-[11px] font-semibold hover:bg-[var(--bb-bg)]"
                          >
                            {rollingBackId === rel.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <>
                                <RotateCcw className="h-3 w-3" /> Rollback
                              </>
                            )}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>

          <a
            href={liveUrl}
            target="_blank"
            rel="noreferrer"
            className="hidden items-center gap-1 rounded-md border border-white/20 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10 sm:inline-flex"
          >
            Live <ExternalLink className="h-3 w-3" />
          </a>

          <button
            type="button"
            title={focusMode ? 'Exit Focus Mode (Ctrl+Shift+F)' : 'Focus Mode (Ctrl+Shift+F)'}
            onClick={() => setFocusMode((v) => !v)}
            className={`hidden items-center gap-1 rounded-md border px-2 py-1.5 text-xs font-medium transition-colors sm:inline-flex ${
              focusMode
                ? 'border-[#FFBC11] bg-[#FFBC11] text-[#03313A]'
                : 'border-white/20 text-white hover:bg-white/10'
            }`}
          >
            {focusMode ? (
              <>
                <Minimize2 className="h-3.5 w-3.5" />
                <span>Exit Focus</span>
              </>
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowPublishModal(true)}
            disabled={publishing}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--bb-accent)] px-4 py-1.5 text-xs font-semibold text-[var(--bb-text-primary)] hover:opacity-95 disabled:opacity-60"
          >
            {publishing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{publishing ? 'Publishing…' : 'Publish'}</span>
          </button>
        </div>
      </header>

      {conflict && (
        <div className="flex flex-wrap items-center justify-center gap-3 border-b border-[#FDE68A] bg-[#FFFBEB] px-4 py-2 text-xs text-[#92400E]">
          <span className="font-medium">
            This draft was updated in another tab or by a teammate (rev {conflict.serverRevision}).
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                draftRevisionRef.current = conflict.serverRevision;
                replaceAll(conflict.serverManifest);
                setConflict(null);
              }}
              className="rounded-md border border-[#FDE68A] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#03313A] hover:bg-[#FFF7E0]"
            >
              Load latest
            </button>
            <button
              type="button"
              onClick={() => {
                void saveDraft(manifest, true).catch(() => {});
              }}
              className="rounded-md bg-[#03313A] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#02262D]"
            >
              Keep mine
            </button>
          </div>
        </div>
      )}

      {banner && (
        <div className="bg-[var(--bb-success-bg)] px-4 py-1.5 text-center text-xs font-medium text-[var(--bb-success)]">
          {banner}
        </div>
      )}

      {/* 3-Pane Editor Workspace */}
      <div className="flex min-h-0 flex-1">
        {/* Left Sidebar: 5 Blueprint Primary Tabs (Pages / Chrome / Design / Brand / Settings) */}
        {!focusMode && (
          <aside className="flex w-[320px] shrink-0 flex-col border-r border-[#E5E8EA] bg-[#FAFAFA]">
            <div className="grid grid-cols-5 border-b border-[#E5E8EA] bg-white text-[10.5px] font-semibold">
              {(
                [
                  { id: 'sections', label: 'Pages', Icon: Layers },
                  { id: 'chrome', label: 'Chrome', Icon: LayoutPanelTop },
                  { id: 'theme', label: 'Design', Icon: Palette },
                  { id: 'brand', label: 'Brand', Icon: Store },
                  { id: 'settings', label: 'Settings', Icon: Settings },
                ] as const
              ).map(({ id, label, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLeftTab(id)}
                  className={`flex flex-col items-center justify-center gap-0.5 py-2 transition-colors ${
                    leftTab === id
                      ? 'border-b-2 border-[#03313A] bg-[#EDF4F5]/60 text-[#03313A]'
                      : 'text-[#6B7280] hover:bg-[#FAFAFA] hover:text-[#111827]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" strokeWidth={1.75} />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {leftTab === 'sections' ? (
              <div className="flex flex-1 flex-col overflow-hidden p-3">
                <div className="flex-1 space-y-1.5 overflow-y-auto">
                  {activePage.sections.map((sec, idx) => {
                    const selected = selectedSectionId === sec.id;
                    return (
                      <div
                        key={sec.id}
                        className={`group flex items-center justify-between rounded-lg border px-2.5 py-2 text-xs transition-colors ${
                          selected
                            ? 'border-[var(--bb-primary)] bg-white font-semibold text-[var(--bb-primary)] shadow-xs'
                            : 'border-transparent bg-white/60 text-[var(--bb-text-primary)] hover:bg-white'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedSectionId(sec.id);
                            iframeRef.current?.contentWindow?.postMessage(
                              {
                                channel: BRIDGE_CHANNEL,
                                type: 'EDITOR_SELECT_SECTION',
                                sectionId: sec.id,
                                scrollIntoView: true,
                              },
                              '*',
                            );
                          }}
                          className="flex-1 truncate text-left capitalize"
                        >
                          {sec.type.replace(/_/g, ' ')}
                        </button>
                        <div className="ml-1 flex items-center gap-0.5 opacity-75">
                          <button
                            type="button"
                            title="Move up"
                            disabled={idx === 0}
                            onClick={() => handleSectionAction(sec.id, 'move_up')}
                            className="rounded p-0.5 hover:bg-black/5 disabled:opacity-25"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            title="Move down"
                            disabled={idx === activePage.sections.length - 1}
                            onClick={() => handleSectionAction(sec.id, 'move_down')}
                            className="rounded p-0.5 hover:bg-black/5 disabled:opacity-25"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            title={sec.visible ? 'Hide section' : 'Show section'}
                            onClick={() => toggleSectionVisibility(sec.id)}
                            className="rounded p-0.5 hover:bg-black/5"
                          >
                            {sec.visible ? (
                              <Eye className="h-3 w-3" />
                            ) : (
                              <EyeOff className="h-3 w-3 opacity-50" />
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="relative mt-3 pt-2 border-t border-[var(--bb-border-default)]">
                  <button
                    type="button"
                    onClick={() => setShowAddMenu((v) => !v)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-[var(--bb-border-strong)] bg-white py-2 text-xs font-semibold text-[var(--bb-primary)] hover:bg-[var(--bb-primary-soft)]"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Section
                  </button>
                  {showAddMenu && (
                    <div className="absolute bottom-12 left-0 right-0 z-30 max-h-60 overflow-y-auto rounded-xl border border-[var(--bb-border-default)] bg-white p-1.5 shadow-lg">
                      {ADDABLE_SECTION_TYPES.map((item) => (
                        <button
                          key={item.type}
                          type="button"
                          onClick={() => addSection(item.type)}
                          className="block w-full rounded-md px-3 py-1.5 text-left text-xs font-medium hover:bg-[var(--bb-bg)]"
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            ) : leftTab === 'chrome' ? (
              <GlobalChromePanel
                manifest={manifest}
                onCommit={commit}
                onTestToast={(variant, message) => {
                  postToAllFrames({
                    channel: BRIDGE_CHANNEL,
                    type: 'EDITOR_TEST_TOAST',
                    variant,
                    message,
                  });
                }}
              />
            ) : leftTab === 'theme' ? (
              <DesignSystemPanel
                storeId={storeId}
                storeName={storeName}
                apiBaseUrl={apiBaseUrl}
                manifest={manifest}
                onCommit={commit}
              />
            ) : leftTab === 'brand' ? (
              <BrandIdentityPanel
                storeName={storeName}
                primaryHost={primaryHost}
                previewHost={previewHost}
                manifest={manifest}
                onCommit={commit}
                onOpenDesignTab={() => setLeftTab('theme')}
              />
            ) : (
              <StoreSettingsPanel
                storeId={storeId}
                apiBaseUrl={apiBaseUrl}
                manifest={manifest}
                publishedReleaseId={publishedReleaseId}
                onCommit={commit}
                onJumpToTab={setLeftTab}
              />
            )}
          </aside>
        )}

        {/* Center Live Storefront Iframe Stage (Single or 3-Viewport Compare All) */}
        <main className="bb-scroll flex flex-1 items-center justify-center overflow-auto bg-[#F3F4F6] p-4">
          {viewport === 'compare' ? (
            <div className="grid h-full w-full grid-cols-1 gap-3 lg:grid-cols-[375px_1fr_1fr]">
              <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E8EA] bg-white shadow-md">
                <div className="flex items-center justify-between border-b border-[#E5E8EA] bg-[#FAFAFA] px-3 py-1 text-[10.5px] font-semibold text-[#6B7280]">
                  <span>Mobile · 375px</span>
                  <Smartphone className="h-3 w-3" />
                </div>
                <iframe
                  ref={iframeRef}
                  src={iframeSrc}
                  title="Mobile Preview"
                  className="h-full w-full border-0"
                />
              </div>
              <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E8EA] bg-white shadow-md">
                <div className="flex items-center justify-between border-b border-[#E5E8EA] bg-[#FAFAFA] px-3 py-1 text-[10.5px] font-semibold text-[#6B7280]">
                  <span>Tablet · 768px</span>
                  <Tablet className="h-3 w-3" />
                </div>
                <iframe
                  ref={compareTabletRef}
                  src={iframeSrc}
                  title="Tablet Preview"
                  className="h-full w-full border-0"
                />
              </div>
              <div className="flex h-full flex-col overflow-hidden rounded-xl border border-[#E5E8EA] bg-white shadow-md">
                <div className="flex items-center justify-between border-b border-[#E5E8EA] bg-[#FAFAFA] px-3 py-1 text-[10.5px] font-semibold text-[#6B7280]">
                  <span>Desktop · Fluid</span>
                  <Monitor className="h-3 w-3" />
                </div>
                <iframe
                  ref={compareDesktopRef}
                  src={iframeSrc}
                  title="Desktop Preview"
                  className="h-full w-full border-0"
                />
              </div>
            </div>
          ) : (
            <div
              style={{ width: VIEWPORT_WIDTHS[viewport] }}
              className="h-full overflow-hidden rounded-xl border border-[var(--bb-border-default)] bg-white shadow-lg transition-all duration-200"
            >
              <iframe
                ref={iframeRef}
                src={iframeSrc}
                title="Live Storefront Preview"
                className="h-full w-full border-0"
              />
            </div>
          )}
        </main>

        {/* Right Dynamic Section Inspector */}
        {!focusMode && (
          <aside className="w-80 shrink-0 overflow-y-auto border-l border-[var(--bb-border-default)] bg-white p-4">
            {selectedSection ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[var(--bb-border-subtle)] pb-3">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--bb-primary)]">
                    {selectedSection.type.replace(/_/g, ' ')}
                  </h3>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      title="Duplicate section"
                      onClick={() => handleSectionAction(selectedSection.id, 'duplicate')}
                      className="rounded p-1 hover:bg-[var(--bb-bg)]"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Delete section"
                      onClick={() => handleSectionAction(selectedSection.id, 'delete')}
                      className="rounded p-1 text-[var(--bb-danger)] hover:bg-[var(--bb-danger-bg)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {Object.entries(selectedSection.props).map(([key, value]) => {
                  if (typeof value === 'boolean') {
                    return (
                      <label key={key} className="flex items-center justify-between text-xs">
                        <span className="capitalize font-medium text-[var(--bb-text-primary)]">
                          {key.replace(/([A-Z])/g, ' $1')}
                        </span>
                        <input
                          type="checkbox"
                          checked={value}
                          onChange={(e) => updateSelectedProp(key, e.target.checked)}
                          className="h-4 w-4 accent-[var(--bb-primary)]"
                        />
                      </label>
                    );
                  }
                  if (typeof value === 'number') {
                    return (
                      <label key={key} className="block space-y-1">
                        <span className="text-xs font-medium capitalize text-[var(--bb-text-primary)]">
                          {key.replace(/([A-Z])/g, ' $1')}
                        </span>
                        <input
                          type="number"
                          step={key === 'overlayOpacity' ? '0.05' : '1'}
                          value={value}
                          onChange={(e) => updateSelectedProp(key, Number(e.target.value))}
                          className="w-full rounded-md border border-[var(--bb-border-default)] px-3 py-2 text-xs focus:border-[var(--bb-primary)] focus:outline-none"
                        />
                      </label>
                    );
                  }
                  if (typeof value === 'string') {
                    if (key === 'alignment') {
                      return (
                        <label key={key} className="block space-y-1">
                          <span className="text-xs font-medium capitalize text-[var(--bb-text-primary)]">
                            Alignment
                          </span>
                          <select
                            value={value}
                            onChange={(e) => updateSelectedProp(key, e.target.value)}
                            className="w-full rounded-md border border-[var(--bb-border-default)] bg-white px-3 py-2 text-xs"
                          >
                            <option value="left">Left</option>
                            <option value="center">Center</option>
                            {selectedSection.type === 'hero_banner' && (
                              <option value="split">Split</option>
                            )}
                          </select>
                        </label>
                      );
                    }
                    if (key === 'body' || key === 'bodyMarkdown' || key === 'subheadline') {
                      return (
                        <label key={key} className="block space-y-1">
                          <span className="text-xs font-medium capitalize text-[var(--bb-text-primary)]">
                            {key.replace(/([A-Z])/g, ' $1')}
                          </span>
                          <textarea
                            rows={4}
                            value={value}
                            onChange={(e) => updateSelectedProp(key, e.target.value)}
                            className="w-full rounded-md border border-[var(--bb-border-default)] px-3 py-2 text-xs focus:border-[var(--bb-primary)] focus:outline-none"
                          />
                        </label>
                      );
                    }
                    return (
                      <label key={key} className="block space-y-1">
                        <span className="text-xs font-medium capitalize text-[var(--bb-text-primary)]">
                          {key.replace(/([A-Z])/g, ' $1')}
                        </span>
                        <input
                          type="text"
                          value={value}
                          onChange={(e) => updateSelectedProp(key, e.target.value)}
                          className="w-full rounded-md border border-[var(--bb-border-default)] px-3 py-2 text-xs focus:border-[var(--bb-primary)] focus:outline-none"
                        />
                      </label>
                    );
                  }
                  return null;
                })}
              </div>
            ) : (
              <p className="text-xs text-[var(--bb-text-secondary)]">
                Click any section in the live store preview to edit it.
              </p>
            )}
          </aside>
        )}
      </div>

      <CommandPaletteModal
        open={showPalette}
        onClose={() => setShowPalette(false)}
        pages={Object.values(manifest.pages).map((p) => ({ slug: p.slug, title: p.title }))}
        onSelectPage={(slug) => {
          setPreviewUrlOverride(null);
          setActivePageSlug(slug);
          setSelectedSectionId(manifest.pages[slug]?.sections[0]?.id ?? null);
        }}
        onSelectTab={(tab) => {
          setFocusMode(false);
          setLeftTab(tab);
        }}
        onSelectViewport={(vp) => {
          setViewport(vp);
          if (vp === 'compare') setFocusMode(true);
        }}
        onToggleFocus={() => setFocusMode((v) => !v)}
        onCopyPreviewLink={() => void handleCopyPreviewLink()}
        onOpenPublish={() => setShowPublishModal(true)}
        onSaveNow={() => void saveDraft(manifest, false).catch(() => {})}
      />

      <PublishModal
        open={showPublishModal}
        onClose={() => setShowPublishModal(false)}
        primaryHost={primaryHost}
        manifest={manifest}
        publishing={publishing}
        onConfirmPublish={handlePublish}
        onJumpToChrome={() => {
          setFocusMode(false);
          setLeftTab('chrome');
        }}
        onJumpToBrand={() => {
          setFocusMode(false);
          setLeftTab('brand');
        }}
      />
    </div>
  );
}
