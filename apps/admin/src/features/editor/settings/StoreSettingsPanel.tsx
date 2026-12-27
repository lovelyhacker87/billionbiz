import type { StoreProjectManifest } from '@billionbiz/theme-sdk';
import {
  CheckCircle2,
  Circle,
  ImagePlus,
  Rocket,
  ShieldCheck,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';

interface MediaAsset {
  id: string;
  r2Key: string;
  cdnUrl: string;
  mimeType: string;
  altText: string;
  createdAt: string;
}

interface StoreSettingsPanelProps {
  storeId: string;
  apiBaseUrl: string;
  manifest: StoreProjectManifest;
  publishedReleaseId: string | null;
  onCommit: (updater: (curr: StoreProjectManifest) => StoreProjectManifest) => void;
  onJumpToTab: (tab: 'sections' | 'theme' | 'brand' | 'settings') => void;
}

export function StoreSettingsPanel({
  storeId,
  apiBaseUrl,
  manifest,
  publishedReleaseId,
  onCommit,
  onJumpToTab,
}: StoreSettingsPanelProps) {
  const [assets, setAssets] = useState<MediaAsset[]>([]);
  const [newAssetUrl, setNewAssetUrl] = useState('');
  const [newAssetAlt, setNewAssetAlt] = useState('');
  const [mediaBusy, setMediaBusy] = useState(false);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const loadMedia = useCallback(async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/media`, {
        credentials: 'include',
      });
      if (!res.ok) return;
      const data = (await res.json()) as { assets: MediaAsset[] };
      setAssets(data.assets ?? []);
    } catch {
      // Quietly degrade if DB migration 0005 isn't applied yet
    }
  }, [apiBaseUrl, storeId]);

  useEffect(() => {
    void loadMedia();
  }, [loadMedia]);

  const checklist = [
    {
      label: 'Brand name configured',
      done: Boolean(manifest.header.logoText?.trim()),
      action: () => onJumpToTab('brand'),
    },
    {
      label: 'Logo image uploaded',
      done: Boolean(manifest.header.logoUrl?.trim()),
      action: () => onJumpToTab('brand'),
    },
    {
      label: 'At least 1 visible home section',
      done: (manifest.pages.home?.sections ?? []).some((s) => s.visible),
      action: () => onJumpToTab('sections'),
    },
    {
      label: 'Home page SEO title set',
      done: Boolean(manifest.pages.home?.title?.trim()),
      action: () => onJumpToTab('brand'),
    },
    {
      label: 'Footer tagline written',
      done: Boolean(manifest.footer.tagline?.trim()),
      action: () => onJumpToTab('brand'),
    },
    {
      label: 'Storefront published live',
      done: Boolean(publishedReleaseId),
    },
  ];
  const doneCount = checklist.filter((c) => c.done).length;
  const pct = Math.round((doneCount / checklist.length) * 100);

  const handleAddMedia = async () => {
    const cleanUrl = newAssetUrl.trim();
    if (!cleanUrl) {
      setMediaError('Enter a valid HTTPS image URL.');
      return;
    }
    setMediaBusy(true);
    setMediaError(null);
    try {
      const ext = cleanUrl.split('?')[0]?.split('.').pop()?.toLowerCase();
      const mimeType =
        ext === 'png'
          ? 'image/png'
          : ext === 'jpg' || ext === 'jpeg'
            ? 'image/jpeg'
            : ext === 'svg'
              ? 'image/svg+xml'
              : ext === 'mp4'
                ? 'video/mp4'
                : 'image/webp';
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/media`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          r2Key: `external/${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
          cdnUrl: cleanUrl,
          mimeType,
          altText: newAssetAlt.trim(),
          bytes: 0,
        }),
      });
      if (!res.ok) throw new Error('Could not save media asset.');
      setNewAssetUrl('');
      setNewAssetAlt('');
      await loadMedia();
    } catch {
      setMediaError('Could not save asset (check URL and ensure DB migration 0005 is applied).');
    } finally {
      setMediaBusy(false);
    }
  };

  const handleDeleteAsset = async (id: string) => {
    setMediaBusy(true);
    try {
      const res = await fetch(`${apiBaseUrl}/v1/stores/${storeId}/editor/media/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) setAssets((prev) => prev.filter((a) => a.id !== id));
    } finally {
      setMediaBusy(false);
    }
  };

  return (
    <div className="bb-scroll flex-1 space-y-5 overflow-y-auto p-3.5 text-xs text-[#111827]">
      {/* Group 1: Live Launch Readiness Checklist */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
            <Rocket className="h-3.5 w-3.5 text-[#064653]" /> 1 · Launch Readiness
          </h3>
          <span className="bb-tabular rounded-full bg-[#EDF4F5] px-2 py-0.5 text-[10.5px] font-bold text-[#064653]">
            {pct}%
          </span>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E8EA]">
          <div
            className="h-full rounded-full bg-[#064653] transition-all duration-300"
            style={{ width: `${pct}%` }}
          />
        </div>

        <ul className="space-y-1.5">
          {checklist.map((item) => (
            <li
              key={item.label}
              className="flex items-center justify-between gap-2 rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 py-1.5"
            >
              <span className="flex items-center gap-1.5 text-[11px]">
                {item.done ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#166534]" />
                ) : (
                  <Circle className="h-3.5 w-3.5 shrink-0 text-[#9CA3AF]" />
                )}
                <span className={item.done ? 'text-[#4B5563]' : 'font-medium text-[#111827]'}>
                  {item.label}
                </span>
              </span>
              {!item.done && item.action && (
                <button
                  type="button"
                  onClick={item.action}
                  className="shrink-0 text-[10.5px] font-semibold text-[#064653] hover:underline"
                >
                  Fix →
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {/* Group 2: Header & Footer Storefront Chrome Toggles */}
      <section className="space-y-2.5 border-t border-[#E5E8EA] pt-4">
        <h3 className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#064653]" /> 2 · Storefront Chrome
        </h3>
        {(
          [
            {
              label: 'Sticky header',
              checked: manifest.header.sticky,
              toggle: (v: boolean) =>
                onCommit((c) => ({ ...c, header: { ...c.header, sticky: v } })),
            },
            {
              label: 'Show search bar',
              checked: manifest.header.showSearch,
              toggle: (v: boolean) =>
                onCommit((c) => ({ ...c, header: { ...c.header, showSearch: v } })),
            },
            {
              label: 'Show announcement bar',
              checked: manifest.header.showAnnouncement,
              toggle: (v: boolean) =>
                onCommit((c) => ({ ...c, header: { ...c.header, showAnnouncement: v } })),
            },
            {
              label: 'Show footer newsletter',
              checked: manifest.footer.showNewsletter,
              toggle: (v: boolean) =>
                onCommit((c) => ({ ...c, footer: { ...c.footer, showNewsletter: v } })),
            },
          ] as const
        ).map((row) => (
          <label key={row.label} className="flex items-center justify-between text-[11.5px]">
            <span className="font-medium text-[#111827]">{row.label}</span>
            <input
              type="checkbox"
              checked={row.checked}
              onChange={(e) => row.toggle(e.target.checked)}
              className="h-4 w-4 accent-[#03313A]"
            />
          </label>
        ))}
      </section>

      {/* Group 3: Media Assets Library (store_media_assets) */}
      <section className="space-y-2.5 border-t border-[#E5E8EA] pt-4">
        <h3 className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-[0.06em] text-[#6B7280]">
          <ImagePlus className="h-3.5 w-3.5 text-[#064653]" /> 3 · Media Assets
        </h3>
        <div className="space-y-1.5">
          <input
            type="url"
            value={newAssetUrl}
            onChange={(e) => {
              setNewAssetUrl(e.target.value);
              if (mediaError) setMediaError(null);
            }}
            placeholder="https://cdn.example.com/banner.webp"
            className="h-8 w-full rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-[11.5px] focus:border-[#064653] focus:outline-none"
          />
          <div className="flex gap-1.5">
            <input
              type="text"
              value={newAssetAlt}
              onChange={(e) => setNewAssetAlt(e.target.value)}
              placeholder="Alt text (accessibility)"
              className="h-8 flex-1 rounded-[8px] border border-[#E5E8EA] bg-white px-2.5 text-[11.5px] focus:border-[#064653] focus:outline-none"
            />
            <button
              type="button"
              disabled={mediaBusy}
              onClick={() => void handleAddMedia()}
              className="rounded-[8px] bg-[#03313A] px-3 text-[11px] font-semibold text-white hover:bg-[#02262D] disabled:opacity-50"
            >
              Add
            </button>
          </div>
          {mediaError && <p className="text-[11px] text-[#B91C1C]">{mediaError}</p>}
        </div>

        {assets.length > 0 && (
          <ul className="max-h-40 space-y-1.5 overflow-y-auto">
            {assets.map((asset) => (
              <li
                key={asset.id}
                className="flex items-center justify-between gap-2 rounded-[8px] border border-[#E5E8EA] bg-white p-1.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <img
                    src={asset.cdnUrl}
                    alt={asset.altText || 'Store asset'}
                    className="h-7 w-7 shrink-0 rounded border border-[#E5E8EA] object-cover"
                  />
                  <span className="truncate text-[10.5px] text-[#4B5563]">
                    {asset.altText || asset.r2Key}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={mediaBusy}
                  aria-label="Delete media asset"
                  onClick={() => void handleDeleteAsset(asset.id)}
                  className="shrink-0 rounded p-1 text-[#6B7280] hover:bg-[#FEF2F2] hover:text-[#B91C1C]"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Group 4: Security & Encrypted Plugin Vault Bridge */}
      <section className="space-y-2 border-t border-[#E5E8EA] pt-4">
        <div className="flex items-start gap-2 rounded-[8px] border border-[#E5E8EA] bg-[#FAFAFA] p-2.5 text-[11px] text-[#4B5563]">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#064653]" />
          <p className="leading-snug">
            GST rules, COD OTP Shield, and AES-256-GCM encrypted plugin keys (Razorpay, Stripe,
            Shiprocket, Pixels) are managed in your store&apos;s Settings &amp; Plugins tabs.
          </p>
        </div>
      </section>
    </div>
  );
}
