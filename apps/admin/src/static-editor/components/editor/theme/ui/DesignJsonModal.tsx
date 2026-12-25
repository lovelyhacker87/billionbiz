// ============================================================
// DESIGN JSON EXPORT / IMPORT MODAL (AI-READY WORKFLOW)
// Supports full-system & individual-category JSON export,
// ready-to-paste ChatGPT/Claude prompts, drag/upload/paste import,
// strict real-time validation, live preview & safe Undo apply.
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Download,
  Upload,
  Copy,
  Check,
  Sparkles,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  FileJson,
} from 'lucide-react';
import { useSiteStore } from '../../../../store/siteStore';
import { useThemeHistoryStore } from '../../../../store/themeHistoryStore';
import {
  exportDesignJson,
  buildAiDesignPrompt,
  validateAndNormalizeDesignJson,
  getScopeLabel,
  type DesignJsonScope,
} from '../designJsonEngine';

interface DesignJsonModalProps {
  initialScope: DesignJsonScope;
  initialMode?: 'export' | 'import';
  onClose: () => void;
}

const ALL_SCOPES: DesignJsonScope[] = [
  'full',
  'colors',
  'typography',
  'buttons',
  'layout',
  'effects',
];

export const DesignJsonModal: React.FC<DesignJsonModalProps> = ({
  initialScope,
  initialMode = 'export',
  onClose,
}) => {
  const { theme, updateTheme, settings, updateSettings } = useSiteStore();
  const [scope, setScope] = useState<DesignJsonScope>(
    initialScope === 'custom-css' ? 'full' : initialScope
  );
  const [mode, setMode] = useState<'export' | 'import'>(initialMode);
  const [rawImport, setRawImport] = useState('');
  const [copiedJson, setCopiedJson] = useState(false);
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [appliedMsg, setAppliedMsg] = useState<string | null>(null);
  const [isDraggingFile, setIsDraggingFile] = useState(false);
  const [fileError, setFileError] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const exportPayload = useMemo(() => {
    try {
      return JSON.stringify(exportDesignJson(scope, theme, settings), null, 2);
    } catch {
      return JSON.stringify({ error: 'Unable to serialize current theme configuration.' }, null, 2);
    }
  }, [scope, theme, settings]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const validation = useMemo(
    () =>
      mode === 'import' && rawImport.trim()
        ? validateAndNormalizeDesignJson(rawImport, scope, theme, settings)
        : null,
    [mode, rawImport, scope, theme, settings]
  );

  const handleCopyJson = () => {
    navigator.clipboard?.writeText(exportPayload);
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 1800);
  };

  const handleCopyPrompt = () => {
    const prompt = buildAiDesignPrompt(scope, theme, settings);
    navigator.clipboard?.writeText(prompt);
    setCopiedPrompt(true);
    setTimeout(() => setCopiedPrompt(false), 2000);
  };

  const handleDownloadJson = () => {
    const slug = (theme.presetName || 'billionbiz').toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const filename = `${slug}-${scope === 'full' ? 'full-design' : scope}.json`;
    const blob = new Blob([exportPayload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const readJsonFile = (file: File) => {
    setFileError(null);
    if (!/\.json$/i.test(file.name)) {
      setUploadedFileName(null);
      setRawImport('');
      setFileError(`Unsupported file "${file.name}". Please upload a .json file only.`);
      return;
    }
    if (file.size === 0) {
      setUploadedFileName(null);
      setRawImport('');
      setFileError(`File "${file.name}" is empty.`);
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setUploadedFileName(null);
      setRawImport('');
      setFileError(`File "${file.name}" exceeds the 2 MB limit.`);
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => {
      setUploadedFileName(null);
      setFileError(`Failed to read "${file.name}".`);
    };
    reader.onload = () => {
      const text = String(reader.result || '');
      if (!text.trim()) {
        setUploadedFileName(null);
        setRawImport('');
        setFileError(`File "${file.name}" contains no JSON data.`);
        return;
      }
      setUploadedFileName(file.name);
      setRawImport(text);
    };
    reader.readAsText(file);
  };

  const handleApplyImport = () => {
    if (fileError || !validation || !validation.valid || validation.isIdentical || !validation.payload) return;
    useThemeHistoryStore.getState().pushState(theme, true);
    updateTheme(validation.payload);
    if (validation.experiencePatch) {
      updateSettings(validation.experiencePatch);
    }
    setAppliedMsg(`Applied ${getScopeLabel(scope)}! (Undo available in top bar)`);
    setTimeout(() => {
      onClose();
    }, 950);
  };

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Design JSON Export and Import"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000000,
        backgroundColor: 'rgba(15, 23, 42, 0.48)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          width: '100%',
          maxWidth: '720px',
          maxHeight: '90vh',
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          boxShadow: '0 24px 48px rgba(15, 23, 42, 0.24)',
          border: '1px solid #e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
            <div
              style={{
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                backgroundColor: '#eff6ff',
                color: '#2563eb',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              <FileJson size={18} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h3 style={{ margin: 0, fontSize: '15.5px', fontWeight: 700, color: '#0f172a' }}>
                Design JSON — Export &amp; Import
              </h3>
              <p style={{ margin: '1px 0 0', fontSize: '12px', color: '#64748b' }}>
                Export clean, human-readable design tokens to back up, share, edit anywhere, or import back with validation.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '6px',
              border: 'none',
              background: 'transparent',
              color: '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scope Selector Pills + Export / Import Switch */}
        <div
          style={{
            padding: '12px 20px',
            backgroundColor: '#f8fafc',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', gap: '4px', background: '#e2e8f0', padding: '3px', borderRadius: '7px' }}>
              {(['export', 'import'] as const).map((m) => {
                const active = mode === m;
                return (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMode(m)}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '5px',
                      border: 'none',
                      backgroundColor: active ? '#ffffff' : 'transparent',
                      color: active ? '#2563eb' : '#475569',
                      fontSize: '12.5px',
                      fontWeight: 600,
                      boxShadow: active ? '0 1px 3px rgba(0,0,0,0.08)' : 'none',
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    {m === 'export' ? <Download size={13} /> : <Upload size={13} />}
                    <span>{m === 'export' ? 'Export JSON' : 'Import JSON'}</span>
                  </button>
                );
              })}
            </div>

            <div style={{ fontSize: '11.5px', color: '#64748b', fontWeight: 500 }}>
              Scope: <strong style={{ color: '#0f172a' }}>{getScopeLabel(scope)}</strong>
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
            {ALL_SCOPES.map((s) => {
              const active = scope === s;
              return (
                <button
                  key={s}
                  type="button"
                  onClick={() => setScope(s)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    border: active ? '1px solid #2563eb' : '1px solid #cbd5e1',
                    backgroundColor: active ? '#eff6ff' : '#ffffff',
                    color: active ? '#1d4ed8' : '#475569',
                    fontSize: '11.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {s === 'full' ? 'Entire Design' : getScopeLabel(s)}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body */}
        <div style={{ padding: '18px 20px', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {appliedMsg && (
            <div style={{ padding: '10px 14px', borderRadius: '8px', background: '#ecfdf5', border: '1px solid #a7f3d0', color: '#065f46', fontSize: '13px', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '8px' }}>
              <CheckCircle2 size={16} />
              <span>{appliedMsg}</span>
            </div>
          )}

          {mode === 'export' ? (
            <>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                <button
                  type="button"
                  onClick={handleDownloadJson}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '7px',
                    border: 'none',
                    backgroundColor: '#2563eb',
                    color: '#ffffff',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  <Download size={14} />
                  <span>Download .json</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyJson}
                  style={{
                    padding: '8px 14px',
                    borderRadius: '7px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#0f172a',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {copiedJson ? <Check size={14} color="#16a34a" /> : <Copy size={14} />}
                  <span>{copiedJson ? 'JSON Copied!' : 'Copy JSON'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  title="Copy JSON wrapped with an optional AI prompt template"
                  style={{
                    padding: '8px 14px',
                    borderRadius: '7px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    color: '#475569',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                  }}
                >
                  {copiedPrompt ? <Check size={14} color="#16a34a" /> : <Sparkles size={14} color="#2563eb" />}
                  <span>{copiedPrompt ? 'Prompt Copied!' : 'Copy with AI Prompt'}</span>
                </button>
              </div>

              <textarea
                readOnly
                value={exportPayload}
                style={{
                  width: '100%',
                  minHeight: '320px',
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#f8fafc',
                  color: '#0f172a',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: '12px',
                  lineHeight: 1.5,
                  resize: 'vertical',
                  boxSizing: 'border-box',
                  outline: 'none',
                }}
              />
            </>
          ) : (
            <>
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  const f = e.dataTransfer.files?.[0];
                  if (f) readJsonFile(f);
                }}
                style={{
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: isDraggingFile ? '2px dashed #2563eb' : '1px dashed #cbd5e1',
                  backgroundColor: isDraggingFile ? '#eff6ff' : '#f8fafc',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '10px',
                  flexWrap: 'wrap',
                }}
              >
                <span style={{ fontSize: '12.5px', color: '#475569' }}>
                  Drag &amp; drop a <strong>.json</strong> file, or paste pure <strong>{getScopeLabel(scope)}</strong> JSON only (no prompt text or code fences).
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  {uploadedFileName && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '4px 9px',
                        borderRadius: '999px',
                        backgroundColor: '#e2e8f0',
                        color: '#1e293b',
                        fontSize: '11.5px',
                        fontWeight: 600,
                      }}
                    >
                      <FileJson size={12} />
                      {uploadedFileName}
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedFileName(null);
                          setRawImport('');
                          setFileError(null);
                        }}
                        aria-label="Clear uploaded file"
                        style={{ border: 'none', background: 'transparent', padding: 0, cursor: 'pointer', color: '#475569', display: 'flex' }}
                      >
                        <X size={12} />
                      </button>
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    style={{
                      padding: '6px 12px',
                      borderRadius: '6px',
                      border: '1px solid #2563eb',
                      backgroundColor: '#eff6ff',
                      color: '#1d4ed8',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    Choose .json File
                  </button>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) readJsonFile(f);
                    e.target.value = '';
                  }}
                  style={{ display: 'none' }}
                />
              </div>

              {fileError && (
                <div
                  style={{
                    padding: '10px 14px',
                    borderRadius: '8px',
                    backgroundColor: '#fef2f2',
                    border: '1px solid #fecaca',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    color: '#b91c1c',
                  }}
                >
                  <AlertCircle size={16} />
                  <span>{fileError}</span>
                </div>
              )}

              <textarea
                placeholder={`Paste pure ${getScopeLabel(scope)} JSON only (no prompt text or code fences)...\n\n{\n  "name": "Custom Theme",\n  "platform": "billionbiz",\n  "scope": "${scope}",\n  "tokens": { ... }\n}`}
                value={rawImport}
                onChange={(e) => {
                  setFileError(null);
                  setUploadedFileName(null);
                  setRawImport(e.target.value);
                }}
                style={{
                  width: '100%',
                  minHeight: '200px',
                  padding: '12px 14px',
                  borderRadius: '8px',
                  border: validation
                    ? !validation.valid
                      ? '1.5px solid #dc2626'
                      : validation.isIdentical
                      ? '1.5px solid #d97706'
                      : '1.5px solid #16a34a'
                    : '1px solid #cbd5e1',
                  backgroundColor: '#ffffff',
                  color: '#0f172a',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                  fontSize: '12px',
                  lineHeight: 1.5,
                  resize: 'vertical',
                  boxSizing: 'border-box',
                  outline: 'none',
                }}
              />

              {/* Live Validation Report */}
              {validation && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {validation.valid && validation.isIdentical ? (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: '8px',
                        backgroundColor: '#fffbeb',
                        border: '1px solid #fcd34d',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: '#b45309' }}>
                          <AlertTriangle size={16} />
                          No Changes Detected — Same as Current {getScopeLabel(scope)}
                        </span>
                      </div>
                      <span style={{ fontSize: '12px', color: '#92400e', lineHeight: 1.45 }}>
                        Every imported field matches your currently active design. Modify at least one value before importing.
                      </span>
                      {validation.swatchColors.length > 0 && (
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <span style={{ fontSize: '11px', fontWeight: 600, color: '#78350f' }}>Current Palette:</span>
                          {validation.swatchColors.map((hex, i) => (
                            <span
                              key={i}
                              title={hex}
                              style={{
                                width: '20px',
                                height: '20px',
                                borderRadius: '5px',
                                backgroundColor: hex,
                                border: '1px solid rgba(0,0,0,0.16)',
                              }}
                            />
                          ))}
                        </div>
                      )}
                    </div>
                  ) : validation.valid ? (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: '8px',
                        backgroundColor: '#f0fdf4',
                        border: '1px solid #bbf7d0',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '8px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: '#15803d' }}>
                          <CheckCircle2 size={16} />
                          Valid JSON — Ready to Import ({getScopeLabel(validation.detectedScope === 'unknown' ? scope : validation.detectedScope)})
                        </span>
                      </div>

                      {validation.swatchColors.length > 0 && (
                        <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                          <span style={{ fontSize: '11px', fontWeight: 600, color: '#475569' }}>Preview Palette:</span>
                          {validation.swatchColors.map((hex, i) => (
                            <span
                              key={i}
                              title={hex}
                              style={{
                                width: '20px',
                                height: '20px',
                                borderRadius: '5px',
                                backgroundColor: hex,
                                border: '1px solid rgba(0,0,0,0.16)',
                              }}
                            />
                          ))}
                        </div>
                      )}

                      {validation.summary.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {validation.summary.map((item) => (
                            <span
                              key={item.label}
                              style={{
                                fontSize: '11.5px',
                                padding: '3px 9px',
                                borderRadius: '6px',
                                backgroundColor: '#ffffff',
                                border: '1px solid #dcfce7',
                                color: '#1e293b',
                              }}
                            >
                              <strong style={{ color: '#64748b', fontWeight: 600 }}>{item.label}:</strong> {item.value}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      style={{
                        padding: '12px 14px',
                        borderRadius: '8px',
                        backgroundColor: '#fef2f2',
                        border: '1px solid #fecaca',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '13px', fontWeight: 700, color: '#b91c1c' }}>
                        <AlertCircle size={16} />
                        <span>Validation Failed ({validation.errors.length})</span>
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '12px', color: '#991b1b', lineHeight: 1.55 }}>
                        {validation.errors.map((err, i) => (
                          <li key={i}>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {validation.warnings.filter((w) => !validation.isIdentical || !w.includes('no changes detected')).length > 0 && (
                    <div
                      style={{
                        padding: '10px 14px',
                        borderRadius: '8px',
                        backgroundColor: '#fffbeb',
                        border: '1px solid #fde68a',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '12px', fontWeight: 700, color: '#b45309' }}>
                        <AlertTriangle size={14} />
                        <span>
                          Warnings ({validation.warnings.filter((w) => !validation.isIdentical || !w.includes('no changes detected')).length})
                        </span>
                      </div>
                      <ul style={{ margin: 0, paddingLeft: '18px', fontSize: '11.5px', color: '#92400e', lineHeight: 1.5 }}>
                        {validation.warnings
                          .filter((w) => !validation.isIdentical || !w.includes('no changes detected'))
                          .map((w, i) => (
                            <li key={i}>{w}</li>
                          ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'flex-end',
            gap: '8px',
          }}
        >
          <button
            type="button"
            onClick={onClose}
            style={{
              padding: '8px 16px',
              borderRadius: '7px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              color: '#334155',
              fontSize: '13px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Close
          </button>
          {mode === 'import' && (
            <button
              type="button"
              disabled={Boolean(fileError) || !validation?.valid || validation?.isIdentical}
              onClick={handleApplyImport}
              style={{
                padding: '8px 18px',
                borderRadius: '7px',
                border: 'none',
                backgroundColor: !fileError && validation?.valid && !validation?.isIdentical ? '#2563eb' : '#94a3b8',
                color: '#ffffff',
                fontSize: '13px',
                fontWeight: 600,
                cursor: !fileError && validation?.valid && !validation?.isIdentical ? 'pointer' : 'not-allowed',
              }}
            >
              {validation?.isIdentical ? 'No Changes to Apply' : `Apply ${getScopeLabel(scope)}`}
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
