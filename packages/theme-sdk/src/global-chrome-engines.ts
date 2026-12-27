import { z } from 'zod';
import { contrastRatio } from './v2/theme-contrast.js';

export const CONSENT_COOKIE_NAME = 'bb_consent_v1';

export const AnnouncementModeSchema = z.enum([
  'single',
  'single_cta',
  'countdown',
  'marquee',
  'slider',
]);

export const AnnouncementItemSchema = z.object({
  id: z.string(),
  text: z.string().min(1).max(160),
  href: z.string().default('/collections/all'),
  badge: z.string().max(16).optional(),
});

export const HeaderStickyModeSchema = z.enum([
  'static',
  'sticky',
  'sticky-on-scroll-up',
  'transparent-overlay',
]);

export const HeaderLayoutPresetSchema = z.enum(['logo-left', 'logo-center', 'search-first']);

export const HeaderSearchModeSchema = z.enum(['icon-modal', 'inline-bar']);

export const UtilityBarConfigSchema = z.object({
  enabled: z.boolean().default(false),
  leftText: z.string().max(120).default('Free shipping across India on prepaid orders'),
  supportPhone: z.string().max(32).optional(),
  supportEmail: z.string().max(120).optional(),
  showTrackOrder: z.boolean().default(true),
  showHelpLink: z.boolean().default(true),
});

export const SecondaryNavConfigSchema = z.object({
  enabled: z.boolean().default(false),
  links: z
    .array(
      z.object({
        id: z.string(),
        label: z.string().min(1).max(40),
        href: z.string().min(1),
        badge: z.string().max(12).optional(),
      }),
    )
    .max(10)
    .default([]),
});

export const PaymentBadgeIdSchema = z.enum([
  'upi',
  'visa',
  'mastercard',
  'rupay',
  'razorpay',
  'stripe',
  'cod',
  'netbanking',
]);

export const FooterTrustItemSchema = z.object({
  id: z.string(),
  icon: z.enum(['truck', 'refresh', 'shield', 'clock']),
  title: z.string().min(1).max(60),
  description: z.string().max(120).default(''),
});

export const ToasterVariantSchema = z.enum(['cart_added', 'wishlist', 'success', 'error']);

export const ToasterConfigSchema = z.object({
  enabled: z.boolean().default(true),
  position: z
    .enum(['top-right', 'top-center', 'bottom-right', 'bottom-center'])
    .default('bottom-right'),
  durationMs: z.number().int().min(1500).max(10000).default(3600),
  maxVisible: z.number().int().min(1).max(3).default(3),
  swipeToDismiss: z.boolean().default(true),
});

export const CookieConsentModeSchema = z.enum(['dpdp-india', 'gdpr-eu', 'both']);

export const CookieConsentLayoutSchema = z.enum([
  'bottom-bar',
  'bottom-left-card',
  'bottom-right-card',
]);

export const CookieConsentConfigSchema = z.object({
  enabled: z.boolean().default(false),
  mode: CookieConsentModeSchema.default('dpdp-india'),
  layout: CookieConsentLayoutSchema.default('bottom-bar'),
  headline: z.string().max(100).default('Your privacy choices'),
  body: z
    .string()
    .max(360)
    .default(
      'We use essential cookies to keep your cart working and optional cookies for analytics and personalized offers.',
    ),
  privacyHref: z.string().max(160).default('/privacy-policy'),
  acceptLabel: z.string().max(32).default('Accept All'),
  rejectLabel: z.string().max(32).default('Reject Non-Essential'),
  customizeLabel: z.string().max(32).default('Customize'),
});

export const FloatingWidgetsConfigSchema = z.object({
  backToTopEnabled: z.boolean().default(true),
  backToTopCorner: z.enum(['bottom-right', 'bottom-left']).default('bottom-right'),
  whatsappEnabled: z.boolean().default(false),
  whatsappNumber: z.string().max(24).default(''),
  whatsappMessage: z.string().max(200).default('Hi! I have a question about a product.'),
  whatsappCorner: z.enum(['bottom-right', 'bottom-left']).default('bottom-right'),
  mobileBottomBarEnabled: z.boolean().default(false),
  pwaBannerEnabled: z.boolean().default(false),
});

export const DensityModeSchema = z.enum(['compact', 'balanced', 'airy']);

export const GlobalChromeConfigSchema = z.object({
  density: DensityModeSchema.default('balanced'),
  toaster: ToasterConfigSchema.default({}),
  cookieConsent: CookieConsentConfigSchema.default({}),
  floatingWidgets: FloatingWidgetsConfigSchema.default({}),
});

