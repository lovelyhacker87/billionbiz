// ============================================================
// SHARED HYBRID EFFECTS & MOTION OVERRIDE CONTROLS
// Reusable across Landing Page, PDP, Header, and Footer editors.
// Every control defaults to "Use Theme" (inherit from /editor/design)
// and emits lightweight data-bb-* attributes when overridden.
// Styled strictly in BillionBiz blue (#2563eb / #1d4ed8 / #eff6ff).
// ============================================================

import React from 'react';
import { RotateCcw, Sparkles } from 'lucide-react';

export type LocalSurfaceOverride = 'inherit' | 'solid' | 'bordered' | 'elevated' | 'glass';
export type LocalHoverOverride = 'inherit' | 'lift' | 'scale' | 'glow' | 'border' | 'none';
export type LocalRevealOverride = 'inherit' | 'none' | 'fade' | 'slide-up' | 'zoom' | 'blur-in';
export type LocalMediaHoverOverride = 'inherit' | 'none' | 'zoom' | 'brighten' | 'lift';

export interface LocalEffectsOverride {
  surfaceStyle?: LocalSurfaceOverride;
  hoverBehavior?: LocalHoverOverride;
  revealStyle?: LocalRevealOverride;
  mediaHover?: LocalMediaHoverOverride;
}

/** Returns clean data-bb-* attributes ONLY for properties explicitly overridden away from "Use Theme". */
export function getEffectsOverrideAttrs(override?: LocalEffectsOverride): Record<string, string> {
  if (!override) return {};
  const attrs: Record<string, string> = {};
  if (override.surfaceStyle && override.surfaceStyle !== 'inherit') {
    attrs['data-bb-surface'] = override.surfaceStyle;
  }
  if (override.hoverBehavior && override.hoverBehavior !== 'inherit') {
    attrs['data-bb-hover'] = override.hoverBehavior;
  }
  if (override.revealStyle && override.revealStyle !== 'inherit') {
    attrs['data-bb-reveal'] = override.revealStyle;
  }
  if (override.mediaHover && override.mediaHover !== 'inherit') {
    attrs['data-bb-media-hover'] = override.mediaHover;
  }
  return attrs;
}

