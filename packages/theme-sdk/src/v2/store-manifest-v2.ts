/**
 * BillionBiz StoreProjectManifest v2.0 — Canonical Multi-Tenant Schema
 * Shared by: apps/admin (/editor), apps/api (Fastify + Drizzle), apps/storefront (Next.js)
 */
import { z } from 'zod';

export const CssColorSchema = z
  .string()
  .trim()
  .regex(
    /^(#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|rgba?\([^)]+\)|hsla?\([^)]+\)|var\(--[a-zA-Z0-9-]+\)|transparent|currentColor)$/,
    'Must be valid HEX, rgb/rgba, hsl/hsla, CSS var(--*), or transparent',
  );

export const CssLengthSchema = z
  .string()
  .trim()
  .regex(/^(-?\d+(\.\d+)?(px|rem|em|%|vw|vh|ch)|0|auto)$/, 'Invalid CSS length');

export const ResponsiveValueSchema = <T extends z.ZodTypeAny>(inner: T) =>
  z.object({
    desktop: inner,
    tablet: inner.optional(),
    mobile: inner.optional(),
  });

export const SpacingBoxSchema = z.object({
  top: z.number().min(0).max(240),
  right: z.number().min(0).max(240),
  bottom: z.number().min(0).max(240),
  left: z.number().min(0).max(240),
  linked: z.boolean().default(false),
});

export const IconRefSchema = z.object({
  provider: z.enum(['lucide', 'iconify', 'custom-r2']),
  name: z.string().min(1).max(120),
  strokeWidth: z.number().min(1).max(3).optional(),
  url: z.string().url().optional(),
});

export const DisplayRuleSchema = z.object({
  devices: z.object({
    desktop: z.boolean().default(true),
    tablet: z.boolean().default(true),
    mobile: z.boolean().default(true),
  }),
  authState: z.enum(['all', 'guest_only', 'authenticated_only']).default('all'),
  cartState: z.enum(['all', 'empty_only', 'non_empty_only']).default('all'),
  schedule: z
    .object({
      enabled: z.boolean().default(false),
      startsAt: z.string().datetime().optional(),
      endsAt: z.string().datetime().optional(),
      timezone: z.string().default('Asia/Kolkata'),
    })
    .optional(),
  hideOnRoutes: z.array(z.string()).default([]),
  showOnlyOnRoutes: z.array(z.string()).default([]),
});

export const ColorSchemeSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  name: z.string().min(1).max(40),
  background: CssColorSchema,
  backgroundGradient: z.string().max(240).optional(),
  surface: CssColorSchema,
  heading: CssColorSchema,
  body: CssColorSchema,
  muted: CssColorSchema,
  border: CssColorSchema,
  primaryButtonBg: CssColorSchema,
  primaryButtonText: CssColorSchema,
  secondaryButtonBg: CssColorSchema,
  secondaryButtonText: CssColorSchema,
  accent: CssColorSchema,
});

export const ColorsModuleSchema = z.object({
  brand: z.object({
    primary: CssColorSchema,
    secondary: CssColorSchema,
    accent: CssColorSchema,
    link: CssColorSchema,
  }),
  background: z.object({
    background: CssColorSchema,
    surface: CssColorSchema,
    sectionBg: CssColorSchema,
    containerBg: CssColorSchema,
    footerBg: CssColorSchema,
  }),
  text: z.object({
    heading: CssColorSchema,
    subheading: CssColorSchema,
    body: CssColorSchema,
    muted: CssColorSchema,
    inverse: CssColorSchema,
    footerText: CssColorSchema,
    footerMuted: CssColorSchema,
  }),
  border: z.object({
    border: CssColorSchema,
    divider: CssColorSchema,
    footerBorder: CssColorSchema,
  }),
  states: z.object({
    success: CssColorSchema,
    warning: CssColorSchema,
    error: CssColorSchema,
    info: CssColorSchema,
  }),
  customColors: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().min(1).max(32),
        value: CssColorSchema,
      }),
    )
    .max(32)
    .default([]),
  schemes: z.array(ColorSchemeSchema).min(1).max(12),
  defaultSchemeId: z.string(),
});

