// ============================================================
// UNIVERSAL REUSABLE LINK PATH PICKER
// Dropdown for link type (Internal / External / Collection /
// Email / Phone / Anchor). Internal shows a searchable-friendly
// dropdown of store pages & common routes PLUS custom path input
// (e.g. /profile). External shows a URL input + Open in New Tab.
// Styled strictly in BillionBiz blue (#2563eb / #1d4ed8 / #eff6ff).
// ============================================================

import React, { useMemo, useState } from 'react';
import { ExternalLink } from 'lucide-react';
import { useSiteStore } from '../../../store/siteStore';

export type LinkType = 'internal' | 'external' | 'collection' | 'email' | 'phone' | 'anchor';

const CORE_INTERNAL_LINKS: Array<{ label: string; path: string }> = [
  { label: 'Home', path: '/' },
  { label: 'Shop / All Products', path: '/shop' },
  { label: 'Collections', path: '/collections' },
  { label: 'Cart', path: '/cart' },
  { label: 'Checkout', path: '/checkout' },
  { label: 'Wishlist / Saved', path: '/wishlist' },
  { label: 'Account', path: '/account' },
  { label: 'Profile', path: '/profile' },
  { label: 'Orders', path: '/orders' },
  { label: 'Search', path: '/search' },
  { label: 'About Us', path: '/about' },
  { label: 'Contact', path: '/contact' },
  { label: 'FAQ', path: '/faq' },
];

const COLLECTION_LINKS: Array<{ label: string; path: string }> = [
  { label: 'All Products', path: '/collections/all' },
  { label: 'New Arrivals', path: '/collections/new' },
  { label: 'Best Sellers', path: '/collections/best-sellers' },
  { label: 'Sale / Offers', path: '/collections/sale' },
  { label: 'Featured', path: '/collections/featured' },
];

