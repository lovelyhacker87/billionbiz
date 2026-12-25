// ============================================================
// FONT CATALOG & DYNAMIC FONT LOADER
// Google Fonts directory + live stylesheet injection + custom font packs
// ============================================================

export type FontCategory = 'Sans Serif' | 'Serif' | 'Display' | 'Monospace' | 'Handwriting';

export interface GoogleFontEntry {
  family: string;
  category: FontCategory;
  weights: number[];
  pairingNote?: string;
}

export interface UploadedFontPack {
  id: string;
  name: string;
  family: string;
  dataUrl: string;
  format: 'woff2' | 'woff' | 'truetype' | 'opentype';
  weight?: string;
  uploadedAt: string;
}

export const GOOGLE_FONT_CATALOG: GoogleFontEntry[] = [
  // Sans Serif
  { family: 'Inter', category: 'Sans Serif', weights: [300, 400, 500, 600, 700, 800], pairingNote: 'Neutral UI & ecommerce body' },
  { family: 'Plus Jakarta Sans', category: 'Sans Serif', weights: [400, 500, 600, 700, 800], pairingNote: 'Modern geometric storefront' },
  { family: 'DM Sans', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Clean minimal headings & body' },
  { family: 'Outfit', category: 'Sans Serif', weights: [300, 400, 500, 600, 700, 800], pairingNote: 'Geometric brand display' },
  { family: 'Poppins', category: 'Sans Serif', weights: [300, 400, 500, 600, 700], pairingNote: 'Friendly rounded commerce' },
  { family: 'Montserrat', category: 'Sans Serif', weights: [300, 400, 500, 600, 700, 800], pairingNote: 'Bold retail & fashion' },
  { family: 'Manrope', category: 'Sans Serif', weights: [400, 500, 600, 700, 800], pairingNote: 'Contemporary precision' },
  { family: 'Work Sans', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Editorial & lifestyle' },
  { family: 'Lato', category: 'Sans Serif', weights: [300, 400, 700, 900], pairingNote: 'Warm legible body copy' },
  { family: 'Roboto', category: 'Sans Serif', weights: [300, 400, 500, 700], pairingNote: 'Technical & utilitarian' },
  { family: 'Open Sans', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Highly readable catalog copy' },
  { family: 'Nunito Sans', category: 'Sans Serif', weights: [400, 600, 700, 800], pairingNote: 'Soft approachable storefronts' },
  { family: 'Raleway', category: 'Sans Serif', weights: [300, 400, 500, 600, 700], pairingNote: 'Sleek boutique headers' },
  { family: 'Rubik', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Playful DTC consumer goods' },
  { family: 'Urbanist', category: 'Sans Serif', weights: [400, 500, 600, 700, 800], pairingNote: 'High-contrast modern retail' },
  { family: 'Figtree', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Crisp product cards' },
  { family: 'Sora', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Tech hardware & gadgets' },
  { family: 'Karla', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Clean Scandinavian retail' },
  { family: 'Cabin', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Humanist outdoor brands' },
  { family: 'Barlow', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Athletic & performance' },
  { family: 'Mulish', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Light editorial grids' },
  { family: 'Jost', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Futura-inspired luxury' },
  { family: 'Albert Sans', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Nordic minimal UI' },
  { family: 'Quicksand', category: 'Sans Serif', weights: [400, 500, 600, 700], pairingNote: 'Kids, wellness & gifts' },

  // Serif
  { family: 'Playfair Display', category: 'Serif', weights: [400, 500, 600, 700], pairingNote: 'Editorial fashion & beauty' },
  { family: 'Cormorant Garamond', category: 'Serif', weights: [400, 500, 600, 700], pairingNote: 'High-fashion & jewelry' },
  { family: 'Cinzel', category: 'Serif', weights: [400, 600, 700], pairingNote: 'Classical heritage luxury' },
  { family: 'Lora', category: 'Serif', weights: [400, 500, 600, 700], pairingNote: 'Warm craft storytelling' },
  { family: 'Merriweather', category: 'Serif', weights: [300, 400, 700], pairingNote: 'Trustworthy editorial copy' },
  { family: 'Fraunces', category: 'Serif', weights: [400, 500, 600, 700], pairingNote: 'Expressive artisan DTC' },
  { family: 'DM Serif Display', category: 'Serif', weights: [400], pairingNote: 'Crisp high-contrast hero' },
  { family: 'Libre Baskerville', category: 'Serif', weights: [400, 700], pairingNote: 'Classic heritage print' },
  { family: 'EB Garamond', category: 'Serif', weights: [400, 500, 600, 700], pairingNote: 'Refined literary elegance' },
  { family: 'Instrument Serif', category: 'Serif', weights: [400], pairingNote: 'Contemporary fashion editorial' },
  { family: 'Source Serif 4', category: 'Serif', weights: [400, 500, 600, 700], pairingNote: 'Long-form brand narratives' },
  { family: 'Bodoni Moda', category: 'Serif', weights: [400, 600, 700], pairingNote: 'Runway & cosmetics' },

  // Display
  { family: 'Space Grotesk', category: 'Display', weights: [400, 500, 600, 700], pairingNote: 'Tech, streetwear & brutalist' },
  { family: 'Syne', category: 'Display', weights: [500, 600, 700, 800], pairingNote: 'Avant-garde streetwear' },
  { family: 'Bebas Neue', category: 'Display', weights: [400], pairingNote: 'Bold condensed promos' },
  { family: 'Oswald', category: 'Display', weights: [400, 500, 600, 700], pairingNote: 'Strong sports & hardware' },
  { family: 'Unbounded', category: 'Display', weights: [400, 600, 700], pairingNote: 'Statement drop campaigns' },
  { family: 'Archivo Black', category: 'Display', weights: [400], pairingNote: 'High-impact headlines' },
  { family: 'Anton', category: 'Display', weights: [400], pairingNote: 'Poster-scale banners' },
  { family: 'Righteous', category: 'Display', weights: [400], pairingNote: 'Retro vibrant pop' },

  // Monospace
  { family: 'JetBrains Mono', category: 'Monospace', weights: [400, 500, 600, 700], pairingNote: 'Specs, SKUs & tech accents' },
  { family: 'IBM Plex Mono', category: 'Monospace', weights: [400, 500, 600], pairingNote: 'Hardware & studio precision' },
  { family: 'Space Mono', category: 'Monospace', weights: [400, 700], pairingNote: 'Editorial badges & drops' },
  { family: 'Roboto Mono', category: 'Monospace', weights: [400, 500, 700], pairingNote: 'Clean tabular pricing' },

  // Handwriting / Script
  { family: 'Caveat', category: 'Handwriting', weights: [400, 600, 700], pairingNote: 'Personal maker signatures' },
  { family: 'Dancing Script', category: 'Handwriting', weights: [400, 600, 700], pairingNote: 'Boutique & gifting notes' },
  { family: 'Pacifico', category: 'Handwriting', weights: [400], pairingNote: 'Surf & coastal lifestyle' },
];

const loadedFamilies = new Set<string>([
  'Inter',
  'Outfit',
  'Playfair Display',
  'Space Grotesk',
  'Plus Jakarta Sans',
  'Cinzel',
  'Montserrat',
  'Merriweather',
  'Roboto',
  'Poppins',
  'Lato',
]);

/** Extracts the primary font family name from a CSS font-family stack like "'Plus Jakarta Sans', sans-serif" */
export function extractFontFamilyName(fontStack: string): string {
  if (!fontStack) return 'Inter';
  const first = fontStack.split(',')[0].trim();
  return first.replace(/^['"]|['"]$/g, '');
}

/** Formats a font family + fallback stack */
export function formatFontStack(family: string, category: FontCategory = 'Sans Serif'): string {
  const clean = family.replace(/^['"]|['"]$/g, '').trim();
  const needsQuotes = /\s/.test(clean);
  const quoted = needsQuotes ? `'${clean}'` : clean;
  if (category === 'Serif') return `${quoted}, Georgia, serif`;
  if (category === 'Monospace') return `${quoted}, monospace`;
  if (category === 'Handwriting') return `${quoted}, cursive`;
  return `${quoted}, sans-serif`;
}

/** Dynamically injects a Google Fonts stylesheet link into document.head when needed */
export function ensureGoogleFontLoaded(fontStackOrFamily: string): void {
  if (typeof document === 'undefined' || !fontStackOrFamily) return;
  const family = extractFontFamilyName(fontStackOrFamily);
  if (!family || loadedFamilies.has(family)) return;

  // Check if it is a known system font
  const systemFonts = new Set(['system-ui', 'sans-serif', 'serif', 'monospace', 'Arial', 'Helvetica', 'Georgia', 'Times New Roman']);
  if (systemFonts.has(family)) return;

  const entry = GOOGLE_FONT_CATALOG.find(
    (f) => f.family.toLowerCase() === family.toLowerCase()
  );
  const weights = entry?.weights || [400, 500, 600, 700];
  const encodedFamily = encodeURIComponent(entry?.family || family).replace(/%20/g, '+');
  const href = `https://fonts.googleapis.com/css2?family=${encodedFamily}:wght@${weights.join(';')}&display=swap`;

  const linkId = `bb-gfont-${family.toLowerCase().replace(/[^a-z0-9]/g, '-')}`;
  if (!document.getElementById(linkId)) {
    const link = document.createElement('link');
    link.id = linkId;
    link.rel = 'stylesheet';
    link.href = href;
    document.head.appendChild(link);
  }
  loadedFamilies.add(family);
}

/** Builds @font-face CSS rules for uploaded custom font packs */
export function buildUploadedFontsCss(uploadedFonts?: UploadedFontPack[]): string {
  if (!uploadedFonts || uploadedFonts.length === 0) return '';
  return uploadedFonts
    .map((pack) => {
      const formatHint = pack.format === 'truetype' ? 'truetype' : pack.format === 'opentype' ? 'opentype' : pack.format;
      return `
@font-face {
  font-family: '${pack.family.replace(/'/g, '')}';
  src: url('${pack.dataUrl}') format('${formatHint}');
  font-weight: ${pack.weight || '100 900'};
  font-style: normal;
  font-display: swap;
}`;
    })
    .join('\n');
}

/** Ensures uploaded fonts are active in document.head for editor UI previews */
export function syncUploadedFontsToHead(uploadedFonts?: UploadedFontPack[]): void {
  if (typeof document === 'undefined') return;
  const styleId = 'bb-uploaded-font-packs';
  const css = buildUploadedFontsCss(uploadedFonts);
  let styleEl = document.getElementById(styleId) as HTMLStyleElement | null;
  if (!css) {
    if (styleEl) styleEl.remove();
    return;
  }
  if (!styleEl) {
    styleEl = document.createElement('style');
    styleEl.id = styleId;
    document.head.appendChild(styleEl);
  }
  if (styleEl.textContent !== css) {
    styleEl.textContent = css;
  }
}

export function detectFontFormat(filename: string): UploadedFontPack['format'] {
  const lower = filename.toLowerCase();
  if (lower.endsWith('.woff2')) return 'woff2';
  if (lower.endsWith('.woff')) return 'woff';
  if (lower.endsWith('.otf')) return 'opentype';
  return 'truetype';
}

/** Returns supported font weights for a Google font stack (falls back to standard set for custom/system fonts) */
export function getSupportedWeights(fontStack?: string): number[] {
  if (!fontStack) return [300, 400, 500, 600, 700, 800];
  const family = extractFontFamilyName(fontStack);
  const entry = GOOGLE_FONT_CATALOG.find((f) => f.family.toLowerCase() === family.toLowerCase());
  return entry?.weights?.length ? entry.weights : [300, 400, 500, 600, 700, 800];
}

export interface FontPairingPreset {
  id: string;
  name: string;
  vibe: string;
  brandFont: string;
  headingFont: string;
  subheadingFont: string;
  bodyFont: string;
  buttonFont: string;
  accentFont: string;
}

export const FONT_PAIRING_PRESETS: FontPairingPreset[] = [
  {
    id: 'editorial-luxury',
    name: 'Editorial Luxury',
    vibe: 'Fashion & beauty',
    brandFont: "'Cormorant Garamond', Georgia, serif",
    headingFont: "'Playfair Display', Georgia, serif",
    subheadingFont: "'Plus Jakarta Sans', sans-serif",
    bodyFont: "'Plus Jakarta Sans', sans-serif",
    buttonFont: "'Plus Jakarta Sans', sans-serif",
    accentFont: 'Cinzel, Georgia, serif',
  },
  {
    id: 'modern-commerce',
    name: 'Modern Commerce',
    vibe: 'Clean & versatile',
    brandFont: "'Plus Jakarta Sans', sans-serif",
    headingFont: "'Plus Jakarta Sans', sans-serif",
    subheadingFont: 'Inter, sans-serif',
    bodyFont: 'Inter, sans-serif',
    buttonFont: "'Plus Jakarta Sans', sans-serif",
    accentFont: "'Space Grotesk', sans-serif",
  },
  {
    id: 'bold-geometric',
    name: 'Bold Geometric',
    vibe: 'Streetwear & drops',
    brandFont: "'Space Grotesk', sans-serif",
    headingFont: "'Space Grotesk', sans-serif",
    subheadingFont: "'DM Sans', sans-serif",
    bodyFont: "'DM Sans', sans-serif",
    buttonFont: "'Space Grotesk', sans-serif",
    accentFont: "'Space Mono', monospace",
  },
  {
    id: 'warm-artisan',
    name: 'Warm Artisan',
    vibe: 'Home, craft & food',
    brandFont: 'Fraunces, Georgia, serif',
    headingFont: 'Fraunces, Georgia, serif',
    subheadingFont: 'Lato, sans-serif',
    bodyFont: 'Lato, sans-serif',
    buttonFont: 'Lato, sans-serif',
    accentFont: 'Lora, Georgia, serif',
  },
  {
    id: 'tech-studio',
    name: 'Tech Studio',
    vibe: 'Hardware & gadgets',
    brandFont: 'Sora, sans-serif',
    headingFont: 'Sora, sans-serif',
    subheadingFont: 'Inter, sans-serif',
    bodyFont: 'Inter, sans-serif',
    buttonFont: 'Sora, sans-serif',
    accentFont: "'JetBrains Mono', monospace",
  },
  {
    id: 'minimal-nordic',
    name: 'Minimal Nordic',
    vibe: 'Airy Scandinavian',
    brandFont: "'Albert Sans', sans-serif",
    headingFont: "'DM Sans', sans-serif",
    subheadingFont: 'Karla, sans-serif',
    bodyFont: 'Inter, sans-serif',
    buttonFont: "'DM Sans', sans-serif",
    accentFont: 'Karla, sans-serif',
  },
];
