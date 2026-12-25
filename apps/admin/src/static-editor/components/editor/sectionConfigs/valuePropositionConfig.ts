import type { SectionConfig } from './types';

export const valuePropositionConfig: SectionConfig = {
  type: 'ValueProposition',
  name: 'Value Proposition Bar',
  category: 'conversion',
  description: 'Display store guarantees such as free shipping, easy returns, and warranty.',
  layouts: [
    { id: 'cards', label: 'Trust Cards', description: 'Framed cards across a responsive grid' },
    { id: 'strip', label: 'Minimal Strip', description: 'Bordered inline feature bar' },
  ],
  getTabs: () => [
    {
      id: 'content',
      label: 'Content',
      groups: [
        {
          id: 'header',
          label: 'Heading (Optional)',
          fields: [
            { key: 'heading', label: 'Section Heading', type: 'text', placeholder: 'Why Shop With Us' },
          ],
        },
        {
          id: 'pillars',
          label: 'Value Pillars',
          fields: [
            {
              key: 'items',
              label: 'Trust Pillars',
              type: 'list',
              addLabel: 'Add Pillar',
              itemLabel: (item: any) => item.title || 'Trust Pillar',
              defaultItem: {
                title: 'Fast Free Shipping',
                description: 'Complimentary delivery on qualifying orders.',
                icon: { name: 'Truck', size: 20 },
              },
              listFields: [
                { key: 'icon', label: 'Icon', type: 'icon' },
                { key: 'title', label: 'Title', type: 'text' },
                { key: 'description', label: 'Description', type: 'textarea' },
              ],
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
            { key: 'bgColor', label: 'Section Background', type: 'color', defaultValue: 'inherit' },
            { key: 'cardBg', label: 'Card Surface', type: 'color', defaultValue: 'inherit' },
            { key: 'iconColor', label: 'Icon Color', type: 'color', defaultValue: 'inherit' },
            { key: 'headingColor', label: 'Title Color', type: 'color', defaultValue: 'inherit' },
            { key: 'textColor', label: 'Description Color', type: 'color', defaultValue: 'inherit' },
          ],
        },
      ],
    },
  ],
  defaultProps: {
    selectedLayout: 'cards',
    heading: '',
    bgColor: 'inherit',
    cardBg: 'inherit',
    iconColor: 'inherit',
    headingColor: 'inherit',
    textColor: 'inherit',
  },
};
