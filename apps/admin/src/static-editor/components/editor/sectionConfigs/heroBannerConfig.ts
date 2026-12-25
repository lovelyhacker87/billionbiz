import type { SectionConfig } from './types';

export const heroBannerConfig: SectionConfig = {
  type: 'HeroBanner',
  name: 'Hero Banner',
  category: 'hero',
  description: 'A large banner to introduce your site or current promotion.',
  layouts: [
    { id: 'left', label: 'Split Left', description: 'Text on left, image on right' },
    { id: 'right', label: 'Split Right', description: 'Image on left, text on right' },
    { id: 'center', label: 'Centered', description: 'Text centered over image or color' },
    { id: 'full-bleed', label: 'Full-Bleed Backdrop', description: 'Full-width hero background image behind text & overlay header' },
  ],
  getTabs: (_selectedLayout = 'left') => {
    return [
      {
        id: 'content',
        label: 'Content',
        groups: [
          {
            id: 'text',
            label: 'Text Content',
            fields: [
              {
                key: 'badge',
                label: 'Badge Text',
                type: 'text',
                defaultValue: 'New Arrival',
              },
              {
                key: 'heading',
                label: 'Heading',
                type: 'textarea',
                defaultValue: 'Elevate Your Creative Workflow',
              },
              {
                key: 'description',
                label: 'Description',
                type: 'textarea',
                defaultValue: 'Discover the tools that empower professionals to build stunning digital experiences with ease.',
              },
            ],
          },
          {
            id: 'buttons',
            label: 'Buttons',
            fields: [
              {
                key: 'primaryBtn',
                label: 'Primary Button Text',
                type: 'text',
                defaultValue: 'Start Building Now',
              },
              {
                key: 'primaryBtnIcon',
                label: 'Primary Button Icon',
                type: 'icon',
              },
              {
                key: 'primaryBtnLink',
                label: 'Primary Button Link',
                type: 'url',
              },
              {
                key: 'secondaryBtn',
                label: 'Secondary Button Text',
                type: 'text',
                defaultValue: 'Explore Templates',
              },
              {
                key: 'secondaryBtnIcon',
                label: 'Secondary Button Icon',
                type: 'icon',
              },
              {
                key: 'secondaryBtnLink',
                label: 'Secondary Button Link',
                type: 'url',
              },
            ],
          },
          {
            id: 'media',
            label: 'Media & Full-Bleed Backdrop',
            fields: [
              {
                key: 'image',
                label: 'Hero Feature Image',
                type: 'image',
                defaultValue: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800&h=1000&fit=crop',
              },
              {
                key: 'bgImage',
                label: 'Full Section Background Image (Shows behind Header when transparent)',
                type: 'image',
                defaultValue: '',
              },
              {
                key: 'bgOverlayColor',
                label: 'Backdrop Overlay Tint',
                type: 'color',
                defaultValue: '#0f172a',
              },
              {
                key: 'bgOverlayOpacity',
                label: 'Backdrop Tint Opacity (%)',
                type: 'slider',
                min: 0,
                max: 85,
                defaultValue: 35,
              },
              {
                key: 'extendBehindHeader',
                label: 'Extend Hero Background Behind Header',
                type: 'toggle',
                defaultValue: false,
              },
              {
                key: 'minHeight',
                label: 'Minimum Hero Height (px)',
                type: 'slider',
                min: 380,
                max: 860,
                defaultValue: 600,
              },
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
              {
                key: 'bgColor',
                label: 'Section Background',
                type: 'color',
                defaultValue: 'inherit',
              },
              {
                key: 'headingColor',
                label: 'Heading Color',
                type: 'color',
                defaultValue: 'inherit',
              },
              {
                key: 'textColor',
                label: 'Description Color',
                type: 'color',
                defaultValue: 'inherit',
              },
              {
                key: 'badgeBg',
                label: 'Badge Background',
                type: 'color',
                defaultValue: 'inherit',
              },
              {
                key: 'badgeColor',
                label: 'Badge Text Color',
                type: 'color',
                defaultValue: 'inherit',
              },
              {
                key: 'primaryBtnBg',
                label: 'Primary Button Background',
                type: 'color',
                defaultValue: 'inherit',
              },
              {
                key: 'primaryBtnColor',
                label: 'Primary Button Text',
                type: 'color',
                defaultValue: 'inherit',
              },
              {
                key: 'secondaryBtnBg',
                label: 'Secondary Button Background',
                type: 'color',
                defaultValue: 'inherit',
              },
              {
                key: 'secondaryBtnColor',
                label: 'Secondary Button Text',
                type: 'color',
                defaultValue: 'inherit',
              },
            ],
          },
        ],
      },
    ];
  },
  defaultProps: {
    selectedLayout: 'left',
    badge: 'New Arrival',
    heading: 'Elevate Your Creative Workflow',
    description: 'Discover the tools that empower professionals to build stunning digital experiences with ease.',
    primaryBtn: 'Start Building Now',
    secondaryBtn: 'Explore Templates',
    image: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800&h=1000&fit=crop',
    bgColor: 'inherit',
    headingColor: 'inherit',
    textColor: 'inherit',
    badgeBg: 'inherit',
    badgeColor: 'inherit',
    primaryBtnBg: 'inherit',
    primaryBtnColor: 'inherit',
    secondaryBtnBg: 'inherit',
    secondaryBtnColor: 'inherit',
  },
};
