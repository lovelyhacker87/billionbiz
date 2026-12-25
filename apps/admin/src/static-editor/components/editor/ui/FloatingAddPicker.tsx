// ============================================================
// FLOATING ADD PICKER — MINIMAL TWO-PANE WIDGET
// Wide split layout: vertical category rail on the left, clean
// minimal icon + label cards (no messy descriptions) on the right.
// Reusable across Header, Footer, Landing Page, and PDP editors.
// ============================================================

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, X, Plus, Check } from 'lucide-react';
import { EDITOR_CHROME_COLORS } from './EditorRailPrimitives';

export interface FloatingAddPickerItem {
  id: string;
  label: string;
  description?: string;
  category?: string;
  icon?: React.ReactNode;
  iconBg?: string;
  iconColor?: string;
  disabled?: boolean;
  badge?: string;
  keywords?: string[];
}

export interface FloatingAddPickerProps {
  isOpen: boolean;
  mode: 'section' | 'block';
  title?: string;
  contextLabel?: string;
  anchorRect?: { top: number; left: number; right: number; bottom: number; width: number; height: number } | null;
  items: FloatingAddPickerItem[];
  categories?: string[];
  emptyMessage?: string;
  footerExtra?: React.ReactNode;
  onSelect: (item: FloatingAddPickerItem) => void;
  onClose: () => void;
}

const VIEWPORT_MARGIN = 18;

const getCategoryTone = (category?: string): { bg: string; color: string; border: string } => {
  const key = (category || '').toLowerCase();
  if (key.includes('structure') || key.includes('layout')) {
    return { bg: '#f1f5f9', color: '#475569', border: '#e2e8f0' };
  }
  if (key.includes('brand') || key.includes('nav')) {
    return { bg: '#eff6ff', color: '#2563eb', border: '#bfdbfe' };
  }
  if (key.includes('icon') || key.includes('action')) {
    return { bg: '#eef2ff', color: '#4f46e5', border: '#c7d2fe' };
  }
  if (key.includes('content') || key.includes('utility')) {
    return { bg: '#ecfdf5', color: '#059669', border: '#a7f3d0' };
  }
  return { bg: '#eff6ff', color: EDITOR_CHROME_COLORS.accent, border: '#dbeafe' };
};

