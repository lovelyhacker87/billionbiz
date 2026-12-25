// ============================================================
// HEADER BLOCK ARCHITECTURE — CATALOG, HELPERS & MIGRATION
// Unified block-based system matching PDP & Footer Group nesting
// Strictly 3 Header Sections: Announcement Bar, Header Navbar, Custom Section
// Zero Action Containers: Every icon & widget is an independent block
// ============================================================

import type { HeaderElement, HeaderElementType, HeaderRow, HeaderRowType } from './types';

export type HeaderBlockCategory =
  | 'All'
  | 'Structure'
  | 'Brand & Navigation'
  | 'Icons & Actions'
  | 'Content & Utility';

export interface HeaderBlockDefinition {
  type: HeaderElementType;
  label: string;
  description: string;
  category: Exclude<HeaderBlockCategory, 'All'>;
  defaultZone: 'left' | 'center' | 'right';
  supportsChildren?: boolean;
  defaultProps: Record<string, any>;
}

export interface HeaderSectionDefinition {
  type: Extract<HeaderRowType, 'announcement' | 'primary-nav' | 'custom-section'>;
  name: string;
  description: string;
  singleton?: boolean;
}

/** Strictly 3 allowed section types in Header Add Section */
export const HEADER_SECTION_CATALOG: HeaderSectionDefinition[] = [
  {
    type: 'announcement',
    name: 'Announcement Bar',
    description: 'Promotional strip with marquee, carousel slides, countdown timer, or notice.',
  },
  {
    type: 'primary-nav',
    name: 'Header Navbar',
    description: 'Primary navigation bar with Logo, Navigation (inline or below), Search, and Blocks.',
    singleton: true,
  },
  {
    type: 'custom-section',
    name: 'Custom Code',
    description: 'Embed custom HTML snippets, promo strips, or trust bars inside the header.',
  },
];

/** Ordered categories in Header Add Block picker */
export const HEADER_BLOCK_CATEGORIES: HeaderBlockCategory[] = [
  'All',
  'Structure',
  'Brand & Navigation',
  'Icons & Actions',
  'Content & Utility',
];

