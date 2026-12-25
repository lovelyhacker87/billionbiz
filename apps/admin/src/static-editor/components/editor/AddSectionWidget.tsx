// ============================================================
// ADD SECTION WIDGET (LANDING PAGE & ALL PAGES)
// Uses shared FloatingAddPicker (740x540 bottom-left,
// no blur, vertical category rail, minimal icon + label cards).
// ============================================================

import React, { useMemo } from 'react';
import {
  LayoutTemplate,
  ShoppingBag,
  FileText,
  Image,
  Tag,
  Sparkles,
  Mail,
  LayoutGrid,
  HelpCircle,
  Video,
  Quote,
  Award,
  ShieldCheck,
  MapPin,
  Columns2,
  AlignLeft,
  SlidersHorizontal,
} from 'lucide-react';
import { useLandingEditorStore } from '../../store/landingEditorStore';
import { useSiteStore } from '../../store/siteStore';
import {
  FloatingAddPicker,
  type FloatingAddPickerItem,
} from './ui/FloatingAddPicker';

interface SectionDef {
  type: string;
  name: string;
  desc: string;
  category: string;
  tags: string[];
  icon: React.FC<{ size?: number }>;
}

const SECTION_DEFS: SectionDef[] = [
  {
    type: 'HeroBanner',
    name: 'Hero Banner',
    desc: 'High-impact header banner with headline, call to action, and media',
    category: 'Hero',
    tags: ['hero', 'banner', 'heading', 'cta'],
    icon: LayoutTemplate,
  },
  {
    type: 'HeroCarousel',
    name: 'Hero Carousel',
    desc: 'Multi-slide banner with animated transitions and navigation dots',
    category: 'Hero',
    tags: ['carousel', 'slider', 'banner', 'slides'],
    icon: SlidersHorizontal,
  },
  {
    type: 'FeaturedCollection',
    name: 'Featured Collection',
    desc: 'Curated product grid or carousel with price badges and ratings',
    category: 'Products',
    tags: ['products', 'collection', 'storefront', 'shop', 'ecommerce'],
    icon: ShoppingBag,
  },
  {
    type: 'CategoryList',
    name: 'Category List',
    desc: 'Visual photo tiles for quick navigation to store product categories',
    category: 'Products',
    tags: ['categories', 'catalog', 'navigation', 'grid'],
    icon: LayoutGrid,
  },
  {
    type: 'ImageWithText',
    name: 'Image with Text',
    desc: 'Editorial split section pairing photography with copy',
    category: 'Content',
    tags: ['image', 'text', 'editorial', 'story', 'split'],
    icon: Columns2,
  },
  {
    type: 'RichText',
    name: 'Rich Text',
    desc: 'Centered headline with formatted statement and typography',
    category: 'Content',
    tags: ['text', 'typography', 'statement', 'mission', 'about'],
    icon: AlignLeft,
  },
  {
    type: 'BlogPosts',
    name: 'Blog Posts',
    desc: 'Latest editorial articles with cover images, dates, and snippets',
    category: 'Content',
    tags: ['blog', 'articles', 'news', 'journal', 'editorial'],
    icon: FileText,
  },
  {
    type: 'FAQ',
    name: 'FAQ Accordion',
    desc: 'Interactive expandable accordion for common customer questions',
    category: 'Content',
    tags: ['faq', 'accordion', 'questions', 'support', 'help'],
    icon: HelpCircle,
  },
  {
    type: 'Gallery',
    name: 'Photo Gallery',
    desc: 'Responsive multi-image gallery showcase with captions',
    category: 'Media',
    tags: ['gallery', 'photos', 'masonry', 'lookbook', 'images'],
    icon: Image,
  },
  {
    type: 'Video',
    name: 'Video Player',
    desc: 'Cinematic video block supporting YouTube, Vimeo, or MP4 playback',
    category: 'Media',
    tags: ['video', 'media', 'player', 'youtube', 'vimeo'],
    icon: Video,
  },
  {
    type: 'Testimonials',
    name: 'Testimonials',
    desc: 'Customer review quotes with 5-star ratings and avatars',
    category: 'Social Proof',
    tags: ['reviews', 'testimonials', 'ratings', 'social proof', 'quotes'],
    icon: Quote,
  },
  {
    type: 'LogoList',
    name: 'Logo Marquee',
    desc: 'Clean partner and press logo marquee establishing brand trust',
    category: 'Social Proof',
    tags: ['logos', 'partners', 'press', 'brands', 'marquee'],
    icon: Award,
  },
  {
    type: 'ValueProposition',
    name: 'Value Proposition Bar',
    desc: 'Store guarantees such as free shipping, returns, and warranty',
    category: 'Social Proof',
    tags: ['trust', 'badges', 'shipping', 'warranty', 'benefits'],
    icon: ShieldCheck,
  },
  {
    type: 'PricingTable',
    name: 'Pricing Table',
    desc: 'Side-by-side subscription or product tier comparison cards',
    category: 'Pricing',
    tags: ['pricing', 'plans', 'tiers', 'subscription', 'cost'],
    icon: Tag,
  },
  {
    type: 'PromoBanner',
    name: 'Promo Spotlight Banner',
    desc: 'Campaign banner with promo code badge and call to action',
    category: 'Marketing',
    tags: ['promo', 'sale', 'banner', 'coupon', 'offer'],
    icon: Sparkles,
  },
  {
    type: 'Newsletter',
    name: 'Newsletter Signup',
    desc: 'Email capture with discount incentive and button',
    category: 'Marketing',
    tags: ['newsletter', 'email', 'signup', 'subscribe', 'marketing'],
    icon: Mail,
  },
  {
    type: 'ContactForm',
    name: 'Contact Form',
    desc: 'Direct inquiry form with name, email, and message inputs',
    category: 'Contact',
    tags: ['contact', 'form', 'message', 'support', 'inquiry'],
    icon: Mail,
  },
  {
    type: 'Map',
    name: 'Location & Map',
    desc: 'Store locator map with address, phone, and business hours',
    category: 'Contact',
    tags: ['map', 'location', 'address', 'store', 'directions'],
    icon: MapPin,
  },
];

