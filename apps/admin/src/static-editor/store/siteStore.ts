import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { defaultPropsMap, sectionNameMap } from '../components/editor/SectionRenderer';
import { getAllPageConfigs } from '../components/editor/pageConfigs';
import type { PageCategory } from '../components/editor/pageConfigs/types';
import { useContentStateStore } from './contentStateStore';
import {
  PLATFORM_VERSION,
  PLATFORM_VERSION_STORAGE_KEY,
  checkAndHandleVersionUpgrade,
  PLATFORM_RESET_EVENT,
} from '../config/version';

// Automatically check version on module load and purge legacy state if upgraded
checkAndHandleVersionUpgrade();


export interface SectionData {
  id: string;
  type: string;
  name: string;
  props: Record<string, any>;
  isHidden: boolean;
}

export interface PageSnapshot {
  sections: SectionData[];
  pageProps: Record<string, any>;
  publishedAt: string;
}

export interface PageData {
  id: string;
  name: string;
  path: string;
  type: string;                // page config type key (e.g., 'shop', 'product-details')
  category: PageCategory;      // storefront, commerce, customer, legal, system
  isCustom?: boolean;          // true only for user-created custom pages
  status: 'draft' | 'published';
  seoTitle?: string;
  seoDescription?: string;
  socialImage?: string;
  canonicalUrl?: string;
  searchVisibility?: boolean;
  sections: SectionData[];
  pageProps: Record<string, any>; // page-level props (layout, content, style, etc.)
  visibility: {
    desktop: boolean;
    tablet: boolean;
    mobile: boolean;
  };
  lastPublishedSnapshot?: PageSnapshot;
}

import type { GlobalThemeData, CustomThemeColor } from '../components/editor/theme/themePresets';
import type { UploadedFontPack } from '../components/editor/theme/fontCatalog';
import { getDefaultTheme, resolveThemeKitPreset } from '../components/editor/theme/themePresets';
import { buildThemeForTemplate, resolveStoreTemplate } from '../components/editor/templates/storeTemplates';
import { useThemeHistoryStore } from './themeHistoryStore';
import { useSiteHistoryStore } from './siteHistoryStore';

export type ThemeData = GlobalThemeData;

export interface SiteState {
  pages: PageData[];
  theme: ThemeData;
  activeTemplateId: string;
  settings: Record<string, any>;
  isLoading: boolean;
  hasUnsavedChanges: boolean;
  lastPublishedSnapshots: Record<string, PageSnapshot>;
  markSaved: () => void;
  markUnsaved: () => void;
  
  updateSectionProps: (pageId: string, sectionId: string, newProps: Record<string, any>) => void;
  reorderSections: (pageId: string, startIndex: number, endIndex: number) => void;
  toggleSectionVisibility: (pageId: string, sectionId: string) => void;
  addSection: (pageId: string, sectionType: string, insertIndex?: number) => string;
  removeSection: (pageId: string, sectionId: string) => void;
  duplicateSection: (pageId: string, sectionId: string) => void;
  updatePageProps: (pageId: string, newProps: Partial<PageData>) => void;
  addPage: (name: string, path: string, options?: { template?: string; seoTitle?: string }) => string;
  removePage: (pageId: string) => void;
  updateTheme: (newTheme: Partial<ThemeData> | Record<string, any>, forceHistory?: boolean) => void;
  applyThemeKit: (kitName: string) => void;
  applyStoreTemplate: (templateId: string, options?: { includeSections?: boolean }) => void;
  addCustomColor: (name: string, value: string) => CustomThemeColor;
  updateCustomColor: (id: string, updates: Partial<CustomThemeColor>) => void;
  removeCustomColor: (id: string) => void;
  addUploadedFont: (font: UploadedFontPack) => void;
  removeUploadedFont: (id: string) => void;
  updateSettings: (newSettings: Record<string, any>) => void;
  resetTheme: () => void;
  resetAllThemeSettings: () => void;
  resetColorPalette: () => void;
  resetTypography: () => void;
  resetButtons: () => void;
  resetEffects: () => void;
  resetCustomCss: () => void;
  undoTheme: () => void;
  redoTheme: () => void;
  undoSite: () => void;
  redoSite: () => void;
  // New methods for Pages Editor
  updatePageSettings: (pageId: string, settings: Record<string, any>) => void;
  resetPageToDefault: (pageId: string) => void;
  publishPage: (pageId: string) => void;
  unpublishPage: (pageId: string) => void;
  resetSiteStore: () => void;
}

// Helper to create a section with default props
const createSection = (id: string, type: string, overrides?: Partial<SectionData>): SectionData => ({
  id,
  type,
  name: sectionNameMap[type] || type.replace(/([A-Z])/g, ' $1').trim(),
  isHidden: false,
  props: { ...defaultPropsMap[type] },
  ...overrides,
});

// Helper predicate functions for separating Header, Footer, and Homepage scopes
export const isHeaderComponent = (s: SectionData | { type: string; id?: string }) => {
  if (!s) return false;
  return ['AnnouncementBar', 'UtilityBar', 'Header', 'CategoryBar'].includes(s.type);
};

export const isFooterComponent = (s: SectionData | { type: string; id?: string }) => {
  if (!s) return false;
  return (
    [
      'FooterTrust',
      'FooterNewsletter',
      'FooterMain',
      'FooterSocial',
      'FooterBottom',
      'FooterMenu',
      'FooterText',
      'Footer',
    ].includes(s.type) ||
    (typeof s.type === 'string' && s.type.startsWith('Footer')) ||
    (Boolean(s.id && s.id.startsWith('footer-')) && s.type !== 'Newsletter')
  );
};

export const isHomepageBodySection = (s: SectionData | { type: string; id?: string }) => {
  if (!s) return false;
  return !isHeaderComponent(s) && !isFooterComponent(s);
};

// Helper to generate default sections for a page config
const generateDefaultSections = (pageId: string, configType: string): SectionData[] => {
  const config = getAllPageConfigs().find(c => c.type === configType);
  if (!config) return [];
  return config.defaultSections.map((def, i) => 
    createSection(`${pageId}-${def.type.toLowerCase()}-${i}`, def.type, {
      name: def.name,
      props: { ...defaultPropsMap[def.type], ...def.defaultProps },
    })
  );
};

