// ============================================================
// HEADER BLOCK PICKER MODAL — SEARCHABLE ADD BLOCK WIDGET
// Matches PDP & Footer Block Picker: Group Container at top,
// followed by individual Header icon, brand, nav, and utility blocks.
// ============================================================

import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Search,
  Layers,
  Image,
  Menu,
  ShoppingBag,
  User,
  Heart,
  Sparkles,
  MousePointerClick,
  Type,
  Globe,
  Share2,
  SeparatorVertical,
  MoveHorizontal,
  Plus,
  PanelLeftOpen,
} from 'lucide-react';
import {
  HEADER_BLOCK_CATALOG,
  HEADER_BLOCK_CATEGORIES,
  type HeaderBlockCategory,
  type HeaderBlockDefinition,
} from './headerBlocks';
import type { HeaderElementType } from './types';

interface HeaderBlockPickerProps {
  isOpen: boolean;
  onClose: () => void;
  targetLabel?: string;
  onSelectBlock: (block: HeaderBlockDefinition) => void;
}

const getBlockIcon = (type: HeaderElementType) => {
  switch (type) {
    case 'group':
      return Layers;
    case 'logo':
      return Image;
    case 'navigation':
    case 'navigation-menu':
    case 'primary-nav':
      return Menu;
    case 'search':
      return Search;
    case 'icon-cart':
    case 'cart':
      return ShoppingBag;
    case 'icon-account':
    case 'account':
      return User;
    case 'icon-wishlist':
    case 'wishlist':
      return Heart;
    case 'icon-custom':
      return Sparkles;
    case 'cta':
      return MousePointerClick;
    case 'menu':
      return PanelLeftOpen;
    case 'text':
      return Type;
    case 'localization':
      return Globe;
    case 'social-links':
      return Share2;
    case 'divider':
      return SeparatorVertical;
    case 'spacer':
      return MoveHorizontal;
    default:
      return Plus;
  }
};

export const HeaderBlockPicker: React.FC<HeaderBlockPickerProps> = ({
  isOpen,
  onClose,
  targetLabel,
  onSelectBlock,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<HeaderBlockCategory>('All');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return HEADER_BLOCK_CATALOG.filter((item) => {
      const catMatch = category === 'All' || item.category === category;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        item.label.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.type.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [query, category]);

  if (!isOpen) return null;

  const modalNode = (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(15, 23, 42, 0.36)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        zIndex: 99999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '20px',
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '580px',
          maxHeight: '82vh',
          backgroundColor: '#ffffff',
          borderRadius: '14px',
          border: '1px solid #e2e8f0',
          boxShadow: '0 24px 64px rgba(15, 23, 42, 0.22)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '14px 18px',
            borderBottom: '1px solid #f1f5f9',
          }}
        >
          <div>
            <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
              Add Header Block
            </h3>
            {targetLabel && (
              <p style={{ margin: '2px 0 0', fontSize: '11px', color: '#64748b' }}>
                Adding into: <strong>{targetLabel}</strong>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: '30px',
              height: '30px',
              borderRadius: '8px',
              border: '1px solid #e2e8f0',
              backgroundColor: '#f8fafc',
              color: '#475569',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
            }}
          >
            <X size={15} />
          </button>
        </div>

        {/* Search + Categories */}
        <div style={{ padding: '12px 18px', borderBottom: '1px solid #f1f5f9', backgroundColor: '#fafafa' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '8px 12px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
            }}
          >
            <Search size={14} color="#64748b" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search blocks (Group, Cart Icon, Search, Navigation, CTA)..."
              style={{
                border: 'none',
                outline: 'none',
                fontSize: '13px',
                color: '#0f172a',
                width: '100%',
                background: 'transparent',
              }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                style={{ border: 'none', background: 'none', color: '#94a3b8', cursor: 'pointer', padding: 0 }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div style={{ display: 'flex', gap: '6px', marginTop: '10px', flexWrap: 'wrap' }}>
            {HEADER_BLOCK_CATEGORIES.map((cat) => {
              const active = category === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  style={{
                    padding: '4px 10px',
                    borderRadius: '999px',
                    border: active ? '1px solid #2563eb' : '1px solid #e2e8f0',
                    backgroundColor: active ? '#eff6ff' : '#ffffff',
                    color: active ? '#1d4ed8' : '#475569',
                    fontSize: '11px',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Blocks List */}
        <div
          style={{
            flex: 1,
            overflowY: 'auto',
            padding: '14px 18px',
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(245px, 1fr))',
            gap: '10px',
            alignContent: 'start',
          }}
        >
          {filtered.map((block) => {
            const Icon = getBlockIcon(block.type);
            const isGroup = block.type === 'group';
            return (
              <button
                key={block.type}
                type="button"
                onClick={() => {
                  onSelectBlock(block);
                  onClose();
                }}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '11px',
                  padding: '11px 12px',
                  borderRadius: '10px',
                  border: '1px solid #e2e8f0',
                  backgroundColor: '#ffffff',
                  textAlign: 'left',
                  cursor: 'pointer',
                  transition: 'all 0.14s ease',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = '#f8fafc';
                  e.currentTarget.style.borderColor = '#bfdbfe';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = '#ffffff';
                  e.currentTarget.style.borderColor = '#e2e8f0';
                }}
              >
                <div
                  style={{
                    width: '34px',
                    height: '34px',
                    borderRadius: '8px',
                    backgroundColor: '#f1f5f9',
                    color: '#2563eb',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <Icon size={16} />
                </div>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                    <span style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a' }}>
                      {block.label}
                    </span>
                    <span
                      style={{
                        fontSize: '10px',
                        fontWeight: 600,
                        padding: '1px 6px',
                        borderRadius: '999px',
                        backgroundColor: isGroup ? '#eff6ff' : '#f1f5f9',
                        color: isGroup ? '#1d4ed8' : '#64748b',
                        border: isGroup ? '1px solid #bfdbfe' : 'none',
                      }}
                    >
                      {isGroup ? 'Nestable' : block.category.split(' ')[0]}
                    </span>
                  </div>
                  <p style={{ margin: '3px 0 0', fontSize: '11px', color: '#64748b', lineHeight: 1.4 }}>
                    {block.description}
                  </p>
                </div>
              </button>
            );
          })}

          {filtered.length === 0 && (
            <div style={{ gridColumn: '1 / -1', textAlign: 'center', padding: '32px 12px', color: '#64748b', fontSize: '13px' }}>
              No blocks matched “{query}”.
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};

export default HeaderBlockPicker;
