import type { SectionConfig } from './types';

export const promoBannerConfig: SectionConfig = {
  type: 'PromoBanner',
  name: 'Promotional Spotlight Banner',
  category: 'conversion',
  description: 'High-impact campaign banner with discount code badge, CTA button, and custom icon.',
  layouts: [
    { id: 'split', label: 'Split Media', description: 'Copy on left with product visual on right' },
    { id: 'centered', label: 'Centered Spotlight', description: 'Focused full-banner promotional card' },
  ],
  getTabs: () => [
    {
      id: 'content',
      label: 'Content',
      groups: [
        {
          id: 'copy',
          label: 'Campaign Copy',
          fields: [
            { key: 'eyebrow', label: 'Eyebrow Badge', type: 'text', defaultValue: 'Limited Release' },
            { key: 'heading', label: 'Headline', type: 'textarea', defaultValue: 'Seasonal Edit — Up to 30% Off' },
            { key: 'description', label: 'Description', type: 'textarea', defaultValue: 'Curated bestsellers crafted in small batches.' },
            { key: 'couponCode', label: 'Promo Code Pill', type: 'text', defaultValue: 'SHOUM30' },
          ],
        },
        {
          id: 'cta',
          label: 'Call To Action',
          fields: [
            { key: 'buttonText', label: 'Button Label', type: 'text', defaultValue: 'Shop the Drop' },
            { key: 'buttonLink', label: 'Button Link', type: 'url' },
            { key: 'buttonIcon', label: 'Button Icon', type: 'icon' },
          ],
        },
        {
          id: 'media',
          label: 'Banner Image',
          fields: [
            { key: 'image', label: 'Feature Image', type: 'image' },
          ],
        },
      ],
    },
    {
      id: 'design',
      label: 'Design',
      groups: [
        {
          id: 'colors',
          label: 'Colors',
          fields: [
            { key: 'bgColor', label: 'Banner Background', type: 'color', defaultValue: 'inherit' },
            { key: 'textColor', label: 'Text Color', type: 'color', defaultValue: '#ffffff' },
            { key: 'accentColor', label: 'Eyebrow Accent Color', type: 'color', defaultValue: '#ffffff' },
          ],
        },
      ],
    },
  ],
  defaultProps: {
    selectedLayout: 'split',
    eyebrow: 'Limited Release',
    heading: 'Seasonal Edit — Up to 30% Off',
    description: 'Curated bestsellers crafted in small batches. Free express delivery unlocked on every featured bundle.',
    couponCode: 'SHOUM30',
    buttonText: 'Shop the Drop',
    image: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=900&h=600&fit=crop',
  },
};