// Build the initial pages from page configs (excluding the 'custom' blueprint template)
const buildPredefinedPages = (): PageData[] => {
  const configs = getAllPageConfigs().filter(config => config.type !== 'custom');
  return configs.map(config => {
    const pageId = `${config.type}-page`;
    return {
      id: pageId,
      name: config.name,
      path: config.path,
      type: config.type,
      category: config.category,
      isCustom: false,
      status: 'draft' as const,
      seoTitle: `${config.name} - BillionBiz`,
      seoDescription: config.description || '',
      sections: generateDefaultSections(pageId, config.type),
      pageProps: { ...config.defaultProps },
      visibility: { desktop: true, tablet: true, mobile: true },
    };
  });
};

// Initial mock data — Landing page + unique predefined default pages
export const getInitialPages = (): PageData[] => {
  const rawPages: PageData[] = [
  {
    id: 'landing-page',
    name: 'Landing page',
    path: '/',
    type: 'landing',
    category: 'storefront',
    status: 'draft',
    seoTitle: 'BillionBiz | Build, Launch & Grow Your Business',
    seoDescription: 'The best platform to launch your store.',
    sections: [
      createSection('announcement-bar', 'AnnouncementBar'),
      createSection('header-main', 'Header'),
      // Landing page body sections intentionally empty — merchants create custom sections one by one
      createSection('footer-menu', 'FooterMenu'),
      createSection('footer-text', 'FooterText'),
      createSection('footer-main', 'Footer'),
    ],
    pageProps: {},
    visibility: { desktop: true, tablet: true, mobile: true },
  },
  {
    id: 'maintenance-page',
    name: 'Maintenance',
    path: '/maintenance',
    type: 'maintenance',
    category: 'system',
    status: 'draft',
    seoTitle: 'Under Maintenance - BillionBiz',
    seoDescription: 'We are currently performing scheduled maintenance.',
    sections: [],
    pageProps: { layout: 'countdown', estimatedTime: '2 Hours', notifyEmail: true },
    visibility: { desktop: true, tablet: true, mobile: true },
  },
  {
    id: 'booking-page',
    name: 'Booking',
    path: '/booking',
    type: 'booking',
    category: 'commerce',
    status: 'draft',
    seoTitle: 'Book an Appointment - BillionBiz',
    seoDescription: 'Schedule a session or reserve a service with us.',
    sections: [],
    pageProps: { layout: 'calendar-grid', slotDuration: 30, allowGuestBooking: true },
    visibility: { desktop: true, tablet: true, mobile: true },
  },
  {
    id: 'order-confirmation-page',
    name: 'Order Confirmation',
    path: '/order-confirmation',
    type: 'order-confirmation',
    category: 'commerce',
    status: 'draft',
    seoTitle: 'Order Confirmed - BillionBiz',
    seoDescription: 'Your order details and invoice receipt.',
    sections: [],
    pageProps: { layout: 'receipt-detailed', showDownloadPdf: true, showTrackButton: true },
    visibility: { desktop: true, tablet: true, mobile: true },
  },
  {
    id: 'thank-you-page',
    name: 'Thank You',
    path: '/thank-you',
    type: 'thank-you',
    category: 'commerce',
    status: 'draft',
    seoTitle: 'Thank You for Your Order - BillionBiz',
    seoDescription: 'We appreciate your business.',
    sections: [],
    pageProps: { layout: 'celebration-banner', showSocialShare: true, couponOffer: 'THANKS10' },
    visibility: { desktop: true, tablet: true, mobile: true },
  },
  {
    id: 'order-tracking-page',
    name: 'Order Tracking',
    path: '/order-tracking',
    type: 'order-tracking',
    category: 'commerce',
    status: 'draft',
    seoTitle: 'Track Your Package - BillionBiz',
    seoDescription: 'Live carrier parcel tracking and delivery status.',
    sections: [],
    pageProps: { layout: 'timeline-live', carrierAutoDetect: true, showSupportChat: true },
    visibility: { desktop: true, tablet: true, mobile: true },
  },
  {
    id: 'forgot-password-page',
    name: 'Forgot Password',
    path: '/forgot-password',
    type: 'forgot-password',
    category: 'customer',
    status: 'draft',
    seoTitle: 'Forgot Password - BillionBiz',
    seoDescription: 'Reset your customer account password.',
    sections: [],
    pageProps: { layout: 'standard' },
    visibility: { desktop: true, tablet: true, mobile: true },
  },
  {
    id: 'email-verification-page',
    name: 'Email Verification',
    path: '/account/verify-email',
    type: 'email-verification',
    category: 'customer',
    status: 'draft',
    seoTitle: 'Email Verification - BillionBiz',
    seoDescription: 'Verify your customer account email address.',
    sections: [],
    pageProps: { layout: 'standard' },
    visibility: { desktop: true, tablet: true, mobile: true },
  },
  {
    id: 'reset-password-page',
    name: 'Reset Password',
    path: '/reset-password',
    type: 'reset-password',
    category: 'customer',
    status: 'draft',
    seoTitle: 'Create New Password - BillionBiz',
    seoDescription: 'Enter your new secure account password.',
    sections: [],
    pageProps: { layout: 'standard' },
    visibility: { desktop: true, tablet: true, mobile: true },
  },
  ...buildPredefinedPages(),
  ];

  const seen = new Set<string>();
  return rawPages
    .filter((p) => {
      if (seen.has(p.id)) return false;
      seen.add(p.id);
      return true;
    })
    .map((p) => ({ ...p, isCustom: false }));
};

export const getInitialSettings = (): Record<string, any> => ({
  storeName: 'Shoum',
  siteName: 'Shoum',
  tagline: 'Build, Launch & Grow Your Business',
  description: 'Build stunning websites, launch your store, and grow your business with Shoum.',
  language: 'English',
  loaderStyle: 'skeleton',
  skeletonLayout: 'storefront',
  skeletonAnimation: 'wave',
  skeletonBaseColor: '#e2e8f0',
  skeletonHighlightColor: '#f8fafc',
  skeletonRadius: 8,
  skeletonShowHeader: true,
  announcement: 'Free shipping on orders above $99',
  copyright: '© 2025 Shoum. All rights reserved.',
  showBottomNav: true,
  bottomNavLinks: [
    { id: 'home', icon: 'Home', text: 'Home', link: '/' },
    { id: 'shop', icon: 'Grid', text: 'Shop', link: '/collections/all' },
    { id: 'cart', icon: 'ShoppingCart', text: 'Cart', link: '/cart' },
    { id: 'profile', icon: 'User', text: 'Profile', link: '/profile' }
  ]
});