/** Master catalog of Header blocks — Group is always first */
export const HEADER_BLOCK_CATALOG: HeaderBlockDefinition[] = [
  {
    type: 'group',
    label: 'Group Container',
    description: 'Nest multiple blocks horizontally or vertically with shared spacing & styling.',
    category: 'Structure',
    defaultZone: 'right',
    supportsChildren: true,
    defaultProps: {
      direction: 'row',
      wrap: false,
      alignItems: 'center',
      justifyContent: 'flex-start',
      gap: 12,
      paddingX: 0,
      paddingY: 0,
      bgColor: 'transparent',
      borderColor: 'transparent',
      borderWidth: 0,
      borderRadius: 8,
    },
  },
  {
    type: 'logo',
    label: 'Logo',
    description: 'Store brand mark, wordmark, or custom logo image linking home.',
    category: 'Brand & Navigation',
    defaultZone: 'left',
    defaultProps: {
      logoType: 'text',
      text: 'BillionBiz',
      tagline: '',
      desktopWidth: 150,
      tabletWidth: 130,
      mobileWidth: 108,
      link: '/',
    },
  },
  {
    type: 'navigation',
    label: 'Navigation',
    description: 'Top links with dropdowns & mega menus. Place inline or in a row below navbar.',
    category: 'Brand & Navigation',
    defaultZone: 'center',
    defaultProps: {
      placement: 'inline',
      alignment: 'center',
      itemGap: 24,
      fontSize: 14,
      fontWeight: 500,
      hoverStyle: 'underline',
      links: [
        { id: 'nav-home', label: 'Home', url: '/' },
        { id: 'nav-shop', label: 'Shop', url: '/shop' },
        { id: 'nav-collections', label: 'Collections', url: '/collections' },
        { id: 'nav-about', label: 'About Us', url: '/about' },
        { id: 'nav-contact', label: 'Contact', url: '/contact' },
      ],
    },
  },
  {
    type: 'search',
    label: 'Search Bar',
    description: 'Instant product search trigger icon or live inline search bar.',
    category: 'Icons & Actions',
    defaultZone: 'right',
    defaultProps: {
      mode: 'icon',
      placeholder: 'Search products...',
      searchSource: 'products',
      showCategoryFilter: false,
      barWidth: 260,
      iconType: 'search',
      iconSize: 20,
    },
  },
  {
    type: 'icon-cart',
    label: 'Cart',
    description: 'Standalone shopping bag/cart trigger with customizable icon and count badge.',
    category: 'Icons & Actions',
    defaultZone: 'right',
    defaultProps: {
      iconType: 'shopping-bag',
      iconSize: 20,
      showBadge: true,
      badgeCount: 3,
      showLabel: false,
      label: 'Bag',
      showSubtotal: false,
      url: '/cart',
      action: 'drawer',
      colorMode: 'inherit',
      color: '',
      badgeBgColor: '#0f172a',
      badgeTextColor: '#ffffff',
    },
  },
  {
    type: 'icon-account',
    label: 'Account',
    description: 'Customer profile & sign-in icon block with optional label.',
    category: 'Icons & Actions',
    defaultZone: 'right',
    defaultProps: {
      iconType: 'user',
      iconSize: 20,
      showLabel: false,
      label: 'Account',
      url: '/account',
      colorMode: 'inherit',
      color: '',
    },
  },
  {
    type: 'icon-wishlist',
    label: 'Wishlist',
    description: 'Saved items heart icon block with optional counter badge.',
    category: 'Icons & Actions',
    defaultZone: 'right',
    defaultProps: {
      iconType: 'heart',
      iconSize: 20,
      showBadge: false,
      badgeCount: 2,
      showLabel: false,
      label: 'Wishlist',
      url: '/wishlist',
      colorMode: 'inherit',
      color: '',
    },
  },
  {
    type: 'icon-custom',
    label: 'Icon Link',
    description: 'Add any library or uploaded SVG icon linking to a store page or URL.',
    category: 'Icons & Actions',
    defaultZone: 'right',
    defaultProps: {
      iconType: 'sparkles',
      iconSize: 20,
      showLabel: false,
      label: 'Store Locator',
      url: '/stores',
      showBadge: false,
      badgeCount: '',
      colorMode: 'inherit',
      color: '',
    },
  },
  {
    type: 'cta',
    label: 'Button',
    description: 'Themed Primary, Secondary, or Ghost call-to-action button.',
    category: 'Icons & Actions',
    defaultZone: 'right',
    defaultProps: {
      text: 'Shop Now',
      url: '/shop',
      variant: 'primary',
      size: 'sm',
      showIcon: false,
      iconType: 'arrow-right',
      iconPosition: 'right',
    },
  },
  {
    type: 'menu',
    label: 'Menu Drawer Trigger',
    description: 'Hamburger toggle button opening the mobile or full-screen drawer.',
    category: 'Brand & Navigation',
    defaultZone: 'left',
    defaultProps: {
      iconType: 'menu',
      iconSize: 20,
      showLabel: false,
      label: 'Menu',
      drawerPosition: 'left',
      drawerBgColor: '#ffffff',
      drawerTextColor: '#0f172a',
      showSearchInDrawer: true,
      showWishlistInDrawer: true,
      showCtaInDrawer: true,
      showLocalizationInDrawer: false,
      drawerCtaText: 'Shop All',
      drawerCtaUrl: '/shop',
    },
  },
  {
    type: 'text',
    label: 'Text / Promo Notice',
    description: 'Inline text snippet, support line, or promotional link.',
    category: 'Content & Utility',
    defaultZone: 'left',
    defaultProps: {
      text: 'Free worldwide express shipping over $99',
      url: '/shipping',
      showIcon: true,
      iconType: 'truck',
      fontSize: 13,
      fontWeight: 500,
    },
  },
  {
    type: 'localization',
    label: 'Language & Currency',
    description: 'Compact region, language, and multi-currency switcher.',
    category: 'Content & Utility',
    defaultZone: 'right',
    defaultProps: {
      showCountryFlag: true,
      defaultCurrency: 'USD ($)',
      defaultLanguage: 'English',
      style: 'compact',
    },
  },
  {
    type: 'social-links',
    label: 'Social Icons',
    description: 'Compact row of brand social media icon links.',
    category: 'Content & Utility',
    defaultZone: 'right',
    defaultProps: {
      platforms: ['instagram', 'tiktok', 'youtube'],
      iconSize: 16,
      gap: 10,
    },
  },
  {
    type: 'divider',
    label: 'Vertical Divider',
    description: 'Subtle hairline separator between header blocks.',
    category: 'Structure',
    defaultZone: 'right',
    defaultProps: {
      height: 18,
      thickness: 1,
      color: 'rgba(148, 163, 184, 0.35)',
    },
  },
  {
    type: 'spacer',
    label: 'Flexible Spacer',
    description: 'Flexible or fixed-width gap to push neighboring blocks apart.',
    category: 'Structure',
    defaultZone: 'center',
    defaultProps: {
      mode: 'flex',
      widthPx: 24,
    },
  },
];