/** Returns CSS rules for data-bb-* local overrides so every editor preview honors them consistently. */
export function getEffectsOverrideCss(scopeSelector = '.preview-theme-wrapper'): string {
  return `
    ${scopeSelector} [data-bb-surface="solid"] {
      box-shadow: none !important;
      border-color: transparent !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    ${scopeSelector} [data-bb-surface="bordered"] {
      box-shadow: none !important;
      border: 1px solid var(--theme-border-border, #e2e8f0) !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    ${scopeSelector} [data-bb-surface="elevated"] {
      box-shadow: 0 12px 28px -6px rgba(15, 23, 42, 0.14), 0 4px 10px -2px rgba(15, 23, 42, 0.06) !important;
    }
    ${scopeSelector} [data-bb-surface="glass"] {
      background-color: rgba(255, 255, 255, var(--theme-surface-glass-opacity, 0.78)) !important;
      backdrop-filter: blur(var(--theme-surface-glass-blur, 14px)) !important;
      -webkit-backdrop-filter: blur(var(--theme-surface-glass-blur, 14px)) !important;
      border: 1px solid rgba(255, 255, 255, 0.45) !important;
      box-shadow: 0 8px 24px -6px rgba(15, 23, 42, 0.12) !important;
    }
    ${scopeSelector} [data-bb-hover] {
      transition: transform var(--theme-motion-duration, 220ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)),
        box-shadow var(--theme-motion-duration, 220ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)),
        border-color var(--theme-motion-duration, 220ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1));
    }
    ${scopeSelector} [data-bb-hover="lift"]:hover {
      transform: translateY(-4px) !important;
      box-shadow: 0 18px 34px -8px rgba(15, 23, 42, 0.18), 0 6px 14px -4px rgba(15, 23, 42, 0.08) !important;
    }
    ${scopeSelector} [data-bb-hover="scale"]:hover {
      transform: scale(1.025) !important;
    }
    ${scopeSelector} [data-bb-hover="glow"]:hover {
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--theme-brand-primary, #2563eb) 28%, transparent), 0 10px 24px -6px rgba(15, 23, 42, 0.14) !important;
    }
    ${scopeSelector} [data-bb-hover="border"]:hover {
      border-color: var(--theme-brand-primary, #2563eb) !important;
    }
    ${scopeSelector} [data-bb-hover="none"]:hover {
      transform: none !important;
    }
    ${scopeSelector} [data-bb-media-hover] img {
      transition: transform var(--theme-motion-duration, 220ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)),
        filter var(--theme-motion-duration, 220ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1));
    }
    ${scopeSelector} [data-bb-media-hover="zoom"]:hover img {
      transform: scale(1.06) !important;
    }
    ${scopeSelector} [data-bb-media-hover="brighten"]:hover img {
      filter: brightness(1.1) !important;
    }
    ${scopeSelector} [data-bb-media-hover="lift"]:hover img {
      transform: translateY(-4px) !important;
    }
    ${scopeSelector} [data-bb-media-hover="none"]:hover img {
      transform: none !important;
      filter: none !important;
    }
    ${scopeSelector} [data-bb-reveal="none"],
    ${scopeSelector} section[data-bb-reveal="none"].bb-reveal-active {
      animation: none !important;
    }
    ${scopeSelector} section[data-bb-reveal="fade"].bb-reveal-active {
      animation: bbStoreRevealFade var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both !important;
    }
    ${scopeSelector} section[data-bb-reveal="slide-up"].bb-reveal-active {
      animation: bbStoreRevealSlideUp var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both !important;
    }
    ${scopeSelector} section[data-bb-reveal="zoom"].bb-reveal-active {
      animation: bbStoreRevealZoom var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both !important;
    }
    ${scopeSelector} section[data-bb-reveal="blur-in"].bb-reveal-active {
      animation: bbStoreRevealBlur var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both !important;
    }
    ${scopeSelector} [data-bb-reveal="fade"].bb-reveal-active {
      animation: bbStoreRevealFade var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both !important;
    }
    ${scopeSelector} [data-bb-reveal="slide-up"].bb-reveal-active {
      animation: bbStoreRevealSlideUp var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both !important;
    }
    ${scopeSelector} [data-bb-reveal="zoom"].bb-reveal-active {
      animation: bbStoreRevealZoom var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both !important;
    }
    ${scopeSelector} [data-bb-reveal="blur-in"].bb-reveal-active {
      animation: bbStoreRevealBlur var(--theme-reveal-duration, 520ms) var(--theme-motion-ease, cubic-bezier(0.16, 1, 0.3, 1)) both !important;
    }
  `;
}

export function hasCustomEffectsOverride(override?: LocalEffectsOverride): boolean {
  if (!override) return false;
  return Boolean(
    (override.surfaceStyle && override.surfaceStyle !== 'inherit') ||
    (override.hoverBehavior && override.hoverBehavior !== 'inherit') ||
    (override.revealStyle && override.revealStyle !== 'inherit') ||
    (override.mediaHover && override.mediaHover !== 'inherit')
  );
}

interface EffectsMotionOverrideControlsProps {
  value?: LocalEffectsOverride;
  onChange: (next: LocalEffectsOverride) => void;
  title?: string;
  showSurface?: boolean;
  showHover?: boolean;
  showReveal?: boolean;
  showMediaHover?: boolean;
}