export const useSiteStore = create<SiteState>()(
  persist<SiteState>(
    (set, get) => ({
      pages: getInitialPages(),
      theme: getDefaultTheme(),
      activeTemplateId: 'starter-default',
      hasUnsavedChanges: false,
      lastPublishedSnapshots: {},
      markSaved: () => set({ hasUnsavedChanges: false }),
      markUnsaved: () => set({ hasUnsavedChanges: true }),
      settings: getInitialSettings(),
      isLoading: false,

      resetSiteStore: () => {
        set({
          pages: getInitialPages(),
          theme: getDefaultTheme(),
          activeTemplateId: 'starter-default',
          settings: getInitialSettings(),
          hasUnsavedChanges: false,
          lastPublishedSnapshots: {},
          isLoading: false,
        });
        useSiteStore.persist?.clearStorage?.();
      },

  updateSectionProps: (pageId, sectionId, newProps) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings });
    set((state) => {
      const pages = state.pages.map(page => {
        if (page.id !== pageId) return page;
        return {
          ...page,
          sections: page.sections.map(sec =>
            sec.id === sectionId ? { ...sec, props: { ...sec.props, ...newProps } } : sec
          )
        };
      });
      return { pages, hasUnsavedChanges: true };
    });
  },

  reorderSections: (pageId, startIndex, endIndex) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings }, true);
    set((state) => {
      const pages = state.pages.map(page => {
        if (page.id !== pageId) return page;
        const sections = Array.from(page.sections);
        const [removed] = sections.splice(startIndex, 1);
        sections.splice(endIndex, 0, removed);
        return { ...page, sections };
      });
      return { pages, hasUnsavedChanges: true };
    });
  },

  toggleSectionVisibility: (pageId, sectionId) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings }, true);
    set((state) => {
      const pages = state.pages.map(page => {
        if (page.id !== pageId) return page;
        return {
          ...page,
          sections: page.sections.map(sec =>
            sec.id === sectionId ? { ...sec, isHidden: !sec.isHidden } : sec
          )
        };
      });
      return { pages, hasUnsavedChanges: true };
    });
  },

  addSection: (pageId, sectionType, insertIndex) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings }, true);
    const newId = `sec-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    set((state) => {
      const pages = state.pages.map(page => {
        if (page.id !== pageId) return page;
        const newSection = createSection(newId, sectionType);
        const sections = [...page.sections];

        if (insertIndex !== undefined && insertIndex !== null) {
          const clampedIndex = Math.max(0, Math.min(insertIndex, sections.length));
          sections.splice(clampedIndex, 0, newSection);
        } else {
          const firstFooterIndex = sections.findIndex(s => isFooterComponent(s));
          if (firstFooterIndex !== -1) {
            sections.splice(firstFooterIndex, 0, newSection);
          } else {
            sections.push(newSection);
          }
        }

        return { ...page, sections };
      });
      return { pages, hasUnsavedChanges: true };
    });
    return newId;
  },

  removeSection: (pageId, sectionId) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings }, true);
    // Clean up content states for the deleted section
    useContentStateStore.getState().deleteSectionStates(sectionId);

    set((state) => {
      const pages = state.pages.map(page => {
        if (page.id !== pageId) return page;
        return {
          ...page,
          sections: page.sections.filter(sec => sec.id !== sectionId)
        };
      });
      return { pages, hasUnsavedChanges: true };
    });
  },

  duplicateSection: (pageId, sectionId) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings }, true);
    set((state) => {
      const pages = state.pages.map(page => {
        if (page.id !== pageId) return page;
        const sectionIndex = page.sections.findIndex(sec => sec.id === sectionId);
        if (sectionIndex === -1) return page;
        const original = page.sections[sectionIndex];
        const duplicate: SectionData = {
          ...original,
          id: `sec-${Date.now()}`,
          name: `${original.name} (Copy)`,
          props: JSON.parse(JSON.stringify(original.props)),
        };
        const sections = [...page.sections];
        sections.splice(sectionIndex + 1, 0, duplicate);
        return { ...page, sections };
      });
      return { pages, hasUnsavedChanges: true };
    });
  },

  updatePageProps: (pageId, newProps) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings });
    set((state) => {
      const pages = state.pages.map(page =>
        page.id === pageId ? { ...page, ...newProps } : page
      );
      return { pages, hasUnsavedChanges: true };
    });
  },

  addPage: (name, path, options) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings }, true);
    const id = `page-${Date.now()}`;
    const ts = Date.now();
    const template = options?.template || 'blank';
    const bodySections: SectionData[] = [];

    if (template === 'about') {
      bodySections.push(
        createSection(`sec-${ts}-1`, 'PageHeader', { name: 'Page Header', props: { title: name, subtitle: 'Our story, mission, and craft.' } }),
        createSection(`sec-${ts}-2`, 'ImageWithText', { name: 'Our Story' }),
        createSection(`sec-${ts}-3`, 'Testimonials', { name: 'Customer Love' })
      );
    } else if (template === 'promo') {
      bodySections.push(
        createSection(`sec-${ts}-1`, 'HeroBanner', { name: 'Promo Hero' }),
        createSection(`sec-${ts}-2`, 'FeaturedCollection', { name: 'Featured Picks' }),
        createSection(`sec-${ts}-3`, 'Newsletter', { name: 'Newsletter Signup' })
      );
    } else if (template === 'lookbook') {
      bodySections.push(
        createSection(`sec-${ts}-1`, 'PageHeader', { name: 'Lookbook Header', props: { title: name, subtitle: 'Seasonal editorial & curated looks.' } }),
        createSection(`sec-${ts}-2`, 'Gallery', { name: 'Editorial Gallery' }),
        createSection(`sec-${ts}-3`, 'FeaturedCollection', { name: 'Shop the Look' })
      );
    } else if (template === 'faq') {
      bodySections.push(
        createSection(`sec-${ts}-1`, 'PageHeader', { name: 'Support Header', props: { title: name, subtitle: 'Answers to common questions.' } }),
        createSection(`sec-${ts}-2`, 'FAQ', { name: 'Frequently Asked Questions' }),
        createSection(`sec-${ts}-3`, 'ContactForm', { name: 'Still Need Help?' })
      );
    } else {
      bodySections.push(
        createSection(`sec-${ts}-1`, 'RichText', { name: 'Rich Text', props: { heading: name, body: 'Start customizing this page by adding sections or editing blocks.' } })
      );
    }

    const cleanPath = path.startsWith('/') ? path : `/${path}`;
    const newPage: PageData = {
      id,
      name,
      path: cleanPath,
      type: 'custom',
      isCustom: true,
      sections: bodySections,
      category: 'storefront',
      status: 'draft',
      seoTitle: options?.seoTitle || `${name} - Shoum`,
      seoDescription: '',
      pageProps: { layout: 'standard', pageWidth: 'standard', showHeader: true, showFooter: true },
      visibility: { desktop: true, tablet: true, mobile: true }
    };
    set((state) => ({ pages: [...state.pages, newPage], hasUnsavedChanges: true }));
    return id;
  },

  removePage: (pageId) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings }, true);
    set((state) => ({
      pages: state.pages.filter(page => page.id !== pageId),
      hasUnsavedChanges: true,
    }));
  },

  updateTheme: (newTheme, forceHistory = false) => {
    useThemeHistoryStore.getState().pushState(get().theme, forceHistory);
    set((state) => {
      const prevTheme = state.theme;
      const merged = { ...prevTheme, ...newTheme };
      const prevPrimary = prevTheme.palette?.brand?.primary || prevTheme.colors?.primary || '#000000';
      const prevSecondary = prevTheme.palette?.brand?.secondary || prevTheme.colors?.secondary || '#262626';
      const prevAccent = prevTheme.palette?.brand?.accent || prevTheme.colors?.accent || '#52525b';
      const prevInverse = prevTheme.palette?.text?.inverse || '#ffffff';
      const prevSurface = prevTheme.palette?.background?.surface || '#f4f4f5';
      const prevBorder = prevTheme.palette?.border?.border || prevTheme.colors?.border || '#e4e4e7';

      // Synchronize legacy colors object and palette bidirectionally
      if (newTheme.colors && !newTheme.palette) {
        merged.colors = { ...newTheme.colors };
        if (newTheme.colors.primary && merged.palette) {
          merged.palette = {
            ...merged.palette,
            brand: {
              ...merged.palette.brand,
              primary: newTheme.colors.primary,
              secondary: newTheme.colors.secondary || merged.palette.brand.secondary,
              accent: newTheme.colors.accent || merged.palette.brand.accent,
            },
            background: {
              ...merged.palette.background,
              background: newTheme.colors.background || merged.palette.background.background,
            },
            text: {
              ...merged.palette.text,
              body: newTheme.colors.text || merged.palette.text.body,
            },
            border: {
              ...merged.palette.border,
              border: newTheme.colors.border || merged.palette.border.border,
            },
          };
        }
      } else if (newTheme.palette) {
        merged.colors = {
          ...merged.colors,
          primary: newTheme.palette.brand?.primary || merged.colors.primary,
          secondary: newTheme.palette.brand?.secondary || merged.colors.secondary,
          background: newTheme.palette.background?.background || merged.colors.background,
          text: newTheme.palette.text?.body || merged.colors.text,
          accent: newTheme.palette.brand?.accent || merged.colors.accent,
          border: newTheme.palette.border?.border || merged.colors.border,
        };
      }

      // Keep Theme Buttons & Loader synchronized with Global Brand/Palette tokens
      const nextPrimary = merged.palette?.brand?.primary || prevPrimary;
      const nextSecondary = merged.palette?.brand?.secondary || prevSecondary;
      const nextAccent = merged.palette?.brand?.accent || prevAccent;
      const nextInverse = merged.palette?.text?.inverse || prevInverse;
      const nextSurface = merged.palette?.background?.surface || prevSurface;
      const nextBorder = merged.palette?.border?.border || prevBorder;

      if (!newTheme.buttons && merged.buttons) {
        const nextButtons = {
          ...merged.buttons,
          primary: { ...merged.buttons.primary },
          secondary: { ...merged.buttons.secondary },
          ghost: merged.buttons.ghost ? { ...merged.buttons.ghost } : undefined,
          states: { ...merged.buttons.states },
        };

        if (nextPrimary !== prevPrimary) {
          if (!nextButtons.primary.bg || nextButtons.primary.bg === 'inherit' || nextButtons.primary.bg === prevPrimary) {
            nextButtons.primary.bg = nextPrimary;
            if (!nextButtons.primary.border || nextButtons.primary.border === `1px solid ${prevPrimary}`) {
              nextButtons.primary.border = `1px solid ${nextPrimary}`;
            }
          }
          if (!nextButtons.primary.hoverBg || nextButtons.primary.hoverBg === prevPrimary) {
            nextButtons.primary.hoverBg = nextPrimary;
          }
          if (nextButtons.secondary.text === prevPrimary || nextButtons.secondary.text === 'inherit') {
            nextButtons.secondary.text = nextPrimary;
          }
          if (nextButtons.secondary.hoverBorder === prevPrimary) {
            nextButtons.secondary.hoverBorder = nextPrimary;
          }
          if (nextButtons.ghost && (nextButtons.ghost.text === prevPrimary || nextButtons.ghost.text === 'inherit')) {
            nextButtons.ghost.text = nextPrimary;
          }
          if (nextButtons.states.focusRingColor === prevPrimary) {
            nextButtons.states.focusRingColor = nextPrimary;
          }
          if (merged.palette?.brand?.link === prevPrimary) {
            merged.palette = {
              ...merged.palette,
              brand: { ...merged.palette.brand, link: nextPrimary },
            };
          }
        }

        if (nextSecondary !== prevSecondary) {
          if (nextButtons.primary.hoverBg === prevSecondary) {
            nextButtons.primary.hoverBg = nextSecondary;
          }
          if (nextButtons.primary.hoverBorder === prevSecondary) {
            nextButtons.primary.hoverBorder = nextSecondary;
          }
        }

        if (nextAccent !== prevAccent && nextButtons.states.focusRingColor === prevAccent) {
          nextButtons.states.focusRingColor = nextAccent;
        }

        if (nextInverse !== prevInverse) {
          if (nextButtons.primary.text === prevInverse || nextButtons.primary.text === 'inherit') {
            nextButtons.primary.text = nextInverse;
          }
          if (nextButtons.primary.hoverText === prevInverse) {
            nextButtons.primary.hoverText = nextInverse;
          }
        }

        if (nextSurface !== prevSurface) {
          if (nextButtons.secondary.hoverBg === prevSurface) {
            nextButtons.secondary.hoverBg = nextSurface;
          }
          if (nextButtons.ghost && nextButtons.ghost.hoverBg === prevSurface) {
            nextButtons.ghost.hoverBg = nextSurface;
          }
        }

        if (nextBorder !== prevBorder && nextButtons.secondary.border === `1px solid ${prevBorder}`) {
          nextButtons.secondary.border = `1px solid ${nextBorder}`;
        }

        merged.buttons = nextButtons;
      }

      if (!newTheme.loader && merged.loader && nextPrimary !== prevPrimary && merged.loader.color === prevPrimary) {
        merged.loader = { ...merged.loader, color: nextPrimary };
      }

      return { theme: merged, hasUnsavedChanges: true };
    });
  },

  applyThemeKit: (kitName) => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    const kit = resolveThemeKitPreset(kitName);
    const clonedKit: ThemeData = JSON.parse(JSON.stringify(kit));
    set((state) => {
      const nextLoader = clonedKit.loader || state.theme.loader;
      return {
        theme: {
          ...clonedKit,
          customColors: state.theme.customColors || [],
          uploadedFonts: state.theme.uploadedFonts || [],
          // Preserve merchant's custom CSS when switching Theme Kits
          customCss: state.theme.customCss || '',
        },
        settings: nextLoader ? {
          ...state.settings,
          loaderStyle: nextLoader.style,
          loaderSize: nextLoader.size,
          loaderColor: nextLoader.color,
          loaderBg: nextLoader.bgMode,
          loaderCustomBg: nextLoader.customBg,
          loaderShowLogo: nextLoader.showLogo,
          loaderShowText: nextLoader.showText,
          loaderLoadingText: nextLoader.loadingText,
          loaderSpeed: nextLoader.speed,
        } : state.settings,
        hasUnsavedChanges: true,
      };
    });
  },

  applyStoreTemplate: (templateId, options = { includeSections: true }) => {
    const template = resolveStoreTemplate(templateId);
    const nextTheme = buildThemeForTemplate(template);
    useThemeHistoryStore.getState().pushState(get().theme, true);
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings }, true);

    set((state) => {
      const nextLoader = nextTheme.loader || state.theme.loader;
      const includeSections = options?.includeSections !== false;
      const sf = template.storefront;

      const nextPages = includeSections
        ? state.pages.map((page) => {
            if (page.id !== 'landing-page') return page;
            return {
              ...page,
              sections: page.sections.map((sec) => {
                if (sec.type === 'AnnouncementBar') {
                  return {
                    ...sec,
                    props: {
                      ...sec.props,
                      text: sf.announcementText,
                      announcementBar: {
                        ...(sec.props?.announcementBar || {}),
                        content: {
                          ...(sec.props?.announcementBar?.content || {}),
                          primaryText: sf.announcementText,
                        },
                      },
                    },
                  };
                }
                if (sec.type === 'HeroBanner') {
                  return {
                    ...sec,
                    props: {
                      ...sec.props,
                      heading: sf.hero.heading,
                      title: sf.hero.heading,
                      subheading: sf.hero.subheading,
                      description: sf.hero.subheading,
                      primaryBtnText: sf.hero.primaryBtnText,
                      buttonText: sf.hero.primaryBtnText,
                      secondaryBtnText: sf.hero.secondaryBtnText,
                      ...(sf.hero.imageUrl ? { image: sf.hero.imageUrl, bgImage: sf.hero.imageUrl } : {}),
                    },
                  };
                }
                if (sec.type === 'FeaturedCollection' && sf.featuredTitle) {
                  return {
                    ...sec,
                    props: {
                      ...sec.props,
                      heading: sf.featuredTitle,
                      title: sf.featuredTitle,
                    },
                  };
                }
                if (sec.type === 'CategoryList' && sf.categoriesTitle) {
                  return {
                    ...sec,
                    props: {
                      ...sec.props,
                      heading: sf.categoriesTitle,
                      title: sf.categoriesTitle,
                    },
                  };
                }
                if (sec.type === 'PromoBanner' && sf.promoHeading) {
                  return {
                    ...sec,
                    props: {
                      ...sec.props,
                      heading: sf.promoHeading,
                      title: sf.promoHeading,
                      subheading: sf.promoSubheading || sec.props?.subheading,
                      description: sf.promoSubheading || sec.props?.description,
                    },
                  };
                }
                return sec;
              }),
            };
          })
        : state.pages;

      return {
        activeTemplateId: template.id,
        theme: {
          ...nextTheme,
          customColors: state.theme.customColors || [],
          uploadedFonts: state.theme.uploadedFonts || [],
          customCss: '',
        },
        pages: nextPages,
        settings: nextLoader ? {
          ...state.settings,
          loaderStyle: nextLoader.style,
          loaderSize: nextLoader.size,
          loaderColor: nextLoader.color,
          loaderBg: nextLoader.bgMode,
          loaderCustomBg: nextLoader.customBg,
          loaderShowLogo: nextLoader.showLogo,
          loaderShowText: nextLoader.showText,
          loaderLoadingText: nextLoader.loadingText,
          loaderSpeed: nextLoader.speed,
        } : state.settings,
        hasUnsavedChanges: true,
      };
    });
  },

  addCustomColor: (name, value) => {
    const item: CustomThemeColor = {
      id: `cc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: name.trim() || 'Custom Color',
      value: value || '#000000',
    };
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set((state) => ({
      theme: {
        ...state.theme,
        customColors: [...(state.theme.customColors || []), item],
      },
      hasUnsavedChanges: true,
    }));
    return item;
  },

  updateCustomColor: (id, updates) => {
    useThemeHistoryStore.getState().pushState(get().theme, false);
    set((state) => ({
      theme: {
        ...state.theme,
        customColors: (state.theme.customColors || []).map((c) =>
          c.id === id ? { ...c, ...updates } : c
        ),
      },
      hasUnsavedChanges: true,
    }));
  },

  removeCustomColor: (id) => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set((state) => ({
      theme: {
        ...state.theme,
        customColors: (state.theme.customColors || []).filter((c) => c.id !== id),
      },
      hasUnsavedChanges: true,
    }));
  },

  addUploadedFont: (font) => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set((state) => ({
      theme: {
        ...state.theme,
        uploadedFonts: [...(state.theme.uploadedFonts || []), font],
      },
      hasUnsavedChanges: true,
    }));
  },

  removeUploadedFont: (id) => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set((state) => ({
      theme: {
        ...state.theme,
        uploadedFonts: (state.theme.uploadedFonts || []).filter((f) => f.id !== id),
      },
      hasUnsavedChanges: true,
    }));
  },

  resetTheme: () => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set(() => ({
      theme: getDefaultTheme(),
      hasUnsavedChanges: true,
    }));
  },

  resetAllThemeSettings: () => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set((state) => {
      const preset = resolveThemeKitPreset(state.theme.presetName);
      return {
        theme: {
          presetName: preset.presetName,
          category: preset.category,
          description: preset.description,
          isCustomKit: preset.isCustomKit,
          palette: JSON.parse(JSON.stringify(preset.palette)),
          customColors: [],
          typography: JSON.parse(JSON.stringify(preset.typography)),
          uploadedFonts: [],
          buttons: JSON.parse(JSON.stringify(preset.buttons)),
          effects: JSON.parse(JSON.stringify(preset.effects)),
          loader: preset.loader ? JSON.parse(JSON.stringify(preset.loader)) : undefined,
          colors: { ...preset.colors },
          ui: { ...preset.ui },
          layout: { ...preset.layout },
          animation: { ...preset.animation },
          customCss: '',
        },
        hasUnsavedChanges: true,
      };
    });
  },

  resetColorPalette: () => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set((state) => {
      const preset = resolveThemeKitPreset(state.theme.presetName);
      return {
        theme: {
          ...state.theme,
          colors: { ...preset.colors },
          palette: JSON.parse(JSON.stringify(preset.palette)),
          customColors: [],
        },
        hasUnsavedChanges: true,
      };
    });
  },

  resetTypography: () => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set((state) => {
      const preset = resolveThemeKitPreset(state.theme.presetName);
      return {
        theme: {
          ...state.theme,
          typography: JSON.parse(JSON.stringify(preset.typography)),
          uploadedFonts: [],
        },
        hasUnsavedChanges: true,
      };
    });
  },

  resetButtons: () => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set((state) => {
      const preset = resolveThemeKitPreset(state.theme.presetName);
      return {
        theme: {
          ...state.theme,
          buttons: JSON.parse(JSON.stringify(preset.buttons)),
        },
        hasUnsavedChanges: true,
      };
    });
  },

  resetEffects: () => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set((state) => {
      const preset = resolveThemeKitPreset(state.theme.presetName);
      return {
        theme: {
          ...state.theme,
          effects: JSON.parse(JSON.stringify(preset.effects)),
          ui: { ...preset.ui },
        },
        hasUnsavedChanges: true,
      };
    });
  },

  resetCustomCss: () => {
    useThemeHistoryStore.getState().pushState(get().theme, true);
    set((state) => ({
      theme: {
        ...state.theme,
        customCss: '',
      },
      hasUnsavedChanges: true,
    }));
  },

  undoTheme: () => {
    const previousTheme = useThemeHistoryStore.getState().undo(get().theme);
    if (previousTheme) {
      set({ theme: previousTheme, hasUnsavedChanges: true });
    }
  },

  redoTheme: () => {
    const nextTheme = useThemeHistoryStore.getState().redo(get().theme);
    if (nextTheme) {
      set({ theme: nextTheme, hasUnsavedChanges: true });
    }
  },

  undoSite: () => {
    const prev = useSiteHistoryStore.getState().undo({ pages: get().pages, settings: get().settings });
    if (prev) {
      set({ pages: prev.pages, settings: prev.settings, hasUnsavedChanges: true });
    }
  },

  redoSite: () => {
    const next = useSiteHistoryStore.getState().redo({ pages: get().pages, settings: get().settings });
    if (next) {
      set({ pages: next.pages, settings: next.settings, hasUnsavedChanges: true });
    }
  },

  updateSettings: (newSettings) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings });
    set((state) => ({
      settings: { ...state.settings, ...newSettings },
      hasUnsavedChanges: true,
    }));
  },

  // --- Pages Editor Methods ---
  
  updatePageSettings: (pageId, settings) => {
    useSiteHistoryStore.getState().pushState({ pages: get().pages, settings: get().settings });
    set((state) => {
      const pages = state.pages.map(page =>
        page.id === pageId ? { ...page, pageProps: { ...page.pageProps, ...settings } } : page
      );
      return { pages, hasUnsavedChanges: true };
    });
  },
  
  resetPageToDefault: (pageId) => set((state) => {
    const pages = state.pages.map(page => {
      if (page.id !== pageId) return page;
      const config = getAllPageConfigs().find(c => c.type === page.type);
      if (!config) return page;
      
      return {
        ...page,
        sections: generateDefaultSections(pageId, config.type),
        pageProps: { ...config.defaultProps }
      };
    });
    return { pages, hasUnsavedChanges: true };
  }),
  
  publishPage: (pageId) => set((state) => {
    const now = new Date().toISOString();
    const landingPage = state.pages.find(page => page.id === 'landing-page') || state.pages[0];

    if (pageId === 'header-global') {
      const headerSections = (landingPage?.sections || []).filter(isHeaderComponent);
      const snapshot: PageSnapshot = {
        sections: JSON.parse(JSON.stringify(headerSections)),
        pageProps: {},
        publishedAt: now,
      };
      return {
        hasUnsavedChanges: false,
        lastPublishedSnapshots: {
          ...state.lastPublishedSnapshots,
          'header-global': snapshot,
        },
      };
    }

    if (pageId === 'footer-global') {
      const footerSections = (landingPage?.sections || []).filter(isFooterComponent);
      const snapshot: PageSnapshot = {
        sections: JSON.parse(JSON.stringify(footerSections)),
        pageProps: {},
        publishedAt: now,
      };
      return {
        hasUnsavedChanges: false,
        lastPublishedSnapshots: {
          ...state.lastPublishedSnapshots,
          'footer-global': snapshot,
        },
      };
    }

    if (pageId === 'landing-page') {
      const bodySections = (landingPage?.sections || []).filter(isHomepageBodySection);
      const snapshot: PageSnapshot = {
        sections: JSON.parse(JSON.stringify(bodySections)),
        pageProps: JSON.parse(JSON.stringify(landingPage?.pageProps || {})),
        publishedAt: now,
      };
      const pages = state.pages.map(page =>
        page.id === 'landing-page'
          ? { ...page, status: 'published' as const, lastPublishedSnapshot: snapshot }
          : page
      );
      return {
        pages,
        hasUnsavedChanges: false,
        lastPublishedSnapshots: {
          ...state.lastPublishedSnapshots,
          'landing-page': snapshot,
        },
      };
    }

    const targetPage = state.pages.find(page => page.id === pageId);
    if (!targetPage) return state;

    const snapshot: PageSnapshot = {
      sections: JSON.parse(JSON.stringify(targetPage.sections)),
      pageProps: JSON.parse(JSON.stringify(targetPage.pageProps || {})),
      publishedAt: now,
    };

    const pages = state.pages.map(page => 
      page.id === pageId 
        ? { ...page, status: 'published' as const, lastPublishedSnapshot: snapshot } 
        : page
    );

    const updatedSnapshots = {
      ...state.lastPublishedSnapshots,
      [pageId]: snapshot,
    };

    return { 
      pages, 
      hasUnsavedChanges: false, 
      lastPublishedSnapshots: updatedSnapshots 
    };
  }),
  
  unpublishPage: (pageId) => set((state) => {
    if (pageId === 'header-global' || pageId === 'footer-global') {
      const updatedSnapshots = { ...state.lastPublishedSnapshots };
      delete updatedSnapshots[pageId];
      return { lastPublishedSnapshots: updatedSnapshots };
    }

    const pages = state.pages.map(page => 
      page.id === pageId 
        ? { ...page, status: 'draft' as const, lastPublishedSnapshot: undefined } 
        : page
    );
    const updatedSnapshots = { ...state.lastPublishedSnapshots };
    delete updatedSnapshots[pageId];
    return { pages, lastPublishedSnapshots: updatedSnapshots };
  })
    }),
    {
      name: `billionbiz-storage-v${PLATFORM_VERSION.replace(/\./g, '_')}`,
      // Published snapshots used to be persisted three times: on the page,
      // in lastPublishedSnapshots, and (for headers) inside section props.
      // That rapidly exhausts localStorage and blocks every save/publish.
      partialize: (state) => {
        const stripEditorPayload = (section: SectionData): SectionData => {
          const { _headerEditor, _headerRows, _headerSettings, ...props } = section.props || {};
          return { ...section, props };
        };
        const compactSnapshot = (snapshot: PageSnapshot): PageSnapshot => ({
          ...snapshot,
          sections: (snapshot.sections || []).map(stripEditorPayload),
        });
        const { headerEditor: _headerEditor, ...settings } = state.settings || {};
        return {
          pages: state.pages.map((page) => {
            const { lastPublishedSnapshot: _lastPublishedSnapshot, ...pageWithoutSnapshot } = page;
            return {
              ...pageWithoutSnapshot,
              sections: page.sections.map(stripEditorPayload),
            };
          }),
          theme: state.theme,
          settings,
          hasUnsavedChanges: state.hasUnsavedChanges,
          lastPublishedSnapshots: Object.fromEntries(
            Object.entries(state.lastPublishedSnapshots || {}).map(([id, snapshot]) => [id, compactSnapshot(snapshot)])
          ),
        } as unknown as SiteState;
      },
      merge: (persistedState: any, currentState: any) => {
        const defaultTheme = getDefaultTheme();
        const storedTheme = persistedState?.theme || {};
        const storedSnapshots: Record<string, PageSnapshot> = persistedState?.lastPublishedSnapshots || {};

        // Migrate and isolate global header and global footer snapshots from landing-page if needed
        if (storedSnapshots['landing-page'] && storedSnapshots['landing-page'].sections) {
          if (!storedSnapshots['header-global']) {
            const headerSecs = storedSnapshots['landing-page'].sections.filter(isHeaderComponent);
            if (headerSecs.length > 0) {
              storedSnapshots['header-global'] = {
                sections: headerSecs,
                pageProps: {},
                publishedAt: storedSnapshots['landing-page'].publishedAt,
              };
            }
          }
          if (!storedSnapshots['footer-global']) {
            const footerSecs = storedSnapshots['landing-page'].sections.filter(isFooterComponent);
            if (footerSecs.length > 0) {
              storedSnapshots['footer-global'] = {
                sections: footerSecs,
                pageProps: {},
                publishedAt: storedSnapshots['landing-page'].publishedAt,
              };
            }
          }
          storedSnapshots['landing-page'] = {
            ...storedSnapshots['landing-page'],
            sections: storedSnapshots['landing-page'].sections.filter(isHomepageBodySection),
          };
        }
        
        const seenStoredIds = new Set<string>();
        const storedPages = Array.isArray(persistedState?.pages)
          ? persistedState.pages
            .filter((p: any) => {
              if (!p || !p.id || seenStoredIds.has(p.id)) return false;
              // Remove legacy auto-seeded 'custom-page' default entry unless user-created
              if (p.id === 'custom-page' && p.isCustom !== true) return false;
              seenStoredIds.add(p.id);
              return true;
            })
            .map((p: any) => {
              const snapshot = p.lastPublishedSnapshot || storedSnapshots[p.id];
              const hasValidSnapshot = Boolean(
                snapshot &&
                snapshot.publishedAt &&
                Array.isArray(snapshot.sections)
              );
              let sections = Array.isArray(p.sections) ? [...p.sections] : [];
              if (p.id === 'landing-page') {
                // Remove legacy uncustomized utility-bar above header if present
                sections = sections.filter((s: any) => !(s && s.id === 'utility-bar' && (!s.props || Object.keys(s.props).length <= 2)));
                
                // Ensure Header is present
                if (!sections.some((s: any) => s && s.type === 'Header')) {
                  sections.unshift(createSection('header-main', 'Header'));
                }
                // Ensure AnnouncementBar is present
                if (!sections.some((s: any) => s && s.type === 'AnnouncementBar')) {
                  sections.unshift(createSection('announcement-bar', 'AnnouncementBar'));
                }
                // Ensure Footer components exist
                if (!sections.some((s: any) => s && s.type === 'Footer')) {
                  sections.push(createSection('footer-main', 'Footer'));
                }
                if (!sections.some((s: any) => s && s.type === 'FooterMenu')) {
                  const footerIdx = sections.findIndex((s: any) => s && s.type === 'Footer');
                  sections.splice(footerIdx !== -1 ? footerIdx : sections.length, 0, createSection('footer-menu', 'FooterMenu'));
                }
                if (!sections.some((s: any) => s && s.type === 'FooterText')) {
                  const footerIdx = sections.findIndex((s: any) => s && s.type === 'Footer');
                  sections.splice(footerIdx !== -1 ? footerIdx : sections.length, 0, createSection('footer-text', 'FooterText'));
                }
                // Clean up any legacy newsletter IDs that had 'newsletter-footer'
                sections = sections.map((s: any) => {
                  if (s && s.type === 'Newsletter' && s.id === 'newsletter-footer') {
                    return { ...s, id: 'newsletter-landing' };
                  }
                  return s;
                });
                // Ensure landing page has a Newsletter section in body
                if (!sections.some((s: any) => s && s.type === 'Newsletter')) {
                  const footerIdx = sections.findIndex((s: any) => s && isFooterComponent(s));
                  sections.splice(footerIdx !== -1 ? footerIdx : sections.length, 0, createSection('newsletter-landing', 'Newsletter'));
                }
                // Ensure at least one body section exists
                const bodySecs = sections.filter((s: any) => 
                  s && !isHeaderComponent(s) && !isFooterComponent(s)
                );
                if (bodySecs.length === 0) {
                  const headerIdx = sections.findIndex((s: any) => s && s.type === 'Header');
                  sections.splice(headerIdx !== -1 ? headerIdx + 1 : 1, 0, createSection('hero-main', 'HeroBanner'));
                }
              }
              const nameMap: Record<string, string> = {
                'product-details-page': 'Product Detail',
                'shop-page': 'Product Listing',
                'order-history-page': 'Order Listing',
                'order-details-page': 'Order Detail',
                'register-page': 'Sign Up',
                'account-page': 'Profile',
                'privacy-policy-page': 'Privacy Policy',
                'privacy-page': 'Privacy Policy',
                'terms-conditions-page': 'Terms & Conditions',
                'terms-page': 'Terms & Conditions',
                'return-policy-page': 'Refund Policy',
                'returns-refunds-page': 'Refund Policy',
                'shipping-policy-page': 'Shipping Policy',
              };
              return {
                ...p,
                name: nameMap[p.id] || p.name,
                isCustom: Boolean(p.isCustom || p.id.startsWith('custom-page-')),
                sections,
                status: hasValidSnapshot && p.status === 'published' ? 'published' : 'draft',
                lastPublishedSnapshot: hasValidSnapshot ? snapshot : undefined,
              };
            })
          : currentState.pages;

        // Ensure missing default pages (e.g. email-verification-page) are included
        const existingIds = new Set(storedPages.map((p: any) => p.id));
        for (const defaultPage of currentState.pages) {
          if (!existingIds.has(defaultPage.id)) {
            storedPages.push(defaultPage);
          }
        }

        const storedSettings = {
          ...currentState.settings,
          ...persistedState?.settings,
          storeName: (!persistedState?.settings?.storeName || persistedState?.settings?.storeName === 'BillionBiz') ? 'Shoum' : persistedState.settings.storeName,
          siteName: (!persistedState?.settings?.siteName || persistedState?.settings?.siteName === 'BillionBiz') ? 'Shoum' : persistedState.settings.siteName,
        };

        return {
          ...currentState,
          ...persistedState,
          settings: storedSettings,
          pages: storedPages,
          lastPublishedSnapshots: storedSnapshots,
          theme: {
            ...defaultTheme,
            ...storedTheme,
            palette: storedTheme.palette ? {
              ...defaultTheme.palette,
              ...storedTheme.palette,
              background: {
                ...defaultTheme.palette.background,
                ...storedTheme.palette.background,
                footerBg: storedTheme.palette.background?.footerBg || defaultTheme.palette.background.footerBg,
              },
              text: {
                ...defaultTheme.palette.text,
                ...storedTheme.palette.text,
                footerText: storedTheme.palette.text?.footerText || defaultTheme.palette.text.footerText,
              },
            } : defaultTheme.palette,
            typography: storedTheme.typography ? { ...defaultTheme.typography, ...storedTheme.typography } : defaultTheme.typography,
            buttons: storedTheme.buttons ? { ...defaultTheme.buttons, ...storedTheme.buttons } : defaultTheme.buttons,
            effects: storedTheme.effects ? { ...defaultTheme.effects, ...storedTheme.effects } : defaultTheme.effects,
          }
        };
      }
    }
  )
);