export function getHeaderBlockDefinition(type: string): HeaderBlockDefinition | undefined {
  if (type === 'navigation-menu' || type === 'primary-nav') {
    return HEADER_BLOCK_CATALOG.find((b) => b.type === 'navigation');
  }
  if (type === 'cart') return HEADER_BLOCK_CATALOG.find((b) => b.type === 'icon-cart');
  if (type === 'account') return HEADER_BLOCK_CATALOG.find((b) => b.type === 'icon-account');
  if (type === 'wishlist') return HEADER_BLOCK_CATALOG.find((b) => b.type === 'icon-wishlist');
  return HEADER_BLOCK_CATALOG.find((b) => b.type === type);
}

export function createHeaderElement(
  type: HeaderElementType,
  name?: string,
  overrideProps: Record<string, any> = {},
  zone?: 'left' | 'center' | 'right',
): HeaderElement {
  const def = getHeaderBlockDefinition(type);
  const id = `el-${type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
  return {
    id,
    type,
    name: name || def?.label || type,
    zone: zone || def?.defaultZone || 'right',
    isVisible: true,
    props: {
      ...(def ? JSON.parse(JSON.stringify(def.defaultProps)) : {}),
      ...overrideProps,
    },
    ...(type === 'group' ? { children: [] } : {}),
  };
}

/**
 * Recursively find any HeaderElement by ID within a row's elements tree
 */
export function findHeaderElementById(
  elements: HeaderElement[] | undefined,
  targetId: string,
): HeaderElement | undefined {
  if (!elements || !targetId) return undefined;
  for (const el of elements) {
    if (el.id === targetId) return el;
    if (el.children && el.children.length > 0) {
      const found = findHeaderElementById(el.children, targetId);
      if (found) return found;
    }
  }
  return undefined;
}

/** Recursively collect every element in a flattened list */
export function flattenHeaderElements(elements: HeaderElement[] | undefined): HeaderElement[] {
  if (!elements) return [];
  const out: HeaderElement[] = [];
  for (const el of elements) {
    out.push(el);
    if (el.children && el.children.length > 0) {
      out.push(...flattenHeaderElements(el.children));
    }
  }
  return out;
}

/** Recursively update a HeaderElement (preserving nested props merges) */
export function updateHeaderElementDeep(
  elements: HeaderElement[],
  elementId: string,
  updates: Partial<HeaderElement>,
): HeaderElement[] {
  return elements.map((el) => {
    if (el.id === elementId) {
      return {
        ...el,
        ...updates,
        props: updates.props ? { ...el.props, ...updates.props } : el.props,
      };
    }
    if (el.children && el.children.length > 0) {
      return {
        ...el,
        children: updateHeaderElementDeep(el.children, elementId, updates),
      };
    }
    return el;
  });
}

/** Recursively toggle visibility of any HeaderElement */
export function toggleHeaderElementVisibilityDeep(
  elements: HeaderElement[],
  elementId: string,
): HeaderElement[] {
  return elements.map((el) => {
    if (el.id === elementId) {
      return { ...el, isVisible: el.isVisible === false ? true : false };
    }
    if (el.children && el.children.length > 0) {
      return {
        ...el,
        children: toggleHeaderElementVisibilityDeep(el.children, elementId),
      };
    }
    return el;
  });
}

/** Recursively delete any non-locked HeaderElement (including inside nested groups) */
export function deleteHeaderElementDeep(
  elements: HeaderElement[],
  elementId: string,
): HeaderElement[] {
  const result: HeaderElement[] = [];
  for (const el of elements) {
    if (el.id === elementId) {
      if (el.isLocked) {
        result.push(el); // locked blocks stay
      }
      continue;
    }
    if (el.children && el.children.length > 0) {
      result.push({
        ...el,
        children: deleteHeaderElementDeep(el.children, elementId),
      });
    } else {
      result.push(el);
    }
  }
  return result;
}

/** Assign deep new unique IDs when duplicating a element/group tree */
function cloneElementWithNewIds(el: HeaderElement, isRoot = true): HeaderElement {
  const clonedId = `el-${el.type}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  return {
    ...JSON.parse(JSON.stringify(el)),
    id: clonedId,
    name: isRoot ? `${el.name} (Copy)` : el.name,
    isLocked: false,
    ...(el.children
      ? { children: el.children.map((child) => cloneElementWithNewIds(child, false)) }
      : {}),
  };
}

