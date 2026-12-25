// ============================================================
// UNIVERSAL REUSABLE FLOATING FONT FAMILY PICKER
// Portaled, non-blurred, viewport-clamped floating panel with:
// - Live search & category filter pills
// - Real typeface previews (auto-loads Google Fonts on view/select)
// - Uploaded custom font packs (when present in siteStore)
// - Optional "Use Theme Default" inherit reset
// - Custom Font Family input (any Google Font or CSS font-family stack)
// Styled strictly in BillionBiz blue (#2563eb / #1d4ed8 / #eff6ff).
// ============================================================

import React, { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, Check, ChevronDown, Type, Plus } from 'lucide-react';
import {
  GOOGLE_FONT_CATALOG,
  ensureGoogleFontLoaded,
  extractFontFamilyName,
  formatFontStack,
  type FontCategory,
  type UploadedFontPack,
} from '../theme/fontCatalog';

export interface FloatingFontPickerProps {
  label?: string;
  value: string; // '' or 'inherit' when inheriting theme
  onChange: (fontStack: string) => void;
  uploadedFonts?: UploadedFontPack[];
  allowInherit?: boolean;
  inheritLabel?: string;
  compact?: boolean;
}

const CATEGORIES: Array<'All' | 'Uploaded' | FontCategory> = [
  'All',
  'Uploaded',
  'Sans Serif',
  'Serif',
  'Display',
  'Monospace',
  'Handwriting',
];