/**
 * Completely resets siteStore, editorContextStore, and purges all platform browser
 * localStorage data so the platform is returned to a 100% factory-new state.
 */
export const resetEntirePlatformStore = () => {
  // 1. Reset site store state & clear persisted storage
  useSiteStore.getState().resetSiteStore();

  // 2. Reset editor context store state & clear persisted storage if loaded
  try {
    const editorStore = (window as any)?.__editorContextStore;
    if (editorStore?.getState?.()?.resetEditorContextStore) {
      editorStore.getState().resetEditorContextStore();
    }
  } catch (err) {
    console.warn('[BillionBiz Platform] Failed to reset editorContextStore:', err);
  }

  // 2b. Reset PDP builder store state if loaded
  try {
    const pdpStore = (window as any)?.__pdpStore;
    if (pdpStore?.getState?.()?.resetToDefaults) {
      pdpStore.getState().resetToDefaults();
    }
  } catch (err) {
    console.warn('[BillionBiz Platform] Failed to reset pdpStore:', err);
  }

  // 3. Purge all platform localStorage keys
  if (typeof window !== 'undefined' && window.localStorage) {
    const keysToRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (
        key &&
        (key.startsWith('billionbiz-') ||
          key.startsWith('billionbiz_') ||
          key.includes('siteStore') ||
          key.includes('editorContext'))
      ) {
        if (key !== PLATFORM_VERSION_STORAGE_KEY) {
          keysToRemove.push(key);
        }
      }
    }
    keysToRemove.forEach((k) => localStorage.removeItem(k));
    localStorage.setItem(PLATFORM_VERSION_STORAGE_KEY, PLATFORM_VERSION);

    // Notify all active component listeners of the reset
    window.dispatchEvent(
      new CustomEvent(PLATFORM_RESET_EVENT, { detail: { version: PLATFORM_VERSION } })
    );
  }
};

if (typeof window !== 'undefined') {
  (window as any).__siteStore = useSiteStore;
  (window as any).__resetEntirePlatformStore = resetEntirePlatformStore;
  if (sessionStorage.getItem('billionbiz_version_just_upgraded') === 'true') {
    useSiteStore.getState().resetSiteStore();
  }
}
