import type { StoreProjectManifest } from './schema';

export type StarterTemplateId = 'minimal' | 'boutique' | 'catalog';

export interface StarterSeedProduct {
  title: string;
  handle: string;
  descriptionHtml: string;
  collectionHandle: string;
  priceMinor: number; // paise / cents
  compareAtMinor?: number;
  imageUrl: string;
  variants: Array<{ title: string; sku: string; priceMinor: number; inventoryQty: number }>;
}

export interface StarterProjectBundle {
  manifest: StoreProjectManifest;
  collections: Array<{ title: string; handle: string; description: string }>;
  products: StarterSeedProduct[];
}

export function buildStarterProjectBundle(input: {
  templateId: StarterTemplateId;
  storeName: string;
  currency: string;
  contactEmail?: string;
}): StarterProjectBundle {
  const { templateId, storeName, currency, contactEmail } = input;
  const year = new Date().getFullYear();

  const paletteByTemplate = {
    minimal: {
      colors: {
        background: '#FFFFFF',
        surface: '#F8FAFC',
        text: '#0F172A',
        mutedText: '#475569',
        primary: '#0F172A',
        primaryForeground: '#FFFFFF',
        accent: '#2563EB',
        border: '#E2E8F0',
      },
      typography: { headingFont: 'Plus Jakarta Sans', bodyFont: 'Inter', baseSizePx: 16 },
      layout: { containerMaxWidthPx: 1280, borderRadiusPx: 10, buttonStyle: 'solid' as const },
    },
    boutique: {
      colors: {
        background: '#FAF8F5',
        surface: '#F3EFE9',
        text: '#1C1917',
        mutedText: '#57534E',
        primary: '#7C2D12',
        primaryForeground: '#FFFBEB',
        accent: '#B45309',
        border: '#E7E5E4',
      },
      typography: { headingFont: 'Playfair Display', bodyFont: 'DM Sans', baseSizePx: 16 },
      layout: { containerMaxWidthPx: 1240, borderRadiusPx: 4, buttonStyle: 'outline' as const },
    },
    catalog: {
      colors: {
        background: '#FFFFFF',
        surface: '#F1F5F9',
        text: '#111827',
        mutedText: '#6B7280',
        primary: '#059669',
        primaryForeground: '#FFFFFF',
        accent: '#0D9488',
        border: '#E5E7EB',
      },
      typography: { headingFont: 'Space Grotesk', bodyFont: 'Inter', baseSizePx: 15 },
      layout: { containerMaxWidthPx: 1360, borderRadiusPx: 12, buttonStyle: 'pill' as const },
    },
  }[templateId];

  const manifest: StoreProjectManifest = {
    schemaVersion: 1,
    templateId,
    store: {
      name: storeName,
      currency,
      locale: currency === 'INR' ? 'en-IN' : 'en-US',
      contactEmail,
    },
    tokens: paletteByTemplate,
    header: {
      logoText: storeName,
      logoUrl: '',
      sticky: true,
      showSearch: true,
      showAnnouncement: true,
      announcementText: `Welcome to ${storeName} — Fast dispatch & easy returns`,
      announcementHref: '/collections/new-arrivals',
      links: [
        { id: 'nav-home', label: 'Home', href: '/' },
        { id: 'nav-new', label: 'New Arrivals', href: '/collections/new-arrivals' },
        { id: 'nav-best', label: 'Best Sellers', href: '/collections/best-sellers' },
        { id: 'nav-about', label: 'About', href: '/pages/about' },
        { id: 'nav-contact', label: 'Contact', href: '/pages/contact' },
      ],
    },
    footer: {
      tagline: `${storeName} — thoughtfully curated essentials delivered to your doorstep.`,
      copyrightText: `© ${year} ${storeName}. Powered by BillionBiz.`,
      showNewsletter: true,
      columns: [
        {
          id: 'col-shop',
          title: 'Shop',
          links: [
            { id: 'f-all', label: 'All Products', href: '/collections/all' },
            { id: 'f-new', label: 'New Arrivals', href: '/collections/new-arrivals' },
            { id: 'f-best', label: 'Best Sellers', href: '/collections/best-sellers' },
          ],
        },
        {
          id: 'col-company',
          title: 'Store',
          links: [
            { id: 'f-about', label: 'Our Story', href: '/pages/about' },
            { id: 'f-contact', label: 'Contact Us', href: '/pages/contact' },
          ],
        },
      ],
    },
    pages: {
      home: {
        id: 'page-home',
        slug: 'home',
        title: 'Home',
        seoTitle: `${storeName} — Official Store`,
        seoDescription: `Shop the latest collection from ${storeName}.`,
        sections: [
          {
            id: 'sec-hero',
            type: 'hero_banner',
            visible: true,
            props: {
              eyebrow: 'NEW SEASON COLLECTION',
              headline: `Everyday essentials crafted for ${storeName}`,
              subheadline:
                'Customize this headline, swap images, reorder sections, and publish live in one click from your BillionBiz visual editor.',
              primaryCtaLabel: 'Shop New Arrivals',
              primaryCtaHref: '/collections/new-arrivals',
              secondaryCtaLabel: 'Explore Best Sellers',
              secondaryCtaHref: '/collections/best-sellers',
              imageUrl: '',
              alignment: templateId === 'boutique' ? 'center' : 'split',
              overlayOpacity: 0.15,
            },
          },
          {
            id: 'sec-trust',
            type: 'trust_badges',
            visible: true,
            props: {
              items: [
                {
                  icon: 'truck',
                  title: 'Fast Dispatch',
                  description: 'Ships within 24–48 business hours.',
                },
                {
                  icon: 'shield',
                  title: 'Secure Checkout',
                  description: 'Encrypted payments & buyer protection.',
                },
                {
                  icon: 'refresh',
                  title: 'Easy Returns',
                  description: 'Hassle-free 7-day replacement guarantee.',
                },
              ],
            },
          },
          {
            id: 'sec-featured',
            type: 'featured_products',
            visible: true,
            props: {
              title: 'Featured Products',
              subtitle: 'Handpicked favorites from our starter catalog.',
              collectionHandle: 'new-arrivals',
              limit: 4,
              columns: templateId === 'catalog' ? '4' : '3',
              showQuickAdd: true,
            },
          },
          {
            id: 'sec-story',
            type: 'image_with_text',
            visible: true,
            props: {
              eyebrow: 'OUR STORY',
              heading: `Why shoppers choose ${storeName}`,
              body: 'Share what makes your products stand out—materials, craftsmanship, or your mission. Every block here is editable directly inside the live preview.',
              imageUrl: '',
              imagePosition: 'left',
              ctaLabel: 'Read Our Story',
              ctaHref: '/pages/about',
            },
          },
          {
            id: 'sec-reviews',
            type: 'testimonials',
            visible: true,
            props: {
              title: 'What Our Customers Say',
              items: [
                {
                  quote:
                    'Lightning-fast checkout and outstanding product quality. Arrived right on time!',
                  author: 'Ananya R.',
                  role: 'Verified Buyer',
                  rating: 5,
                },
                {
                  quote: 'Clean packaging and exactly as pictured. Will definitely order again.',
                  author: 'Karthik M.',
                  role: 'Verified Buyer',
                  rating: 5,
                },
              ],
            },
          },
          {
            id: 'sec-newsletter',
            type: 'newsletter_signup',
            visible: true,
            props: {
              heading: 'Join the insider list',
              subtext: 'Get early access to drops, private offers, and store updates.',
              buttonLabel: 'Subscribe',
            },
          },
        ],
      },
      about: {
        id: 'page-about',
        slug: 'about',
        title: 'About Us',
        seoTitle: `About | ${storeName}`,
        sections: [
          {
            id: 'sec-about-body',
            type: 'rich_text',
            visible: true,
            props: {
              heading: `About ${storeName}`,
              bodyMarkdown: `Welcome to **${storeName}**. Replace this text in the Visual Editor to tell customers your story, values, and craftsmanship.`,
              alignment: 'left',
            },
          },
        ],
      },
      contact: {
        id: 'page-contact',
        slug: 'contact',
        title: 'Contact',
        seoTitle: `Contact | ${storeName}`,
        sections: [
          {
            id: 'sec-contact-body',
            type: 'rich_text',
            visible: true,
            props: {
              heading: 'Get in Touch',
              bodyMarkdown: `Have a question about an order or product? Reach out to us at **${contactEmail ?? 'support@store.example'}** and we will reply within 24 hours.`,
              alignment: 'left',
            },
          },
        ],
      },
    },
  };

  const priceMultiplier = currency === 'INR' ? 100 : 1; // INR in paise (₹1499 -> 149900), USD in cents ($29 -> 2900)
  const baseUnit = currency === 'INR' ? 149900 : 2900;

  return {
    manifest,
    collections: [
      {
        title: 'New Arrivals',
        handle: 'new-arrivals',
        description: 'Freshly added items for this season.',
      },
      {
        title: 'Best Sellers',
        handle: 'best-sellers',
        description: 'Our most popular customer favorites.',
      },
    ],
    products: [
      {
        title: 'Signature Everyday Tote',
        handle: 'signature-everyday-tote',
        descriptionHtml:
          '<p>Heavyweight woven canvas tote built for daily work and weekend errands.</p>',
        collectionHandle: 'new-arrivals',
        priceMinor: baseUnit,
        compareAtMinor: Math.round(baseUnit * 1.25),
        imageUrl:
          'https://images.unsplash.com/photo-1544816155-12df9643f363?auto=format&fit=crop&w=900&q=80',
        variants: [
          { title: 'Sand / Standard', sku: 'TOTE-SND-01', priceMinor: baseUnit, inventoryQty: 25 },
          {
            title: 'Charcoal / Standard',
            sku: 'TOTE-CHR-01',
            priceMinor: baseUnit,
            inventoryQty: 18,
          },
        ],
      },
      {
        title: 'Artisan Ceramic Pour-Over Mug',
        handle: 'artisan-ceramic-mug',
        descriptionHtml:
          '<p>Hand-glazed stoneware mug with comfortable ergonomic handle and matte finish.</p>',
        collectionHandle: 'new-arrivals',
        priceMinor: Math.round(baseUnit * 0.65),
        imageUrl:
          'https://images.unsplash.com/photo-1514228742587-6b1558fcca3d?auto=format&fit=crop&w=900&q=80',
        variants: [
          {
            title: 'Speckled Cream / 320ml',
            sku: 'MUG-CRM-320',
            priceMinor: Math.round(baseUnit * 0.65),
            inventoryQty: 40,
          },
        ],
      },
      {
        title: 'Minimalist Desk Organizer Set',
        handle: 'minimalist-desk-organizer',
        descriptionHtml:
          '<p>Clean anodized aluminum tray and pen dock designed for clutter-free focus.</p>',
        collectionHandle: 'best-sellers',
        priceMinor: Math.round(baseUnit * 1.4),
        imageUrl:
          'https://images.unsplash.com/photo-1507473885765-e6ed057f782c?auto=format&fit=crop&w=900&q=80',
        variants: [
          {
            title: 'Matte Black',
            sku: 'DSK-BLK-01',
            priceMinor: Math.round(baseUnit * 1.4),
            inventoryQty: 15,
          },
          {
            title: 'Silver',
            sku: 'DSK-SLV-01',
            priceMinor: Math.round(baseUnit * 1.4),
            inventoryQty: 12,
          },
        ],
      },
      {
        title: 'Organic Cotton Classic Tee',
        handle: 'organic-cotton-classic-tee',
        descriptionHtml:
          '<p>Breathable 220 GSM combed organic cotton tee with a structured tailored fit.</p>',
        collectionHandle: 'best-sellers',
        priceMinor: Math.round(baseUnit * 0.85),
        compareAtMinor: Math.round(baseUnit * 1.1),
        imageUrl:
          'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80',
        variants: [
          {
            title: 'Medium / White',
            sku: 'TEE-WHT-M',
            priceMinor: Math.round(baseUnit * 0.85),
            inventoryQty: 30,
          },
          {
            title: 'Large / White',
            sku: 'TEE-WHT-L',
            priceMinor: Math.round(baseUnit * 0.85),
            inventoryQty: 22,
          },
        ],
      },
    ],
  };
}
