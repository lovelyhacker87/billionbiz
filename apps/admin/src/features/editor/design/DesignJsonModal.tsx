import { type ThemeTokens, v2 } from '@billionbiz/theme-sdk';
import {
  AlertTriangle,
  Bookmark,
  Braces,
  Check,
  Copy,
  Download,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { type ChangeEvent, useCallback, useEffect, useMemo, useState } from 'react';

export type DesignModalScope = 'full' | 'colors' | 'typography' | 'layout';

export interface SavedThemePreset {
  id: string;
  name: string;
  scope: string;
  envelopeJson: Record<string, unknown>;
  createdAt: string;
}

interface DesignJsonModalProps {
  open: boolean;
  initialTab?: 'export' | 'import' | 'presets';
  scope: DesignModalScope;
  storeId: string;
  storeName: string;
  apiBaseUrl: string;
  tokens: ThemeTokens;
  onApplyTokens: (next: ThemeTokens, label: string) => void;
  onClose: () => void;
}

function buildEnvelope(scope: DesignModalScope, storeName: string, tokens: ThemeTokens) {
  const payload =
    scope === 'full'
      ? tokens
      : scope === 'colors'
        ? tokens.colors
        : scope === 'typography'
          ? tokens.typography
          : tokens.layout;
  return {
    name: `${storeName} ${scope === 'full' ? 'Theme' : scope}`,
    description: `Exported ${scope} design tokens from BillionBiz Visual Store Editor.`,
    platform: 'billionbiz',
    schemaVersion: '2.0.0',
    scope,
    exportedAt: new Date().toISOString(),
    tokens: payload,
  };
}

function buildAiPrompt(scope: DesignModalScope, currentJson: string): string {
  return [
    `You are a brand design director creating a BillionBiz storefront "${scope}" token JSON.`,
    'Ensure every text/background and button pair meets WCAG AA (>= 4.5:1 contrast).',
    'Use clean 6-digit hex colors (e.g. #03313A, #FFFFFF, #FFBC11).',
    'Return ONLY raw JSON starting with "{" and ending with "}". No markdown code fences. No prose.',
    '',
    'Current tokens (keep this exact schema):',
    currentJson,
  ].join('\n');
}

function computeDiff(
  before: Record<string, unknown>,
  after: Record<string, unknown>,
  prefix = '',
): Array<{ path: string; before: unknown; after: unknown }> {
  const rows: Array<{ path: string; before: unknown; after: unknown }> = [];
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  for (const k of keys) {
    const p = prefix ? `${prefix}.${k}` : k;
    const bv = before[k];
    const av = after[k];
    if (bv && av && typeof bv === 'object' && typeof av === 'object' && !Array.isArray(bv)) {
      rows.push(...computeDiff(bv as Record<string, unknown>, av as Record<string, unknown>, p));
    } else if (JSON.stringify(bv) !== JSON.stringify(av)) {
      rows.push({ path: p, before: bv, after: av });
    }
  }
  return rows;
}

export function DesignJsonModal({
  open,
  initialTab = 'export',
  scope,
  storeId,
  storeName,
  apiBaseUrl,
  tokens,
  onApplyTokens,
  onClose,
}: DesignJsonModalProps) {
  const [tab, setTab] = useState<'export' | 'import' | 'presets'>(initialTab);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [importText, setImportText] = useState('');
  const [saveAsPreset, setSaveAsPreset] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [presets, setPresets] = useState<SavedThemePreset[]>([]);
  const [loadingPresets, setLoadingPresets] = useState(false);
  const [presetsError, setPresetsError] = useState<string | null>(null);
  const [busyPreset, setBusyPreset] = useState(false);

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setImportText('');
      setSaveAsPreset(false);
      setPresetName('');
      setCopiedKey(null);
    }
  }, [open, initialTab]);

  const loadPresets = useCallback(async () => {
    setLoadingPresets(true);
    setPresetsError(null);
    try {
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/presets`, {
        credentials: 'include',
      });
      if (!res.ok) throw new Error('Could not load saved presets');
      const data = (await res.json()) as { presets: SavedThemePreset[] };
      setPresets(data.presets ?? []);
    } catch {
      setPresetsError('Saved presets unavailable (ensure DB migration 0005 has been applied).');
    } finally {
      setLoadingPresets(false);
    }
  }, [apiBaseUrl, storeId]);

  useEffect(() => {
    if (open && tab === 'presets') {
      void loadPresets();
    }
  }, [open, tab, loadPresets]);

  const exportJson = useMemo(
    () => JSON.stringify(buildEnvelope(scope, storeName, tokens), null, 2),
    [scope, storeName, tokens],
  );

  const importReport = useMemo(() => {
    if (!importText.trim()) return null;
    try {
      const raw = v2.assertRawJsonOnly(importText);
      const parsed = JSON.parse(raw) as Record<string, unknown>;
      if (parsed.platform !== 'billionbiz') {
        return { ok: false as const, error: 'JSON must have "platform": "billionbiz".' };
      }
      const migrated = parsed.schemaVersion === '1.0.0';
      if (parsed.scope !== scope) {
        return {
          ok: false as const,
          error: `Scope mismatch: file has "${String(parsed.scope)}", expected "${scope}".`,
        };
      }
      if (!parsed.tokens || typeof parsed.tokens !== 'object') {
        return { ok: false as const, error: 'Missing "tokens" object in JSON envelope.' };
      }
      const candidate: ThemeTokens =
        scope === 'full'
          ? { ...tokens, ...(parsed.tokens as Partial<ThemeTokens>) }
          : scope === 'colors'
            ? {
                ...tokens,
                colors: { ...tokens.colors, ...(parsed.tokens as Partial<ThemeTokens['colors']>) },
              }
            : scope === 'typography'
              ? {
                  ...tokens,
                  typography: {
                    ...tokens.typography,
                    ...(parsed.tokens as Partial<ThemeTokens['typography']>),
                  },
                }
              : {
                  ...tokens,
                  layout: {
                    ...tokens.layout,
                    ...(parsed.tokens as Partial<ThemeTokens['layout']>),
                  },
                };
      const diff = computeDiff(
        tokens as unknown as Record<string, unknown>,
        candidate as unknown as Record<string, unknown>,
      );
      const wcag = v2.evaluateThemeContrast(candidate.colors);
      return {
        ok: true as const,
        migrated,
        candidate,
        diff,
        wcagWarnings: wcag.filter((c) => !c.passesAA),
        name:
          typeof parsed.name === 'string' && parsed.name.trim()
            ? parsed.name.trim()
            : `${storeName} Preset`,
        envelope: parsed,
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : 'Invalid JSON syntax.',
      };
    }
  }, [importText, scope, storeName, tokens]);

  if (!open) return null;

  const copyText = async (key: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const downloadJson = () => {
    const blob = new Blob([exportJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const slug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'store';
    const date = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    a.href = url;
    a.download = `${slug}-${scope}-${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setImportText(text);
    e.target.value = '';
  };

  const handleSavePreset = async (nameToSave: string, envelope: Record<string, unknown>) => {
    setBusyPreset(true);
    setPresetsError(null);
    try {
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/presets`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nameToSave, scope, envelopeJson: envelope }),
      });
      if (!res.ok) throw new Error('Could not save preset');
      await loadPresets();
      setPresetName('');
    } catch {
      setPresetsError('Could not save preset to database.');
    } finally {
      setBusyPreset(false);
    }
  };

  const handleDeletePreset = async (id: string) => {
    setBusyPreset(true);
    try {
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/presets/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        setPresets((prev) => prev.filter((p) => p.id !== id));
      }
    } finally {
      setBusyPreset(false);
    }
  };

  const handleApplyImport = async () => {
    if (!importReport?.ok || importReport.diff.length === 0) return;
    onApplyTokens(importReport.candidate, `Imported ${scope} JSON`);
    if (saveAsPreset) {
      await handleSavePreset(presetName.trim() || importReport.name, importReport.envelope);
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-[#03313A]/35 p-4 backdrop-blur-[2px]">
      <div className="flex max-h-[86vh] w-full max-w-2xl flex-col overflow-hidden rounded-[14px] border border-[#E5E8EA] bg-white shadow-[0_16px_40px_-8px_rgba(3,49,58,0.18)]">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#E5E8EA] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <Braces className="h-4 w-4 text-[#03313A]" strokeWidth={2} />
            <div>
              <h2 className="text-[14px] font-semibold text-[#111827]">Design JSON Engine v2</h2>
              <p className="text-[11px] text-[#6B7280]">
                Scope: <span className="font-mono font-medium text-[#064653]">{scope}</span> ·
                Schema v2.0.0
              </p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close JSON modal"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#6B7280] hover:bg-[#FAFAFA] hover:text-[#111827]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-[#E5E8EA] bg-[#FAFAFA] px-5">
          {(
            [
              { id: 'export', label: 'Export & AI Prompt' },
              { id: 'import', label: 'Import & Diff' },
              { id: 'presets', label: 'Saved Presets' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`border-b-2 px-3 py-2.5 text-[12.5px] font-semibold transition-colors ${
                tab === t.id
                  ? 'border-[#064653] text-[#03313A]'
                  : 'border-transparent text-[#6B7280] hover:text-[#111827]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="bb-scroll flex-1 overflow-y-auto p-5 text-[13px]">
          {tab === 'export' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => void copyText('json', exportJson)}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#CFD5D8] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#FAFAFA]"
                >
                  {copiedKey === 'json' ? (
                    <Check className="h-3.5 w-3.5 text-[#166534]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedKey === 'json' ? 'Copied JSON' : 'Copy Raw JSON'}
                </button>
                <button
                  type="button"
                  onClick={downloadJson}
                  className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#CFD5D8] bg-white px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#FAFAFA]"
                >
                  <Download className="h-3.5 w-3.5" /> Download .json
                </button>
                <button
                  type="button"
                  onClick={() => void copyText('prompt', buildAiPrompt(scope, exportJson))}
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#03313A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#02262D]"
                >
                  <Sparkles className="h-3.5 w-3.5 text-[#FFBC11]" />
                  {copiedKey === 'prompt' ? 'Prompt Copied!' : 'Copy AI Prompt'}
                </button>
              </div>
              <pre className="bb-scroll max-h-[360px] overflow-auto rounded-[10px] border border-[#E5E8EA] bg-[#FAFAFA] p-4 font-mono text-[11.5px] leading-relaxed text-[#111827]">
                {exportJson}
              </pre>
            </div>
          )}

          {tab === 'import' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#111827]">
                  Paste raw JSON or upload a `.json` file
                </span>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#CFD5D8] bg-white px-2.5 py-1.5 text-[11.5px] font-semibold text-[#064653] hover:bg-[#EDF4F5]">
                  <Upload className="h-3.5 w-3.5" /> Upload .json
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <textarea
                rows={7}
                value={importText}
                onChange={(e) => setImportText(e.target.value)}
                placeholder='{"platform":"billionbiz","schemaVersion":"2.0.0","scope":"...","tokens":{...}}'
                className="bb-scroll w-full rounded-[10px] border border-[#E5E8EA] bg-[#FAFAFA] p-3 font-mono text-[11.5px] text-[#111827] focus:border-[#064653] focus:bg-white focus:outline-none"
              />

              {importReport && !importReport.ok && (
                <p className="flex items-start gap-1.5 text-xs text-[#B91C1C]">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span>{importReport.error}</span>
                </p>
              )}

              {importReport?.ok && (
                <div className="space-y-3 rounded-[10px] border border-[#E5E8EA] bg-[#FAFAFA] p-3.5">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-[#166534]">Valid JSON envelope</span>
                    {importReport.migrated && (
                      <span className="rounded-full bg-[#EDF4F5] px-2 py-0.5 text-[10.5px] font-semibold text-[#064653]">
                        Auto-migrated v1.0.0 → v2.0.0
                      </span>
                    )}
                    <span className="text-[#6B7280]">
                      {importReport.diff.length === 0
                        ? 'No changes detected'
                        : `${importReport.diff.length} change(s)`}
                    </span>
                  </div>

                  {/* Visual swatch strip */}
                  <div className="flex items-center gap-1.5">
                    {Object.entries(importReport.candidate.colors).map(([k, hex]) => (
                      <div
                        key={k}
                        title={`${k}: ${hex}`}
                        style={{ backgroundColor: hex }}
                        className="h-6 w-6 rounded-md border border-[#E5E8EA]"
                      />
                    ))}
                  </div>

                  {importReport.wcagWarnings.length > 0 && (
                    <div className="space-y-1 text-[11.5px] text-[#92400E]">
                      {importReport.wcagWarnings.map((w) => (
                        <div key={w.pair} className="flex items-center gap-1.5">
                          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            Low contrast on <strong>{w.pair}</strong> ({w.ratio}:1 — aim ≥ 4.5:1)
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {importReport.diff.length > 0 && (
                    <div className="max-h-36 overflow-y-auto rounded-lg border border-[#E5E8EA] bg-white">
                      <table className="w-full text-left text-[11px]">
                        <thead className="border-b border-[#E5E8EA] bg-[#FAFAFA] text-[#6B7280]">
                          <tr>
                            <th className="px-2.5 py-1.5 font-semibold">Path</th>
                            <th className="px-2.5 py-1.5 font-semibold">Before</th>
                            <th className="px-2.5 py-1.5 font-semibold">After</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0F2F3] font-mono">
                          {importReport.diff.map((row) => (
                            <tr key={row.path}>
                              <td className="px-2.5 py-1.5 text-[#111827]">{row.path}</td>
                              <td className="px-2.5 py-1.5 text-[#6B7280]">{String(row.before)}</td>
                              <td className="px-2.5 py-1.5 font-semibold text-[#064653]">
                                {String(row.after)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}

                  <label className="flex items-center gap-2 pt-1 text-xs text-[#111827]">
                    <input
                      type="checkbox"
                      checked={saveAsPreset}
                      onChange={(e) => setSaveAsPreset(e.target.checked)}
                      className="accent-[#03313A]"
                    />
                    Also save as a reusable preset in my store library
                  </label>

                  {saveAsPreset && (
                    <input
                      type="text"
                      value={presetName}
                      onChange={(e) => setPresetName(e.target.value)}
                      placeholder={importReport.name}
                      className="h-9 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-3 text-xs focus:border-[#064653] focus:outline-none"
                    />
                  )}
                </div>
              )}
            </div>
          )}

          {tab === 'presets' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder={`Save current ${scope} as preset…`}
                  className="h-9 flex-1 rounded-[8px] border border-[#E5E8EA] bg-white px-3 text-xs focus:border-[#064653] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={busyPreset || !presetName.trim()}
                  onClick={() =>
                    void handleSavePreset(
                      presetName.trim(),
                      buildEnvelope(scope, storeName, tokens),
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#03313A] px-3 py-2 text-xs font-semibold text-white hover:bg-[#02262D] disabled:opacity-50"
                >
                  <Bookmark className="h-3.5 w-3.5" /> Save Preset
                </button>
              </div>

              {presetsError && <p className="text-xs text-[#B91C1C]">{presetsError}</p>}

              {loadingPresets ? (
                <p className="text-xs text-[#6B7280]">Loading saved presets…</p>
              ) : presets.length === 0 ? (
                <p className="rounded-[10px] border border-dashed border-[#E5E8EA] bg-[#FAFAFA] px-4 py-6 text-center text-xs text-[#6B7280]">
                  No saved presets yet. Save your current theme above or import a JSON envelope.
                </p>
              ) : (
                <ul className="space-y-2">
                  {presets.map((p) => (
                    <li
                      key={p.id}
                      className="flex items-center justify-between gap-3 rounded-[10px] border border-[#E5E8EA] bg-white px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#111827]">{p.name}</p>
                        <p className="text-[10.5px] text-[#6B7280]">
                          scope: <span className="font-mono">{p.scope}</span> ·{' '}
                          {new Date(p.createdAt).toLocaleDateString()}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            const envTokens = p.envelopeJson?.tokens;
                            if (!envTokens || typeof envTokens !== 'object') return;
                            const next: ThemeTokens =
                              p.scope === 'full'
                                ? { ...tokens, ...(envTokens as Partial<ThemeTokens>) }
                                : p.scope === 'colors'
                                  ? {
                                      ...tokens,
                                      colors: {
                                        ...tokens.colors,
                                        ...(envTokens as Partial<ThemeTokens['colors']>),
                                      },
                                    }
                                  : p.scope === 'typography'
                                    ? {
                                        ...tokens,
                                        typography: {
                                          ...tokens.typography,
                                          ...(envTokens as Partial<ThemeTokens['typography']>),
                                        },
                                      }
                                    : {
                                        ...tokens,
                                        layout: {
                                          ...tokens.layout,
                                          ...(envTokens as Partial<ThemeTokens['layout']>),
                                        },
                                      };
                            onApplyTokens(next, `Applied preset ${p.name}`);
                            onClose();
                          }}
                          className="rounded-[7px] border border-[#BFD6DA] bg-[#EDF4F5] px-2.5 py-1 text-[11px] font-semibold text-[#064653] hover:bg-[#E1EFF1]"
                        >
                          Apply
                        </button>
                        <button
                          type="button"
                          disabled={busyPreset}
                          aria-label={`Delete preset ${p.name}`}
                          onClick={() => void handleDeletePreset(p.id)}
                          className="rounded-[7px] p-1 text-[#6B7280] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[#E5E8EA] bg-[#FAFAFA] px-5 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-[8px] border border-[#CFD5D8] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#4B5563] hover:bg-[#FBFBFB]"
          >
            Close
          </button>
          {tab === 'import' && (
            <button
              type="button"
              disabled={!importReport?.ok || importReport.diff.length === 0 || busyPreset}
              onClick={() => void handleApplyImport()}
              className="rounded-[8px] bg-[#FFBC11] px-4 py-1.5 text-xs font-semibold text-[#03313A] hover:bg-[#E6A600] disabled:opacity-45"
            >
              Apply Import
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
