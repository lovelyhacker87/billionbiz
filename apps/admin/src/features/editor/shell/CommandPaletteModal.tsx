import {
  Columns3,
  Copy,
  Layers,
  LayoutPanelTop,
  Maximize2,
  Monitor,
  Palette,
  Rocket,
  Search,
  Settings,
  Smartphone,
  Store,
  Tablet,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';

export interface CommandItem {
  id: string;
  group: 'Navigation' | 'Viewports' | 'Actions' | 'Pages';
  label: string;
  hint?: string;
  run: () => void;
}

interface CommandPaletteModalProps {
  open: boolean;
  onClose: () => void;
  pages: Array<{ slug: string; title: string }>;
  onSelectPage: (slug: string) => void;
  onSelectTab: (tab: 'sections' | 'chrome' | 'theme' | 'brand' | 'settings') => void;
  onSelectViewport: (vp: 'desktop' | 'tablet' | 'mobile' | 'compare') => void;
  onToggleFocus: () => void;
  onCopyPreviewLink: () => void;
  onOpenPublish: () => void;
  onSaveNow: () => void;
}

export function CommandPaletteModal({
  open,
  onClose,
  pages,
  onSelectPage,
  onSelectTab,
  onSelectViewport,
  onToggleFocus,
  onCopyPreviewLink,
  onOpenPublish,
  onSaveNow,
}: CommandPaletteModalProps) {
  const [query, setQuery] = useState('');
  const [activeIdx, setActiveIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setActiveIdx(0);
    window.setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

  const items = useMemo<CommandItem[]>(() => {
    const base: CommandItem[] = [
      {
        id: 'tab-sections',
        group: 'Navigation',
        label: 'Open Pages & Sections',
        hint: 'Alt+1',
        run: () => onSelectTab('sections'),
      },
      {
        id: 'tab-chrome',
        group: 'Navigation',
        label: 'Open Global Chrome (Header / Footer / Toasts / Privacy)',
        hint: 'Alt+2',
        run: () => onSelectTab('chrome'),
      },
      {
        id: 'tab-theme',
        group: 'Navigation',
        label: 'Open Design System & Theme JSON',
        hint: 'Alt+3',
        run: () => onSelectTab('theme'),
      },
      {
        id: 'tab-brand',
        group: 'Navigation',
        label: 'Open Brand & Identity',
        hint: 'Alt+4',
        run: () => onSelectTab('brand'),
      },
      {
        id: 'tab-settings',
        group: 'Navigation',
        label: 'Open Store Settings & Launch Checklist',
        hint: 'Alt+5',
        run: () => onSelectTab('settings'),
      },
      {
        id: 'vp-desktop',
        group: 'Viewports',
        label: 'Switch to Desktop Viewport',
        hint: '100%',
        run: () => onSelectViewport('desktop'),
      },
      {
        id: 'vp-tablet',
        group: 'Viewports',
        label: 'Switch to Tablet Viewport',
        hint: '768px',
        run: () => onSelectViewport('tablet'),
      },
      {
        id: 'vp-mobile',
        group: 'Viewports',
        label: 'Switch to Mobile Viewport',
        hint: '390px',
        run: () => onSelectViewport('mobile'),
      },
      {
        id: 'vp-compare',
        group: 'Viewports',
        label: 'Compare All Devices (Mobile + Tablet + Desktop)',
        hint: '3-up',
        run: () => onSelectViewport('compare'),
      },
      {
        id: 'act-save',
        group: 'Actions',
        label: 'Save Draft Now',
        hint: '⌘S',
        run: onSaveNow,
      },
      {
        id: 'act-focus',
        group: 'Actions',
        label: 'Toggle Focus Mode (Hide Sidebars)',
        hint: '⌘⇧F',
        run: onToggleFocus,
      },
      {
        id: 'act-preview-link',
        group: 'Actions',
        label: 'Copy 24-Hour Shareable Preview Link',
        run: onCopyPreviewLink,
      },
      {
        id: 'act-publish',
        group: 'Actions',
        label: 'Run Audit & Publish Live',
        run: onOpenPublish,
      },
    ];

    const pageItems: CommandItem[] = pages.map((p) => ({
      id: `page-${p.slug}`,
      group: 'Pages',
      label: `Jump to Page: ${p.title}`,
      hint: `/${p.slug === 'home' ? '' : p.slug}`,
      run: () => onSelectPage(p.slug),
    }));

    return [...base, ...pageItems];
  }, [
    pages,
    onSelectPage,
    onSelectTab,
    onSelectViewport,
    onToggleFocus,
    onCopyPreviewLink,
    onOpenPublish,
    onSaveNow,
  ]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.group.toLowerCase().includes(q) ||
        (i.hint?.toLowerCase().includes(q) ?? false),
    );
  }, [items, query]);

  if (!open) return null;

  const pickIcon = (item: CommandItem) => {
    if (item.id === 'tab-sections') return <Layers className="h-3.5 w-3.5 text-[#064653]" />;
    if (item.id === 'tab-chrome') return <LayoutPanelTop className="h-3.5 w-3.5 text-[#064653]" />;
    if (item.id === 'tab-theme') return <Palette className="h-3.5 w-3.5 text-[#064653]" />;
    if (item.id === 'tab-brand') return <Store className="h-3.5 w-3.5 text-[#064653]" />;
    if (item.id === 'tab-settings') return <Settings className="h-3.5 w-3.5 text-[#064653]" />;
    if (item.id === 'vp-desktop') return <Monitor className="h-3.5 w-3.5 text-[#6B7280]" />;
    if (item.id === 'vp-tablet') return <Tablet className="h-3.5 w-3.5 text-[#6B7280]" />;
    if (item.id === 'vp-mobile') return <Smartphone className="h-3.5 w-3.5 text-[#6B7280]" />;
    if (item.id === 'vp-compare') return <Columns3 className="h-3.5 w-3.5 text-[#064653]" />;
    if (item.id === 'act-focus') return <Maximize2 className="h-3.5 w-3.5 text-[#6B7280]" />;
    if (item.id === 'act-preview-link') return <Copy className="h-3.5 w-3.5 text-[#6B7280]" />;
    if (item.id === 'act-publish') return <Rocket className="h-3.5 w-3.5 text-[#064653]" />;
    return <Search className="h-3.5 w-3.5 text-[#9CA3AF]" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/35 pt-[12vh] backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-[min(92vw,540px)] overflow-hidden rounded-2xl border border-[#E5E8EA] bg-white shadow-2xl">
        <div className="flex items-center gap-2.5 border-b border-[#E5E8EA] px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-[#6B7280]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIdx(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.preventDefault();
                onClose();
              } else if (e.key === 'ArrowDown') {
                e.preventDefault();
                setActiveIdx((i) => Math.min(filtered.length - 1, i + 1));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setActiveIdx((i) => Math.max(0, i - 1));
              } else if (e.key === 'Enter' && filtered[activeIdx]) {
                e.preventDefault();
                filtered[activeIdx]!.run();
                onClose();
              }
            }}
            placeholder="Jump to a page, tab, viewport, or action..."
            className="flex-1 bg-transparent text-sm text-[#111827] placeholder:text-[#9CA3AF] focus:outline-none"
          />
          <kbd className="rounded border border-[#E5E8EA] bg-[#FAFAFA] px-1.5 py-0.5 text-[10px] font-semibold text-[#6B7280]">
            ESC
          </kbd>
        </div>

        <ul className="bb-scroll max-h-[360px] overflow-y-auto p-1.5 text-xs">
          {filtered.length === 0 ? (
            <li className="px-3 py-8 text-center text-[#6B7280]">
              No commands matching &ldquo;{query}&rdquo;
            </li>
          ) : (
            filtered.map((item, idx) => (
              <li key={item.id}>
                <button
                  type="button"
                  onMouseEnter={() => setActiveIdx(idx)}
                  onClick={() => {
                    item.run();
                    onClose();
                  }}
                  className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left transition-colors ${
                    idx === activeIdx
                      ? 'bg-[#EDF4F5] font-medium text-[#03313A]'
                      : 'text-[#111827] hover:bg-[#FAFAFA]'
                  }`}
                >
                  {pickIcon(item)}
                  <span className="flex-1 truncate">{item.label}</span>
                  <span className="text-[10px] uppercase tracking-wide text-[#9CA3AF]">
                    {item.hint || item.group}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
