import {
  BRIDGE_CHANNEL,
  PreviewToEditorMessageSchema,
  type StoreProjectManifest,
  type StoreSection,
  isTrustedPlatformOrigin,
} from '@billionbiz/theme-sdk';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useEditorHistory } from './useEditorHistory';

interface StoreEditorShellProps {
  storeId: string;
  primaryHost: string; // e.g. "urban-loom.billionbiz.tech" or "urban-loom.lvh.me:3001"
  previewToken: string;
  initialManifest: StoreProjectManifest;
  apiBaseUrl: string;
  rootDomain: string;
}

const VIEWPORT_WIDTHS = {
  desktop: '100%',
  tablet: '768px',
  mobile: '390px',
} as const;

export function StoreEditorShell({
  storeId,
  primaryHost,
  previewToken,
  initialManifest,
  apiBaseUrl,
  rootDomain,
}: StoreEditorShellProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null);
  const [iframeReady, setIframeReady] = useState(false);
  const [activePageSlug, setActivePageSlug] = useState('home');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(
    initialManifest.pages.home?.sections[0]?.id ?? null,
  );
  const [viewport, setViewport] = useState<keyof typeof VIEWPORT_WIDTHS>('desktop');
  const [leftTab, setLeftTab] = useState<'sections' | 'theme'>('sections');
  const [publishing, setPublishing] = useState(false);
  const [publishBanner, setPublishBanner] = useState<string | null>(null);

  const handleAutoSave = useCallback(
    async (draft: StoreProjectManifest) => {
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/draft`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ manifest: draft }),
      });
      if (!res.ok) throw new Error('Autosave failed');
    },
    [apiBaseUrl, storeId],
  );

  const { manifest, commit, undo, redo, canUndo, canRedo, saveState } = useEditorHistory(
    initialManifest,
    handleAutoSave,
  );

  const protocol =
    primaryHost.includes('lvh.me') || primaryHost.includes('localhost') ? 'http' : 'https';
  const iframeSrc = `${protocol}://${primaryHost}/?preview=draft&token=${encodeURIComponent(previewToken)}`;

  // Stream manifest changes to the live storefront iframe at 60fps — ZERO reload!
  useEffect(() => {
    if (!iframeReady || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      { channel: BRIDGE_CHANNEL, type: 'EDITOR_PATCH_MANIFEST', manifest },
      '*',
    );
  }, [manifest, iframeReady]);

  // Switch active page inside iframe smoothly
  useEffect(() => {
    if (!iframeReady || !iframeRef.current?.contentWindow) return;
    iframeRef.current.contentWindow.postMessage(
      { channel: BRIDGE_CHANNEL, type: 'EDITOR_NAVIGATE_PAGE', pageSlug: activePageSlug },
      '*',
    );
  }, [activePageSlug, iframeReady]);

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
  }, [rootDomain, activePageSlug]);

  const activePage = manifest.pages[activePageSlug] ?? manifest.pages.home;
  const selectedSection = activePage.sections.find((s) => s.id === selectedSectionId) ?? null;

  const handleSectionAction = (
    sectionId: string,
    action: 'move_up' | 'move_down' | 'duplicate' | 'delete',
  ) => {
    commit((curr) => {
      const page = curr.pages[activePageSlug];
      if (!page) return curr;
      const list = [...page.sections];
      const idx = list.findIndex((s) => s.id === sectionId);
      if (idx === -1) return curr;

      if (action === 'move_up' && idx > 0) {
        [list[idx - 1], list[idx]] = [list[idx], list[idx - 1]];
      } else if (action === 'move_down' && idx < list.length - 1) {
        [list[idx + 1], list[idx]] = [list[idx], list[idx + 1]];
      } else if (action === 'duplicate') {
        const clone = { ...structuredClone(list[idx]), id: `sec-${Date.now()}` };
        list.splice(idx + 1, 0, clone);
      } else if (action === 'delete') {
        list.splice(idx, 1);
      }

      return {
        ...curr,
        pages: { ...curr.pages, [activePageSlug]: { ...page, sections: list } },
      };
    });
  };

  const updateSelectedProp = (key: string, value: unknown) => {
    if (!selectedSection) return;
    commit((curr) => {
      const page = curr.pages[activePageSlug];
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

  const handlePublish = async () => {
    setPublishing(true);
    setPublishBanner(null);
    try {
      await handleAutoSave(manifest);
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/publish`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ note: 'Published from Visual Editor' }),
      });
      const data = await res.json();
      setPublishBanner(`Live! Release v${data.version} published to ${primaryHost}`);
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-slate-100 text-slate-900 overflow-hidden">
      {/* Top Bar */}
      <header className="h-13 bg-white border-b border-slate-200 px-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <a
            href={`/stores/${storeId}/dashboard`}
            className="text-xs font-medium text-slate-600 hover:text-slate-900"
          >
            ← Exit Editor
          </a>
          <select
            value={activePageSlug}
            onChange={(e) => setActivePageSlug(e.target.value)}
            className="text-xs font-semibold border border-slate-200 rounded-md px-2.5 py-1.5 bg-slate-50"
          >
            {Object.values(manifest.pages).map((p) => (
              <option key={p.slug} value={p.slug}>
                Page: {p.title}
              </option>
            ))}
          </select>
        </div>

        {/* Viewport Switcher */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg text-xs">
          {(['desktop', 'tablet', 'mobile'] as const).map((vp) => (
            <button
              key={vp}
              onClick={() => setViewport(vp)}
              className={`px-2.5 py-1 rounded-md capitalize font-medium ${
                viewport === vp ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500'
              }`}
            >
              {vp}
            </button>
          ))}
        </div>

        {/* History, Save Status & Publish */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-slate-500 mr-2">
            {saveState === 'saving' ? 'Saving…' : saveState === 'error' ? 'Save failed' : 'Saved'}
          </span>
          <button
            disabled={!canUndo}
            onClick={undo}
            className="px-2 py-1 text-xs border rounded disabled:opacity-40"
          >
            Undo
          </button>
          <button
            disabled={!canRedo}
            onClick={redo}
            className="px-2 py-1 text-xs border rounded disabled:opacity-40"
          >
            Redo
          </button>
          <a
            href={`${protocol}://${primaryHost}`}
            target="_blank"
            rel="noreferrer"
            className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-md bg-white hover:bg-slate-50"
          >
            Open Live ↗
          </a>
          <button
            onClick={handlePublish}
            disabled={publishing}
            className="px-4 py-1.5 text-xs font-semibold rounded-md bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-60"
          >
            {publishing ? 'Publishing…' : 'Publish'}
          </button>
        </div>
      </header>

      {publishBanner && (
        <div className="bg-emerald-600 text-white text-xs text-center py-1.5 font-medium">
          {publishBanner}
        </div>
      )}

      {/* 3-Pane Editor Workspace */}
      <div className="flex-1 flex min-h-0">
        {/* Left Sidebar: Layers & Global Theme */}
        <aside className="w-72 bg-white border-r border-slate-200 flex flex-col">
          <div className="grid grid-cols-2 border-b border-slate-200 text-xs font-semibold">
            <button
              onClick={() => setLeftTab('sections')}
              className={`py-2.5 ${leftTab === 'sections' ? 'border-b-2 border-slate-900' : 'text-slate-500'}`}
            >
              Sections
            </button>
            <button
              onClick={() => setLeftTab('theme')}
              className={`py-2.5 ${leftTab === 'theme' ? 'border-b-2 border-slate-900' : 'text-slate-500'}`}
            >
              Theme Style
            </button>
          </div>

          {leftTab === 'sections' ? (
            <div className="p-3 space-y-1.5 overflow-y-auto flex-1">
              {activePage.sections.map((sec) => (
                <button
                  key={sec.id}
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
                  className={`w-full text-left px-3 py-2 rounded-lg text-xs font-medium flex items-center justify-between ${
                    selectedSectionId === sec.id
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'hover:bg-slate-50 border border-transparent'
                  }`}
                >
                  <span className="capitalize">{sec.type.replace(/_/g, ' ')}</span>
                  <span className="text-[10px] opacity-60">
                    {sec.visible ? 'Visible' : 'Hidden'}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <div className="p-4 space-y-4 text-xs overflow-y-auto flex-1">
              {(['primary', 'accent', 'background', 'surface', 'text'] as const).map((colorKey) => (
                <label key={colorKey} className="flex items-center justify-between">
                  <span className="capitalize font-medium">{colorKey} Color</span>
                  <input
                    type="color"
                    value={manifest.tokens.colors[colorKey]}
                    onChange={(e) =>
                      commit((curr) => ({
                        ...curr,
                        tokens: {
                          ...curr.tokens,
                          colors: { ...curr.tokens.colors, [colorKey]: e.target.value },
                        },
                      }))
                    }
                    className="h-7 w-10 rounded cursor-pointer border border-slate-200"
                  />
                </label>
              ))}
            </div>
          )}
        </aside>

        {/* Center Live Storefront Iframe Stage */}
        <main className="flex-1 flex items-center justify-center p-4 overflow-auto">
          <div
            style={{ width: VIEWPORT_WIDTHS[viewport] }}
            className="h-full bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden transition-all duration-200"
          >
            <iframe
              ref={iframeRef}
              src={iframeSrc}
              title="Live Storefront Preview"
              className="w-full h-full border-0"
            />
          </div>
        </main>

        {/* Right Dynamic Section Inspector */}
        <aside className="w-80 bg-white border-l border-slate-200 p-4 overflow-y-auto">
          {selectedSection ? (
            <div className="space-y-4">
              <div className="border-b border-slate-200 pb-3">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {selectedSection.type.replace(/_/g, ' ')}
                </h3>
              </div>

              {Object.entries(selectedSection.props).map(([key, value]) => {
                if (typeof value !== 'string' && typeof value !== 'number') return null;
                return (
                  <label key={key} className="block space-y-1">
                    <span className="text-xs font-medium capitalize text-slate-700">
                      {key.replace(/([A-Z])/g, ' $1')}
                    </span>
                    <input
                      type={typeof value === 'number' ? 'number' : 'text'}
                      value={value}
                      onChange={(e) =>
                        updateSelectedProp(
                          key,
                          typeof value === 'number' ? Number(e.target.value) : e.target.value,
                        )
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-slate-900"
                    />
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Click any section in the live store preview to edit it.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
