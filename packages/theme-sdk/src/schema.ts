import { z } from 'zod';
import {
  AnnouncementItemSchema,
  AnnouncementModeSchema,
  FooterTrustItemSchema,
  GlobalChromeConfigSchema,
  HeaderLayoutPresetSchema,
  HeaderSearchModeSchema,
  HeaderStickyModeSchema,
  PaymentBadgeIdSchema,
  SecondaryNavConfigSchema,
  UtilityBarConfigSchema,
} from './global-chrome-engines.js';

export const ThemeTokensSchema = z.object({
  colors: z.object({
    background: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    surface: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    text: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    mutedText: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    primary: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    primaryForeground: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    accent: z.string().regex(/^#[0-9a-fA-F]{6}$/),
    border: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  }),
  typography: z.object({
    headingFont: z.string().min(1),
    bodyFont: z.string().min(1),
    baseSizePx: z.number().int().min(14).max(20).default(16),
  }),
  layout: z.object({
    containerMaxWidthPx: z.number().int().min(1024).max(1600).default(1280),
    borderRadiusPx: z.number().int().min(0).max(24).default(10),
    buttonStyle: z.enum(['solid', 'outline', 'pill']).default('solid'),
  }),
});

export const NavLinkSchema = z.object({
  id: z.string(),
  label: z.string().min(1).max(60),
  href: z.string().min(1),
});

export const HeaderConfigSchema = z.object({
  logoText: z.string().min(1).max(80),
  logoUrl: z.string().url().optional().or(z.literal('')),
  sticky: z.boolean().default(true),
  stickyMode: HeaderStickyModeSchema.optional(),
  layoutPreset: HeaderLayoutPresetSchema.optional(),
  searchMode: HeaderSearchModeSchema.optional(),
  showSearch: z.boolean().default(true),
  showAccount: z.boolean().optional(),
  showWishlist: z.boolean().optional(),
  ctaLabel: z.string().max(32).optional(),
  ctaHref: z.string().max(160).optional(),
  showAnnouncement: z.boolean().default(true),
  announcementMode: AnnouncementModeSchema.optional(),
  announcementText: z.string().max(160).default('Free shipping on orders above ₹999'),
  announcementHref: z.string().default('/collections/new-arrivals'),
  announcementCtaLabel: z.string().max(28).optional(),
  announcementEndsAt: z.string().optional(),
  announcementDismissible: z.boolean().optional(),
  announcementBg: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  announcementColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  announcementItems: z.array(AnnouncementItemSchema).max(6).optional(),
  utilityBar: UtilityBarConfigSchema.optional(),
  secondaryNav: SecondaryNavConfigSchema.optional(),
  links: z.array(NavLinkSchema).max(8),
});

export const FooterConfigSchema = z.object({
  tagline: z.string().max(200),
  copyrightText: z.string().max(140),
  columns: z
    .array(
      z.object({
        id: z.string(),
        title: z.string().min(1).max(50),
        links: z.array(NavLinkSchema).max(8),
      }),
    )
    .max(4),
  showNewsletter: z.boolean().default(true),
  showTrustStrip: z.boolean().optional(),
  trustItems: z.array(FooterTrustItemSchema).max(4).optional(),
  collapseColumnsOnMobile: z.boolean().optional(),
  paymentBadges: z.array(PaymentBadgeIdSchema).max(8).optional(),
  seoSummary: z.string().max(800).optional(),
  contactPhone: z.string().max(32).optional(),
  contactAddress: z.string().max(200).optional(),
  showPoweredBy: z.boolean().optional(),
});

// Strongly typed Section Union — drives BOTH Storefront rendering AND Admin Inspector UI
export const SectionSchema = z.discriminatedUnion('type', [
  z.object({
    id: z.string(),
    type: z.literal('hero_banner'),
    visible: z.boolean().default(true),
    props: z.object({
      eyebrow: z.string().max(80).default(''),
      headline: z.string().min(1).max(140),
      subheadline: z.string().max(320).default(''),
      primaryCtaLabel: z.string().max(40).default('Shop Now'),
      primaryCtaHref: z.string().default('/collections/all'),
      secondaryCtaLabel: z.string().max(40).optional(),
      secondaryCtaHref: z.string().optional(),
      imageUrl: z.string().url().optional().or(z.literal('')),
      alignment: z.enum(['left', 'center', 'split']).default('split'),
      overlayOpacity: z.number().min(0).max(0.8).default(0.2),
    }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('featured_products'),
    visible: z.boolean().default(true),
    props: z.object({
      title: z.string().min(1).max(100),
      subtitle: z.string().max(220).default(''),
      collectionHandle: z.string().default('all'),
      limit: z.number().int().min(2).max(12).default(4),
      columns: z.enum(['2', '3', '4']).default('4'),
      showQuickAdd: z.boolean().default(true),
    }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('collection_grid'),
    visible: z.boolean().default(true),
    props: z.object({
      title: z.string().min(1).max(100),
      subtitle: z.string().max(220).default(''),
      columns: z.enum(['2', '3', '4']).default('3'),
      collectionHandles: z.array(z.string()).default([]),
    }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('image_with_text'),
    visible: z.boolean().default(true),
    props: z.object({
      eyebrow: z.string().max(60).default('Our Craft'),
      heading: z.string().min(1).max(120),
      body: z.string().max(800),
      imageUrl: z.string().url().optional().or(z.literal('')),
      imagePosition: z.enum(['left', 'right']).default('left'),
      ctaLabel: z.string().max(40).optional(),
      ctaHref: z.string().optional(),
    }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('trust_badges'),
    visible: z.boolean().default(true),
    props: z.object({
      items: z
        .array(
          z.object({
            icon: z.enum(['truck', 'shield', 'refresh', 'sparkles', 'clock']),
            title: z.string().max(60),
            description: z.string().max(140),
          }),
        )
        .min(1)
        .max(4),
    }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('testimonials'),
    visible: z.boolean().default(true),
    props: z.object({
      title: z.string().max(100).default('Loved by customers'),
      items: z
        .array(
          z.object({
            quote: z.string().max(320),
            author: z.string().max(80),
            role: z.string().max(80).default('Verified Buyer'),
            rating: z.number().int().min(1).max(5).default(5),
          }),
        )
        .max(6),
    }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('faq_accordion'),
    visible: z.boolean().default(true),
    props: z.object({
      title: z.string().max(120).default('Frequently Asked Questions'),
      items: z
        .array(
          z.object({
            question: z.string().min(1).max(200),
            answer: z.string().min(1).max(1000),
          }),
        )
        .max(12),
    }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('rich_text'),
    visible: z.boolean().default(true),
    props: z.object({
      heading: z.string().max(120),
      bodyMarkdown: z.string().max(4000),
      alignment: z.enum(['left', 'center']).default('left'),
    }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('newsletter_signup'),
    visible: z.boolean().default(true),
    props: z.object({
      heading: z.string().max(120),
      subtext: z.string().max(240),
      buttonLabel: z.string().max(40).default('Subscribe'),
    }),
  }),
  z.object({
    id: z.string(),
    type: z.literal('contact_form'),
    visible: z.boolean().default(true),
    props: z.object({
      heading: z.string().max(120).default('Get in touch'),
      subtext: z.string().max(240).default('We typically reply within 24 business hours.'),
      buttonLabel: z.string().max(40).default('Send Message'),
    }),
  }),
]);

export const StorePageSchema = z.object({
  id: z.string(),
  slug: z.string().min(1).max(80),
  title: z.string().min(1).max(100),
  seoTitle: z.string().max(70).optional(),
  seoDescription: z.string().max(160).optional(),
  sections: z.array(SectionSchema),
});

export const StoreProjectManifestSchema = z.object({
  schemaVersion: z.literal(1),
  templateId: z.enum(['minimal', 'boutique', 'catalog']),
  store: z.object({
    name: z.string().min(1).max(100),
    currency: z.string().length(3).default('INR'),
    locale: z.string().default('en-IN'),
    contactEmail: z.string().email().optional(),
  }),
  tokens: ThemeTokensSchema,
  header: HeaderConfigSchema,
  footer: FooterConfigSchema,
  globalChrome: GlobalChromeConfigSchema.optional(),
  pages: z.record(z.string(), StorePageSchema),
});

export type ThemeTokens = z.infer<typeof ThemeTokensSchema>;
export type NavLink = z.infer<typeof NavLinkSchema>;
export type HeaderConfig = z.infer<typeof HeaderConfigSchema>;
export type FooterConfig = z.infer<typeof FooterConfigSchema>;
export type StoreSection = z.infer<typeof SectionSchema>;
export type StorePage = z.infer<typeof StorePageSchema>;
export type StoreProjectManifest = z.infer<typeof StoreProjectManifestSchema>;

/** Compiles per-store tokens into isolated CSS Custom Properties */
export function tokensToCssVariables(tokens: ThemeTokens): Record<string, string> {
  return {
    '--bb-bg': tokens.colors.background,
    '--bb-surface': tokens.colors.surface,
    '--bb-text': tokens.colors.text,
    '--bb-muted': tokens.colors.mutedText,
    '--bb-primary': tokens.colors.primary,
    '--bb-primary-fg': tokens.colors.primaryForeground,
    '--bb-accent': tokens.colors.accent,
    '--bb-border': tokens.colors.border,
    '--bb-font-heading': `"${tokens.typography.headingFont}", system-ui, sans-serif`,
    '--bb-font-body': `"${tokens.typography.bodyFont}", system-ui, sans-serif`,
    '--bb-font-size': `${tokens.typography.baseSizePx}px`,
    '--bb-container': `${tokens.layout.containerMaxWidthPx}px`,
    '--bb-radius': `${tokens.layout.borderRadiusPx}px`,
  };
}