export const FloatingFontPicker: React.FC<FloatingFontPickerProps> = ({
  label,
  value,
  onChange,
  uploadedFonts = [],
  allowInherit = false,
  inheritLabel = 'Use Theme Font',
  compact = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<'All' | 'Uploaded' | FontCategory>('All');
  const [customFontInput, setCustomFontInput] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number; width: number; maxHeight: number }>({
    top: 80,
    left: 20,
    width: 310,
    maxHeight: 420,
  });

  const isInheriting = allowInherit && (!value || value === 'inherit');
  const currentFamily = isInheriting ? '' : extractFontFamilyName(value);

  useEffect(() => {
    if (value && value !== 'inherit') {
      ensureGoogleFontLoaded(value);
    }
  }, [value]);

  const recalcPosition = () => {
    const btn = triggerRef.current;
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(320, vw - 16);
    // Prefer opening cleanly to the left of the right rail if there's space; else align under/above trigger
    let left = rect.left - width - 10;
    if (left < 12) {
      left = Math.max(8, Math.min(rect.right - width, vw - width - 8));
    }
    const desiredHeight = 430;
    const maxHeight = Math.max(260, Math.min(desiredHeight, vh - 24));
    let top = rect.top - 12;
    if (top + maxHeight > vh - 12) {
      top = Math.max(12, vh - maxHeight - 12);
    }
    if (top < 12) top = 12;
    setPos({ top, left, width, maxHeight });
  };

  useLayoutEffect(() => {
    if (!isOpen) return;
    recalcPosition();
    const timer = window.setTimeout(() => searchRef.current?.focus(), 20);
    window.addEventListener('resize', recalcPosition);
    window.addEventListener('scroll', recalcPosition, true);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('resize', recalcPosition);
      window.removeEventListener('scroll', recalcPosition, true);
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        panelRef.current &&
        !panelRef.current.contains(target) &&
        triggerRef.current &&
        !triggerRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, [isOpen]);

  const filteredGoogle = useMemo(() => {
    if (category === 'Uploaded') return [];
    const q = query.trim().toLowerCase();
    return GOOGLE_FONT_CATALOG.filter((f) => {
      if (category !== 'All' && f.category !== category) return false;
      if (!q) return true;
      return (
        f.family.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        (f.pairingNote || '').toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  const filteredUploaded = useMemo(() => {
    if (category !== 'All' && category !== 'Uploaded') return [];
    const q = query.trim().toLowerCase();
    return uploadedFonts.filter((u) => {
      if (!q) return true;
      return u.name.toLowerCase().includes(q) || u.family.toLowerCase().includes(q);
    });
  }, [uploadedFonts, query, category]);

  const visibleCategories = useMemo(
    () => CATEGORIES.filter((c) => c !== 'Uploaded' || uploadedFonts.length > 0),
    [uploadedFonts.length],
  );

  // Lazy-load the top visible filtered Google fonts so previews look crisp
  useEffect(() => {
    if (!isOpen) return;
    filteredGoogle.slice(0, 14).forEach((f) => ensureGoogleFontLoaded(f.family));
  }, [isOpen, filteredGoogle]);

  const applyCustomFont = () => {
    const raw = customFontInput.trim();
    if (!raw) return;
    const isStack = raw.includes(',');
    const stack = isStack ? raw : formatFontStack(raw, 'Sans Serif');
    ensureGoogleFontLoaded(stack);
    onChange(stack);
    setCustomFontInput('');
    setIsOpen(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      {label && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <span style={{ fontSize: '12.5px', fontWeight: 600, color: '#1e293b' }}>{label}</span>
          {!isInheriting && currentFamily && (
            <span style={{ fontSize: '11px', color: '#64748b', fontFamily: value }}>Aa Bb Cc</span>
          )}
        </div>
      )}

      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        style={{
          width: '100%',
          minHeight: compact ? '34px' : '38px',
          padding: compact ? '6px 10px' : '8px 12px',
          borderRadius: '7px',
          border: isOpen ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
          backgroundColor: isOpen ? '#f8fbff' : '#ffffff',
          color: '#0f172a',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
          cursor: 'pointer',
          boxSizing: 'border-box',
          boxShadow: isOpen ? '0 0 0 3px rgba(37, 99, 235, 0.12)' : 'none',
          transition: 'border-color 0.14s ease, box-shadow 0.14s ease',
        }}
      >
        <span
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            minWidth: 0,
            flex: 1,
            textAlign: 'left',
          }}
        >
          <Type size={14} color={isInheriting ? '#94a3b8' : '#2563eb'} style={{ flexShrink: 0 }} />
          <span
            style={{
              fontSize: '13px',
              fontWeight: isInheriting ? 500 : 600,
              color: isInheriting ? '#64748b' : '#0f172a',
              fontFamily: isInheriting ? 'inherit' : value,
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              whiteSpace: 'nowrap',
            }}
          >
            {isInheriting ? inheritLabel : currentFamily}
          </span>
        </span>
        <ChevronDown
          size={15}
          color="#64748b"
          style={{
            flexShrink: 0,
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.15s ease',
          }}
        />
      </button>

      {isOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={panelRef}
            style={{
              position: 'fixed',
              top: `${pos.top}px`,
              left: `${pos.left}px`,
              width: `${pos.width}px`,
              maxHeight: `${pos.maxHeight}px`,
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '12px',
              boxShadow: '0 18px 44px rgba(15, 23, 42, 0.18), 0 4px 12px rgba(15, 23, 42, 0.08)',
              zIndex: 40000,
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
            }}
          >
            {/* Header */}
            <div
              style={{
                padding: '11px 12px',
                borderBottom: '1px solid #f1f5f9',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexShrink: 0,
              }}
            >
              <span style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                Choose Font Family
              </span>
              <button
                type="button"
                aria-label="Close font picker"
                onClick={() => setIsOpen(false)}
                style={{
                  border: 'none',
                  background: '#f1f5f9',
                  color: '#475569',
                  width: '24px',
                  height: '24px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                }}
              >
                <X size={14} />
              </button>
            </div>

            {/* Search */}
            <div style={{ padding: '10px 12px 6px', flexShrink: 0 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '7px',
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  backgroundColor: '#f8fafc',
                }}
              >
                <Search size={14} color="#94a3b8" style={{ flexShrink: 0 }} />
                <input
                  ref={searchRef}
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search fonts (Inter, Playfair, Mono...)"
                  style={{
                    flex: 1,
                    border: 'none',
                    background: 'transparent',
                    fontSize: '12.5px',
                    color: '#0f172a',
                    outline: 'none',
                    minWidth: 0,
                  }}
                />
                {query && (
                  <button
                    type="button"
                    onClick={() => setQuery('')}
                    style={{ border: 'none', background: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0, display: 'flex' }}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
            </div>

            {/* Category filter pills */}
            <div
              style={{
                display: 'flex',
                gap: '4px',
                overflowX: 'auto',
                padding: '2px 12px 8px',
                borderBottom: '1px solid #f1f5f9',
                flexShrink: 0,
              }}
            >
              {visibleCategories.map((cat) => {
                const active = category === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    style={{
                      padding: '4px 9px',
                      borderRadius: '999px',
                      border: active ? '1px solid #2563eb' : '1px solid #e2e8f0',
                      backgroundColor: active ? '#eff6ff' : '#ffffff',
                      color: active ? '#1d4ed8' : '#475569',
                      fontSize: '11px',
                      fontWeight: active ? 700 : 500,
                      whiteSpace: 'nowrap',
                      cursor: 'pointer',
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>

            {/* Scrollable font list */}
            <div style={{ flex: 1, overflowY: 'auto', padding: '6px', minHeight: '120px' }}>
              {allowInherit && !query.trim() && category === 'All' && (
                <button
                  type="button"
                  onClick={() => {
                    onChange('inherit');
                    setIsOpen(false);
                  }}
                  style={{
                    width: '100%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    borderRadius: '7px',
                    border: 'none',
                    backgroundColor: isInheriting ? '#eff6ff' : 'transparent',
                    color: isInheriting ? '#1d4ed8' : '#334155',
                    fontSize: '12.5px',
                    fontWeight: 600,
                    cursor: 'pointer',
                    marginBottom: '2px',
                  }}
                >
                  <span>{inheritLabel}</span>
                  {isInheriting && <Check size={14} color="#2563eb" />}
                </button>
              )}

              {filteredUploaded.length > 0 && (
                <>
                  <div style={{ padding: '6px 10px 3px', fontSize: '10.5px', fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                    Uploaded Fonts
                  </div>
                  {filteredUploaded.map((uf) => {
                    const stack = formatFontStack(uf.family, 'Sans Serif');
                    const active = !isInheriting && currentFamily.toLowerCase() === uf.family.toLowerCase();
                    return (
                      <button
                        key={uf.id}
                        type="button"
                        onClick={() => {
                          onChange(stack);
                          setIsOpen(false);
                        }}
                        style={{
                          width: '100%',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '8px 10px',
                          borderRadius: '7px',
                          border: 'none',
                          backgroundColor: active ? '#eff6ff' : 'transparent',
                          color: active ? '#1d4ed8' : '#0f172a',
                          cursor: 'pointer',
                          textAlign: 'left',
                        }}
                      >
                        <span style={{ fontFamily: stack, fontSize: '14px', fontWeight: 600 }}>
                          {uf.family}
                        </span>
                        {active && <Check size={14} color="#2563eb" />}
                      </button>
                    );
                  })}
                </>
              )}

              {filteredGoogle.map((entry) => {
                const stack = formatFontStack(entry.family, entry.category);
                const active = !isInheriting && currentFamily.toLowerCase() === entry.family.toLowerCase();
                return (
                  <button
                    key={entry.family}
                    type="button"
                    onMouseEnter={() => ensureGoogleFontLoaded(entry.family)}
                    onClick={() => {
                      ensureGoogleFontLoaded(entry.family);
                      onChange(stack);
                      setIsOpen(false);
                    }}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '8px 10px',
                      borderRadius: '7px',
                      border: 'none',
                      backgroundColor: active ? '#eff6ff' : 'transparent',
                      color: active ? '#1d4ed8' : '#0f172a',
                      cursor: 'pointer',
                      textAlign: 'left',
                    }}
                  >
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div
                        style={{
                          fontFamily: stack,
                          fontSize: '14px',
                          fontWeight: 600,
                          lineHeight: 1.25,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {entry.family}
                      </div>
                      <div style={{ fontSize: '10.5px', color: '#94a3b8', marginTop: '1px' }}>
                        {entry.category}
                      </div>
                    </div>
                    {active && <Check size={14} color="#2563eb" style={{ flexShrink: 0 }} />}
                  </button>
                );
              })}

              {filteredGoogle.length === 0 && filteredUploaded.length === 0 && (
                <div style={{ padding: '18px 12px', textAlign: 'center', fontSize: '12px', color: '#64748b' }}>
                  No built-in fonts match &ldquo;{query}&rdquo;. Enter it below to load it as a custom font.
                </div>
              )}
            </div>

            {/* Custom Font Family Input */}
            <div
              style={{
                padding: '10px 12px',
                borderTop: '1px solid #f1f5f9',
                backgroundColor: '#f8fafc',
                flexShrink: 0,
                display: 'flex',
                flexDirection: 'column',
                gap: '6px',
              }}
            >
              <span style={{ fontSize: '11px', fontWeight: 700, color: '#475569' }}>
                Custom Font Family
              </span>
              <div style={{ display: 'flex', gap: '6px' }}>
                <input
                  type="text"
                  value={customFontInput}
                  onChange={(e) => setCustomFontInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      applyCustomFont();
                    }
                  }}
                  placeholder="e.g. Syne, Georgia, sans-serif"
                  style={{
                    flex: 1,
                    minWidth: 0,
                    padding: '6px 9px',
                    borderRadius: '6px',
                    border: '1px solid #cbd5e1',
                    backgroundColor: '#ffffff',
                    fontSize: '12px',
                    color: '#0f172a',
                    outline: 'none',
                  }}
                />
                <button
                  type="button"
                  disabled={!customFontInput.trim()}
                  onClick={applyCustomFont}
                  style={{
                    padding: '6px 10px',
                    borderRadius: '6px',
                    border: 'none',
                    backgroundColor: customFontInput.trim() ? '#2563eb' : '#cbd5e1',
                    color: '#ffffff',
                    fontSize: '12px',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '3px',
                    cursor: customFontInput.trim() ? 'pointer' : 'not-allowed',
                    flexShrink: 0,
                  }}
                >
                  <Plus size={13} /> Apply
                </button>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
};