/** Recursively duplicate any HeaderElement and return { elements, duplicated } */
export function duplicateHeaderElementDeep(
  elements: HeaderElement[],
  elementId: string,
): { elements: HeaderElement[]; duplicated?: HeaderElement } {
  let duplicated: HeaderElement | undefined;
  const next: HeaderElement[] = [];
  for (const el of elements) {
    if (el.id === elementId) {
      duplicated = cloneElementWithNewIds(el, true);
      next.push(el, duplicated);
    } else if (el.children && el.children.length > 0) {
      const sub = duplicateHeaderElementDeep(el.children, elementId);
      if (sub.duplicated) duplicated = sub.duplicated;
      next.push({ ...el, children: sub.elements });
    } else {
      next.push(el);
    }
  }
  return { elements: next, duplicated };
}

/** Recursively extract and remove an element by ID so it can be moved safely */
function extractHeaderElementDeep(
  elements: HeaderElement[],
  elementId: string,
): { elements: HeaderElement[]; extracted?: HeaderElement } {
  let extracted: HeaderElement | undefined;
  const remaining: HeaderElement[] = [];
  for (const el of elements) {
    if (el.id === elementId) {
      extracted = el;
      continue;
    }
    if (el.children && el.children.length > 0) {
      const sub = extractHeaderElementDeep(el.children, elementId);
      if (sub.extracted) extracted = sub.extracted;
      remaining.push({ ...el, children: sub.elements });
    } else {
      remaining.push(el);
    }
  }
  return { elements: remaining, extracted };
}

/** Check if targetContainerId is inside candidateParent subtree (prevents self/cycle drop) */
function containsHeaderElementId(el: HeaderElement, targetId: string): boolean {
  if (el.id === targetId) return true;
  return (el.children || []).some((child) => containsHeaderElementId(child, targetId));
}

/** Move an existing element cleanly inside a target container (`el-menubar`, `group`, or root) */
export function moveHeaderElementDeep(
  elements: HeaderElement[],
  elementId: string,
  targetContainerId?: string,
  insertIndex?: number,
): HeaderElement[] {
  if (targetContainerId === elementId) return elements;
  const { elements: cleaned, extracted } = extractHeaderElementDeep(elements, elementId);
  if (!extracted) return elements;
  if (targetContainerId && containsHeaderElementId(extracted, targetContainerId)) {
    return elements;
  }
  return insertHeaderElementDeep(cleaned, extracted, targetContainerId, insertIndex);
}

/** Default ordered block tree inside Menubar Drawer (fully independent & reorderable) */
export function createDefaultMenubarChildren(mp?: Record<string, any>): HeaderElement[] {
  return [
    {
      id: 'el-menubar-search',
      type: 'menubar-search',
      name: 'Search Bar',
      isVisible: mp?.showSearchInDrawer !== false,
      props: {
        placeholder: mp?.searchPlaceholder || 'Search products...',
        searchStyle: mp?.searchStyle || 'outlined',
        height: mp?.searchHeight ?? 40,
        radius: mp?.searchRadius ?? 8,
        iconType: mp?.searchIconType || 'search',
        customIconUrl: mp?.searchCustomIconUrl || '',
        showSubmitBtn: Boolean(mp?.searchShowSubmitBtn),
        submitLabel: mp?.searchSubmitLabel || 'Search',
      },
    },
    {
      id: 'el-menubar-nav',
      type: 'menubar-nav',
      name: 'Navigation',
      isVisible: true,
      props: {
        inheritHeaderLinks: true,
        links: [],
        submenuStyle: 'expanded',
        showDividers: true,
        fontSize: 15,
        fontWeight: 600,
        itemPaddingY: 10,
      },
    },
    {
      id: 'el-menubar-account',
      type: 'icon-account',
      name: 'Account',
      isVisible: mp?.showAccountInDrawer !== false,
      props: {
        iconType: 'user',
        iconSize: 16,
        showLabel: true,
        label: 'Account',
        url: '/account',
      },
    },
    {
      id: 'el-menubar-wishlist',
      type: 'icon-wishlist',
      name: 'Wishlist',
      isVisible: mp?.showWishlistInDrawer !== false,
      props: {
        iconType: 'heart',
        iconSize: 16,
        showLabel: true,
        label: 'Saved Wishlist',
        url: '/wishlist',
      },
    },
    {
      id: 'el-menubar-cta',
      type: 'cta',
      name: 'Button',
      isVisible: mp?.showCtaInDrawer !== false,
      props: {
        text: mp?.drawerCtaText || 'Shop All',
        url: mp?.drawerCtaUrl || '/shop',
        radius: mp?.drawerCtaRadius ?? 8,
        variant: 'primary',
      },
    },
  ];
}

