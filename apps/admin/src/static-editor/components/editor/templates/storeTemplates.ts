// ============================================================
// MODERN STORE TEMPLATES CATALOG
// Centralized store templates combining theme design tokens,
// typography, buttons, header arrangement hints, and curated storefront sections.
// ============================================================

import {
  themePresets,
  type GlobalThemeData,
} from '../theme/themePresets';

export type StoreTemplateCategory =
  | 'All'
  | 'Default'
  | 'Fashion & Apparel'
  | 'Electronics & Tech'
  | 'Beauty & Skincare'
  | 'Food & Beverage'
  | 'Home & Living'
  | 'Luxury & Editorial'
  | 'Sports & Active'
  | 'Digital & SaaS'
  | 'Minimalist';

export const STORE_TEMPLATE_CATEGORIES: StoreTemplateCategory[] = [
  'All',
  'Default',
  'Fashion & Apparel',
  'Electronics & Tech',
  'Beauty & Skincare',
  'Food & Beverage',
  'Home & Living',
  'Luxury & Editorial',
  'Sports & Active',
  'Digital & SaaS',
  'Minimalist',
];

export interface StoreTemplateDefinition {
  id: string;
  name: string;
  category: Exclude<StoreTemplateCategory, 'All'>;
  isDefault?: boolean;
  badge?: string;
  tagline: string;
  description: string;
  themePresetKey: keyof typeof themePresets;
  themeOverrides?: Partial<GlobalThemeData>;
  storefront: {
    announcementText: string;
    headerLayout?: 'logo-left-nav-center' | 'logo-center-nav-below' | 'logo-left-search-center' | 'logo-center-split';
    hero: {
      heading: string;
      subheading: string;
      primaryBtnText: string;
      secondaryBtnText: string;
      layout?: string;
      imageUrl?: string;
    };
    valueProps?: Array<{ title: string; description: string }>;
    featuredTitle?: string;
    categoriesTitle?: string;
    promoHeading?: string;
    promoSubheading?: string;
    footerBg?: string;
    footerText?: string;
  };
}