export const TypeStyleTokenSchema = z.object({
  fontSize: z.number().min(10).max(96),
  fontWeight: z.number().int().min(300).max(900),
  lineHeight: z.number().min(0.9).max(2.5),
  letterSpacing: CssLengthSchema,
  textTransform: z.enum(['none', 'uppercase', 'capitalize', 'lowercase']).default('none'),
  fontFamilyOverride: z.string().max(80).optional(),
});

export const TypographyModuleSchema = z.object({
  roles: z.object({
    brandFont: z.string().min(1).max(80),
    headingFont: z.string().min(1).max(80),
    subheadingFont: z.string().min(1).max(80),
    bodyFont: z.string().min(1).max(80),
    buttonFont: z.string().min(1).max(80),
    accentFont: z.string().min(1).max(80),
  }),
  baseSize: z.number().min(12).max(24).default(16),
  headingScale: z.number().min(80).max(140).default(100),
  bodyScale: z.number().min(80).max(130).default(100),
  styles: z.object({
    h1: TypeStyleTokenSchema,
    h2: TypeStyleTokenSchema,
    h3: TypeStyleTokenSchema,
    h4: TypeStyleTokenSchema,
    h5: TypeStyleTokenSchema,
    h6: TypeStyleTokenSchema,
    subtitle: TypeStyleTokenSchema,
    body: TypeStyleTokenSchema,
    small: TypeStyleTokenSchema,
    caption: TypeStyleTokenSchema,
    eyebrow: TypeStyleTokenSchema,
    button: TypeStyleTokenSchema,
    nav: TypeStyleTokenSchema,
    price: TypeStyleTokenSchema,
  }),
});

export const ButtonVariantSchema = z.object({
  surfaceMode: z.enum(['filled', 'outline', 'ghost', 'soft']),
  backgroundType: z.enum(['solid', 'gradient', 'image']).default('solid'),
  bg: CssColorSchema,
  gradient: z
    .object({
      from: CssColorSchema,
      to: CssColorSchema,
      angle: z.number().min(0).max(360),
    })
    .optional(),
  bgImage: z
    .object({
      url: z.string().url(),
      size: z.enum(['cover', 'contain', 'auto']).default('cover'),
      position: z.string().default('center'),
      repeat: z.enum(['no-repeat', 'repeat']).default('no-repeat'),
      overlayColor: CssColorSchema.default('#000000'),
      overlayOpacity: z.number().min(0).max(1).default(0.25),
    })
    .optional(),
  text: CssColorSchema,
  hoverBg: CssColorSchema,
  hoverText: CssColorSchema,
  hoverBorder: CssColorSchema,
  focusRingColor: CssColorSchema,
  borderWidth: z.number().min(0).max(6).default(1),
  borderStyle: z.enum(['solid', 'dashed', 'dotted', 'none']).default('solid'),
  borderColor: CssColorSchema,
  borderRadius: z.number().min(0).max(9999).default(8),
  sizePreset: z.enum(['sm', 'md', 'lg', 'custom']).default('md'),
  widthMode: z.enum(['auto', 'full', 'custom']).default('auto'),
  maxWidth: z.number().min(80).max(640).optional(),
  customWidth: z.number().min(80).max(640).optional(),
  paddingX: z.number().min(6).max(64).default(20),
  paddingY: z.number().min(4).max(32).default(11),
  minHeight: z.number().min(28).max(72).default(42),
  iconGap: z.number().min(2).max(20).default(8),
  fontSize: z.number().min(11).max(24).default(14),
  fontWeight: z.number().int().min(300).max(900).default(600),
  letterSpacing: CssLengthSchema.default('0px'),
  textTransform: z.enum(['none', 'uppercase', 'capitalize']).default('none'),
  shadow: z.enum(['none', 'sm', 'md', 'lg']).default('none'),
  hoverEffect: z.enum(['none', 'lift', 'glow', 'scale', 'shadow-pop']).default('lift'),
  hoverOpacity: z.number().min(0.5).max(1).default(1),
  pressedScale: z.number().min(0.85).max(1).default(0.98),
});