export function inferLinkType(url?: string): LinkType {
  const v = (url || '').trim();
  if (/^https?:\/\//i.test(v) || /^www\./i.test(v)) return 'external';
  if (/^mailto:/i.test(v)) return 'email';
  if (/^tel:/i.test(v)) return 'phone';
  if (v.startsWith('#')) return 'anchor';
  if (/^\/collections\/.+/i.test(v)) return 'collection';
  return 'internal';
}

export interface LinkPathPickerProps {
  value?: string;
  onChange: (nextUrl: string) => void;
  openInNewTab?: boolean;
  onOpenInNewTabChange?: (open: boolean) => void;
  label?: string;
}

const CUSTOM_SENTINEL = '__custom__';

export const LinkPathPicker: React.FC<LinkPathPickerProps> = ({
  value = '/',
  onChange,
  openInNewTab,
  onOpenInNewTabChange,
  label = 'Link Destination',
}) => {
  const pages = useSiteStore((s) => s.pages);
  const inferred = inferLinkType(value);
  const [selectedType, setSelectedType] = useState<LinkType>(inferred);

  const internalOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of CORE_INTERNAL_LINKS) {
      map.set(item.path, item.label);
    }
    for (const p of pages || []) {
      if (!p || !p.id) continue;
      if (p.id === 'header-global' || p.id === 'footer-global') continue;
      const pPath = p.id === 'landing-page' ? '/' : `/${p.id.replace(/^\/+/, '')}`;
      if (!map.has(pPath)) {
        map.set(pPath, p.name || p.id);
      }
    }
    return Array.from(map.entries()).map(([path, optLabel]) => ({ path, label: optLabel }));
  }, [pages]);

  const rawValue = (value || '').trim();

  const handleTypeChange = (nextType: LinkType) => {
    setSelectedType(nextType);
    if (nextType === 'internal') {
      onChange('/');
    } else if (nextType === 'collection') {
      onChange('/collections/all');
    } else if (nextType === 'external') {
      onChange(/^https?:\/\//i.test(rawValue) ? rawValue : 'https://');
      onOpenInNewTabChange?.(true);
    } else if (nextType === 'email') {
      onChange(rawValue.startsWith('mailto:') ? rawValue : 'mailto:');
    } else if (nextType === 'phone') {
      onChange(rawValue.startsWith('tel:') ? rawValue : 'tel:');
    } else if (nextType === 'anchor') {
      onChange(rawValue.startsWith('#') ? rawValue : '#');
    }
  };

  const internalSelectVal = internalOptions.some((o) => o.path === rawValue)
    ? rawValue
    : CUSTOM_SENTINEL;
  const collectionSelectVal = COLLECTION_LINKS.some((o) => o.path === rawValue)
    ? rawValue
    : CUSTOM_SENTINEL;

  const isExternalInvalid =
    selectedType === 'external' &&
    rawValue.length > 0 &&
    rawValue !== 'https://' &&
    !/^(https?:\/\/)?[^\s.]+\.\S+/i.test(rawValue);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
      <span style={{ fontSize: '10.5px', fontWeight: 600, color: '#64748b' }}>{label}</span>

      {/* Primary Link Type Dropdown */}
      <select
        value={selectedType}
        onChange={(e) => handleTypeChange(e.target.value as LinkType)}
        style={{
          width: '100%',
          padding: '6px 8px',
          fontSize: '12px',
          color: '#0f172a',
          backgroundColor: '#ffffff',
          border: '1px solid #cbd5e1',
          borderRadius: '6px',
          boxSizing: 'border-box',
          cursor: 'pointer',
        }}
      >
        <option value="internal">Internal Page</option>
        <option value="collection">Collection / Category</option>
        <option value="external">External URL</option>
        <option value="email">Email (mailto:)</option>
        <option value="phone">Phone (tel:)</option>
        <option value="anchor">Section Anchor (#)</option>
      </select>

      {/* Secondary Input Based on Link Type */}
      {selectedType === 'internal' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <select
            value={internalSelectVal}
            onChange={(e) => {
              const v = e.target.value;
              if (v !== CUSTOM_SENTINEL) onChange(v);
            }}
            style={{
              width: '100%',
              padding: '6px 8px',
              fontSize: '12px',
              color: '#0f172a',
              backgroundColor: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              boxSizing: 'border-box',
              cursor: 'pointer',
            }}
          >
            {internalOptions.map((opt) => (
              <option key={opt.path} value={opt.path}>
                {opt.label} ({opt.path})
              </option>
            ))}
            <option value={CUSTOM_SENTINEL}>Custom path…</option>
          </select>
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Or type custom path (e.g. /profile)"
            style={{
              width: '100%',
              padding: '6px 8px',
              fontSize: '11.5px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              color: '#0f172a',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              boxSizing: 'border-box',
            }}
          />
        </div>
      )}

      {selectedType === 'collection' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <select
            value={collectionSelectVal}
            onChange={(e) => {
              const v = e.target.value;
              if (v !== CUSTOM_SENTINEL) onChange(v);
            }}
            style={{
              width: '100%',
              padding: '6px 8px',
              fontSize: '12px',
              color: '#0f172a',
              backgroundColor: '#ffffff',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              boxSizing: 'border-box',
              cursor: 'pointer',
            }}
          >
            {COLLECTION_LINKS.map((opt) => (
              <option key={opt.path} value={opt.path}>
                {opt.label} ({opt.path})
              </option>
            ))}
            <option value={CUSTOM_SENTINEL}>Custom collection…</option>
          </select>
          <input
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="/collections/summer-edit"
            style={{
              width: '100%',
              padding: '6px 8px',
              fontSize: '11.5px',
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              color: '#0f172a',
              border: '1px solid #cbd5e1',
              borderRadius: '6px',
              boxSizing: 'border-box',
            }}
          />
        </div>
      )}

      {selectedType === 'external' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
          <div style={{ position: 'relative' }}>
            <input
              type="url"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="https://example.com"
              style={{
                width: '100%',
                padding: '6px 26px 6px 8px',
                fontSize: '12px',
                color: '#0f172a',
                border: isExternalInvalid ? '1px solid #dc2626' : '1px solid #cbd5e1',
                borderRadius: '6px',
                boxSizing: 'border-box',
              }}
            />
            <ExternalLink
              size={12}
              color="#94a3b8"
              style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
            />
          </div>
          {isExternalInvalid && (
            <span style={{ fontSize: '10.5px', color: '#dc2626' }}>Enter a valid URL starting with https://</span>
          )}
        </div>
      )}

      {selectedType === 'email' && (
        <input
          type="email"
          value={value.replace(/^mailto:/i, '')}
          onChange={(e) => onChange(`mailto:${e.target.value.trim()}`)}
          placeholder="support@yourstore.com"
          style={{
            width: '100%',
            padding: '6px 8px',
            fontSize: '12px',
            color: '#0f172a',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            boxSizing: 'border-box',
          }}
        />
      )}

      {selectedType === 'phone' && (
        <input
          type="tel"
          value={value.replace(/^tel:/i, '')}
          onChange={(e) => onChange(`tel:${e.target.value.trim()}`)}
          placeholder="+1 555 123 4567"
          style={{
            width: '100%',
            padding: '6px 8px',
            fontSize: '12px',
            color: '#0f172a',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            boxSizing: 'border-box',
          }}
        />
      )}

      {selectedType === 'anchor' && (
        <input
          type="text"
          value={value}
          onChange={(e) => {
            const v = e.target.value.trim();
            onChange(v ? (v.startsWith('#') ? v : `#${v}`) : '#');
          }}
          placeholder="#featured-products"
          style={{
            width: '100%',
            padding: '6px 8px',
            fontSize: '12px',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            color: '#0f172a',
            border: '1px solid #cbd5e1',
            borderRadius: '6px',
            boxSizing: 'border-box',
          }}
        />
      )}

      {onOpenInNewTabChange && (selectedType === 'external' || selectedType === 'internal' || selectedType === 'collection') && (
        <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', fontSize: '11.5px', color: '#334155', paddingTop: '2px' }}>
          <span>Open in New Tab</span>
          <input
            type="checkbox"
            checked={Boolean(openInNewTab)}
            onChange={(e) => onOpenInNewTabChange(e.target.checked)}
            style={{ accentColor: '#2563eb' }}
          />
        </label>
      )}
    </div>
  );
};