export const STORE_TEMPLATES: StoreTemplateDefinition[] = [
  {
    id: 'starter-default',
    name: 'Dawn Starter',
    category: 'Default',
    isDefault: true,
    badge: 'Default',
    tagline: 'Clean monochrome versatility built for any catalog',
    description: 'Clean black-and-white starter template with balanced typography, sharp hierarchy, and fast product discovery across any niche.',
    themePresetKey: 'Custom',
    storefront: {
      announcementText: 'Free express shipping on orders over $75 · New arrivals weekly',
      headerLayout: 'logo-left-nav-center',
      hero: {
        heading: 'Modern Essentials for Everyday Living',
        subheading: 'Timeless silhouettes and thoughtfully engineered products crafted to elevate your daily routine.',
        primaryBtnText: 'Shop Collection',
        secondaryBtnText: 'Explore Story',
        imageUrl: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1400&h=800&fit=crop',
      },
      featuredTitle: 'Featured Essentials',
      categoriesTitle: 'Shop by Category',
      promoHeading: 'Seasonal Curated Edit',
      promoSubheading: 'Upgrade your wardrobe and workspace with minimalist pieces built to last.',
    },
  },
  {
    id: 'atelier-fashion',
    name: 'Atelier Mode',
    category: 'Fashion & Apparel',
    badge: 'Popular',
    tagline: 'Editorial lookbook feel with Playfair serif headings',
    description: 'High-fashion storefront featuring refined serif titles, warm neutral surfaces, and centered masthead navigation.',
    themePresetKey: 'Editorial Luxury',
    storefront: {
      announcementText: 'Autumn/Winter Capsule Collection Now Live — Complimentary Returns',
      headerLayout: 'logo-center-nav-below',
      hero: {
        heading: 'The New Tailored Silhouette',
        subheading: 'Small-batch outerwear and natural Italian fabrics designed in our Milan studio.',
        primaryBtnText: 'Shop Runway Edit',
        secondaryBtnText: 'View Lookbook',
        imageUrl: 'https://images.unsplash.com/photo-1483985988635-f677718b27c2?w=1400&h=800&fit=crop',
      },
      featuredTitle: 'Signature Ready-to-Wear',
      categoriesTitle: 'Curated Wardrobe',
      promoHeading: 'Private Atelier Access',
      promoSubheading: 'Join members for early garment drops and bespoke fitting consultations.',
    },
  },
  {
    id: 'circuit-tech',
    name: 'Circuit Pro',
    category: 'Electronics & Tech',
    badge: 'Pro',
    tagline: 'Crisp Cobalt hardware aesthetic with prominent search',
    description: 'Engineered for keyboards, audio gear, smart home hardware, and accessories with bold specs contrast and high-converting CTAs.',
    themePresetKey: 'Tech Hardware',
    storefront: {
      announcementText: 'Next-Gen MK-III Series Ship Today · 2-Year Hardware Warranty Included',
      headerLayout: 'logo-left-search-center',
      hero: {
        heading: 'Precision Hardware Built for Creators',
        subheading: 'Ultra-low latency acoustics, milled aluminum frames, and modular accessories engineered for deep work.',
        primaryBtnText: 'Shop Hardware',
        secondaryBtnText: 'Compare Specs',
        imageUrl: 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=1400&h=800&fit=crop',
      },
      featuredTitle: 'Top Rated Gear',
      categoriesTitle: 'Explore Hardware Lines',
      promoHeading: 'Pro Desk Setup Bundles',
      promoSubheading: 'Save up to 20% when pairing wireless peripherals with studio lighting.',
    },
  },
  {
    id: 'botanica-beauty',
    name: 'Botanica Bloom',
    category: 'Beauty & Skincare',
    badge: 'Popular',
    tagline: 'Soft organic rose tones with rounded pill buttons',
    description: 'Calm, luminous aesthetic tailored for clean skincare, cosmetics, botanical serums, and wellness rituals.',
    themePresetKey: 'Pastel Boutique',
    storefront: {
      announcementText: 'Free Mini Serum Set on orders $65+ · Dermatologist Tested & Vegan',
      headerLayout: 'logo-center-nav-below',
      hero: {
        heading: 'Clinical Botanicals for Barrier Glow',
        subheading: 'Cold-pressed plant actives and barrier-repair peptides formulated for sensitive daily skin rituals.',
        primaryBtnText: 'Shop Skincare',
        secondaryBtnText: 'Take Skin Quiz',
        imageUrl: 'https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=1400&h=800&fit=crop',
      },
      featuredTitle: 'Daily Ritual Bestsellers',
      categoriesTitle: 'Shop by Concern',
      promoHeading: 'Subscribe & Save 15%',
      promoSubheading: 'Never run out of your daily cleanser and SPF with flexible auto-replenish.',
    },
  },
  {
    id: 'roastery-food',
    name: 'Artisan Pantry',
    category: 'Food & Beverage',
    tagline: 'Warm amber accents for craft coffee, gourmet & pantry',
    description: 'Appetizing espresso-and-cream palette designed for specialty coffee roasters, chocolatiers, snacks, and subscription pantries.',
    themePresetKey: 'Organic Earth',
    storefront: {
      announcementText: 'Roasted Fresh Every Tuesday · Free Shipping on Coffee Subscriptions',
      headerLayout: 'logo-left-nav-center',
      hero: {
        heading: 'Single-Origin Roasts Shipped Peak Fresh',
        subheading: 'Ethically sourced micro-lots roasted in small batches and nitrogen-sealed hours after cooling.',
        primaryBtnText: 'Order Fresh Beans',
        secondaryBtnText: 'Tasting Flight',
        imageUrl: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1400&h=800&fit=crop',
      },
      featuredTitle: 'Roaster Picks',
      categoriesTitle: 'Explore Origins & Pantry',
      promoHeading: 'Monthly Tasting Club',
      promoSubheading: 'Curated seasonal lots from Colombia, Ethiopia, and Guatemala delivered to your door.',
    },
  },
  {
    id: 'nordic-home',
    name: 'Nordic Living',
    category: 'Home & Living',
    tagline: 'Grounded sage greens & warm stoneware surfaces',
    description: 'Serene interior store experience made for furniture, ceramics, lighting, and sustainable home objects.',
    themePresetKey: 'OrganicEarth',
    storefront: {
      announcementText: 'White-Glove Furniture Delivery Available · 30-Day Home Trial',
      headerLayout: 'logo-left-nav-center',
      hero: {
        heading: 'Calm Objects for Tactile Spaces',
        subheading: 'Hand-turned stoneware, FSC-certified oak, and linen textures designed in Copenhagen.',
        primaryBtnText: 'Shop Living',
        secondaryBtnText: 'Browse Rooms',
        imageUrl: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?w=1400&h=800&fit=crop',
      },
      featuredTitle: 'Architectural Favorites',
      categoriesTitle: 'Shop by Room',
      promoHeading: 'Crafted Without Compromise',
      promoSubheading: 'Every fixture is modularly built for lifelong repairability and heirloom longevity.',
    },
  },
  {
    id: 'maison-noir',
    name: 'Maison Noir',
    category: 'Luxury & Editorial',
    badge: 'New',
    tagline: 'Obsidian contrast with sharp square luxury geometry',
    description: 'Museum-grade negative space and authoritative serif typography tailored for fine jewelry, horology, and fragrance houses.',
    themePresetKey: 'Minimalist Studio',
    storefront: {
      announcementText: 'Complimentary Armored Insured Express Delivery Worldwide',
      headerLayout: 'logo-center-split',
      hero: {
        heading: 'Architectural Jewelry & Objects',
        subheading: 'Numbered editions cast in recycled 18k gold and hand-set ethically sourced stones.',
        primaryBtnText: 'Explore Collection',
        secondaryBtnText: 'Book Concierge',
        imageUrl: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?w=1400&h=800&fit=crop',
      },
      featuredTitle: 'Private Editions',
      categoriesTitle: 'Collections',
      promoHeading: 'Monogram & Bespoke Engraving',
      promoSubheading: 'Complimentary engraving crafted in-house before insured dispatch.',
    },
  },
  {
    id: 'velocity-sport',
    name: 'Velocity Active',
    category: 'Sports & Active',
    tagline: 'High-contrast crimson energy & sharp athletic CTAs',
    description: 'High-velocity storefront crafted for technical apparel, running footwear, gym equipment, and outdoor performance gear.',
    themePresetKey: 'Bold Streetwear',
    storefront: {
      announcementText: 'Limited Marathon Drop Live Now · Fast 24h Dispatch',
      headerLayout: 'logo-left-search-center',
      hero: {
        heading: 'Zero Drag. Built for Speed.',
        subheading: 'Featherweight breathable weaves and carbon-plated trainers tested across alpine endurance trails.',
        primaryBtnText: 'Shop Performance',
        secondaryBtnText: 'New Drop',
        imageUrl: 'https://images.unsplash.com/photo-1517836357463-d25dfeac3438?w=1400&h=800&fit=crop',
      },
      featuredTitle: 'Athlete Tested Gear',
      categoriesTitle: 'Train by Discipline',
      promoHeading: 'Kit Bundle Savings',
      promoSubheading: 'Build your race-day kit and unlock instant 20% bundle pricing in cart.',
    },
  },
  {
    id: 'saas-cloud',
    name: 'CloudStack Pro',
    category: 'Digital & SaaS',
    tagline: 'Emerald & ocean accents with clean UI cards',
    description: 'Built for digital templates, software licenses, creator toolkits, and high-margin digital storefronts.',
    themePresetKey: 'Modern Commerce',
    storefront: {
      announcementText: 'Instant License Key Delivery · Lifetime Updates on Pro Packs',
      headerLayout: 'logo-left-nav-center',
      hero: {
        heading: 'Ship Storefronts Twice as Fast',
        subheading: 'Production UI kits, motion presets, and commercial creative assets downloaded instantly after checkout.',
        primaryBtnText: 'Browse Assets',
        secondaryBtnText: 'All-Access Pass',
        imageUrl: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=1400&h=800&fit=crop',
      },
      featuredTitle: 'Popular Toolkits',
      categoriesTitle: 'Asset Libraries',
      promoHeading: 'Unlimited Team License',
      promoSubheading: 'Equip every designer and engineer across your studio with one annual pass.',
    },
  },
  {
    id: 'mono-studio',
    name: 'Atelier Pastel',
    category: 'Minimalist',
    tagline: 'Nordic sky clarity & generous breathable layout',
    description: 'Refined Scandinavian layout with crisp borders, geometric clarity, and uncluttered product presentation.',
    themePresetKey: 'Coastal Calm',
    storefront: {
      announcementText: 'Free Carbon-Neutral Shipping Above $80',
      headerLayout: 'logo-left-nav-center',
      hero: {
        heading: 'Less Noise. Better Everyday Objects.',
        subheading: 'Functional carry, desk essentials, and pure geometric forms distilled to what matters.',
        primaryBtnText: 'Shop All Objects',
        secondaryBtnText: 'Our Philosophy',
        imageUrl: 'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?w=1400&h=800&fit=crop',
      },
      featuredTitle: 'Studio Originals',
      categoriesTitle: 'Minimalist Categories',
      promoHeading: 'Modular Carry System',
      promoSubheading: 'Designed to nest seamlessly from daily studio commute to long-haul flights.',
    },
  },
];

export function resolveStoreTemplate(templateId?: string | null): StoreTemplateDefinition {
  if (!templateId) return STORE_TEMPLATES[0];
  return STORE_TEMPLATES.find((t) => t.id === templateId) || STORE_TEMPLATES[0];
}

export function buildThemeForTemplate(tmpl: StoreTemplateDefinition): GlobalThemeData {
  const basePreset = themePresets[tmpl.themePresetKey] || themePresets.Custom;
  const cloned = JSON.parse(JSON.stringify(basePreset)) as GlobalThemeData;
  cloned.presetName = tmpl.name;
  cloned.category = tmpl.category;
  cloned.description = tmpl.description;
  cloned.isCustomKit = tmpl.isDefault;
  if (tmpl.themeOverrides) {
    return { ...cloned, ...tmpl.themeOverrides };
  }
  return cloned;
}