export const ButtonsInputsModuleSchema = z.object({
  primary: ButtonVariantSchema,
  secondary: ButtonVariantSchema,
  ghost: ButtonVariantSchema,
  inputs: z.object({
    bg: CssColorSchema,
    text: CssColorSchema,
    placeholder: CssColorSchema,
    borderColor: CssColorSchema,
    borderWidth: z.number().min(0).max(4).default(1),
    borderStyle: z.enum(['all', 'underline', 'none']).default('all'),
    borderRadius: z.number().min(0).max(9999).default(8),
    paddingX: z.number().min(6).max(32).default(12),
    paddingY: z.number().min(4).max(24).default(10),
    fontSize: z.number().min(12).max(20).default(14),
    focusBorderColor: CssColorSchema,
    focusRingColor: CssColorSchema,
    focusRingWidth: z.number().min(0).max(4).default(2),
    shadow: z.enum(['none', 'soft', 'inset']).default('none'),
  }),
  states: z.object({
    hoverOpacity: z.number().min(0.5).max(1).default(0.92),
    hoverLift: z.number().min(0).max(8).default(2),
    hoverScale: z.number().min(1).max(1.08).default(1.01),
    pressedScale: z.number().min(0.85).max(1).default(0.98),
    disabledOpacity: z.number().min(0.2).max(0.8).default(0.5),
    focusRingColor: CssColorSchema,
  }),
});

export const LayoutModuleSchema = z.object({
  maxWidth: z.number().min(960).max(1600).default(1280),
  sectionSpacing: z.number().min(24).max(120).default(64),
  gridGap: z.number().min(8).max(48).default(24),
  cardRadius: z.number().min(0).max(28).default(12),
  inputRadius: z.number().min(0).max(9999).default(8),
  density: z.enum(['compact', 'balanced', 'airy']).default('balanced'),
});

export const EffectsMotionModuleSchema = z.object({
  surfaceStyle: z.enum(['solid', 'elevated', 'bordered', 'glass']).default('bordered'),
  glassBlur: z.number().min(0).max(32).default(12),
  glassOpacity: z.number().min(0.1).max(1).default(0.85),
  borderRadius: z.number().min(0).max(32).default(12),
  mediaRadius: z.number().min(0).max(32).default(10),
  badgeRadius: z.number().min(0).max(9999).default(9999),
  shadowPreset: z.enum(['none', 'sm', 'md', 'lg', 'xl', 'pop']).default('sm'),
  shadowIntensity: z.number().min(0).max(100).default(40),
  cardBorderWidth: z.number().min(0).max(4).default(1),
  cardBorderStyle: z.enum(['solid', 'dashed', 'none']).default('solid'),
  cardBorderColor: CssColorSchema,
  hoverBehavior: z.enum(['lift', 'scale', 'glow', 'border', 'none']).default('lift'),
  imageHoverEffect: z.enum(['none', 'zoom', 'brighten', 'lift']).default('zoom'),
  imageOverlayOpacity: z.number().min(0).max(0.8).default(0.15),
  scrollRevealStyle: z.enum(['none', 'fade', 'slide-up', 'zoom', 'blur-in']).default('slide-up'),
  scrollRevealDuration: z.number().min(150).max(1200).default(450),
  scrollRevealDistance: z.number().min(0).max(60).default(20),
  scrollRevealStagger: z.number().min(0).max(200).default(60),
  easingPreset: z.enum(['smooth', 'snappy', 'ease-out', 'spring']).default('smooth'),
  animationSpeed: z.enum(['fast', 'normal', 'slow']).default('normal'),
  respectReducedMotion: z.boolean().default(true),
});