export type AnnouncementMode = z.infer<typeof AnnouncementModeSchema>;
export type HeaderStickyMode = z.infer<typeof HeaderStickyModeSchema>;
export type HeaderLayoutPreset = z.infer<typeof HeaderLayoutPresetSchema>;
export type HeaderSearchMode = z.infer<typeof HeaderSearchModeSchema>;
export type PaymentBadgeId = z.infer<typeof PaymentBadgeIdSchema>;
export type ToasterVariant = z.infer<typeof ToasterVariantSchema>;
export type ToasterConfig = z.infer<typeof ToasterConfigSchema>;
export type CookieConsentConfig = z.infer<typeof CookieConsentConfigSchema>;
export type FloatingWidgetsConfig = z.infer<typeof FloatingWidgetsConfigSchema>;
export type DensityMode = z.infer<typeof DensityModeSchema>;
export type GlobalChromeConfig = z.infer<typeof GlobalChromeConfigSchema>;

export const DEFAULT_GLOBAL_CHROME: GlobalChromeConfig = GlobalChromeConfigSchema.parse({});

export const CONSENT_STATE_SCHEMA = z.object({
  essential: z.literal(true).default(true),
  analytics: z.boolean(),
  marketing: z.boolean(),
  decidedAt: z.string(),
});

export type ConsentState = z.infer<typeof CONSENT_STATE_SCHEMA>;

export function parseConsentCookie(cookieHeader: string | null | undefined): ConsentState | null {
  if (!cookieHeader) return null;
  const pair = cookieHeader
    .split(';')
    .map((p) => p.trim())
    .find((p) => p.startsWith(`${CONSENT_COOKIE_NAME}=`));
  if (!pair) return null;
  const raw = pair.slice(CONSENT_COOKIE_NAME.length + 1);
  try {
    const parsed = JSON.parse(decodeURIComponent(raw));
    const check = CONSENT_STATE_SCHEMA.safeParse(parsed);
    return check.success ? check.data : null;
  } catch {
    return null;
  }
}

export function serializeConsentCookie(state: { analytics: boolean; marketing: boolean }): string {
  const payload: ConsentState = {
    essential: true,
    analytics: state.analytics,
    marketing: state.marketing,
    decidedAt: new Date().toISOString(),
  };
  return `${CONSENT_COOKIE_NAME}=${encodeURIComponent(JSON.stringify(payload))}; Path=/; Max-Age=15552000; SameSite=Lax`;
}

// ---------------------------------------------------------------------------
// Density Engine (compact 0.82x | balanced 1.0x | airy 1.25x)
// ---------------------------------------------------------------------------
export function getDensityMultiplier(density: DensityMode | undefined): number {
  switch (density) {
    case 'compact':
      return 0.82;
    case 'airy':
      return 1.25;
    default:
      return 1;
  }
}

export function computeChromeSpacing(density: DensityMode | undefined) {
  const m = getDensityMultiplier(density);
  return {
    multiplier: m,
    headerHeightPx: Math.round(64 * m),
    utilityBarHeightPx: Math.round(34 * m),
    announcementPaddingY: Math.round(8 * m),
    footerPaddingY: Math.round(48 * m),
  };
}

// ---------------------------------------------------------------------------
// Display Rules Engine (pure predicate for SSR & client hydration)
// ---------------------------------------------------------------------------
export interface DisplayRule {
  devices?: Array<'desktop' | 'tablet' | 'mobile'>;
  authState?: 'all' | 'guest_only' | 'authenticated_only';
  cartState?: 'all' | 'empty_only' | 'non_empty_only';
  startsAt?: string;
  endsAt?: string;
  allowRoutes?: string[];
  denyRoutes?: string[];
}

export interface DisplayRuleContext {
  device?: 'desktop' | 'tablet' | 'mobile';
  isAuthenticated?: boolean;
  cartCount?: number;
  pathname?: string;
  now?: Date;
}

export function evaluateDisplayRule(
  rule: DisplayRule | undefined,
  ctx: DisplayRuleContext,
): boolean {
  if (!rule) return true;
  if (rule.devices && rule.devices.length > 0 && ctx.device && !rule.devices.includes(ctx.device)) {
    return false;
  }
  if (rule.authState === 'guest_only' && ctx.isAuthenticated) return false;
  if (rule.authState === 'authenticated_only' && !ctx.isAuthenticated) return false;
  if (rule.cartState === 'empty_only' && (ctx.cartCount ?? 0) > 0) return false;
  if (rule.cartState === 'non_empty_only' && (ctx.cartCount ?? 0) === 0) return false;

  const nowMs = (ctx.now ?? new Date()).getTime();
  if (rule.startsAt) {
    const startMs = Date.parse(rule.startsAt);
    if (!Number.isNaN(startMs) && nowMs < startMs) return false;
  }
  if (rule.endsAt) {
    const endMs = Date.parse(rule.endsAt);
    if (!Number.isNaN(endMs) && nowMs > endMs) return false;
  }

  const pathname = ctx.pathname ?? '/';
  if (
    rule.denyRoutes?.some((pattern) => pathname === pattern || pathname.startsWith(`${pattern}/`))
  ) {
    return false;
  }
  if (
    rule.allowRoutes &&
    rule.allowRoutes.length > 0 &&
    !rule.allowRoutes.some((pattern) => pathname === pattern || pathname.startsWith(`${pattern}/`))
  ) {
    return false;
  }

  return true;
}