const CATEGORIES = [
  'All',
  'Hero',
  'Products',
  'Content',
  'Media',
  'Social Proof',
  'Pricing',
  'Marketing',
  'Contact',
];

export const AddSectionWidget: React.FC = () => {
  const {
    isAddSectionWidgetOpen,
    setAddSectionWidgetOpen,
    insertIndex,
    setInsertIndex,
    setSelectedSectionId,
    setRightSidebarOpen,
    selectedPageId: storeSelectedPageId,
  } = useLandingEditorStore();

  const selectedPageId = storeSelectedPageId || 'landing-page';
  const { pages, addSection } = useSiteStore();
  const activePage = pages.find((p) => p.id === selectedPageId) || pages[0];

  const items: FloatingAddPickerItem[] = useMemo(
    () =>
      SECTION_DEFS.map((sec) => {
        const Icon = sec.icon;
        return {
          id: sec.type,
          label: sec.name,
          description: sec.desc,
          category: sec.category,
          icon: <Icon size={16} />,
          keywords: sec.tags,
        };
      }),
    [],
  );

  const handleSelect = (item: FloatingAddPickerItem) => {
    if (!activePage) return;
    const targetIndex =
      insertIndex !== null && insertIndex !== undefined ? insertIndex : undefined;
    const newSectionId = addSection(activePage.id, item.id, targetIndex);
    setInsertIndex(null);
    setAddSectionWidgetOpen(false);

    setTimeout(() => {
      if (newSectionId) {
        setSelectedSectionId(newSectionId);
        setRightSidebarOpen(true);
      }
    }, 40);
  };

  return (
    <FloatingAddPicker
      isOpen={isAddSectionWidgetOpen}
      mode="section"
      title="Add Section"
      contextLabel={activePage?.name || 'Page'}
      items={items}
      categories={CATEGORIES}
      onSelect={handleSelect}
      onClose={() => setAddSectionWidgetOpen(false)}
    />
  );
};