export const CustomCssModuleSchema = z.object({
  enabled: z.boolean().default(false),
  css: z.string().max(32000).default(''),
});

export const PageLoaderSchema = z.object({
  enabled: z.boolean().default(false),
  style: z.enum(['skeleton', 'logo', 'spinner', 'ring', 'dots', 'bars', 'pulse', 'progress']),
  skeleton: z.object({
    layout: z.enum(['storefront', 'product', 'catalog', 'minimal']).default('storefront'),
    animation: z.enum(['wave', 'pulse']).default('wave'),
    baseColor: CssColorSchema.default('#F3F4F6'),
    highlightColor: CssColorSchema.default('#FFFFFF'),
    radius: z.number().min(0).max(20).default(8),
    showHeaderPlaceholder: z.boolean().default(true),
  }),
  logo: z.object({
    url: z.string().url().optional(),
    shape: z.enum(['rounded', 'square', 'circle']).default('rounded'),
    animation: z.enum(['none', 'pulse', 'float', 'spin']).default('pulse'),
  }),
  progress: z.object({
    placement: z.enum(['center', 'top']).default('top'),
    thickness: z.number().min(2).max(12).default(3),
    glow: z.boolean().default(false),
    showPercentage: z.boolean().default(false),
  }),
  backdrop: z.object({
    mode: z.enum(['blur', 'solid', 'transparent']).default('solid'),
    blurStrength: z.number().min(0).max(24).default(10),
    opacity: z.number().min(30).max(100).default(96),
    color: CssColorSchema.default('#FFFFFF'),
  }),
  size: z.enum(['small', 'medium', 'large']).default('medium'),
  speed: z.enum(['slow', 'normal', 'fast']).default('normal'),
  accentColor: CssColorSchema.default('var(--theme-brand-primary)'),
  loadingText: z.object({
    enabled: z.boolean().default(false),
    text: z.string().max(60).default('Loading store...'),
  }),
  behavior: z.object({
    trigger: z.enum(['initial', 'navigation', 'both']).default('initial'),
    minDisplayMs: z.number().min(0).max(2000).default(250),
    maxTimeoutMs: z.number().min(2000).max(10000).default(5000),
    exitTransition: z.enum(['fade', 'slide-up', 'zoom-out', 'none']).default('fade'),
    exitSpeedMs: z.number().min(150).max(600).default(250),
    devices: z.object({ desktop: z.boolean(), tablet: z.boolean(), mobile: z.boolean() }),
    respectReducedMotion: z.boolean().default(true),
  }),
});

export const ScrollExperienceSchema = z.object({
  scrollbar: z.object({
    preset: z.enum(['minimal', 'brand', 'dark', 'pill', 'default', 'hidden']).default('minimal'),
    widthPx: z.number().min(4).max(16).default(8),
    radiusPx: z.number().min(0).max(999).default(999),
    thumbColor: CssColorSchema.default('#CBD5E1'),
    hoverColor: CssColorSchema.default('var(--theme-brand-secondary)'),
    trackColor: CssColorSchema.default('transparent'),
    smoothScroll: z.boolean().default(true),
  }),
  progressBar: z.object({
    enabled: z.boolean().default(false),
    position: z.enum(['top', 'bottom']).default('top'),
    heightPx: z.number().min(2).max(8).default(3),
    gradient: z.boolean().default(false),
    colorStart: CssColorSchema.default('var(--theme-brand-primary)'),
    colorEnd: CssColorSchema.default('var(--theme-brand-accent)'),
    trackStyle: z.enum(['transparent', 'subtle']).default('transparent'),
    glow: z.boolean().default(false),
    showPercentageBadge: z.boolean().default(false),
  }),
  backToTop: z.object({
    enabled: z.boolean().default(true),
    style: z.enum(['solid', 'outline', 'glass', 'minimal']).default('solid'),
    position: z.enum(['bottom-right', 'bottom-left']).default('bottom-right'),
    shape: z.enum(['circle', 'rounded', 'pill']).default('circle'),
    size: z.enum(['small', 'medium', 'large']).default('medium'),
    label: z.string().max(20).default('Top'),
    bgColor: CssColorSchema.default('var(--theme-brand-primary)'),
    iconColor: CssColorSchema.default('#FFFFFF'),
    scrollThresholdPx: z.number().min(100).max(2000).default(400),
    edgeOffsetPx: z.number().min(8).max(64).default(20),
  }),
});

