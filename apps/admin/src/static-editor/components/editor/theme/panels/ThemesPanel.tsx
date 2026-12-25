import React, { useState } from 'react';
import { CheckCircle2, Circle, Sparkles, Sliders } from 'lucide-react';
import { useSiteStore } from '../../../../store/siteStore';
import { themePresets } from '../themePresets';
import { isThemeModified } from '../themeDefaultChecker';

export const ThemesPanel: React.FC = () => {
  const { theme, applyThemeKit, undoTheme } = useSiteStore();
  const [appliedKitToast, setAppliedKitToast] = useState<string | null>(null);

  const isModified = isThemeModified(theme);
  const currentKitName = theme.presetName || 'Custom';

  const handleCardClick = (kitKey: string) => {
    if (currentKitName === kitKey) return;
    applyThemeKit(kitKey);
    setAppliedKitToast(kitKey);
    setTimeout(() => setAppliedKitToast((prev) => (prev === kitKey ? null : prev)), 4000);
  };

  const kits = Object.entries(themePresets);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Active Theme Kit Banner */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '12px 14px',
        backgroundColor: '#f8fafc',
        borderRadius: '10px',
        border: '1px solid #e2e8f0',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
          <Sparkles size={16} style={{ color: 'var(--primary, #2563eb)', flexShrink: 0 }} />
          <span style={{ fontSize: '13px', fontWeight: 600, color: '#334155', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            Active Kit: <strong style={{ color: '#0f172a' }}>{currentKitName}</strong>
          </span>
        </div>
        {isModified && (
          <span style={{
            fontSize: '10px',
            fontWeight: 700,
            color: '#b45309',
            backgroundColor: '#fef3c7',
            border: '1px solid #fde68a',
            padding: '2px 7px',
            borderRadius: '9999px',
            flexShrink: 0,
          }}>
            Customized
          </span>
        )}
      </div>

      <p style={{ margin: 0, fontSize: '12px', color: '#64748b', lineHeight: 1.5 }}>
        Theme Kits swap <strong>colors, fonts, buttons, and shadows</strong> while keeping all your pages and content intact. For full layout + copy starters, use <strong>Templates</strong>.
      </p>

      {appliedKitToast && (
        <div style={{
          padding: '9px 12px',
          borderRadius: '8px',
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          color: '#1d4ed8',
          fontSize: '12px',
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '8px',
        }}>
          <span>Applied <strong>{appliedKitToast}</strong> kit</span>
          <button
            type="button"
            onClick={() => {
              undoTheme();
              setAppliedKitToast(null);
            }}
            style={{
              padding: '3px 9px',
              borderRadius: '5px',
              border: '1px solid #93c5fd',
              backgroundColor: '#ffffff',
              color: '#1d4ed8',
              fontSize: '11px',
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Undo
          </button>
        </div>
      )}

      {/* Theme Kits List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
        {kits.map(([key, kit]) => {
          const isActive = currentKitName === kit.presetName;
          const p = kit.palette;

          return (
            <div
              key={key}
              onClick={() => handleCardClick(key)}
              style={{
                padding: '13px 14px',
                borderRadius: '12px',
                border: isActive ? '2px solid #2563eb' : '1px solid #e2e8f0',
                backgroundColor: isActive ? '#f8fafc' : '#ffffff',
                boxShadow: isActive ? '0 4px 12px rgba(15, 23, 42, 0.08)' : '0 1px 2px rgba(0,0,0,0.03)',
                cursor: 'pointer',
                transition: 'all 0.16s ease',
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '8px' }}>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                    <h4 style={{ margin: 0, fontSize: '13.5px', fontWeight: 700, color: '#0f172a' }}>
                      {kit.presetName}
                    </h4>
                    {kit.isCustomKit && (
                      <span style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '3px',
                        fontSize: '10px',
                        fontWeight: 600,
                        backgroundColor: '#f1f5f9',
                        color: '#334155',
                        padding: '1px 6px',
                        borderRadius: '999px',
                      }}>
                        <Sliders size={10} /> Editable Default
                      </span>
                    )}
                    {!kit.isCustomKit && kit.category && (
                      <span style={{
                        fontSize: '10px',
                        fontWeight: 600,
                        color: '#64748b',
                        backgroundColor: '#f1f5f9',
                        padding: '1px 6px',
                        borderRadius: '999px',
                      }}>
                        {kit.category}
                      </span>
                    )}
                    {isActive && (
                      <span style={{
                        fontSize: '10px',
                        fontWeight: 700,
                        backgroundColor: '#2563eb',
                        color: '#ffffff',
                        padding: '1px 7px',
                        borderRadius: '999px',
                      }}>
                        Selected
                      </span>
                    )}
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '11.5px', color: '#64748b', lineHeight: 1.4 }}>
                    {kit.description}
                  </p>
                </div>
                {isActive ? (
                  <CheckCircle2 size={18} style={{ color: '#2563eb', flexShrink: 0, marginTop: '2px' }} />
                ) : (
                  <Circle size={18} style={{ color: '#cbd5e1', flexShrink: 0, marginTop: '2px' }} />
                )}
              </div>

              {/* Kit Preview Bar: Font + Button Pill + 5 Swatches */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingTop: '8px',
                borderTop: '1px solid #f1f5f9',
                gap: '8px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                  <span style={{
                    fontSize: '12px',
                    fontWeight: 600,
                    fontFamily: kit.typography.headingFont,
                    color: p.text.heading,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}>
                    {kit.typography.headingFont.split(',')[0].replace(/'/g, '')}
                  </span>
                  <span style={{
                    fontSize: '10px',
                    fontWeight: kit.buttons.primary.fontWeight,
                    backgroundColor: kit.buttons.primary.bg,
                    color: kit.buttons.primary.text,
                    borderRadius: kit.buttons.primary.borderRadius,
                    padding: '2px 8px',
                    whiteSpace: 'nowrap',
                  }}>
                    Button
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  {[p.brand.primary, p.brand.secondary, p.brand.accent, p.background.background, p.background.footerBg].map((hex, i) => (
                    <div
                      key={i}
                      style={{
                        width: '15px',
                        height: '15px',
                        borderRadius: '50%',
                        backgroundColor: hex,
                        border: '1px solid rgba(0,0,0,0.16)',
                      }}
                    />
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
