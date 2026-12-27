'use client';

import {
  type CookieConsentConfig,
  parseConsentCookie,
  serializeConsentCookie,
} from '@billionbiz/theme-sdk';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useFloatingWidget } from './FloatingCollisionProvider';

export function CookieConsentBanner({
  config,
  isPreviewMode = false,
}: {
  config: CookieConsentConfig;
  isPreviewMode?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const [showCustomize, setShowCustomize] = useState(false);
  const [analytics, setAnalytics] = useState(config.mode === 'dpdp-india');
  const [marketing, setMarketing] = useState(false);

  useEffect(() => {
    if (!config.enabled) {
      setVisible(false);
      return;
    }
    if (isPreviewMode) {
      setVisible(true);
      return;
    }
    const existing = parseConsentCookie(document.cookie);
    setVisible(!existing);
  }, [config.enabled, isPreviewMode]);

  const corner =
    config.layout === 'bottom-left-card'
      ? 'bottom-left'
      : config.layout === 'bottom-right-card'
        ? 'bottom-right'
        : 'bottom-full';

  const offset = useFloatingWidget('cookie-consent', {
    visible: config.enabled && visible,
    corner,
    heightPx: corner === 'bottom-full' ? (showCustomize ? 148 : 84) : showCustomize ? 236 : 164,
    widthPx: corner === 'bottom-full' ? 1200 : 340,
    baseEdgeOffsetPx: 16,
  });

  if (!config.enabled || !visible) return null;

  const commitChoice = (next: { analytics: boolean; marketing: boolean }) => {
    document.cookie = serializeConsentCookie(next);
    window.dispatchEvent(new CustomEvent('bb:consent-change', { detail: next }));
    setVisible(false);
  };

  const isBar = corner === 'bottom-full';

  return (
    <dialog
      open
      aria-label={config.headline}
      style={{
        position: 'fixed',
        zIndex: offset?.zIndex ?? 48,
        bottom: `${offset?.bottomPx ?? 0}px`,
        margin: 0,
        maxWidth: 'none',
        ...(isBar
          ? { left: 0, right: 0, width: '100%' }
          : corner === 'bottom-left'
            ? { left: `${offset?.leftPx ?? 16}px`, width: 'min(92vw, 340px)' }
            : { right: `${offset?.rightPx ?? 16}px`, left: 'auto', width: 'min(92vw, 340px)' }),
      }}
      className={
        isBar
          ? 'border-t border-[#E5E8EA] bg-white px-5 py-3.5 text-[#111827] shadow-xl transition-[bottom] duration-200'
          : 'rounded-2xl border border-[#E5E8EA] bg-white p-4 text-[#111827] shadow-xl transition-[bottom] duration-200'
      }
    >
      <div
        className={
          isBar
            ? 'mx-auto flex max-w-6xl flex-col gap-3 md:flex-row md:items-center md:justify-between'
            : 'flex flex-col gap-3'
        }
      >
        <div className="space-y-1 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-[#03313A]">
            <ShieldCheck className="h-4 w-4 text-[#064653]" />
            <span>{config.headline}</span>
          </div>
          <p className="leading-relaxed text-[#6B7280]">
            {config.body}{' '}
            {config.privacyHref && (
              <a href={config.privacyHref} className="font-medium text-[#064653] underline">
                Privacy Policy
              </a>
            )}
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setShowCustomize((v) => !v)}
            className="rounded-lg border border-[#E5E8EA] px-3 py-1.5 font-medium text-[#111827] hover:bg-[#FAFAFA]"
          >
            {config.customizeLabel}
          </button>
          <button
            type="button"
            onClick={() => commitChoice({ analytics: false, marketing: false })}
            className="rounded-lg border border-[#E5E8EA] px-3 py-1.5 font-medium text-[#111827] hover:bg-[#FAFAFA]"
          >
            {config.rejectLabel}
          </button>
          <button
            type="button"
            onClick={() => commitChoice({ analytics: true, marketing: true })}
            className="rounded-lg bg-[#03313A] px-3.5 py-1.5 font-semibold text-white hover:bg-[#064653]"
          >
            {config.acceptLabel}
          </button>
        </div>
      </div>

      {showCustomize && (
        <div className="mx-auto mt-3 flex max-w-6xl flex-wrap items-center gap-4 border-t border-[#E5E8EA] pt-3 text-xs">
          <label className="flex items-center gap-1.5 text-[#6B7280]">
            <input type="checkbox" checked disabled className="h-3.5 w-3.5 accent-[#03313A]" />
            <span>Essential (always on)</span>
          </label>
          <label className="flex items-center gap-1.5 text-[#111827]">
            <input
              type="checkbox"
              checked={analytics}
              onChange={(e) => setAnalytics(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#03313A]"
            />
            <span>Analytics (GA4)</span>
          </label>
          <label className="flex items-center gap-1.5 text-[#111827]">
            <input
              type="checkbox"
              checked={marketing}
              onChange={(e) => setMarketing(e.target.checked)}
              className="h-3.5 w-3.5 accent-[#03313A]"
            />
            <span>Marketing (Meta Pixel)</span>
          </label>
          <button
            type="button"
            onClick={() => commitChoice({ analytics, marketing })}
            className="ml-auto rounded-lg bg-[#064653] px-3 py-1 font-semibold text-white hover:bg-[#03313A]"
          >
            Save Preferences
          </button>
        </div>
      )}
    </dialog>
  );
}