export const MobileBottomNavSchema = z.object({
  enabled: z.boolean().default(true),
  items: z
    .array(
      z.object({
        id: z.string(),
        label: z.string().min(1).max(16),
        icon: IconRefSchema,
        href: z.string().min(1),
        badgeSource: z.enum(['none', 'cart_count', 'wishlist_count']).default('none'),
      }),
    )
    .min(2)
    .max(5),
  scrollMode: z.enum(['sticky', 'fixed', 'hide-down']).default('fixed'),
  showOnTablet: z.boolean().default(false),
  tapFeedback: z.enum(['scale', 'ripple', 'none']).default('scale'),
  tapActiveScrollToTop: z.boolean().default(true),
  bgColor: CssColorSchema.default('#FFFFFF'),
  activeColor: CssColorSchema.default('var(--theme-brand-primary)'),
  inactiveColor: CssColorSchema.default('#6B7280'),
  borderColor: CssColorSchema.default('#E5E8EA'),
  backdropBlur: z.boolean().default(true),
});

export const PwaConfigSchema = z.object({
  enabled: z.boolean().default(false),
  bannerEnabled: z.boolean().default(true),
  triggerDelaySec: z.number().min(0).max(120).default(15),
  frequency: z.enum(['session', 'daily', 'once']).default('daily'),
  iosAddToHomeHint: z.boolean().default(true),
  appName: z.string().max(45).default(''),
  shortName: z.string().max(15).default(''),
  themeColor: CssColorSchema.default('#03313A'),
  backgroundColor: CssColorSchema.default('#FFFFFF'),
  iconUrl: z.string().url().optional(),
});

export const ExperienceModuleSchema = z.object({
  loader: PageLoaderSchema,
  scroll: ScrollExperienceSchema,
  mobileNav: MobileBottomNavSchema,
  pwa: PwaConfigSchema,
});