// ---------------------------------------------------------------------------
// 8 One-Click Header Presets (04-global-chrome/01)
// ---------------------------------------------------------------------------
export interface HeaderPreset {
  id: string;
  name: string;
  description: string;
  patch: {
    showAnnouncement: boolean;
    announcementMode: AnnouncementMode;
    stickyMode: HeaderStickyMode;
    layoutPreset: HeaderLayoutPreset;
    searchMode: HeaderSearchMode;
    showSearch: boolean;
    utilityBarEnabled: boolean;
    secondaryNavEnabled: boolean;
  };
}

export const HEADER_PRESETS: HeaderPreset[] = [
  {
    id: 'minimal-d2c',
    name: 'Minimal D2C',
    description: 'Clean logo left, announcement strip & sticky bar.',
    patch: {
      showAnnouncement: true,
      announcementMode: 'single',
      stickyMode: 'sticky',
      layoutPreset: 'logo-left',
      searchMode: 'icon-modal',
      showSearch: true,
      utilityBarEnabled: false,
      secondaryNavEnabled: false,
    },
  },
  {
    id: 'marketplace-search',
    name: 'Marketplace Search-First',
    description: 'Inline predictive search bar with category strip.',
    patch: {
      showAnnouncement: true,
      announcementMode: 'marquee',
      stickyMode: 'sticky',
      layoutPreset: 'search-first',
      searchMode: 'inline-bar',
      showSearch: true,
      utilityBarEnabled: true,
      secondaryNavEnabled: true,
    },
  },
  {
    id: 'editorial-centered',
    name: 'Editorial Centered Logo',
    description: 'Balanced serif/brand wordmark centered on top.',
    patch: {
      showAnnouncement: true,
      announcementMode: 'slider',
      stickyMode: 'sticky-on-scroll-up',
      layoutPreset: 'logo-center',
      searchMode: 'icon-modal',
      showSearch: true,
      utilityBarEnabled: false,
      secondaryNavEnabled: false,
    },
  },
  {
    id: 'luxury-overlay',
    name: 'Luxury Transparent Overlay',
    description: 'Blends over hero imagery and turns solid on scroll.',
    patch: {
      showAnnouncement: false,
      announcementMode: 'single',
      stickyMode: 'transparent-overlay',
      layoutPreset: 'logo-center',
      searchMode: 'icon-modal',
      showSearch: true,
      utilityBarEnabled: false,
      secondaryNavEnabled: false,
    },
  },
  {
    id: 'mega-catalog',
    name: 'High-SKU Mega Catalog',
    description: 'Utility strip, inline search & secondary category row.',
    patch: {
      showAnnouncement: true,
      announcementMode: 'single_cta',
      stickyMode: 'sticky-on-scroll-up',
      layoutPreset: 'search-first',
      searchMode: 'inline-bar',
      showSearch: true,
      utilityBarEnabled: true,
      secondaryNavEnabled: true,
    },
  },
  {
    id: 'trust-utility',
    name: 'Trust-First Utility',
    description: 'Support hotline, Track Order & prepaid promo CTA.',
    patch: {
      showAnnouncement: true,
      announcementMode: 'single_cta',
      stickyMode: 'sticky',
      layoutPreset: 'logo-left',
      searchMode: 'icon-modal',
      showSearch: true,
      utilityBarEnabled: true,
      secondaryNavEnabled: false,
    },
  },
  {
    id: 'flash-drop',
    name: 'Flash Drop Countdown',
    description: 'Live countdown urgency bar above compact sticky header.',
    patch: {
      showAnnouncement: true,
      announcementMode: 'countdown',
      stickyMode: 'sticky',
      layoutPreset: 'logo-left',
      searchMode: 'icon-modal',
      showSearch: true,
      utilityBarEnabled: false,
      secondaryNavEnabled: false,
    },
  },
  {
    id: 'compact-mobile',
    name: 'Compact Mobile-First',
    description: 'Zero clutter header keeping viewport focused on products.',
    patch: {
      showAnnouncement: false,
      announcementMode: 'single',
      stickyMode: 'sticky-on-scroll-up',
      layoutPreset: 'logo-left',
      searchMode: 'icon-modal',
      showSearch: true,
      utilityBarEnabled: false,
      secondaryNavEnabled: false,
    },
  },
];