/** Recursively append a new element to top-level or inside target parent group ID */
export function insertHeaderElementDeep(
  elements: HeaderElement[],
  newElement: HeaderElement,
  parentGroupId?: string,
  insertIndex?: number,
): HeaderElement[] {
  if (!parentGroupId) {
    const copy = [...elements];
    if (typeof insertIndex === 'number' && insertIndex >= 0 && insertIndex <= copy.length) {
      copy.splice(insertIndex, 0, newElement);
    } else {
      copy.push(newElement);
    }
    return copy;
  }
  return elements.map((el) => {
    if (el.id === parentGroupId) {
      const existing = el.children || [];
      const nextChildren = [...existing];
      if (typeof insertIndex === 'number' && insertIndex >= 0 && insertIndex <= nextChildren.length) {
        nextChildren.splice(insertIndex, 0, newElement);
      } else {
        nextChildren.push(newElement);
      }
      return { ...el, children: nextChildren };
    }
    if (el.children && el.children.length > 0) {
      return {
        ...el,
        children: insertHeaderElementDeep(el.children, newElement, parentGroupId, insertIndex),
      };
    }
    return el;
  });
}

/**
 * Migrate legacy bundled `actions` / `action-group` containers into individual standalone blocks
 * (`icon-wishlist`, `icon-account`, `icon-cart`, plus optional `cta`) and normalize `responsiveArrangement`
 * keys so zero bundled Action Containers ever persist or render.
 */