export const BrandManifestSchema = z.object({
  profile: z.object({
    storeName: z.string().min(1).max(80),
    tagline: z.string().max(140).default(''),
    description: z.string().max(600).default(''),
    supportEmail: z.string().email().or(z.literal('')),
    supportPhone: z.string().max(24).default(''),
    whatsappNumber: z.string().max(24).default(''),
    timezone: z.string().default('Asia/Kolkata'),
    currency: z.string().length(3).default('INR'),
  }),
  assets: z.object({
    logoUrl: z.string().url().optional(),
    darkLogoUrl: z.string().url().optional(),
    autoFallbackDarkLogo: z.boolean().default(true),
    faviconUrl: z.string().url().optional(),
    appleTouchIconUrl: z.string().url().optional(),
  }),
  business: z.object({
    legalName: z.string().max(120).default(''),
    taxIdGstin: z.string().max(40).default(''),
    address: z.object({
      line1: z.string().max(120).default(''),
      line2: z.string().max(120).default(''),
      city: z.string().max(60).default(''),
      state: z.string().max(60).default(''),
      postalCode: z.string().max(20).default(''),
      country: z.string().default('IN'),
    }),
    operatingHoursMode: z.enum(['standard', 'custom']).default('standard'),
    operatingHoursText: z.string().max(120).default('Mon–Sat, 10:00 AM – 7:00 PM IST'),
    customHours: z
      .record(z.string(), z.object({ open: z.string(), close: z.string(), closed: z.boolean() }))
      .optional(),
  }),
  socials: z.object({
    layout: z.enum(['default', 'horizontal', 'vertical']).default('horizontal'),
    iconStyle: z.enum(['circular', 'rounded', 'square', 'borderless']).default('circular'),
    desktopSizePx: z.number().min(16).max(36).default(22),
    mobileSizePx: z.number().min(16).max(36).default(20),
    links: z.array(
      z.object({
        id: z.string(),
        platform: z.enum([
          'instagram',
          'facebook',
          'x',
          'youtube',
          'linkedin',
          'tiktok',
          'pinterest',
          'custom',
        ]),
        label: z.string().max(40),
        url: z.string().url(),
      }),
    ),
  }),
  whatsappWidget: z.object({
    enabled: z.boolean().default(false),
    phoneE164: z.string().max(20).default(''),
    greetingMessage: z.string().max(240).default('Hi! I have a question about a product.'),
    variant: z.enum(['icon', 'pill', 'popup-card']).default('icon'),
    pillLabel: z.string().max(24).default('Chat with us'),
    position: z.enum(['bottom-right', 'bottom-left']).default('bottom-right'),
    edgeOffsetPx: z.number().min(8).max(64).default(20),
    respectBusinessHours: z.boolean().default(false),
    showOnDesktop: z.boolean().default(true),
    showOnMobile: z.boolean().default(true),
  }),
  seo: z.object({
    metaTitle: z.string().max(70).default(''),
    titleTemplate: z.string().max(80).default('%s | {storeName}'),
    metaDescription: z.string().max(160).default(''),
    keywords: z.array(z.string()).max(20).default([]),
    ogImageUrl: z.string().url().optional(),
    ogTitle: z.string().max(70).optional(),
    ogDescription: z.string().max(200).optional(),
    twitterCard: z.enum(['summary_large_image', 'summary']).default('summary_large_image'),
    allowIndexing: z.boolean().default(true),
    robotsExtra: z.string().max(2000).default(''),
    gscVerificationToken: z.string().max(120).default(''),
    jsonLd: z.object({
      organization: z.boolean().default(true),
      websiteSearchAction: z.boolean().default(true),
      productSchema: z.boolean().default(true),
      breadcrumbList: z.boolean().default(true),
      faqPage: z.boolean().default(true),
    }),
    perPageOverrides: z
      .record(
        z.string(),
        z.object({
          title: z.string().max(70).optional(),
          description: z.string().max(160).optional(),
          canonicalUrl: z.string().url().optional(),
          ogImageUrl: z.string().url().optional(),
          noindex: z.boolean().optional(),
        }),
      )
      .default({}),
  }),
});