// ---------------------------------------------------------------------------
// Audit Engine (0-100 score + 1-click jump links)
// ---------------------------------------------------------------------------
export interface ChromeAuditIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  targetTab: 'header' | 'footer' | 'toaster' | 'consent';
  message: string;
}

export interface ChromeAuditResult {
  score: number;
  mobileHeaderHeightPx: number;
  issues: ChromeAuditIssue[];
}

interface ChromeAuditableInput {
  tokens: { colors: { primary: string; primaryForeground: string } };
  header: {
    logoText: string;
    logoUrl?: string;
    showAnnouncement: boolean;
    announcementText: string;
    announcementBg?: string;
    announcementColor?: string;
    utilityBar?: { enabled: boolean };
    secondaryNav?: { enabled: boolean; links: Array<{ label: string; href: string }> };
    links: Array<{ label: string; href: string }>;
  };
  footer: {
    copyrightText: string;
    columns: Array<{ links: Array<{ label: string; href: string }> }>;
  };
  globalChrome?: {
    density?: DensityMode;
    cookieConsent?: { enabled: boolean; privacyHref: string };
    floatingWidgets?: {
      whatsappEnabled: boolean;
      whatsappNumber: string;
    };
  };
}

export function runChromeAudit(manifest: ChromeAuditableInput): ChromeAuditResult {
  const issues: ChromeAuditIssue[] = [];
  const spacing = computeChromeSpacing(manifest.globalChrome?.density);

  let mobileHeaderHeightPx = spacing.headerHeightPx;
  if (manifest.header.showAnnouncement && manifest.header.announcementText.trim()) {
    mobileHeaderHeightPx += 32;
  }
  if (manifest.header.utilityBar?.enabled) {
    mobileHeaderHeightPx += spacing.utilityBarHeightPx;
  }
  if (manifest.header.secondaryNav?.enabled) {
    mobileHeaderHeightPx += 36;
  }

  if (mobileHeaderHeightPx > 128) {
    issues.push({
      id: 'mobile-header-tall',
      severity: 'warning',
      targetTab: 'header',
      message: `Mobile header stacks to ~${mobileHeaderHeightPx}px (> 128px). Disable Utility Bar or switch density to Compact.`,
    });
  }

  if (!manifest.header.logoText.trim() && !manifest.header.logoUrl?.trim()) {
    issues.push({
      id: 'missing-brand-mark',
      severity: 'error',
      targetTab: 'header',
      message: 'Header has neither a brand name nor a logo image URL.',
    });
  }

  if (manifest.header.showAnnouncement) {
    const bg = manifest.header.announcementBg || manifest.tokens.colors.primary;
    const fg = manifest.header.announcementColor || manifest.tokens.colors.primaryForeground;
    const ratio = contrastRatio(fg, bg);
    if (ratio < 4.5) {
      issues.push({
        id: 'announcement-low-contrast',
        severity: 'error',
        targetTab: 'header',
        message: `Announcement bar contrast is ${ratio.toFixed(1)}:1 (below 4.5:1 WCAG AA).`,
      });
    }
  }

  const brokenHeaderLink = manifest.header.links.find((l) => !l.href.trim() || l.href === '#');
  if (brokenHeaderLink) {
    issues.push({
      id: 'header-placeholder-link',
      severity: 'warning',
      targetTab: 'header',
      message: `Header link "${brokenHeaderLink.label}" points to an empty or "#" URL.`,
    });
  }

  const consent = manifest.globalChrome?.cookieConsent;
  if (consent?.enabled && !consent.privacyHref?.trim()) {
    issues.push({
      id: 'consent-missing-privacy',
      severity: 'error',
      targetTab: 'consent',
      message: 'DPDP/GDPR consent banner is enabled without a Privacy Policy link.',
    });
  }

  const fw = manifest.globalChrome?.floatingWidgets;
  if (fw?.whatsappEnabled && !fw.whatsappNumber.replace(/\D/g, '')) {
    issues.push({
      id: 'whatsapp-missing-number',
      severity: 'warning',
      targetTab: 'consent',
      message: 'WhatsApp widget is enabled, but no phone number is configured.',
    });
  }

  if (!manifest.footer.copyrightText.trim()) {
    issues.push({
      id: 'footer-missing-copyright',
      severity: 'info',
      targetTab: 'footer',
      message: 'Add a copyright line in the footer for trust & compliance.',
    });
  }

  const penalty = issues.reduce(
    (sum, i) => sum + (i.severity === 'error' ? 18 : i.severity === 'warning' ? 10 : 4),
    0,
  );

  return {
    score: Math.max(0, 100 - penalty),
    mobileHeaderHeightPx,
    issues,
  };
}