export const FloatingAddPicker: React.FC<FloatingAddPickerProps> = ({
  isOpen,
  mode,
  title,
  contextLabel,
  anchorRect,
  items,
  categories,
  emptyMessage,
  footerExtra,
  onSelect,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [focusedIdx, setFocusedIdx] = useState<number>(0);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    setQuery('');
    setActiveCategory('All');
    setFocusedIdx(0);
    setHoveredId(null);
    const t = window.setTimeout(() => searchRef.current?.focus(), 20);
    return () => window.clearTimeout(t);
  }, [isOpen, mode, contextLabel]);

  const resolvedCategories = useMemo(() => {
    if (categories && categories.length > 0) return categories;
    const found = new Set<string>();
    items.forEach((it) => {
      if (it.category) found.add(it.category);
    });
    return found.size > 1 ? ['All', ...Array.from(found)] : [];
  }, [categories, items]);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: items.length };
    items.forEach((it) => {
      if (it.category) counts[it.category] = (counts[it.category] || 0) + 1;
    });
    return counts;
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items.filter((item) => {
      const catMatch =
        activeCategory === 'All' || !resolvedCategories.length || item.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        (item.description || '').toLowerCase().includes(q) ||
        (item.category || '').toLowerCase().includes(q) ||
        item.id.toLowerCase().includes(q) ||
        (item.keywords || []).some((k) => k.toLowerCase().includes(q))
      );
    });
  }, [items, query, activeCategory, resolvedCategories]);

  useEffect(() => {
    setFocusedIdx(0);
  }, [query, activeCategory, isOpen]);

  // Keyboard navigation: Arrow keys + Enter + Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (!filteredItems.length) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setFocusedIdx((prev) => (prev + 1) % filteredItems.length);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setFocusedIdx((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
      } else if (e.key === 'Enter' && document.activeElement === searchRef.current) {
        const picked = filteredItems[focusedIdx];
        if (picked && !picked.disabled) {
          e.preventDefault();
          onSelect(picked);
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, filteredItems, focusedIdx, onSelect, onClose]);

  if (!isOpen) return null;

  const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
  const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
  const hasCategoryRail = resolvedCategories.length > 1 && vw >= 760;
  const useTwoCols = hasCategoryRail || (items.length > 3 && vw >= 760);
  const desiredWidth = 740;
  const width = Math.min(desiredWidth, vw - VIEWPORT_MARGIN * 2);

  const topBarSafe = 60;
  const preferredLeft = anchorRect ? Math.max(anchorRect.right + 14, 322) : 322;
  const left = Math.max(
    VIEWPORT_MARGIN,
    Math.min(preferredLeft, vw - width - VIEWPORT_MARGIN),
  );
  const availableViewportHeight = vh - topBarSafe - VIEWPORT_MARGIN * 2;
  const targetHeight = Math.min(540, availableViewportHeight);
  const top = Math.max(topBarSafe + 10, vh - targetHeight - VIEWPORT_MARGIN);
  const height = Math.max(300, Math.min(targetHeight, vh - top - VIEWPORT_MARGIN));

  const heading = title || (mode === 'section' ? 'Add Section' : 'Add Block');

  return createPortal(
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 99998,
        backgroundColor: 'rgba(15, 23, 42, 0.04)',
      }}
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={heading}
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          top: `${top}px`,
          left: `${left}px`,
          width: `${width}px`,
          height: `${height}px`,
          maxHeight: `${height}px`,
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1px solid #e2e8f0',
          boxShadow:
            '0 24px 64px rgba(15, 23, 42, 0.18), 0 6px 16px rgba(15, 23, 42, 0.06)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Top Header + Integrated Search */}
        <div
          style={{
            padding: '12px 16px',
            borderBottom: '1px solid #f1f5f9',
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            flexShrink: 0,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
            <span style={{ fontSize: '14.5px', fontWeight: 700, color: '#0f172a', letterSpacing: '-0.01em', whiteSpace: 'nowrap' }}>
              {heading}
            </span>
            {contextLabel && (
              <span
                style={{
                  fontSize: '10.5px',
                  fontWeight: 600,
                  padding: '2px 8px',
                  borderRadius: '999px',
                  backgroundColor: '#eff6ff',
                  color: '#1d4ed8',
                  border: '1px solid #bfdbfe',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  maxWidth: '140px',
                }}
                title={contextLabel}
              >
                {contextLabel}
              </span>
            )}
          </div>

          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '0 10px',
              height: '34px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              minWidth: 0,
            }}
          >
            <Search size={14} color="#64748b" style={{ flexShrink: 0 }} />
            <input
              ref={searchRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={mode === 'section' ? 'Search sections...' : 'Search blocks...'}
              style={{
                flex: 1,
                border: 'none',
                outline: 'none',
                background: 'transparent',
                fontSize: '12.5px',
                color: '#0f172a',
                minWidth: 0,
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear search"
                style={{
                  border: 'none',
                  background: '#e2e8f0',
                  color: '#475569',
                  cursor: 'pointer',
                  width: '18px',
                  height: '18px',
                  borderRadius: '50%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <X size={11} />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close picker"
            style={{
              width: '28px',
              height: '28px',
              borderRadius: '7px',
              border: 'none',
              background: '#f8fafc',
              color: '#64748b',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#f1f5f9';
              e.currentTarget.style.color = '#0f172a';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#f8fafc';
              e.currentTarget.style.color = '#64748b';
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Body: Left Vertical Categories + Right Minimal Items Grid */}
        <div style={{ flex: 1, minHeight: 0, display: 'flex', overflow: 'hidden' }}>
          {hasCategoryRail && (
            <div
              style={{
                width: '188px',
                flexShrink: 0,
                borderRight: '1px solid #f1f5f9',
                backgroundColor: '#fafbfc',
                padding: '10px 8px',
                overflowY: 'auto',
                display: 'flex',
                flexDirection: 'column',
                gap: '2px',
              }}
            >
              <div
                style={{
                  fontSize: '10px',
                  fontWeight: 700,
                  letterSpacing: '0.06em',
                  textTransform: 'uppercase',
                  color: '#94a3b8',
                  padding: '4px 10px 6px',
                }}
              >
                Categories
              </div>
              {resolvedCategories.map((cat) => {
                const active = activeCategory === cat;
                const count = categoryCounts[cat] ?? 0;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '6px',
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: active ? '#eff6ff' : 'transparent',
                      color: active ? '#1d4ed8' : '#334155',
                      fontSize: '12.5px',
                      fontWeight: active ? 600 : 500,
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'all 0.12s ease',
                    }}
                    onMouseEnter={(e) => {
                      if (!active) e.currentTarget.style.backgroundColor = '#f1f5f9';
                    }}
                    onMouseLeave={(e) => {
                      if (!active) e.currentTarget.style.backgroundColor = 'transparent';
                    }}
                  >
                    <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {cat}
                    </span>
                    <span
                      style={{
                        fontSize: '10.5px',
                        fontWeight: 600,
                        padding: '1px 6px',
                        borderRadius: '999px',
                        backgroundColor: active ? '#dbeafe' : '#e2e8f0',
                        color: active ? '#1d4ed8' : '#64748b',
                        flexShrink: 0,
                      }}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Right Pane: Minimal Icon + Label Cards */}
          <div
            style={{
              flex: 1,
              minWidth: 0,
              overflowY: 'auto',
              padding: '14px 16px',
            }}
          >
            {filteredItems.length === 0 ? (
              <div
                style={{
                  height: '100%',
                  minHeight: '160px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                  textAlign: 'center',
                }}
              >
                <Search size={18} color="#94a3b8" />
                <div style={{ fontSize: '13px', fontWeight: 600, color: '#334155' }}>
                  {emptyMessage || `No matching ${mode === 'section' ? 'sections' : 'blocks'}`}
                </div>
                <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                  Try a different keyword or category.
                </div>
              </div>
            ) : (
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: useTwoCols ? 'repeat(2, minmax(0, 1fr))' : '1fr',
                  gap: '8px',
                }}
              >
                {filteredItems.map((item, idx) => {
                  const disabled = Boolean(item.disabled);
                  const isActive =
                    !disabled &&
                    (hoveredId === item.id || (hoveredId === null && idx === focusedIdx));
                  const tone = getCategoryTone(item.category);

                  return (
                    <button
                      key={item.id}
                      type="button"
                      disabled={disabled}
                      title={item.description || item.label}
                      onMouseEnter={() => {
                        setHoveredId(item.id);
                        setFocusedIdx(idx);
                      }}
                      onMouseLeave={() => setHoveredId(null)}
                      onClick={() => {
                        if (disabled) return;
                        onSelect(item);
                        onClose();
                      }}
                      style={{
                        width: '100%',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '10px',
                        padding: '10px 12px',
                        borderRadius: '10px',
                        border: isActive ? '1px solid #93c5fd' : '1px solid #e2e8f0',
                        backgroundColor: disabled
                          ? '#f8fafc'
                          : isActive
                          ? '#f8fbff'
                          : '#ffffff',
                        boxShadow: isActive
                          ? '0 2px 8px rgba(37, 99, 235, 0.08)'
                          : 'none',
                        color: disabled ? '#94a3b8' : '#0f172a',
                        cursor: disabled ? 'not-allowed' : 'pointer',
                        textAlign: 'left',
                        opacity: disabled ? 0.65 : 1,
                        transition: 'all 0.12s ease',
                      }}
                    >
                      <div
                        style={{
                          width: '34px',
                          height: '34px',
                          borderRadius: '8px',
                          backgroundColor: disabled ? '#f1f5f9' : item.iconBg || tone.bg,
                          border: `1px solid ${disabled ? '#e2e8f0' : tone.border}`,
                          color: disabled ? '#94a3b8' : item.iconColor || tone.color,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        {item.icon || <Plus size={15} />}
                      </div>

                      <span
                        style={{
                          flex: 1,
                          minWidth: 0,
                          fontSize: '13px',
                          fontWeight: 600,
                          color: disabled ? '#64748b' : '#0f172a',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {item.label}
                      </span>

                      {disabled ? (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            fontSize: '10px',
                            fontWeight: 600,
                            padding: '2px 7px',
                            borderRadius: '999px',
                            backgroundColor: '#e2e8f0',
                            color: '#475569',
                            flexShrink: 0,
                          }}
                        >
                          <Check size={10} /> {item.badge || 'Added'}
                        </span>
                      ) : (
                        <span
                          style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '6px',
                            backgroundColor: isActive ? '#2563eb' : 'transparent',
                            color: isActive ? '#ffffff' : '#cbd5e1',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            transition: 'all 0.12s ease',
                          }}
                        >
                          <Plus size={13} />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Minimal Footer */}
        <div
          style={{
            padding: '8px 16px',
            borderTop: '1px solid #f1f5f9',
            backgroundColor: '#fafbfc',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontSize: '11px',
            color: '#64748b',
            flexShrink: 0,
          }}
        >
          <span>
            <strong style={{ color: '#0f172a' }}>{filteredItems.length}</strong>{' '}
            {mode === 'section' ? 'sections' : 'blocks'}
            {hasCategoryRail && activeCategory !== 'All' ? ` in ${activeCategory}` : ''}
          </span>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '10px' }}>
            {footerExtra}
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
              <span>↑↓ Navigate</span>
              <span>·</span>
              <span>↵ Add</span>
              <span>·</span>
              <span>Esc Close</span>
            </span>
          </span>
        </div>
      </div>
    </div>,
    document.body,
  );
};