export const SettingsManifestSchema = z.object({
  maintenance: z.object({
    passwordProtected: z.boolean().default(false),
    passcodeHash: z.string().optional(),
    noticeHeading: z.string().max(100).default('Opening Soon'),
    noticeBody: z.string().max(400).default('We are crafting something special.'),
  }),
  checkout: z.object({
    allowGuestCheckout: z.boolean().default(true),
    expressCheckoutEnabled: z.boolean().default(true),
    requirePhone: z.boolean().default(true),
    orderPrefix: z.string().max(10).default('BB-'),
    lowStockThreshold: z.number().int().min(0).max(500).default(5),
    freeShippingThreshold: z.number().min(0).default(999),
    taxInclusivePricing: z.boolean().default(true),
    defaultGstRatePercent: z.number().min(0).max(28).default(18),
    originStateCode: z.string().max(10).default('TN'),
    codRtoShield: z.object({
      enabled: z.boolean().default(true),
      otpThresholdAmount: z.number().min(0).default(1500),
      autoFlagRepeatCanceledCod: z.boolean().default(true),
    }),
  }),
  region: z.object({
    defaultLanguage: z.enum(['en', 'hi', 'ta', 'es', 'fr', 'de', 'ar', 'ja']).default('en'),
    rtlEnabled: z.boolean().default(false),
    currencyCode: z
      .enum(['INR', 'USD', 'EUR', 'GBP', 'CAD', 'AUD', 'AED', 'SGD', 'JPY'])
      .default('INR'),
    currencySymbolPosition: z.enum(['before', 'after']).default('before'),
    weightUnit: z.enum(['kg', 'g', 'lb', 'oz']).default('g'),
  }),
  policies: z.object({
    returnWindowDays: z.number().int().min(0).max(365).default(7),
    refundProcessingDays: z.number().int().min(1).max(30).default(5),
    estimatedDeliveryDays: z.string().max(40).default('3–5 business days'),
    gdprDpdpCookieConsent: z.boolean().default(true),
    refundPolicyHtml: z.string().default(''),
    privacyPolicyHtml: z.string().default(''),
    termsHtml: z.string().default(''),
    shippingPolicyHtml: z.string().default(''),
  }),
  customCode: z.object({
    headSnippet: z.string().max(16000).default(''),
    bodyEndSnippet: z.string().max(16000).default(''),
  }),
});

export const SectionInstanceSchema = z.object({
  id: z.string(),
  type: z.string(),
  name: z.string().max(80).optional(),
  enabled: z.boolean().default(true),
  locked: z.boolean().default(false),
  colorSchemeId: z.string().optional(),
  props: z.record(z.string(), z.unknown()),
  blocks: z
    .array(
      z.object({
        id: z.string(),
        type: z.string(),
        enabled: z.boolean().default(true),
        props: z.record(z.string(), z.unknown()),
      }),
    )
    .default([]),
  spacing: z
    .object({
      padding: ResponsiveValueSchema(SpacingBoxSchema).optional(),
      margin: ResponsiveValueSchema(SpacingBoxSchema).optional(),
    })
    .optional(),
  motionOverride: z
    .object({
      scrollRevealStyle: z
        .enum(['inherit', 'none', 'fade', 'slide-up', 'zoom', 'blur-in'])
        .default('inherit'),
      hoverBehavior: z
        .enum(['inherit', 'lift', 'scale', 'glow', 'border', 'none'])
        .default('inherit'),
    })
    .optional(),
  visibility: DisplayRuleSchema.optional(),
  advanced: z
    .object({
      htmlId: z.string().max(64).optional(),
      cssClass: z.string().max(120).optional(),
      scopedCss: z.string().max(4000).optional(),
      zIndex: z.number().int().min(0).max(50).optional(),
    })
    .optional(),
});

export interface PdpBlockNode {
  id: string;
  type: string;
  enabled: boolean;
  props: Record<string, unknown>;
  layout?: {
    direction?: 'horizontal' | 'vertical';
    widthMode?: 'fit' | 'fill' | 'custom';
    customWidth?: string;
    align?: 'start' | 'center' | 'end' | 'stretch';
    justify?: 'start' | 'center' | 'end' | 'between';
    wrap?: boolean;
    gapPx?: number;
  };
  visibility?: z.infer<typeof DisplayRuleSchema>;
  children?: PdpBlockNode[];
}

export type PdpBlockNodeInput = Omit<PdpBlockNode, 'enabled' | 'visibility' | 'children'> & {
  enabled?: boolean;
  visibility?: z.input<typeof DisplayRuleSchema>;
  children?: PdpBlockNodeInput[];
};