export function migrateHeaderRowBlocks(row: HeaderRow): HeaderRow {
  if (!row || !Array.isArray(row.elements)) return row;

  const hasLegacyActions = row.elements.some((e) => e.type === 'actions' || e.type === 'action-group');
  let nextElements: HeaderElement[] = row.elements;
  const legacyReplacementIds: string[] = [];

  if (hasLegacyActions) {
    const rebuilt: HeaderElement[] = [];
    for (const el of row.elements) {
      if (el.type === 'actions' || el.type === 'action-group') {
        const p = el.props || {};
        if (p.showWishlist !== false) {
          const wishEl: HeaderElement = {
            id: 'el-icon-wishlist',
            type: 'icon-wishlist',
            name: 'Wishlist',
            zone: el.zone || 'right',
            isVisible: true,
            props: {
              iconType: 'heart',
              iconSize: 20,
              showBadge: Boolean(p.wishlistItemCount),
              badgeCount: p.wishlistItemCount ?? 2,
              showLabel: false,
              label: 'Wishlist',
              url: '/wishlist',
            },
          };
          rebuilt.push(wishEl);
          legacyReplacementIds.push(wishEl.id);
        }
        if (p.showAccount !== false) {
          const accEl: HeaderElement = {
            id: 'el-icon-account',
            type: 'icon-account',
            name: 'Account',
            zone: el.zone || 'right',
            isVisible: true,
            props: {
              iconType: 'user',
              iconSize: 20,
              showLabel: false,
              label: 'Account',
              url: '/account',
            },
          };
          rebuilt.push(accEl);
          legacyReplacementIds.push(accEl.id);
        }
        if (p.showCart !== false) {
          const cartEl: HeaderElement = {
            id: 'el-icon-cart',
            type: 'icon-cart',
            name: 'Cart Icon',
            zone: el.zone || 'right',
            isVisible: true,
            props: {
              iconType: 'shopping-bag',
              iconSize: 20,
              showBadge: true,
              badgeCount: p.cartItemCount ?? 3,
              showLabel: false,
              label: 'Bag',
              url: '/cart',
              action: 'drawer',
            },
          };
          rebuilt.push(cartEl);
          legacyReplacementIds.push(cartEl.id);
        }
      } else {
        rebuilt.push(el);
      }
    }
    nextElements = rebuilt;
  }

  // Convert legacy `cart`, `account`, `wishlist` standalone types if present
  nextElements = nextElements.map((el) => {
    if (el.type === 'cart') return { ...el, type: 'icon-cart' };
    if (el.type === 'account') return { ...el, type: 'icon-account' };
    if (el.type === 'wishlist') return { ...el, type: 'icon-wishlist' };
    return el;
  });

  // Ensure primary-nav has both separated Menu Icon trigger (`el-menu`) and dedicated Menubar Drawer (`el-menubar`)
  if (row.type === 'primary-nav') {
    if (!nextElements.some((e) => e.type === 'menu')) {
      nextElements = [
        ...nextElements,
        {
          id: 'el-menu',
          type: 'menu',
          name: 'Menu Icon',
          zone: 'left',
          isVisible: true,
          props: {
            iconType: 'menu',
            iconSize: 20,
            showLabel: false,
            label: 'Menu',
          },
        },
      ];
    } else {
      nextElements = nextElements.map((e) =>
        e.type === 'menu' && e.name === 'Menu Drawer Trigger' ? { ...e, name: 'Menu Icon' } : e,
      );
    }

    if (!nextElements.some((e) => e.type === 'menubar')) {
      const legacyMenuProps = nextElements.find((e) => e.type === 'menu')?.props || {};
      nextElements = [
        ...nextElements,
        {
          id: 'el-menubar',
          type: 'menubar',
          name: 'Menubar',
          isLocked: false,
          isVisible: true,
          children: createDefaultMenubarChildren(legacyMenuProps),
          props: {
            drawerMode: 'drawer',
            drawerPosition: legacyMenuProps.drawerPosition || 'left',
            drawerWidth: 320,
            backdropOpacity: 55,
            backdropBlur: 4,
            drawerBorderRadius: 0,
            drawerBgColor: legacyMenuProps.drawerBgColor || '#ffffff',
            drawerTextColor: legacyMenuProps.drawerTextColor || '#0f172a',
            drawerLinkColor: legacyMenuProps.drawerTextColor || '#0f172a',
            drawerBorderColor: '#e2e8f0',
            drawerFooterBg: '#f8fafc',
            showDrawerHeader: true,
            drawerTitle: '',
            showSearchInDrawer: legacyMenuProps.showSearchInDrawer ?? true,
            showAccountInDrawer: true,
            showWishlistInDrawer: legacyMenuProps.showWishlistInDrawer ?? true,
            showLocalizationInDrawer: legacyMenuProps.showLocalizationInDrawer ?? false,
            showSocialInDrawer: false,
            showCtaInDrawer: legacyMenuProps.showCtaInDrawer ?? true,
            drawerCtaText: legacyMenuProps.drawerCtaText || 'Shop All',
            drawerCtaUrl: legacyMenuProps.drawerCtaUrl || '/shop',
            drawerCtaRadius: 8,
          },
        },
      ];
    } else {
      nextElements = nextElements.map((el) =>
        el.type === 'menubar' && (!Array.isArray(el.children) || el.children.length === 0)
          ? { ...el, children: createDefaultMenubarChildren(el.props) }
          : el,
      );
    }
  }

  // Expand `'actions'` token inside responsiveArrangement into individual icon block IDs
  const arr = row.layout?.responsiveArrangement;
  if (arr && (hasLegacyActions || JSON.stringify(arr).includes('"actions"'))) {
    const iconFallback =
      nextElements
        .filter((e) => e.type === 'icon-wishlist' || e.type === 'icon-account' || e.type === 'icon-cart')
        .map((e) => e.id);
    const expandedIds = legacyReplacementIds.length > 0 ? legacyReplacementIds : iconFallback;

    const mapKey = (key: string): string[] => {
      if (key === 'actions' || key === 'action-group') return expandedIds;
      const byId = nextElements.find((e) => e.id === key);
      if (byId) return [byId.id];
      const byType = nextElements.find((e) => e.type === key);
      if (byType) return [byType.id];
      return [key];
    };

    const dedupe = (list: string[]) => Array.from(new Set(list));
    const nextArr = {
      desktop: {
        left: dedupe((arr.desktop?.left || []).flatMap(mapKey)),
        center: dedupe((arr.desktop?.center || []).flatMap(mapKey)),
        right: dedupe((arr.desktop?.right || []).flatMap(mapKey)),
        disabled: dedupe((arr.desktop?.disabled || []).flatMap(mapKey)),
      },
      tablet: {
        left: dedupe((arr.tablet?.left || []).flatMap(mapKey)),
        center: dedupe((arr.tablet?.center || []).flatMap(mapKey)),
        right: dedupe((arr.tablet?.right || []).flatMap(mapKey)),
        disabled: dedupe((arr.tablet?.disabled || []).flatMap(mapKey)),
      },
      mobile: {
        left: dedupe((arr.mobile?.left || []).flatMap((k) => {
          const mapped = mapKey(k);
          if (k === 'menu' || k === 'el-menu') {
            const acc = nextElements.find((e) => e.type === 'icon-account');
            return acc ? [...mapped, acc.id] : mapped;
          }
          return mapped;
        })),
        center: dedupe((arr.mobile?.center || []).flatMap(mapKey)),
        right: dedupe((arr.mobile?.right || []).flatMap(mapKey).filter((id) => {
          const el = nextElements.find((e) => e.id === id);
          return !el || el.type !== 'icon-account';
        })),
        disabled: dedupe((arr.mobile?.disabled || []).flatMap(mapKey)),
      },
    };

    // Only the Header Navbar section row itself is locked; all child blocks stay editable/deletable
    const LEGACY_NAME_MAP: Record<string, string> = {
      'Search Bar / Icon': 'Search Bar',
      'Logo & Brandname': 'Logo',
      'Brand Logo': 'Logo',
      'Navigation Menu': 'Navigation',
      'Drawer Navigation': 'Navigation',
      'Account Icon': 'Account',
      'Account Link': 'Account',
      'Wishlist Icon': 'Wishlist',
      'Wishlist Link': 'Wishlist',
      'Cart Icon': 'Cart',
      'Action Button (CTA)': 'Button',
      'Drawer Button (CTA)': 'Button',
      'Custom Icon Link': 'Icon Link',
      'Menubar Search Bar': 'Search Bar',
    };
    const normalizeRecursive = (els: HeaderElement[]): HeaderElement[] =>
      els.map((el) => ({
        ...el,
        isLocked: false,
        name: LEGACY_NAME_MAP[el.name] || el.name,
        ...(el.children ? { children: normalizeRecursive(el.children) } : {}),
      }));

    return {
      ...row,
      isLocked: true,
      elements: normalizeRecursive(nextElements),
      layout: {
        ...row.layout,
        responsiveArrangement: nextArr,
      },
    };
  }

  const LEGACY_NAME_MAP: Record<string, string> = {
    'Search Bar / Icon': 'Search Bar',
    'Logo & Brandname': 'Logo',
    'Brand Logo': 'Logo',
    'Navigation Menu': 'Navigation',
    'Drawer Navigation': 'Navigation',
    'Account Icon': 'Account',
    'Account Link': 'Account',
    'Wishlist Icon': 'Wishlist',
    'Wishlist Link': 'Wishlist',
    'Cart Icon': 'Cart',
    'Action Button (CTA)': 'Button',
    'Drawer Button (CTA)': 'Button',
    'Custom Icon Link': 'Icon Link',
    'Menubar Search Bar': 'Search Bar',
  };
  const normalizeNames = (els: HeaderElement[]): HeaderElement[] =>
    els.map((el) => ({
      ...el,
      isLocked: false,
      name: LEGACY_NAME_MAP[el.name] || el.name,
      ...(el.children ? { children: normalizeNames(el.children) } : {}),
    }));

  return { ...row, elements: normalizeNames(nextElements) };
}

export function normalizeHeaderRows(rows: HeaderRow[]): HeaderRow[] {
  if (!Array.isArray(rows)) return [];
  return rows.map(migrateHeaderRowBlocks);
}
