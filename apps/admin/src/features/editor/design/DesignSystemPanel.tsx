import { type StoreProjectManifest, type ThemeTokens, v2 } from '@billionbiz/theme-sdk';
import { AlertTriangle, Bookmark, Braces, CheckCircle2, RotateCcw, Sparkles } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DesignJsonModal, type DesignModalScope } from './DesignJsonModal';

const FONT_OPTIONS = [
  'Plus Jakarta Sans',
  'Inter',
  'Playfair Display',
  'Newsreader',
  'Lora',
  'DM Sans',
  'Outfit',
  'Noto Sans Devanagari',
  'Noto Sans Tamil',
] as const;

interface ColorSchemePreset {
  id: string;
  name: string;
  description: string;
  colors: ThemeTokens['colors'];
}

const DEFAULT_COLOR_SCHEMES: ColorSchemePreset[] = [
  {
    id: 'pure-white',
    name: 'Pure White',
    description: 'Clean white editorial canvas with deep teal authority.',
    colors: {
      background: '#FFFFFF',
      surface: '#FAFAFA',
      text: '#111827',
      mutedText: '#4B5563',
      primary: '#03313A',
      primaryForeground: '#FFFFFF',
      accent: '#FFBC11',
      border: '#E5E8EA',
    },
  },
  {
    id: 'crisp-surface',
    name: 'Crisp Surface',
    description: 'Subtle off-white framing with structural teal accents.',
    colors: {
      background: '#FAFAFA',
      surface: '#FFFFFF',
      text: '#111827',
      mutedText: '#4B5563',
      primary: '#064653',
      primaryForeground: '#FFFFFF',
      accent: '#FFBC11',
      border: '#CFD5D8',
    },
  },
  {
    id: 'deep-authority',
    name: 'Deep Authority',
    description: 'High-contrast dark oceanic teal showcase.',
    colors: {
      background: '#03313A',
      surface: '#064653',
      text: '#FFFFFF',
      mutedText: '#BFD6DA',
      primary: '#FFBC11',
      primaryForeground: '#03313A',
      accent: '#FFBC11',
      border: '#0B5260',
    },
  },
  {
    id: 'accent-spotlight',
    name: 'Accent Spotlight',
    description: 'Warm amber accent accents paired with crisp ink.',
    colors: {
      background: '#FFFFFF',
      surface: '#FFF7E0',
      text: '#111827',
      mutedText: '#4B5563',
      primary: '#03313A',
      primaryForeground: '#FFFFFF',
      accent: '#E6A600',
      border: '#FDE68A',
    },
  },
];

const DENSITY_PRESETS = [
  { id: 'compact', label: 'Compact', containerMaxWidthPx: 1440, borderRadiusPx: 6, baseSizePx: 14 },
  {
    id: 'balanced',
    label: 'Balanced',
    containerMaxWidthPx: 1280,
    borderRadiusPx: 10,
    baseSizePx: 16,
  },
  { id: 'airy', label: 'Airy', containerMaxWidthPx: 1180, borderRadiusPx: 14, baseSizePx: 16 },
] as const;

interface DesignSystemPanelProps {
  storeId: string;
  storeName: string;
  apiBaseUrl: string;
  manifest: StoreProjectManifest;
  onCommit: (updater: (curr: StoreProjectManifest) => StoreProjectManifest) => void;
}

