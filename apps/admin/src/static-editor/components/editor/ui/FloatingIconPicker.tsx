// ============================================================
// UNIVERSAL FLOATING ICON PICKER
// Portaled floating widget (no background blur) with:
// - Search bar (live filtering)
// - Category filter pills
// - Visual icon grid (actual icons, tooltips)
// - Custom SVG/PNG/JPG/WebP upload & removal
// - Close (×) button, Escape key & outside-click dismiss
// Reused by IconPickerControl and any editor needing icon selection.
// ============================================================

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Search, UploadCloud, X, Trash2 } from 'lucide-react';
import {
  PLATFORM_ICON_LIBRARY,
  type IconOptionEntry,
  type IconPickerContext,
} from './IconPickerControl';

export interface FloatingIconPickerProps {
  anchorEl?: HTMLElement | null;
  selectedIconId?: string;
  customIconUrl?: string;
  iconContext?: IconPickerContext;
  title?: string;
  onSelect: (updates: { iconType: string; customIconUrl: string; showIcon?: boolean }) => void;
  onClose: () => void;
}

const CATEGORIES: Array<'All' | IconOptionEntry['category']> = [
  'All',
  'Commerce',
  'Actions',
  'Trust',
  'Communication',
];

export const FloatingIconPicker: React.FC<FloatingIconPickerProps> = ({
  anchorEl,
  selectedIconId = '',
  customIconUrl = '',
  iconContext = 'all',
  title = 'Select Icon',
  onSelect,
  onClose,
}) => {
  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<'All' | IconOptionEntry['category']>('All');
  const [uploadError, setUploadError] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [coords, setCoords] = useState<{ top: number; left: number; maxHeight: number }>({
    top: 12,
    left: 12,
    maxHeight: 440,
  });

  useLayoutEffect(() => {
    const computePos = () => {
      const margin = 12;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const maxHeight = Math.max(240, Math.min(460, vh - margin * 2));
      const panelW = Math.min(340, vw - margin * 2);
      const measuredH = Math.min(panelRef.current?.offsetHeight || 420, maxHeight);

      if (anchorEl) {
        const rect = anchorEl.getBoundingClientRect();
        // Prefer left of the right-rail button; if not enough space, try right; otherwise clamp centered
        let left = rect.left - panelW - 12;
        if (left < margin) {
          const rightSpace = vw - rect.right - margin;
          if (rightSpace >= panelW + 12) {
            left = rect.right + 12;
          } else {
            left = Math.max(margin, vw - panelW - margin);
          }
        }
        left = Math.max(margin, Math.min(left, vw - panelW - margin));

        // Vertically align near button center, clamped strictly inside [margin, vh - measuredH - margin]
        let top = rect.top + rect.height / 2 - measuredH / 2;
        top = Math.max(margin, Math.min(top, vh - measuredH - margin));
        setCoords({ top: Math.round(top), left: Math.round(left), maxHeight });
      } else {
        setCoords({
          top: Math.max(margin, Math.round((vh - measuredH) / 2)),
          left: Math.max(margin, Math.round((vw - panelW) / 2)),
          maxHeight,
        });
      }
    };
    computePos();
    const raf = requestAnimationFrame(computePos);
    window.addEventListener('resize', computePos);
    window.addEventListener('scroll', computePos, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', computePos);
      window.removeEventListener('scroll', computePos, true);
    };
  }, [anchorEl, search, activeCategory, uploadError]);

  useEffect(() => {
    searchInputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const filteredIcons = useMemo(() => {
    const q = search.trim().toLowerCase();
    const contextual =
      iconContext === 'all'
        ? PLATFORM_ICON_LIBRARY
        : PLATFORM_ICON_LIBRARY.filter((i) => i.contexts?.includes(iconContext));
    const byCat =
      activeCategory === 'All'
        ? contextual
        : contextual.filter((i) => i.category === activeCategory);
    if (!q) return byCat;
    return byCat.filter(
      (i) =>
        i.label.toLowerCase().includes(q) ||
        i.category.toLowerCase().includes(q) ||
        i.id.toLowerCase().includes(q)
    );
  }, [search, iconContext, activeCategory]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    if (!file.type.startsWith('image/') && !file.name.toLowerCase().endsWith('.svg')) {
      setUploadError('Please upload an SVG, PNG, JPG, or WebP file.');
      return;
    }
    if (file.size > 512 * 1024) {
      setUploadError('Icon file must be under 512 KB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      onSelect({
        showIcon: true,
        customIconUrl: String(reader.result || ''),
        iconType: 'custom',
      });
      onClose();
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const normalizedSelected = (selectedIconId || '').toLowerCase();

  return createPortal(
    <div
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000010,
        backgroundColor: 'rgba(15, 23, 42, 0.14)',
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(e) => e.stopPropagation()}
        style={{
          position: 'fixed',
          top: `${coords.top}px`,
          left: `${coords.left}px`,
          width: '340px',
          maxWidth: 'calc(100vw - 24px)',
          maxHeight: `${coords.maxHeight}px`,
          backgroundColor: '#ffffff',
          borderRadius: '12px',
          border: '1px solid #cbd5e1',
          boxShadow: '0 20px 44px rgba(15, 23, 42, 0.2), 0 4px 12px rgba(15, 23, 42, 0.08)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
      >
        {/* Header with Close button */}
        <div
          style={{
            padding: '12px 14px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '8px',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>{title}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close icon picker"
            style={{
              width: '26px',
              height: '26px',
              borderRadius: '6px',
              border: 'none',
              background: 'transparent',
              color: '#64748b',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Search + Category Filters */}
        <div style={{ padding: '10px 12px 8px', display: 'flex', flexDirection: 'column', gap: '8px', borderBottom: '1px solid #f1f5f9', flexShrink: 0 }}>
          <div style={{ position: 'relative' }}>
            <Search
              size={13}
              color="#94a3b8"
              style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
            <input
              ref={searchInputRef}
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search icons (e.g. cart, heart, home)..."
              style={{
                width: '100%',
                boxSizing: 'border-box',
                padding: '7px 28px 7px 29px',
                fontSize: '12px',
                color: '#0f172a',
                border: '1px solid #cbd5e1',
                borderRadius: '7px',
                outline: 'none',
              }}
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                style={{
                  position: 'absolute',
                  right: '7px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  border: 'none',
                  background: 'transparent',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: 0,
                  display: 'flex',
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {iconContext === 'all' && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
              {CATEGORIES.map((cat) => {
                const active = activeCategory === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    style={{
                      padding: '3px 8px',
                      borderRadius: '999px',
                      border: active ? '1px solid #2563eb' : '1px solid #e2e8f0',
                      backgroundColor: active ? '#eff6ff' : '#f8fafc',
                      color: active ? '#1d4ed8' : '#64748b',
                      fontSize: '10.5px',
                      fontWeight: active ? 700 : 500,
                      cursor: 'pointer',
                    }}
                  >
                    {cat}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Visual Icon Grid */}
        <div
          style={{
            padding: '10px 12px',
            overflowY: 'auto',
            flex: 1,
            minHeight: 0,
          }}
        >
          {filteredIcons.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 12px', fontSize: '12px', color: '#64748b' }}>
              No icons match &ldquo;{search}&rdquo;
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: '6px' }}>
              {filteredIcons.map((item) => {
                const IconComp = item.icon;
                const active = !customIconUrl && normalizedSelected === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    title={item.label}
                    aria-label={item.label}
                    onClick={() => {
                      onSelect({ iconType: item.id, customIconUrl: '', showIcon: true });
                      onClose();
                    }}
                    style={{
                      height: '40px',
                      borderRadius: '8px',
                      border: active ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                      backgroundColor: active ? '#eff6ff' : '#ffffff',
                      color: active ? '#1d4ed8' : '#334155',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      transition: 'background-color 0.12s ease, border-color 0.12s ease',
                    }}
                  >
                    <IconComp size={18} />
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer: Upload Custom Icon */}
        <div
          style={{
            padding: '10px 12px',
            borderTop: '1px solid #e2e8f0',
            backgroundColor: '#f8fafc',
            display: 'flex',
            flexDirection: 'column',
            gap: '6px',
            flexShrink: 0,
          }}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".svg,image/*"
            onChange={handleUpload}
            style={{ display: 'none' }}
          />
          <div style={{ display: 'flex', gap: '6px' }}>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              style={{
                flex: 1,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '6px',
                padding: '7px 10px',
                borderRadius: '7px',
                border: '1px solid #2563eb',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <UploadCloud size={14} />
              <span>Upload Custom Icon (SVG / PNG)</span>
            </button>
            {customIconUrl && (
              <button
                type="button"
                onClick={() => {
                  onSelect({ iconType: 'home', customIconUrl: '', showIcon: true });
                  onClose();
                }}
                title="Remove custom icon"
                style={{
                  padding: '7px 9px',
                  borderRadius: '7px',
                  border: '1px solid #fecaca',
                  backgroundColor: '#fef2f2',
                  color: '#dc2626',
                  display: 'flex',
                  alignItems: 'center',
                  cursor: 'pointer',
                }}
              >
                <Trash2 size={14} />
              </button>
            )}
          </div>
          {uploadError && (
            <span style={{ fontSize: '11px', color: '#dc2626', fontWeight: 500 }}>{uploadError}</span>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
};
