// ============================================================
// FOOTER COMPONENT PICKER
// Uses shared FloatingAddPicker (740x540 bottom-left,
// no blur, vertical category rail, minimal icon + label cards).
// ============================================================

import React, { useMemo } from 'react';
import {
  LayoutGrid,
  Heading,
  Type,
  Image,
  Gem,
  Sparkles,
  Menu,
  Share2,
  SquareCheck,
  Mail,
  Minus,
  MoveVertical,
  CreditCard,
  Copyright,
  Layers,
  PhoneCall,
  ShieldCheck,
  Smartphone,
  Globe,
  Code,
  MousePointerClick,
  ShoppingBag,
  Smile,
  List,
  MapPin,
} from 'lucide-react';
import { useEditorContextStore } from '../../../store/editorContextStore';
import {
  FOOTER_COMPONENT_DEFS,
  createNodeFromDef,
  findNodeById,
} from './footerTreeEngine';
import type { FooterNodeCategory, FooterTreeNode } from './footerTreeTypes';
import { createDefaultGroupLayout } from './footerTreeTypes';
import {
  FloatingAddPicker,
  type FloatingAddPickerItem,
} from '../ui/FloatingAddPicker';

const ICON_MAP: Record<string, React.FC<{ size?: number; color?: string; className?: string }>> = {
  LayoutGrid,
  Heading,
  Type,
  Image,
  Gem,
  Sparkles,
  Smile,
  Menu,
  List,
  MapPin,
  Share2,
  SquareCheck,
  Mail,
  Minus,
  MoveVertical,
  Space: MoveVertical,
  CreditCard,
  Copyright,
  Layers,
  PhoneCall,
  ShieldCheck,
  Smartphone,
  Globe,
  Code,
  MousePointerClick,
  ShoppingBag,
};

const CATEGORY_LABELS: Record<FooterNodeCategory, string> = {
  layout: 'Layout',
  content: 'Content',
  navigation: 'Navigation',
  actions: 'Actions',
  forms: 'Forms',
  'store-info': 'Store Info',
  structure: 'Structure',
};

const BLOCK_ORDER_PRIORITY: Record<string, number> = {
  group: 1,
  logo: 2,
  icon: 3,
  button: 4,
  'column-links': 5,
  'map-preview': 6,
  heading: 7,
  text: 8,
  image: 9,
  newsletter: 10,
  'social-links': 11,
  'contact-info': 12,
  'policy-links': 13,
  'payment-icons': 14,
  copyright: 15,
  'trust-badge': 16,
  'app-download': 17,
  localization: 18,
  'custom-html': 19,
  divider: 20,
  spacer: 21,
  'link-list': 22,
};

export const FooterComponentPicker: React.FC = () => {
  const {
    isFooterComponentPickerOpen,
    footerPickerTargetParentId,
    footerPickerTargetIndex,
    closeFooterComponentPicker,
    addFooterTreeNode,
    footerTree,
  } = useEditorContextStore();

  const parentNode = useMemo(() => {
    if (!footerPickerTargetParentId) return null;
    return findNodeById(footerTree, footerPickerTargetParentId);
  }, [footerTree, footerPickerTargetParentId]);

  const parentType: 'root' | 'group' = parentNode ? 'group' : 'root';
  const parentName = parentNode ? parentNode.name : 'Footer';

  const items: FloatingAddPickerItem[] = useMemo(() => {
    // Hide legacy alias `link-list` from picker so users only see the unified `Column Links` block
    const allowed = FOOTER_COMPONENT_DEFS.filter(
      (def) => def.nodeType !== 'link-list' && def.allowedParents.includes(parentType),
    );
    const sorted = [...allowed].sort(
      (a, b) => (BLOCK_ORDER_PRIORITY[a.nodeType] ?? 99) - (BLOCK_ORDER_PRIORITY[b.nodeType] ?? 99),
    );
    return sorted.map((def) => {
      const Icon = ICON_MAP[def.icon] || Layers;
      return {
        id: def.nodeType,
        label: def.name,
        description: def.description,
        category: CATEGORY_LABELS[def.category] || 'Content',
        icon: <Icon size={16} />,
      };
    });
  }, [parentType]);

  const categories = useMemo(() => {
    const ordered: FooterNodeCategory[] = [
      'layout',
      'content',
      'navigation',
      'actions',
      'forms',
      'store-info',
      'structure',
    ];
    const present = new Set(items.map((i) => i.category).filter(Boolean));
    return ['All', ...ordered.map((c) => CATEGORY_LABELS[c]).filter((lbl) => present.has(lbl))];
  }, [items]);

  const handleSelect = (item: FloatingAddPickerItem) => {
    const def = FOOTER_COMPONENT_DEFS.find((d) => d.nodeType === item.id);
    if (!def) return;

    let overrides: Partial<FooterTreeNode> | undefined = undefined;
    if (def.nodeType === 'group') {
      const isParentHorizontal = parentNode?.layout?.direction === 'horizontal';
      if (isParentHorizontal || !parentNode) {
        overrides = {
          layout: {
            ...createDefaultGroupLayout('vertical'),
            gap: 16,
            crossAxisAlignment: 'start',
            width: { mode: 'fill' },
          },
        };
      }
    }

    const newNode = createNodeFromDef(def, { ...overrides, name: def.name });
    addFooterTreeNode(newNode, footerPickerTargetParentId, footerPickerTargetIndex);
  };

  return (
    <FloatingAddPicker
      isOpen={isFooterComponentPickerOpen}
      mode="block"
      title="Add Block"
      contextLabel={parentName}
      items={items}
      categories={categories}
      onSelect={handleSelect}
      onClose={closeFooterComponentPicker}
    />
  );
};