export function DesignSystemPanel({
  storeId,
  storeName,
  apiBaseUrl,
  manifest,
  onCommit,
}: DesignSystemPanelProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalScope, setModalScope] = useState<DesignModalScope>('full');
  const [modalTab, setModalTab] = useState<'export' | 'import' | 'presets'>('export');
  const [notice, setNotice] = useState<string | null>(null);

  const tokens = manifest.tokens;

  const contrastResults = useMemo(() => v2.evaluateThemeContrast(tokens.colors), [tokens.colors]);
  const failingChecks = contrastResults.filter((c) => !c.passesAA);

  const openModal = (scope: DesignModalScope, tab: 'export' | 'import' | 'presets' = 'export') => {
    setModalScope(scope);
    setModalTab(tab);
    setModalOpen(true);
  };

  const flash = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 2600);
  };

  const applyAutoFixContrast = () => {
    onCommit((curr) => {
      const checks = v2.evaluateThemeContrast(curr.tokens.colors);
      const nextColors = { ...curr.tokens.colors };
      for (const c of checks) {
        if (!c.passesAA && c.suggestedFg) {
          if (c.pair === 'Body / Background' || c.pair === 'Body / Surface') {
            nextColors.text = c.suggestedFg;
          } else if (c.pair === 'Muted / Background') {
            nextColors.mutedText = c.suggestedFg;
          } else if (c.pair === 'Primary Button') {
            nextColors.primaryForeground = c.suggestedFg;
          }
        }
      }
      return { ...curr, tokens: { ...curr.tokens, colors: nextColors } };
    });
    flash('Applied accessible contrast fixes');
  };

  const resetColors = () => {
    onCommit((curr) => ({
      ...curr,
      tokens: { ...curr.tokens, colors: { ...DEFAULT_COLOR_SCHEMES[0]!.colors } },
    }));
    flash('Reset colors to Pure White scheme');
  };

  const resetTypography = () => {
    onCommit((curr) => ({
      ...curr,
      tokens: {
        ...curr.tokens,
        typography: { headingFont: 'Plus Jakarta Sans', bodyFont: 'Inter', baseSizePx: 16 },
      },
    }));
    flash('Reset typography to default');
  };

  const activeDensity = DENSITY_PRESETS.find(
    (d) =>
      d.containerMaxWidthPx === tokens.layout.containerMaxWidthPx &&
      d.borderRadiusPx === tokens.layout.borderRadiusPx,
  )?.id;

  return (
    <div className="bb-scroll flex-1 space-y-5 overflow-y-auto p-3.5 text-xs text-[#111827]">
      {/* Pinned Top Actions: Export/Import Full JSON + Saved Presets */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => openModal('full', 'export')}
          className="flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-[#03313A] bg-white py-2 text-[12px] font-semibold text-[#03313A] transition-colors hover:bg-[#EDF4F5]"
        >
          <Braces className="h-3.5 w-3.5" /> Export / Import Full JSON
        </button>
        <button
          type="button"
          onClick={() => openModal('full', 'presets')}
          className="flex w-full items-center justify-center gap-1.5 rounded-[8px] border border-[#E5E8EA] bg-[#FAFAFA] py-1.5 text-[11.5px] font-medium text-[#4B5563] transition-colors hover:border-[#BFD6DA] hover:bg-[#EDF4F5] hover:text-[#064653]"
        >
          <Bookmark className="h-3.5 w-3.5" /> Saved Presets Library
        </button>
        {notice && (
          <p className="flex items-center justify-center gap-1 text-[11px] font-medium text-[#166534]">
            <CheckCircle2 className="h-3 w-3" /> {notice}
          </p>
        )}
      </div>

      {/* Module 1: Colors & Named Color Schemes + WCAG Contrast Guard */}
      <section className="space-y-3 border-t border-[#E5E8EA] pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
            1 · Colors & Schemes
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => openModal('colors', 'export')}
              className="rounded border border-[#E5E8EA] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#064653] hover:bg-[#EDF4F5]"
            >
              JSON
            </button>
            <button
              type="button"
              title="Reset colors"
              onClick={resetColors}
              className="rounded p-1 text-[#6B7280] hover:bg-[#FAFAFA] hover:text-[#111827]"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>

        {/* 4 Tuned Named Color Schemes */}
        <div className="grid grid-cols-2 gap-1.5">
          {DEFAULT_COLOR_SCHEMES.map((scheme) => {
            const isActive =
              tokens.colors.background.toLowerCase() === scheme.colors.background.toLowerCase() &&
              tokens.colors.primary.toLowerCase() === scheme.colors.primary.toLowerCase();
            return (
              <button
                key={scheme.id}
                type="button"
                title={scheme.description}
                onClick={() => {
                  onCommit((curr) => ({
                    ...curr,
                    tokens: { ...curr.tokens, colors: { ...scheme.colors } },
                  }));
                  flash(`Applied ${scheme.name}`);
                }}
                className={`flex flex-col gap-1.5 rounded-[8px] border p-2 text-left transition-colors ${
                  isActive
                    ? 'border-[#064653] bg-[#EDF4F5]'
                    : 'border-[#E5E8EA] bg-white hover:border-[#CFD5D8]'
                }`}
              >
                <div className="flex items-center gap-1">
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-[#E5E8EA]"
                    style={{ backgroundColor: scheme.colors.background }}
                  />
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: scheme.colors.primary }}
                  />
                  <span
                    className="h-3.5 w-3.5 rounded-full"
                    style={{ backgroundColor: scheme.colors.accent }}
                  />
                </div>
                <span className="truncate text-[11px] font-semibold text-[#111827]">
                  {scheme.name}
                </span>
              </button>
            );
          })}
        </div>

        {/* Semantic Token Pickers */}
        <div className="space-y-2 pt-1">
          {(
            [
              ['primary', 'Primary Brand'],
              ['primaryForeground', 'Primary Button Text'],
              ['accent', 'Accent'],
              ['background', 'Background'],
              ['surface', 'Surface / Card'],
              ['text', 'Body Text'],
              ['mutedText', 'Muted Text'],
              ['border', 'Border'],
            ] as const
          ).map(([key, label]) => (
            <label key={key} className="flex items-center justify-between gap-2">
              <span className="font-medium text-[#111827]">{label}</span>
              <div className="flex items-center gap-2">
                <span className="bb-tabular font-mono text-[10px] text-[#6B7280]">
                  {tokens.colors[key].toUpperCase()}
                </span>
                <input
                  type="color"
                  value={tokens.colors[key]}
                  onChange={(e) =>
                    onCommit((curr) => ({
                      ...curr,
                      tokens: {
                        ...curr.tokens,
                        colors: { ...curr.tokens.colors, [key]: e.target.value },
                      },
                    }))
                  }
                  className="h-6 w-8 cursor-pointer rounded border border-[#E5E8EA] bg-white p-0.5"
                />
              </div>
            </label>
          ))}
        </div>

        {/* Live WCAG 2.1 Contrast Guard */}
        <div className="space-y-1.5 rounded-[8px] border border-[#E5E8EA] bg-[#FAFAFA] p-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#6B7280]">
              Contrast Guard
            </span>
            {failingChecks.length > 0 ? (
              <button
                type="button"
                onClick={applyAutoFixContrast}
                className="inline-flex items-center gap-1 rounded bg-[#FFBC11] px-1.5 py-0.5 text-[10px] font-semibold text-[#03313A] hover:bg-[#E6A600]"
              >
                <Sparkles className="h-2.5 w-2.5" /> Auto-Fix
              </button>
            ) : (
              <span className="text-[10px] font-semibold text-[#166534]">All AA Pass</span>
            )}
          </div>
          {contrastResults.map((check) => (
            <div key={check.pair} className="flex items-center justify-between text-[11px]">
              <span className="truncate text-[#4B5563]">{check.pair}</span>
              <span
                className={`bb-tabular inline-flex shrink-0 items-center gap-1 rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                  check.level === 'AAA' || check.level === 'AA'
                    ? 'bg-[#F0FDF4] text-[#166534]'
                    : 'bg-[#FEF2F2] text-[#B91C1C]'
                }`}
              >
                {!check.passesAA && <AlertTriangle className="h-2.5 w-2.5" />}
                {check.ratio}:1 ·{' '}
                {check.level === 'FAIL' || check.level === 'AA_LARGE' ? 'Low' : check.level}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Module 2: Typography */}
      <section className="space-y-2.5 border-t border-[#E5E8EA] pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
            2 · Typography
          </h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => openModal('typography', 'export')}
              className="rounded border border-[#E5E8EA] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#064653] hover:bg-[#EDF4F5]"
            >
              JSON
            </button>
            <button
              type="button"
              title="Reset typography"
              onClick={resetTypography}
              className="rounded p-1 text-[#6B7280] hover:bg-[#FAFAFA] hover:text-[#111827]"
            >
              <RotateCcw className="h-3 w-3" />
            </button>
          </div>
        </div>
        <label className="block space-y-1">
          <span className="font-medium">Heading Font</span>
          <select
            value={tokens.typography.headingFont}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                tokens: {
                  ...curr.tokens,
                  typography: { ...curr.tokens.typography, headingFont: e.target.value },
                },
              }))
            }
            className="h-9 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-xs focus:border-[#064653] focus:outline-none"
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <span className="font-medium">Body Font</span>
          <select
            value={tokens.typography.bodyFont}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                tokens: {
                  ...curr.tokens,
                  typography: { ...curr.tokens.typography, bodyFont: e.target.value },
                },
              }))
            }
            className="h-9 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-xs focus:border-[#064653] focus:outline-none"
          >
            {FONT_OPTIONS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </label>
        <label className="block space-y-1">
          <div className="flex justify-between">
            <span className="font-medium">Base Size</span>
            <span className="bb-tabular font-mono text-[10.5px] text-[#6B7280]">
              {tokens.typography.baseSizePx}px
            </span>
          </div>
          <input
            type="range"
            min={14}
            max={20}
            value={tokens.typography.baseSizePx}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                tokens: {
                  ...curr.tokens,
                  typography: { ...curr.tokens.typography, baseSizePx: Number(e.target.value) },
                },
              }))
            }
            className="w-full accent-[#03313A]"
          />
        </label>
      </section>

      {/* Module 3 & 4: Buttons, Live Playground, Layout & Density */}
      <section className="space-y-2.5 border-t border-[#E5E8EA] pt-4">
        <div className="flex items-center justify-between">
          <h3 className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
            3 · Buttons & Layout
          </h3>
          <button
            type="button"
            onClick={() => openModal('layout', 'export')}
            className="rounded border border-[#E5E8EA] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#064653] hover:bg-[#EDF4F5]"
          >
            JSON
          </button>
        </div>

        {/* Live Button Playground */}
        <div
          className="flex flex-wrap items-center justify-center gap-2 rounded-[8px] border border-[#E5E8EA] p-3"
          style={{ backgroundColor: tokens.colors.background }}
        >
          <span
            className="px-3 py-1.5 text-[11.5px] font-semibold transition-all"
            style={{
              backgroundColor:
                tokens.layout.buttonStyle === 'outline' ? 'transparent' : tokens.colors.primary,
              color:
                tokens.layout.buttonStyle === 'outline'
                  ? tokens.colors.primary
                  : tokens.colors.primaryForeground,
              border: `1px solid ${tokens.colors.primary}`,
              borderRadius:
                tokens.layout.buttonStyle === 'pill'
                  ? '9999px'
                  : `${tokens.layout.borderRadiusPx}px`,
            }}
          >
            Shop Now
          </span>
          <span
            className="px-3 py-1.5 text-[11.5px] font-semibold"
            style={{
              backgroundColor: tokens.colors.accent,
              color: v2.suggestAccessibleInk(tokens.colors.accent),
              borderRadius:
                tokens.layout.buttonStyle === 'pill'
                  ? '9999px'
                  : `${tokens.layout.borderRadiusPx}px`,
            }}
          >
            Featured
          </span>
        </div>

        <label className="block space-y-1">
          <span className="font-medium">Button Style</span>
          <select
            value={tokens.layout.buttonStyle}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                tokens: {
                  ...curr.tokens,
                  layout: {
                    ...curr.tokens.layout,
                    buttonStyle: e.target.value as 'solid' | 'outline' | 'pill',
                  },
                },
              }))
            }
            className="h-9 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-xs focus:border-[#064653] focus:outline-none"
          >
            <option value="solid">Solid</option>
            <option value="outline">Outline</option>
            <option value="pill">Pill</option>
          </select>
        </label>

        {/* Density Presets */}
        <div className="space-y-1">
          <span className="font-medium">Density Preset</span>
          <div className="grid grid-cols-3 gap-1">
            {DENSITY_PRESETS.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => {
                  onCommit((curr) => ({
                    ...curr,
                    tokens: {
                      ...curr.tokens,
                      typography: { ...curr.tokens.typography, baseSizePx: d.baseSizePx },
                      layout: {
                        ...curr.tokens.layout,
                        containerMaxWidthPx: d.containerMaxWidthPx,
                        borderRadiusPx: d.borderRadiusPx,
                      },
                    },
                  }));
                  flash(`Applied ${d.label} density`);
                }}
                className={`rounded-[7px] border py-1.5 text-[11px] font-semibold transition-colors ${
                  activeDensity === d.id
                    ? 'border-[#064653] bg-[#EDF4F5] text-[#03313A]'
                    : 'border-[#E5E8EA] bg-white text-[#4B5563] hover:bg-[#FAFAFA]'
                }`}
              >
                {d.label}
              </button>
            ))}
          </div>
        </div>

        <label className="block space-y-1">
          <div className="flex justify-between">
            <span className="font-medium">Corner Radius</span>
            <span className="bb-tabular font-mono text-[10.5px] text-[#6B7280]">
              {tokens.layout.borderRadiusPx}px
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={24}
            value={tokens.layout.borderRadiusPx}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                tokens: {
                  ...curr.tokens,
                  layout: { ...curr.tokens.layout, borderRadiusPx: Number(e.target.value) },
                },
              }))
            }
            className="w-full accent-[#03313A]"
          />
        </label>

        <label className="block space-y-1">
          <div className="flex justify-between">
            <span className="font-medium">Container Width</span>
            <span className="bb-tabular font-mono text-[10.5px] text-[#6B7280]">
              {tokens.layout.containerMaxWidthPx}px
            </span>
          </div>
          <input
            type="range"
            min={1024}
            max={1600}
            step={16}
            value={tokens.layout.containerMaxWidthPx}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                tokens: {
                  ...curr.tokens,
                  layout: { ...curr.tokens.layout, containerMaxWidthPx: Number(e.target.value) },
                },
              }))
            }
            className="w-full accent-[#03313A]"
          />
        </label>
      </section>

      {/* Module 5: Header & Announcement quick controls */}
      <section className="space-y-2.5 border-t border-[#E5E8EA] pt-4">
        <h3 className="text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          4 · Header & Announcement
        </h3>
        <label className="block space-y-1">
          <span className="font-medium">Logo Text</span>
          <input
            type="text"
            value={manifest.header.logoText}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                header: { ...curr.header, logoText: e.target.value },
              }))
            }
            className="h-9 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-xs focus:border-[#064653] focus:outline-none"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-medium">Announcement Text</span>
          <input
            type="text"
            value={manifest.header.announcementText}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                header: { ...curr.header, announcementText: e.target.value },
              }))
            }
            className="h-9 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-xs focus:border-[#064653] focus:outline-none"
          />
        </label>
      </section>

      <DesignJsonModal
        open={modalOpen}
        initialTab={modalTab}
        scope={modalScope}
        storeId={storeId}
        storeName={storeName}
        apiBaseUrl={apiBaseUrl}
        tokens={tokens}
        onApplyTokens={(next, label) => {
          onCommit((curr) => ({ ...curr, tokens: next }));
          flash(label);
        }}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
