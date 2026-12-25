import React, { useMemo, useState } from 'react';
import {
  Search,
  Check,
  Eye,
  Sparkles,
  Monitor,
  Smartphone,
  X,
  ArrowRight,
  Layers,
  Palette,
  Type,
  User,
  ShoppingBag,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSiteStore } from '../../../store/siteStore';
import { useEditorContextStore } from '../../../store/editorContextStore';
import {
  STORE_TEMPLATES,
  STORE_TEMPLATE_CATEGORIES,
  buildThemeForTemplate,
  type StoreTemplateCategory,
  type StoreTemplateDefinition,
} from './storeTemplates';

interface StoreTemplatesGalleryProps {
  mode?: 'page' | 'modal';
  onApplied?: (template: StoreTemplateDefinition) => void;
  onClose?: () => void;
}

export const StoreTemplatesGallery: React.FC<StoreTemplatesGalleryProps> = ({
  mode = 'page',
  onApplied,
  onClose,
}) => {
  const navigate = useNavigate();
  const { activeTemplateId, applyStoreTemplate } = useSiteStore();
  const editorStore = useEditorContextStore();

  const [selectedCategory, setSelectedCategory] = useState<StoreTemplateCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'name' | 'category'>('featured');
  const [updateSections, setUpdateSections] = useState(true);
  const [previewTemplate, setPreviewTemplate] = useState<StoreTemplateDefinition | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'desktop' | 'mobile'>('desktop');
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { All: STORE_TEMPLATES.length };
    for (const t of STORE_TEMPLATES) {
      counts[t.category] = (counts[t.category] || 0) + 1;
    }
    return counts;
  }, []);

  const activeTemplateObj = useMemo(
    () => STORE_TEMPLATES.find((t) => t.id === activeTemplateId) || STORE_TEMPLATES[0],
    [activeTemplateId]
  );

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = STORE_TEMPLATES.filter((t) => {
      if (selectedCategory !== 'All' && t.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q) ||
        t.tagline.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q)
      );
    });
    if (sortBy === 'name') {
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sortBy === 'category') {
      return [...list].sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
    }
    return list;
  }, [selectedCategory, searchQuery, sortBy]);

  const handleApply = (tmpl: StoreTemplateDefinition) => {
    applyStoreTemplate(tmpl.id, { includeSections: updateSections });

    // Sync announcement copy & header arrangement if updating sections
    if (updateSections) {
      const headerRows = editorStore.headerRows || [];
      const nextRows = headerRows.map((row) => {
        if (row.type === 'announcement') {
          return {
            ...row,
            props: {
              ...row.props,
              text: tmpl.storefront.announcementText,
            },
          };
        }
        if (row.type === 'primary-nav') {
          const layoutMode = tmpl.storefront.headerLayout || 'logo-left-nav-center';
          const navPlacement: 'inline' | 'below' =
            layoutMode === 'logo-center-nav-below' ? 'below' : 'inline';
          const desktopSlots =
            layoutMode === 'logo-left-search-center'
              ? {
                  left: ['logo'],
                  center: ['search'],
                  right: ['navigation', 'icon-account', 'icon-cart'],
                  disabled: ['cta', 'icon-wishlist', 'menu'],
                }
              : layoutMode === 'logo-center-split'
              ? {
                  left: ['navigation'],
                  center: ['logo'],
                  right: ['search', 'icon-account', 'icon-wishlist', 'icon-cart'],
                  disabled: ['cta', 'menu'],
                }
              : layoutMode === 'logo-center-nav-below'
              ? {
                  left: ['search'],
                  center: ['logo'],
                  right: ['icon-account', 'icon-wishlist', 'icon-cart'],
                  disabled: ['cta', 'menu'],
                }
              : {
                  left: ['logo'],
                  center: ['navigation'],
                  right: ['search', 'icon-account', 'icon-wishlist', 'icon-cart'],
                  disabled: ['cta', 'menu'],
                };

          return {
            ...row,
            layout: {
              ...row.layout,
              navPlacement,
              responsiveArrangement: {
                ...row.layout?.responsiveArrangement,
                desktop: desktopSlots,
                tablet: desktopSlots,
                mobile: {
                  left: ['menu'],
                  center: ['logo'],
                  right: ['search', 'icon-cart'],
                  disabled: ['navigation', 'icon-account', 'icon-wishlist', 'cta'],
                },
              },
            },
          };
        }
        return row;
      });
      editorStore.setHeaderRows(nextRows);
      editorStore.syncHeaderToSiteStore();
    }

    setAppliedBanner(`${tmpl.name} template applied across theme kit, header, and storefront!`);
    setPreviewTemplate(null);
    onApplied?.(tmpl);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '20px', width: '100%' }}>
      {/* Header / Toolbar */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '12px',
      }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Sparkles size={18} color="#0f172a" />
            <h2 style={{ margin: 0, fontSize: mode === 'modal' ? '18px' : '22px', fontWeight: 700, color: '#0f172a' }}>
              Storefront Templates
            </h2>
          </div>
          <p style={{ margin: '4px 0 0', fontSize: '13px', color: '#64748b' }}>
            Choose a production-ready starter or industry template. Automatically updates colors, typography, buttons, header rhythm, and hero layout.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <label style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '7px',
            padding: '7px 11px',
            borderRadius: '8px',
            border: '1px solid #cbd5e1',
            backgroundColor: '#f8fafc',
            fontSize: '12px',
            fontWeight: 600,
            color: '#334155',
            cursor: 'pointer',
          }}>
            <input
              type="checkbox"
              checked={updateSections}
              onChange={(e) => setUpdateSections(e.target.checked)}
              style={{ accentColor: '#2563eb' }}
            />
            <span>Apply layout &amp; store copy</span>
          </label>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'featured' | 'name' | 'category')}
            aria-label="Sort templates"
            style={{
              padding: '7px 10px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 500,
              color: '#334155',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            <option value="featured">Sort: Featured</option>
            <option value="name">Sort: Name A–Z</option>
            <option value="category">Sort: Industry</option>
          </select>

          <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
            <Search size={14} color="#94a3b8" style={{ position: 'absolute', left: '10px', pointerEvents: 'none' }} />
            <input
              type="text"
              placeholder="Search templates or niche..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                padding: '7px 12px 7px 30px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                fontSize: '12.5px',
                width: '210px',
                outline: 'none',
              }}
            />
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '7px',
                borderRadius: '8px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#475467',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
              }}
              aria-label="Close templates"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Active Storefront Template Banner */}
      {mode === 'page' && activeTemplateObj && (() => {
        const activeTheme = buildThemeForTemplate(activeTemplateObj);
        return (
          <div style={{
            padding: '16px 20px',
            borderRadius: '14px',
            background: 'linear-gradient(135deg, #f8fafc 0%, #eff6ff 100%)',
            border: '1px solid #dbeafe',
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '14px',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0 }}>
              <div style={{ display: 'flex', gap: '4px' }}>
                {[activeTheme.palette.brand.primary, activeTheme.palette.brand.secondary, activeTheme.palette.brand.accent].map((hex, i) => (
                  <span key={i} style={{ width: '20px', height: '38px', borderRadius: '6px', backgroundColor: hex, border: '1px solid rgba(0,0,0,0.08)' }} />
                ))}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '11px', fontWeight: 700, color: '#2563eb', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                  Current Active Template
                </div>
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                  {activeTemplateObj.name} <span style={{ fontSize: '12.5px', fontWeight: 500, color: '#64748b' }}>· {activeTemplateObj.category}</span>
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => navigate('/editor/design')}
                style={{
                  padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1',
                  backgroundColor: '#ffffff', color: '#0f172a', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: '6px',
                }}
              >
                <Palette size={14} /> Customize Theme Kit
              </button>
              <button
                type="button"
                onClick={() => navigate('/editor/pages')}
                style={{
                  padding: '8px 14px', borderRadius: '8px', border: 'none',
                  backgroundColor: '#2563eb', color: '#ffffff', fontSize: '12.5px', fontWeight: 600, cursor: 'pointer',
                  display: 'inline-flex', alignItems: 'center', gap: '6px',
                }}
              >
                Open Store Editor <ArrowRight size={14} />
              </button>
            </div>
          </div>
        );
      })()}

      {appliedBanner && (
        <div style={{
          padding: '12px 16px',
          borderRadius: '10px',
          backgroundColor: '#ecfdf5',
          border: '1px solid #a7f3d0',
          color: '#065f46',
          fontSize: '13px',
          fontWeight: 600,
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '10px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Check size={16} />
            <span>{appliedBanner}</span>
          </div>
          {mode === 'page' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <button
                type="button"
                onClick={() => navigate('/editor/design')}
                style={{ padding: '5px 11px', borderRadius: '6px', border: '1px solid #6ee7b7', background: '#ffffff', color: '#065f46', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
              >
                Theme Kit
              </button>
              <button
                type="button"
                onClick={() => navigate('/editor/pages')}
                style={{ padding: '5px 11px', borderRadius: '6px', border: 'none', background: '#059669', color: '#ffffff', fontSize: '12px', fontWeight: 600, cursor: 'pointer' }}
              >
                Edit Storefront
              </button>
            </div>
          )}
        </div>
      )}

      {/* Category Filter Pills with Live Counts */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
        {STORE_TEMPLATE_CATEGORIES.map((category) => {
          const isSelected = selectedCategory === category;
          const count = categoryCounts[category] || 0;
          if (category !== 'All' && count === 0) return null;
          return (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              style={{
                padding: '6px 12px',
                borderRadius: '999px',
                border: isSelected ? '1px solid #2563eb' : '1px solid #e2e8f0',
                backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                color: isSelected ? '#1d4ed8' : '#475467',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.14s ease',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px',
              }}
            >
              <span>{category}</span>
              <span style={{
                fontSize: '10.5px',
                padding: '0 5px',
                borderRadius: '999px',
                backgroundColor: isSelected ? '#dbeafe' : '#f1f5f9',
                color: isSelected ? '#1d4ed8' : '#64748b',
              }}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Empty State when Filters Match Nothing */}
      {filteredTemplates.length === 0 && (
        <div style={{
          padding: '48px 24px',
          textAlign: 'center',
          borderRadius: '14px',
          border: '1px dashed #cbd5e1',
          backgroundColor: '#f8fafc',
        }}>
          <div style={{ fontSize: '15px', fontWeight: 700, color: '#0f172a', marginBottom: '6px' }}>
            No templates match "{searchQuery}"
          </div>
          <p style={{ fontSize: '13px', color: '#64748b', margin: '0 0 14px' }}>
            Try clearing your search term or switching to All categories.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
            }}
            style={{
              padding: '8px 16px',
              borderRadius: '8px',
              border: 'none',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontSize: '12.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Reset Filters
          </button>
        </div>
      )}

      {/* Templates Grid */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))',
        gap: '16px',
      }}>
        {filteredTemplates.map((tmpl) => {
          const previewTheme = buildThemeForTemplate(tmpl);
          const p = previewTheme.palette;
          const isActive = activeTemplateId === tmpl.id;

          return (
            <div
              key={tmpl.id}
              style={{
                borderRadius: '14px',
                border: isActive ? '2px solid #2563eb' : '1px solid #e2e8f0',
                backgroundColor: '#ffffff',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: isActive ? '0 8px 24px rgba(15, 23, 42, 0.1)' : '0 2px 6px rgba(15, 23, 42, 0.04)',
                transition: 'transform 0.16s ease, box-shadow 0.16s ease',
              }}
            >
              {/* Live Rendered Miniature Storefront Card Preview */}
              <div
                onClick={() => setPreviewTemplate(tmpl)}
                style={{
                  position: 'relative',
                  height: '180px',
                  backgroundColor: p.background.background,
                  borderBottom: `1px solid ${p.border.border}`,
                  cursor: 'pointer',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                {/* Mini Announcement */}
                <div style={{
                  backgroundColor: p.brand.primary,
                  color: p.text.inverse,
                  fontSize: '8px',
                  fontWeight: 600,
                  textAlign: 'center',
                  padding: '3px 8px',
                  whiteSpace: 'nowrap',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                }}>
                  {tmpl.storefront.announcementText}
                </div>

                {/* Mini Header */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '7px 12px',
                  backgroundColor: p.background.surface,
                  borderBottom: `1px solid ${p.border.border}`,
                }}>
                  <span style={{
                    fontFamily: previewTheme.typography.headingFont,
                    fontSize: '10px',
                    fontWeight: 800,
                    color: p.text.heading,
                  }}>
                    {tmpl.name.split(' ')[0].toUpperCase()}
                  </span>
                  <div style={{ display: 'flex', gap: '8px', fontSize: '8px', color: p.text.muted }}>
                    <span>Shop</span>
                    <span>Collections</span>
                    <span>Story</span>
                  </div>
                  <div style={{ display: 'flex', gap: '6px', alignItems: 'center', color: p.text.heading }}>
                    <Search size={10} strokeWidth={2.2} />
                    <User size={10} strokeWidth={2.2} />
                    <ShoppingBag size={10} strokeWidth={2.2} color={p.brand.primary} />
                  </div>
                </div>

                {/* Mini Hero */}
                <div style={{
                  flex: 1,
                  position: 'relative',
                  display: 'grid',
                  gridTemplateColumns: '1.2fr 1fr',
                  gap: '10px',
                  padding: '12px',
                  alignItems: 'center',
                }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '5px', minWidth: 0 }}>
                    <span style={{
                      fontFamily: previewTheme.typography.headingFont,
                      fontSize: '12px',
                      fontWeight: 700,
                      lineHeight: 1.18,
                      color: p.text.heading,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}>
                      {tmpl.storefront.hero.heading}
                    </span>
                    <span style={{
                      fontFamily: previewTheme.typography.bodyFont,
                      fontSize: '8.5px',
                      color: p.text.muted,
                      lineHeight: 1.3,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}>
                      {tmpl.storefront.hero.subheading}
                    </span>
                    <div style={{ display: 'flex', gap: '5px', marginTop: '3px' }}>
                      <span style={{
                        padding: '3px 8px',
                        borderRadius: previewTheme.buttons.primary.borderRadius,
                        backgroundColor: previewTheme.buttons.primary.bg,
                        color: previewTheme.buttons.primary.text,
                        fontSize: '8px',
                        fontWeight: 700,
                      }}>
                        {tmpl.storefront.hero.primaryBtnText}
                      </span>
                      <span style={{
                        padding: '3px 7px',
                        borderRadius: previewTheme.buttons.secondary.borderRadius,
                        border: previewTheme.buttons.secondary.border,
                        color: previewTheme.buttons.secondary.text,
                        fontSize: '8px',
                        fontWeight: 600,
                      }}>
                        {tmpl.storefront.hero.secondaryBtnText}
                      </span>
                    </div>
                  </div>
                  <div style={{
                    height: '100%',
                    maxHeight: '110px',
                    borderRadius: previewTheme.effects.borderRadius,
                    overflow: 'hidden',
                    backgroundColor: p.background.surface,
                    border: `1px solid ${p.border.border}`,
                  }}>
                    {tmpl.storefront.hero.imageUrl && (
                      <img
                        src={tmpl.storefront.hero.imageUrl}
                        alt={tmpl.name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    )}
                  </div>
                </div>

                {/* Top Badges */}
                <div style={{ position: 'absolute', bottom: '8px', right: '8px', display: 'flex', gap: '4px' }}>
                  <span style={{
                    padding: '3px 8px',
                    borderRadius: '6px',
                    backgroundColor: 'rgba(15, 23, 42, 0.78)',
                    color: '#ffffff',
                    fontSize: '10px',
                    fontWeight: 600,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    backdropFilter: 'blur(4px)',
                  }}>
                    <Eye size={11} /> Preview
                  </span>
                </div>
              </div>

              {/* Card Details & Actions */}
              <div style={{ padding: '14px', display: 'flex', flexDirection: 'column', gap: '10px', flex: 1 }}>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                    <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 700, color: '#0f172a' }}>
                      {tmpl.name}
                    </h3>
                    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
                      {isActive && (
                        <span style={{
                          padding: '2px 7px',
                          borderRadius: '999px',
                          backgroundColor: '#2563eb',
                          color: '#ffffff',
                          fontSize: '10px',
                          fontWeight: 700,
                        }}>
                          Active
                        </span>
                      )}
                      <span style={{
                        padding: '2px 7px',
                        borderRadius: '999px',
                        backgroundColor: '#f1f5f9',
                        color: '#475467',
                        fontSize: '10px',
                        fontWeight: 600,
                      }}>
                        {tmpl.category}
                      </span>
                    </div>
                  </div>
                  <p style={{ margin: '4px 0 0', fontSize: '12px', color: '#64748b', lineHeight: 1.45 }}>
                    {tmpl.description}
                  </p>
                </div>

                {/* Swatch + Typography strip */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingTop: '8px',
                  borderTop: '1px solid #f1f5f9',
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                    {[p.brand.primary, p.brand.secondary, p.brand.accent, p.background.surface, p.background.footerBg].map((hex, i) => (
                      <span
                        key={i}
                        title={hex}
                        style={{
                          width: '14px',
                          height: '14px',
                          borderRadius: '4px',
                          backgroundColor: hex,
                          border: '1px solid rgba(0,0,0,0.12)',
                        }}
                      />
                    ))}
                  </div>
                  <span style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>
                    {previewTheme.typography.headingFont.split(',')[0].replace(/'/g, '')}
                  </span>
                </div>

                {/* Buttons */}
                <div style={{ display: 'flex', gap: '8px', marginTop: 'auto', paddingTop: '4px' }}>
                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(tmpl)}
                    style={{
                      flex: 1,
                      padding: '8px 10px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      color: '#0f172a',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                    }}
                  >
                    <Eye size={13} /> Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApply(tmpl)}
                    style={{
                      flex: 1.3,
                      padding: '8px 12px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: isActive ? '#1d4ed8' : '#2563eb',
                      color: '#ffffff',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '5px',
                    }}
                  >
                    {isActive ? 'Re-Apply' : 'Use Template'} <ArrowRight size={13} />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Live Storefront Preview Modal */}
      {previewTemplate && (() => {
        const previewTheme = buildThemeForTemplate(previewTemplate);
        const pp = previewTheme.palette;
        const sf = previewTemplate.storefront;
        const isMob = previewDevice === 'mobile';
        return (
          <div
            onClick={() => setPreviewTemplate(null)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 100000,
              backgroundColor: 'rgba(15, 23, 42, 0.7)',
              backdropFilter: 'blur(6px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '20px',
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: '100%',
                maxWidth: '1120px',
                height: '88vh',
                backgroundColor: '#f8fafc',
                borderRadius: '16px',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 25px 60px rgba(0,0,0,0.35)',
              }}
            >
              {/* Preview Top Bar */}
              <div style={{
                padding: '12px 18px',
                backgroundColor: '#ffffff',
                borderBottom: '1px solid #e2e8f0',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '12px',
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <strong style={{ fontSize: '15px', color: '#0f172a' }}>{previewTemplate.name}</strong>
                  <span style={{ fontSize: '11px', fontWeight: 600, backgroundColor: '#f1f5f9', color: '#475467', padding: '2px 8px', borderRadius: '999px' }}>
                    {previewTemplate.category}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '6px', backgroundColor: '#f1f5f9', padding: '3px', borderRadius: '8px' }}>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('desktop')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: !isMob ? '#ffffff' : 'transparent',
                      color: '#0f172a',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Monitor size={13} /> Desktop
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewDevice('mobile')}
                    style={{
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: 'none',
                      backgroundColor: isMob ? '#ffffff' : 'transparent',
                      color: '#0f172a',
                      fontSize: '12px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                  >
                    <Smartphone size={13} /> Mobile
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <button
                    type="button"
                    onClick={() => handleApply(previewTemplate)}
                    style={{
                      padding: '8px 16px',
                      borderRadius: '8px',
                      border: 'none',
                      backgroundColor: '#2563eb',
                      color: '#ffffff',
                      fontSize: '13px',
                      fontWeight: 600,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                    }}
                  >
                    <Check size={14} /> Use {previewTemplate.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewTemplate(null)}
                    style={{
                      padding: '7px',
                      borderRadius: '8px',
                      border: '1px solid #cbd5e1',
                      backgroundColor: '#ffffff',
                      cursor: 'pointer',
                    }}
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>

              {/* Preview Canvas */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '24px', display: 'flex', justifyContent: 'center' }}>
                <div style={{
                  width: isMob ? '375px' : '100%',
                  backgroundColor: pp.background.background,
                  borderRadius: '12px',
                  border: `1px solid ${pp.border.border}`,
                  overflow: 'hidden',
                  boxShadow: '0 10px 30px rgba(0,0,0,0.08)',
                  height: 'fit-content',
                  fontFamily: previewTheme.typography.bodyFont,
                }}>
                  {/* Announcement */}
                  <div style={{
                    backgroundColor: pp.brand.primary,
                    color: pp.text.inverse,
                    fontSize: '12px',
                    fontWeight: 600,
                    padding: '9px 16px',
                    textAlign: 'center',
                  }}>
                    {sf.announcementText}
                  </div>

                  {/* Header Preview */}
                  <div style={{
                    padding: isMob ? '12px 16px' : '16px 32px',
                    backgroundColor: pp.background.surface,
                    borderBottom: `1px solid ${pp.border.border}`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}>
                    <span style={{
                      fontFamily: previewTheme.typography.headingFont,
                      fontWeight: 800,
                      fontSize: '18px',
                      color: pp.text.heading,
                    }}>
                      {previewTemplate.name.split(' ')[0].toUpperCase()}
                    </span>
                    {!isMob && (
                      <div style={{ display: 'flex', gap: '20px', fontSize: '13px', fontWeight: 500, color: pp.text.body }}>
                        <span>Shop All</span>
                        <span>Collections</span>
                        <span>Best Sellers</span>
                        <span>Our Story</span>
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: '12px', alignItems: 'center', color: pp.text.heading }}>
                      <Search size={16} strokeWidth={2} />
                      <User size={16} strokeWidth={2} />
                      <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                        <ShoppingBag size={16} strokeWidth={2} />
                        <span style={{
                          position: 'absolute',
                          top: '-6px',
                          right: '-7px',
                          backgroundColor: pp.brand.primary,
                          color: pp.text.inverse,
                          width: '15px',
                          height: '15px',
                          borderRadius: '999px',
                          fontSize: '9px',
                          fontWeight: 700,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}>
                          2
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Hero Preview */}
                  <div style={{
                    padding: isMob ? '28px 18px' : '48px 40px',
                    display: 'grid',
                    gridTemplateColumns: isMob ? '1fr' : '1.1fr 1fr',
                    gap: '28px',
                    alignItems: 'center',
                  }}>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                      <span style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        textTransform: 'uppercase',
                        color: pp.brand.accent,
                      }}>
                        {previewTemplate.category}
                      </span>
                      <h1 style={{
                        margin: 0,
                        fontFamily: previewTheme.typography.headingFont,
                        fontSize: isMob ? '28px' : '38px',
                        fontWeight: previewTheme.typography.styles.h1.fontWeight,
                        lineHeight: 1.15,
                        color: pp.text.heading,
                      }}>
                        {sf.hero.heading}
                      </h1>
                      <p style={{ margin: 0, fontSize: '15px', lineHeight: 1.6, color: pp.text.muted }}>
                        {sf.hero.subheading}
                      </p>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '6px' }}>
                        <button type="button" style={{
                          backgroundColor: previewTheme.buttons.primary.bg,
                          color: previewTheme.buttons.primary.text,
                          border: previewTheme.buttons.primary.border,
                          borderRadius: previewTheme.buttons.primary.borderRadius,
                          padding: '12px 24px',
                          fontWeight: previewTheme.buttons.primary.fontWeight,
                          fontSize: '14px',
                          cursor: 'pointer',
                        }}>
                          {sf.hero.primaryBtnText}
                        </button>
                        <button type="button" style={{
                          backgroundColor: previewTheme.buttons.secondary.bg,
                          color: previewTheme.buttons.secondary.text,
                          border: previewTheme.buttons.secondary.border,
                          borderRadius: previewTheme.buttons.secondary.borderRadius,
                          padding: '12px 22px',
                          fontWeight: 600,
                          fontSize: '14px',
                          cursor: 'pointer',
                        }}>
                          {sf.hero.secondaryBtnText}
                        </button>
                      </div>
                    </div>

                    <div style={{
                      borderRadius: previewTheme.effects.borderRadius,
                      overflow: 'hidden',
                      border: `1px solid ${pp.border.border}`,
                      aspectRatio: '4 / 3',
                      backgroundColor: pp.background.surface,
                    }}>
                      {sf.hero.imageUrl && (
                        <img src={sf.hero.imageUrl} alt={previewTemplate.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                      )}
                    </div>
                  </div>

                  {/* Theme Metadata Strip */}
                  <div style={{
                    padding: '16px 32px',
                    backgroundColor: pp.background.surface,
                    borderTop: `1px solid ${pp.border.border}`,
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '20px',
                    fontSize: '12px',
                    color: pp.text.muted,
                  }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Palette size={13} color={pp.brand.primary} /> Primary: <strong style={{ color: pp.text.heading }}>{pp.brand.primary}</strong>
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Type size={13} color={pp.brand.primary} /> Fonts: <strong style={{ color: pp.text.heading }}>{previewTheme.typography.headingFont.split(',')[0]}</strong> + <strong style={{ color: pp.text.heading }}>{previewTheme.typography.bodyFont.split(',')[0]}</strong>
                    </span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <Layers size={13} color={pp.brand.primary} /> Radius: <strong style={{ color: pp.text.heading }}>{previewTheme.effects.borderRadius}</strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