export const PdpBlockNodeSchema: z.ZodType<PdpBlockNode, z.ZodTypeDef, PdpBlockNodeInput> = z.lazy(
  () =>
    z.object({
      id: z.string(),
      type: z.string(),
      enabled: z.boolean().default(true),
      props: z.record(z.string(), z.unknown()),
      layout: z
        .object({
          direction: z.enum(['horizontal', 'vertical']).optional(),
          widthMode: z.enum(['fit', 'fill', 'custom']).optional(),
          customWidth: z.string().optional(),
          align: z.enum(['start', 'center', 'end', 'stretch']).optional(),
          justify: z.enum(['start', 'center', 'end', 'between']).optional(),
          wrap: z.boolean().optional(),
          gapPx: z.number().min(0).max(64).optional(),
        })
        .optional(),
      visibility: DisplayRuleSchema.optional(),
      children: z.array(PdpBlockNodeSchema).optional(),
    }),
);

export const PageManifestSchema = z.object({
  id: z.string(),
  slug: z.string(),
  category: z.enum(['storefront', 'commerce', 'customer', 'legal', 'system']),
  title: z.string(),
  isCustom: z.boolean().default(false),
  chromeOverrides: z
    .object({
      hideAnnouncementBar: z.boolean().default(false),
      hideHeader: z.boolean().default(false),
      hideFooter: z.boolean().default(false),
      hideMobileBottomBar: z.boolean().default(false),
      transparentHeader: z.boolean().default(false),
    })
    .default({}),
  sections: z.array(SectionInstanceSchema),
  pdpTree: z
    .object({
      templateId: z.string(),
      columns: z.enum(['split-50-50', 'split-60-40', 'split-45-55', 'stacked']),
      mediaColumnBlocks: z.array(PdpBlockNodeSchema),
      buyBoxColumnBlocks: z.array(PdpBlockNodeSchema),
      belowFoldBlocks: z.array(PdpBlockNodeSchema),
    })
    .optional(),
});

export const StoreProjectManifestV2Schema = z.object({
  schemaVersion: z.literal('2.0.0'),
  storeId: z.string().uuid(),
  releaseNumber: z.number().int().min(0),
  templateId: z.string(),
  updatedAt: z.string().datetime(),
  design: z.object({
    presetName: z.string().default('BillionBiz Crisp'),
    colors: ColorsModuleSchema,
    typography: TypographyModuleSchema,
    buttons: ButtonsInputsModuleSchema,
    layout: LayoutModuleSchema,
    effects: EffectsMotionModuleSchema,
    customCss: CustomCssModuleSchema,
    experience: ExperienceModuleSchema,
  }),
  brand: BrandManifestSchema,
  settings: SettingsManifestSchema,
  globalChrome: z.object({
    header: z.record(z.string(), z.unknown()),
    footer: z.record(z.string(), z.unknown()),
    toaster: z.object({
      enabled: z.boolean().default(true),
      position: z
        .enum(['top-right', 'top-center', 'bottom-right', 'bottom-center'])
        .default('bottom-right'),
      durationMs: z.number().min(1500).max(10000).default(3500),
      defaultCartMessage: z.string().max(120).default('Added to your bag'),
    }),
    cookieConsent: z.object({
      enabled: z.boolean().default(true),
      regulationMode: z.enum(['dpdp-india', 'gdpr-eu', 'both']).default('both'),
      position: z
        .enum(['bottom-bar', 'bottom-left-card', 'bottom-right-card'])
        .default('bottom-bar'),
      text: z.string().max(320),
      privacyPolicyPath: z.string().default('/privacy-policy'),
      allowCustomizeCategories: z.boolean().default(true),
    }),
  }),
  pages: z.record(z.string(), PageManifestSchema),
});

export type StoreProjectManifestV2 = z.infer<typeof StoreProjectManifestV2Schema>;

export function migrateManifestToV2(raw: unknown): StoreProjectManifestV2 {
  const input = raw as Record<string, unknown>;
  if (input?.schemaVersion === '2.0.0') {
    return StoreProjectManifestV2Schema.parse(input);
  }
  throw new Error(
    `Unsupported manifest schemaVersion: ${String(input?.schemaVersion ?? 'unknown')}`,
  );
}