export const EffectsMotionOverrideControls: React.FC<EffectsMotionOverrideControlsProps> = ({
  value,
  onChange,
  title = 'Effects & Motion',
  showSurface = true,
  showHover = true,
  showReveal = true,
  showMediaHover = false,
}) => {
  const current = value || {};
  const isCustomized = hasCustomEffectsOverride(current);

  const patch = (updates: Partial<LocalEffectsOverride>) => {
    const next: LocalEffectsOverride = { ...current, ...updates };
    onChange(next);
  };

  const resetAll = () => {
    onChange({
      surfaceStyle: 'inherit',
      hoverBehavior: 'inherit',
      revealStyle: 'inherit',
      mediaHover: 'inherit',
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Sparkles size={13} color="#2563eb" />
          <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>{title}</span>
          {isCustomized && (
            <span
              style={{
                fontSize: '10px',
                fontWeight: 700,
                color: '#1d4ed8',
                backgroundColor: '#eff6ff',
                border: '1px solid #bfdbfe',
                borderRadius: '999px',
                padding: '1px 6px',
              }}
            >
              Custom
            </span>
          )}
        </div>
        {isCustomized && (
          <button
            type="button"
            onClick={resetAll}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              border: 'none',
              background: 'transparent',
              color: '#2563eb',
              fontSize: '11px',
              fontWeight: 600,
              cursor: 'pointer',
              padding: 0,
            }}
          >
            <RotateCcw size={11} />
            <span>Use Theme</span>
          </button>
        )}
      </div>

      {showSurface && (
        <ChipGroup
          label="Surface Style"
          value={current.surfaceStyle || 'inherit'}
          options={[
            { label: 'Theme', value: 'inherit' },
            { label: 'Solid', value: 'solid' },
            { label: 'Border', value: 'bordered' },
            { label: 'Shadow', value: 'elevated' },
            { label: 'Glass', value: 'glass' },
          ]}
          onChange={(v) => patch({ surfaceStyle: v as LocalSurfaceOverride })}
        />
      )}

      {showHover && (
        <ChipGroup
          label="Hover Behavior"
          value={current.hoverBehavior || 'inherit'}
          options={[
            { label: 'Theme', value: 'inherit' },
            { label: 'Lift', value: 'lift' },
            { label: 'Scale', value: 'scale' },
            { label: 'Glow', value: 'glow' },
            { label: 'Border', value: 'border' },
            { label: 'None', value: 'none' },
          ]}
          onChange={(v) => patch({ hoverBehavior: v as LocalHoverOverride })}
        />
      )}

      {showReveal && (
        <ChipGroup
          label="Scroll Reveal"
          value={current.revealStyle || 'inherit'}
          options={[
            { label: 'Theme', value: 'inherit' },
            { label: 'Fade', value: 'fade' },
            { label: 'Slide', value: 'slide-up' },
            { label: 'Zoom', value: 'zoom' },
            { label: 'Blur', value: 'blur-in' },
            { label: 'None', value: 'none' },
          ]}
          onChange={(v) => patch({ revealStyle: v as LocalRevealOverride })}
        />
      )}

      {showMediaHover && (
        <ChipGroup
          label="Media Hover"
          value={current.mediaHover || 'inherit'}
          options={[
            { label: 'Theme', value: 'inherit' },
            { label: 'Zoom', value: 'zoom' },
            { label: 'Bright', value: 'brighten' },
            { label: 'Lift', value: 'lift' },
            { label: 'None', value: 'none' },
          ]}
          onChange={(v) => patch({ mediaHover: v as LocalMediaHoverOverride })}
        />
      )}
    </div>
  );
};

const ChipGroup: React.FC<{
  label: string;
  value: string;
  options: Array<{ label: string; value: string }>;
  onChange: (val: string) => void;
}> = ({ label, value, options, onChange }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
    <span style={{ fontSize: '11.5px', fontWeight: 500, color: '#475569' }}>{label}</span>
    <div style={{ display: 'grid', gridTemplateColumns: `repeat(${Math.min(3, options.length)}, 1fr)`, gap: '4px' }}>
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            style={{
              padding: '5px 4px',
              borderRadius: '6px',
              border: active ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
              backgroundColor: active ? '#eff6ff' : '#ffffff',
              color: active ? '#1d4ed8' : '#334155',
              fontSize: '11px',
              fontWeight: active ? 700 : 500,
              cursor: 'pointer',
              whiteSpace: 'nowrap',
            }}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  </div>
);
