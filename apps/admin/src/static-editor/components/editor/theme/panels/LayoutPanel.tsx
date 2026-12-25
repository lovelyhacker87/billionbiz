// ============================================================
// LAYOUT & SPACING TOKEN PANEL (COMPOUND DESIGN TOKENS)
// Global container width, vertical section rhythm, grid gutter & radii
// ============================================================

import React from 'react';
import { useSiteStore } from '../../../../store/siteStore';
import {
  RailRangeSlider,
  RailSectionLabel,
  RailSegmented,
  railFieldGroupStyle,
  railLabelStyle,
} from '../../ui/EditorRailPrimitives';

export const LayoutPanel: React.FC = () => {
  const { theme, updateTheme } = useSiteStore();
  const layout = theme.layout || { maxWidth: 1280 };
  const maxWidth = layout.maxWidth ?? 1280;
  const sectionSpacing = layout.sectionSpacing ?? 64;
  const gridGap = layout.gridGap ?? 24;
  const cardRadius = layout.cardRadius ?? (parseInt(String(theme.effects?.borderRadius || '8'), 10) || 8);
  const inputRadius = layout.inputRadius ?? 8;
  const densityPreset =
    sectionSpacing <= 44 ? 'compact' : sectionSpacing >= 80 ? 'airy' : 'balanced';

  const updateLayout = (patch: Partial<NonNullable<typeof theme.layout>>) => {
    updateTheme({
      layout: {
        ...layout,
        ...patch,
      },
    });
  };

  const applyDensity = (preset: string) => {
    if (preset === 'compact') {
      updateLayout({ sectionSpacing: 40, gridGap: 16 });
    } else if (preset === 'airy') {
      updateLayout({ sectionSpacing: 88, gridGap: 32 });
    } else {
      updateLayout({ sectionSpacing: 64, gridGap: 24 });
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
      {/* Live Mini Architecture Diagram */}
      <div
        style={{
          padding: '14px',
          borderRadius: '10px',
          background: '#f8fafc',
          border: '1px solid #e2e8f0',
          display: 'flex',
          flexDirection: 'column',
          gap: '8px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: '11px', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Live Rhythm Preview
          </span>
          <span style={{ fontSize: '11px', fontWeight: 600, color: '#2563eb' }}>
            {maxWidth}px max
          </span>
        </div>
        <div
          style={{
            background: '#ffffff',
            borderRadius: '6px',
            border: '1px solid #e2e8f0',
            padding: `${Math.max(8, Math.round(sectionSpacing / 6))}px 10px`,
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: `${Math.max(4, Math.round(gridGap / 3))}px`,
          }}
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              style={{
                height: '36px',
                borderRadius: `${Math.min(14, cardRadius)}px`,
                background: 'linear-gradient(135deg, #eff6ff 0%, #dbeafe 100%)',
                border: '1px solid #bfdbfe',
              }}
            />
          ))}
        </div>
      </div>

      {/* Density Presets */}
      <div style={railFieldGroupStyle}>
        <span style={railLabelStyle}>Storefront Spacing Rhythm</span>
        <RailSegmented
          options={[
            { label: 'Compact', value: 'compact' },
            { label: 'Balanced', value: 'balanced' },
            { label: 'Airy', value: 'airy' },
          ]}
          value={densityPreset}
          onChange={applyDensity}
        />
      </div>

      <RailSectionLabel title="Container & Grid" />

      <RailRangeSlider
        label="Page Max Width"
        value={maxWidth}
        min={960}
        max={1600}
        step={20}
        unit="px"
        onChange={(val) => updateLayout({ maxWidth: val })}
      />

      <RailRangeSlider
        label="Section Vertical Spacing"
        value={sectionSpacing}
        min={24}
        max={120}
        step={4}
        unit="px"
        onChange={(val) => updateLayout({ sectionSpacing: val })}
      />

      <RailRangeSlider
        label="Grid Column Gap"
        value={gridGap}
        min={8}
        max={48}
        step={2}
        unit="px"
        onChange={(val) => updateLayout({ gridGap: val })}
      />

      <RailSectionLabel title="Surface Corners" />

      <RailRangeSlider
        label="Card Corner Radius"
        value={cardRadius}
        min={0}
        max={28}
        step={1}
        unit="px"
        onChange={(val) => updateLayout({ cardRadius: val })}
      />

      <RailRangeSlider
        label="Form Input Radius"
        value={inputRadius}
        min={0}
        max={24}
        step={1}
        unit="px"
        onChange={(val) => updateLayout({ inputRadius: val })}
      />

      <div style={{ fontSize: '11.5px', color: '#64748b', lineHeight: 1.5 }}>
        These compound layout tokens expose CSS variables (<code>--theme-max-width</code>,{' '}
        <code>--theme-section-spacing</code>, <code>--theme-grid-gap</code>,{' '}
        <code>--theme-card-radius</code>, <code>--theme-input-radius</code>) across every storefront section.
      </div>
    </div>
  );
};
