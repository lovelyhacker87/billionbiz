import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import {
  Check,
  Copy,
  ExternalLink,
  Globe,
  Image as ImageIcon,
  Palette,
  Search,
  Store,
} from 'lucide-react';
import { useState } from 'react';

interface BrandIdentityPanelProps {
  storeName: string;
  primaryHost: string;
  previewHost: string;
  manifest: StoreProjectManifest;
  onCommit: (updater: (curr: StoreProjectManifest) => StoreProjectManifest) => void;
  onOpenDesignTab: () => void;
}

export function BrandIdentityPanel({
  storeName,
  primaryHost,
  previewHost,
  manifest,
  onCommit,
  onOpenDesignTab,
}: BrandIdentityPanelProps) {
  const [copiedHost, setCopiedHost] = useState(false);

  const seoTitle = manifest.pages.home?.title || storeName;
  const seoDesc =
    manifest.footer.tagline ||
    `Shop quality products directly from ${manifest.header.logoText || storeName}.`;
  const protocol =
    previewHost.includes('lvh.me') || previewHost.includes('localhost') ? 'http' : 'https';

  const copyHost = async () => {
    await navigator.clipboard.writeText(`${protocol}://${primaryHost}`);
    setCopiedHost(true);
    setTimeout(() => setCopiedHost(false), 1800);
  };

  return (
    <div className="bb-scroll flex-1 space-y-5 overflow-y-auto p-3.5 text-xs text-[#111827]">
      {/* Group 1: Identity & Logo */}
      <section className="space-y-3">
        <h3 className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          <Store className="h-3.5 w-3.5 text-[#064653]" /> 1 · Identity & Assets
        </h3>

        <label className="block space-y-1">
          <span className="font-medium text-[#111827]">Storefront Brand Name</span>
          <input
            type="text"
            value={manifest.header.logoText}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                header: { ...curr.header, logoText: e.target.value },
              }))
            }
            placeholder={storeName}
            className="h-9 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-xs focus:border-[#064653] focus:outline-none"
          />
        </label>

        <label className="block space-y-1">
          <span className="font-medium text-[#111827]">Logo Image URL (optional)</span>
          <input
            type="url"
            value={manifest.header.logoUrl ?? ''}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                header: { ...curr.header, logoUrl: e.target.value },
              }))
            }
            placeholder="https://cdn.example.com/logo.svg"
            className="h-9 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-xs focus:border-[#064653] focus:outline-none"
          />
        </label>

        <div className="flex h-14 items-center justify-center rounded-[8px] border border-[#E5E8EA] bg-white p-2">
          {manifest.header.logoUrl ? (
            <img
              src={manifest.header.logoUrl}
              alt={manifest.header.logoText || storeName}
              className="max-h-10 max-w-full object-contain"
            />
          ) : (
            <div className="flex items-center gap-1.5 text-[11px] text-[#6B7280]">
              <ImageIcon className="h-4 w-4" />
              <span>Using text logo: {manifest.header.logoText || storeName}</span>
            </div>
          )}
        </div>

        <label className="block space-y-1">
          <div className="flex justify-between">
            <span className="font-medium text-[#111827]">Tagline</span>
            <span className="bb-tabular text-[10px] text-[#6B7280]">
              {manifest.footer.tagline.length}/200
            </span>
          </div>
          <textarea
            rows={2}
            maxLength={200}
            value={manifest.footer.tagline}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                footer: { ...curr.footer, tagline: e.target.value },
              }))
            }
            className="w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 py-2 text-xs focus:border-[#064653] focus:outline-none"
          />
        </label>

        <label className="block space-y-1">
          <span className="font-medium text-[#111827]">Footer Copyright</span>
          <input
            type="text"
            maxLength={140}
            value={manifest.footer.copyrightText}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                footer: { ...curr.footer, copyrightText: e.target.value },
              }))
            }
            className="h-9 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-xs focus:border-[#064653] focus:outline-none"
          />
        </label>

        {/* Read-only Live Design System Sync Card */}
        <div className="space-y-2 rounded-[8px] border border-[#BFD6DA] bg-[#EDF4F5] p-2.5">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold uppercase tracking-[0.04em] text-[#064653]">
              <Palette className="h-3 w-3" /> Active Design Tokens
            </span>
            <button
              type="button"
              onClick={onOpenDesignTab}
              className="text-[10.5px] font-semibold text-[#03313A] underline underline-offset-2 hover:text-[#064653]"
            >
              Edit →
            </button>
          </div>
          <div className="flex items-center gap-1.5">
            {(['primary', 'accent', 'background', 'surface'] as const).map((k) => (
              <span
                key={k}
                title={`${k}: ${manifest.tokens.colors[k]}`}
                className="h-5 w-5 rounded border border-white/80 shadow-sm"
                style={{ backgroundColor: manifest.tokens.colors[k] }}
              />
            ))}
            <span className="ml-1 truncate text-[10.5px] text-[#064653]">
              {manifest.tokens.typography.headingFont} / {manifest.tokens.typography.bodyFont}
            </span>
          </div>
        </div>
      </section>

      {/* Group 2: Domain & Live Storefront Channel */}
      <section className="space-y-2.5 border-t border-[#E5E8EA] pt-4">
        <h3 className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          <Globe className="h-3.5 w-3.5 text-[#064653]" /> 2 · Domain & Channel
        </h3>
        <div className="space-y-2 rounded-[8px] border border-[#E5E8EA] bg-[#FAFAFA] p-2.5">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#166534]">
            <span className="h-2 w-2 rounded-full bg-[#166534]" /> Live Subdomain
          </div>
          <p className="truncate font-mono text-[11px] text-[#111827]">{primaryHost}</p>
          <div className="flex gap-1.5">
            <button
              type="button"
              onClick={() => void copyHost()}
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-[7px] border border-[#CFD5D8] bg-white py-1 text-[11px] font-semibold text-[#111827] hover:bg-[#FBFBFB]"
            >
              {copiedHost ? (
                <Check className="h-3 w-3 text-[#166534]" />
              ) : (
                <Copy className="h-3 w-3" />
              )}
              {copiedHost ? 'Copied' : 'Copy'}
            </button>
            <a
              href={`${protocol}://${previewHost}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex flex-1 items-center justify-center gap-1 rounded-[7px] bg-[#03313A] py-1 text-[11px] font-semibold text-white hover:bg-[#02262D]"
            >
              <ExternalLink className="h-3 w-3" /> Open
            </a>
          </div>
        </div>
      </section>

      {/* Group 3: Global SEO & Live SERP Preview */}
      <section className="space-y-2.5 border-t border-[#E5E8EA] pt-4">
        <h3 className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          <Search className="h-3.5 w-3.5 text-[#064653]" /> 3 · SEO & SERP Preview
        </h3>

        <label className="block space-y-1">
          <div className="flex justify-between">
            <span className="font-medium text-[#111827]">Home Page Title</span>
            <span className="bb-tabular text-[10px] text-[#6B7280]">{seoTitle.length}/60</span>
          </div>
          <input
            type="text"
            value={manifest.pages.home?.title ?? ''}
            onChange={(e) =>
              onCommit((curr) => ({
                ...curr,
                pages: {
                  ...curr.pages,
                  home: {
                    ...(curr.pages.home ?? { slug: 'home', title: storeName, sections: [] }),
                    title: e.target.value,
                  },
                },
              }))
            }
            className="h-9 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-xs focus:border-[#064653] focus:outline-none"
          />
        </label>

        {/* Live Google SERP Preview */}
        <div className="space-y-1 rounded-[8px] border border-[#E5E8EA] bg-white p-3">
          <p className="truncate text-[10.5px] text-[#6B7280]">https://{primaryHost}</p>
          <p className="truncate text-[13.5px] font-semibold text-[#1A0DAB]">
            {seoTitle} | {manifest.header.logoText || storeName}
          </p>
          <p className="line-clamp-2 text-[11px] leading-snug text-[#4B5563]">{seoDesc}</p>
        </div>
      </section>
    </div>
  );
}
