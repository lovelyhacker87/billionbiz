// ============================================================
// FOOTER SETTINGS INSPECTOR — Production-Level Right Rail
// Dedicated, working controls for Footer root, Group container,
// and EVERY Footer block type (zero broken fallbacks).
// Styled strictly in BillionBiz blue (#2563eb / #1d4ed8 / #eff6ff).
// ============================================================

import React from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Columns2,
  Columns3,
  Columns4,
  Link2,
  Monitor,
  Plus,
  Rows3,
  Smartphone,
  Space,
  Tablet,
  Trash2,
  Unlink2,
  WrapText,
} from 'lucide-react';
import { useEditorContextStore } from '../../../store/editorContextStore';
import { EffectsMotionOverrideControls } from '../ui/EffectsMotionOverrideControls';
import type { FooterTreeNode } from './footerTreeTypes';
import type { FooterRow } from './types';
import { footerTextForEditor, sanitizeFooterRichText } from './footerRichText';

type Device = 'desktop' | 'tablet' | 'mobile';
type Option = { label: string; value: string; icon?: React.ReactNode };
type Sizing = { mode: 'fit' | 'fill' | 'custom'; value?: number; unit?: 'px' | '%' | 'rem' };
type Sides = { top: number; right: number; bottom: number; left: number };

// ─── Shared Icon & Option Catalogs ───────────────────────────

const ICON_OPTIONS: Option[] = [
  { label: 'None', value: 'none' },
  ...[
    ['Apple', 'apple'], ['Arrow', 'arrow'], ['Banana', 'banana'], ['Bottle', 'bottle'],
    ['Box', 'box'], ['Carrot', 'carrot'], ['Chat bubble', 'chat-bubble'], ['Check box', 'check-box'],
    ['Check circle', 'check'], ['Clipboard', 'clipboard'], ['Clock', 'clock'], ['Dairy', 'dairy'],
    ['Dairy free', 'dairy-free'], ['Dryer', 'dryer'], ['Eye', 'eye'], ['Fire', 'fire'],
    ['Globe', 'globe'], ['Gluten free', 'gluten-free'], ['Heart', 'heart'], ['Leaf', 'leaf'],
    ['Leather', 'leather'], ['Lightning bolt', 'lightning-bolt'], ['Lipstick', 'lipstick'],
    ['Lock', 'lock'], ['Mail', 'mail'], ['Map pin', 'map-pin'], ['Nut free', 'nut-free'],
    ['Pants', 'pants'], ['Paw print', 'paw-print'], ['Pepper', 'pepper'], ['Perfume', 'perfume'],
    ['Phone', 'phone'], ['Plane', 'plane'], ['Plant', 'plant'], ['Price tag', 'price-tag'],
    ['Question mark', 'question-mark'], ['Recycle', 'recycle'], ['Return', 'return'],
    ['Ruler', 'ruler'], ['Serving dish', 'serving-dish'], ['Shield', 'shield'], ['Shirt', 'shirt'],
    ['Shoe', 'shoe'], ['Silhouette', 'silhouette'], ['Snowflake', 'snowflake'], ['Star', 'star'],
    ['Stopwatch', 'stopwatch'], ['Support', 'support'], ['Truck', 'truck'], ['Washing', 'washing'],
    ['Social: Bluesky', 'social-bluesky'], ['Social: Facebook', 'social-facebook'],
    ['Social: Instagram', 'social-instagram'], ['Social: LinkedIn', 'social-linkedin'],
    ['Social: Pinterest', 'social-pinterest'], ['Social: Snapchat', 'social-snapchat'],
    ['Social: Spotify', 'social-spotify'], ['Social: Threads', 'social-threads'],
    ['Social: TikTok', 'social-tiktok'], ['Social: Tumblr', 'social-tumblr'],
    ['Social: X (Twitter)', 'social-x'], ['Social: Vimeo', 'social-vimeo'],
    ['Social: YouTube', 'social-youtube'], ['Social: WhatsApp', 'social-whatsapp'],
  ].map(([label, value]) => ({ label, value })),
];

const TYPOGRAPHY_OPTIONS: Option[] = [
  { label: 'Default', value: 'default' },
  { label: 'Paragraph', value: 'paragraph' },
  ...[1, 2, 3, 4, 5, 6].map((level) => ({ label: `Heading ${level}`, value: `h${level}` })),
];

const FONT_WEIGHT_OPTIONS: Option[] = [
  { label: 'Regular (400)', value: '400' },
  { label: 'Medium (500)', value: '500' },
  { label: 'Semibold (600)', value: '600' },
  { label: 'Bold (700)', value: '700' },
  { label: 'Extrabold (800)', value: '800' },
];

const SOCIAL_PLATFORMS = [
  { id: 'facebook', label: 'Facebook' },
  { id: 'instagram', label: 'Instagram' },
  { id: 'twitter', label: 'X (Twitter)' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'pinterest', label: 'Pinterest' },
  { id: 'threads', label: 'Threads' },
  { id: 'whatsapp', label: 'WhatsApp' },
  { id: 'spotify', label: 'Spotify' },
  { id: 'snapchat', label: 'Snapchat' },
  { id: 'vimeo', label: 'Vimeo' },
  { id: 'bluesky', label: 'Bluesky' },
  { id: 'tumblr', label: 'Tumblr' },
  { id: 'custom', label: 'Custom Link' },
];

const PAYMENT_METHODS = [
  { id: 'visa', name: 'Visa' },
  { id: 'mastercard', name: 'Mastercard' },
  { id: 'amex', name: 'American Express' },
  { id: 'paypal', name: 'PayPal' },
  { id: 'apple-pay', name: 'Apple Pay' },
  { id: 'google-pay', name: 'Google Pay' },
  { id: 'discover', name: 'Discover' },
  { id: 'stripe', name: 'Stripe' },
];

const MENU_PRESETS: Record<string, { heading: string; links: Array<{ label: string; href: string; openInNewTab?: boolean; badge?: string }> }> = {
  shop: {
    heading: 'Shop',
    links: [
      { label: 'All Products', href: '/collections/all' },
      { label: 'New Arrivals', href: '/collections/new', badge: 'New' },
      { label: 'Best Sellers', href: '/collections/best-sellers', badge: 'Hot' },
      { label: 'Sale', href: '/collections/sale', badge: 'Sale' },
    ],
  },
  company: {
    heading: 'Company',
    links: [
      { label: 'About Us', href: '/about' },
      { label: 'Our Story', href: '/story' },
      { label: 'Careers', href: '/careers', badge: 'Hiring' },
      { label: 'Press', href: '/press' },
    ],
  },
  support: {
    heading: 'Customer Care',
    links: [
      { label: 'Help Center', href: '/help' },
      { label: 'Track Order', href: '/track-order' },
      { label: 'Shipping & Returns', href: '/policies/shipping-policy' },
      { label: 'Contact Us', href: '/contact' },
    ],
  },
  legal: {
    heading: 'Legal',
    links: [
      { label: 'Privacy Policy', href: '/policies/privacy-policy' },
      { label: 'Terms of Service', href: '/policies/terms-of-service' },
      { label: 'Refund Policy', href: '/policies/refund-policy' },
    ],
  },
};

const TRUST_ICON_OPTIONS: Option[] = [
  { label: 'Shield', value: 'shield' },
  { label: 'Check', value: 'check' },
  { label: 'Truck', value: 'truck' },
  { label: 'Headphones', value: 'headphones' },
  { label: 'Return', value: 'return' },
  { label: 'Lock', value: 'lock' },
  { label: 'Star', value: 'star' },
];

// ─── Styles (Strictly BillionBiz Blue Chrome) ────────────────

const labelStyle: React.CSSProperties = {
  display: 'block',
  marginBottom: 4,
  color: '#334155',
  fontSize: 12.5,
  fontWeight: 600,
  lineHeight: 1.3,
};

const inputStyle: React.CSSProperties = {
  boxSizing: 'border-box',
  width: '100%',
  minWidth: 0,
  minHeight: 34,
  padding: '6px 10px',
  border: '1px solid #cbd5e1',
  borderRadius: 6,
  color: '#0f172a',
  background: '#fff',
  fontSize: 13,
  outline: 'none',
  transition: 'border-color 0.12s ease',
};

const rowStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 3,
};

const contentStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 16,
  padding: '16px 18px 24px',
};

const cardStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 8,
  padding: '10px',
  border: '1px solid #e2e8f0',
  borderRadius: 8,
  background: '#f8fafc',
};

const iconBtnStyle: React.CSSProperties = {
  width: 26,
  height: 26,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1px solid #e2e8f0',
  borderRadius: 5,
  background: '#fff',
  color: '#475569',
  cursor: 'pointer',
  flexShrink: 0,
  padding: 0,
};

// ─── Main Inspector Entry ────────────────────────────────────

export const FooterSettingsPanel: React.FC<{ node: FooterTreeNode | null; rootRow?: FooterRow }> = ({
  node,
  rootRow,
}) => {
  const {
    updateFooterRow,
    updateFooterTreeNode,
    updateFooterTreeNodeProps,
    updateFooterTreeNodeLayout,
    updateFooterTreeNodeStyling,
    updateFooterTreeNodeResponsive,
    openFooterComponentPicker,
    toggleFooterNodeExpanded,
    footerExpandedNodeIds,
  } = useEditorContextStore();

  const [device, setDevice] = React.useState<Device>('desktop');

  // Reset device scope to desktop whenever user selects a different node
  React.useEffect(() => {
    setDevice('desktop');
  }, [node?.id]);

  if (!node) {
    if (!rootRow) {
      return <p style={{ padding: 16, color: '#64748b', fontSize: 13 }}>Footer settings are unavailable.</p>;
    }
    return (
      <FooterRootSettings
        rootRow={rootRow}
        device={device}
        setDevice={setDevice}
        updateFooterRow={updateFooterRow}
      />
    );
  }

  const props = node.props || {};
  const setProps = (updates: Record<string, unknown>) => updateFooterTreeNodeProps(node.id, updates);
  const setLayout = (updates: Record<string, unknown>) => updateFooterTreeNodeLayout(node.id, updates);
  const setStyling = (updates: Record<string, unknown>) => updateFooterTreeNodeStyling(node.id, updates);
  const renameNode = (name: string) => updateFooterTreeNode(node.id, { name });
  const setPadding = (value: Sides) =>
    node.nodeType === 'group' ? setLayout({ padding: value }) : setProps({ padding: value });
  const padding: Sides =
    node.nodeType === 'group'
      ? {
          top: node.layout?.padding?.top || 0,
          right: node.layout?.padding?.right || 0,
          bottom: node.layout?.padding?.bottom || 0,
          left: node.layout?.padding?.left || 0,
        }
      : {
          top: props.padding?.top || 0,
          right: props.padding?.right || 0,
          bottom: props.padding?.bottom || 0,
          left: props.padding?.left || 0,
        };

  if (node.nodeType === 'group') {
    return (
      <GroupBlockSettings
        node={node}
        props={props}
        padding={padding}
        device={device}
        setDevice={setDevice}
        renameNode={renameNode}
        setProps={setProps}
        setLayout={setLayout}
        setStyling={setStyling}
        updateResponsive={(updates) => updateFooterTreeNodeResponsive(node.id, updates)}
        onAddChild={() => {
          openFooterComponentPicker(node.id);
          if (!footerExpandedNodeIds.includes(node.id)) {
            toggleFooterNodeExpanded(node.id);
          }
        }}
      />
    );
  }

  switch (node.nodeType) {
    case 'heading':
    case 'text':
      return (
        <TextBlockSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'logo':
      return (
        <LogoBlockSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'icon':
      return (
        <IconBlockSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'button':
      return (
        <ButtonBlockSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'column-links':
    case 'link-list':
      return (
        <ColumnLinksSettings
          node={node}
          props={props}
          setProps={setProps}
          renameNode={renameNode}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'newsletter':
      return (
        <NewsletterSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'image':
      return (
        <ImageBlockSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'social-links':
      return (
        <SocialLinksBlockSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'contact-info':
      return (
        <ContactInfoSettings
          node={node}
          props={props}
          setProps={setProps}
          renameNode={renameNode}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'policy-links':
      return (
        <PolicyLinksSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'payment-icons':
      return (
        <PaymentIconsSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'copyright':
      return (
        <CopyrightSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'trust-badge':
      return (
        <TrustBadgesSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'app-download':
      return (
        <AppDownloadSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'localization':
      return (
        <LocalizationSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'map-preview':
      return (
        <MapPreviewSettings
          node={node}
          props={props}
          setProps={setProps}
          renameNode={renameNode}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'custom-html':
      return (
        <CustomHtmlSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'divider':
      return (
        <DividerSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
          setPadding={setPadding}
        />
      );
    case 'spacer':
      return (
        <SpacerSettings
          node={node}
          props={props}
          setProps={setProps}
          padding={padding}
        />
      );
  }
};

// ─── 1. FOOTER ROOT SETTINGS ─────────────────────────────────

const FooterRootSettings: React.FC<{
  rootRow: FooterRow;
  device: Device;
  setDevice: (d: Device) => void;
  updateFooterRow: (id: string, updates: Partial<FooterRow>) => void;
}> = ({ rootRow, device, setDevice, updateFooterRow }) => {
  const layout = rootRow.layout;
  const styling = rootRow.styling;
  const setLayout = (updates: Record<string, unknown>) =>
    updateFooterRow(rootRow.id, { layout: { ...layout, ...updates } });
  const setStyling = (updates: Record<string, unknown>) =>
    updateFooterRow(rootRow.id, { styling: { ...styling, ...updates } });

  const basePadding: Sides = {
    top: layout.paddingTop ?? layout.paddingY ?? 48,
    right: layout.paddingRight ?? layout.paddingX ?? 32,
    bottom: layout.paddingBottom ?? layout.paddingY ?? 48,
    left: layout.paddingLeft ?? layout.paddingX ?? 32,
  };
  const deviceOverride = rootRow.responsive?.[device] || {};
  const activePadding: Sides = { ...basePadding, ...(deviceOverride.padding || {}) };
  const activeGap = deviceOverride.sectionGap ?? layout.sectionGap ?? layout.gap ?? 32;

  const setDeviceOverride = (updates: Record<string, unknown>) =>
    updateFooterRow(rootRow.id, {
      responsive: {
        ...rootRow.responsive,
        [device]: { ...deviceOverride, ...updates },
      },
    });

  const isVisibleOnDevice =
    device === 'mobile'
      ? rootRow.responsive?.showOnMobile !== false && deviceOverride.visible !== false
      : device === 'tablet'
        ? rootRow.responsive?.showOnTablet !== false && deviceOverride.visible !== false
        : rootRow.responsive?.showOnDesktop !== false && deviceOverride.visible !== false;

  const toggleDeviceVisible = (checked: boolean) => {
    const key =
      device === 'mobile' ? 'showOnMobile' : device === 'tablet' ? 'showOnTablet' : 'showOnDesktop';
    updateFooterRow(rootRow.id, {
      responsive: {
        ...rootRow.responsive,
        [key]: checked,
        [device]: { ...deviceOverride, visible: checked },
      },
    });
  };

  const backgroundMode =
    styling.bgType === 'custom' || styling.bgType === 'color'
      ? 'color'
      : styling.bgType === 'gradient' || styling.bgType === 'image'
        ? styling.bgType
        : 'inherit';

  const gradientStart = styling.bgGradientStart || '#1d4ed8';
  const gradientEnd = styling.bgGradientEnd || '#0f172a';
  const gradientDirection = styling.bgGradientDirection || '135deg';
  const updateGradient = (updates: Record<string, string>) => {
    const start = updates.bgGradientStart || gradientStart;
    const end = updates.bgGradientEnd || gradientEnd;
    const direction = updates.bgGradientDirection || gradientDirection;
    setStyling({ ...updates, bgGradient: `linear-gradient(${direction}, ${start}, ${end})` });
  };

  return (
    <div style={contentStyle}>
      <DeviceScopeBar device={device} setDevice={setDevice} />

      <SettingsSection title="Visibility & Layout">
        <ToggleSetting
          label={`Show footer on ${device}`}
          checked={isVisibleOnDevice}
          onChange={toggleDeviceVisible}
        />
        {device === 'desktop' && (
          <>
            <Segmented
              label="Container width"
              value={layout.container === 'full' ? 'full' : 'page'}
              options={[
                { label: 'Page', value: 'page' },
                { label: 'Full Width', value: 'full' },
              ]}
              onChange={(value) => setLayout({ container: value === 'full' ? 'full' : 'constrained' })}
            />
            {layout.container !== 'full' && (
              <RangeSetting
                label="Max width"
                value={layout.maxWidth ?? 1280}
                min={960}
                max={1680}
                step={20}
                onChange={(value) => setLayout({ maxWidth: value })}
              />
            )}
          </>
        )}
        <RangeSetting
          label={device === 'desktop' ? 'Section gap' : `${device[0].toUpperCase() + device.slice(1)} gap`}
          value={activeGap}
          min={0}
          max={120}
          onChange={(value) =>
            device === 'desktop'
              ? setLayout({ sectionGap: value, gap: value })
              : setDeviceOverride({ sectionGap: value })
          }
        />
        {device === 'mobile' && (
          <SelectSetting
            label="Mobile columns"
            value={String(rootRow.responsive?.mobileColumnCount ?? 1)}
            options={[
              { label: '1 column (Stacked)', value: '1' },
              { label: '2 columns', value: '2' },
              { label: '3 columns', value: '3' },
            ]}
            onChange={(value) =>
              updateFooterRow(rootRow.id, {
                responsive: { ...rootRow.responsive, mobileColumnCount: Number(value) },
              })
            }
          />
        )}
      </SettingsSection>

      <SettingsSection title={`Padding (${device[0].toUpperCase() + device.slice(1)})`}>
        <PaddingSettings
          value={activePadding}
          onChange={(value) =>
            device === 'desktop'
              ? setLayout({
                  paddingTop: value.top,
                  paddingRight: value.right,
                  paddingBottom: value.bottom,
                  paddingLeft: value.left,
                })
              : setDeviceOverride({ padding: value })
          }
        />
      </SettingsSection>

      <SettingsSection title="Colors & Background">
        <Segmented
          label="Background"
          value={backgroundMode}
          options={[
            { label: 'Inherit', value: 'inherit' },
            { label: 'Color', value: 'color' },
            { label: 'Gradient', value: 'gradient' },
            { label: 'Image', value: 'image' },
          ]}
          onChange={(value) => {
            if (value === 'inherit') setStyling({ bgType: 'theme' });
            else if (value === 'color') setStyling({ bgType: 'custom', bgColor: styling.bgColor || '#ffffff' });
            else if (value === 'gradient') {
              setStyling({
                bgType: 'gradient',
                bgGradientStart: gradientStart,
                bgGradientEnd: gradientEnd,
                bgGradientDirection: gradientDirection,
                bgGradient: `linear-gradient(${gradientDirection}, ${gradientStart}, ${gradientEnd})`,
              });
            } else {
              setStyling({ bgType: 'image' });
            }
          }}
        />
        {backgroundMode === 'color' && (
          <ColorCodeSetting
            label="Background color"
            value={styling.bgColor || '#ffffff'}
            onChange={(value) => setStyling({ bgColor: value, bgType: 'custom' })}
          />
        )}
        {backgroundMode === 'gradient' && (
          <>
            <ColorCodeSetting
              label="Start color"
              value={gradientStart}
              onChange={(value) => updateGradient({ bgGradientStart: value })}
            />
            <ColorCodeSetting
              label="End color"
              value={gradientEnd}
              onChange={(value) => updateGradient({ bgGradientEnd: value })}
            />
            <SelectSetting
              label="Direction"
              value={gradientDirection}
              options={[
                { label: 'Left to right', value: '90deg' },
                { label: 'Top to bottom', value: '180deg' },
                { label: 'Diagonal ↗', value: '45deg' },
                { label: 'Diagonal ↘', value: '135deg' },
              ]}
              onChange={(value) => updateGradient({ bgGradientDirection: value })}
            />
          </>
        )}
        {backgroundMode === 'image' && (
          <>
            <ImageUploadSetting
              label="Background image"
              value={styling.bgImage || ''}
              onChange={(value) => setStyling({ bgImage: value, bgType: 'image' })}
            />
            <TextSetting
              label="Image URL"
              value={styling.bgImage || ''}
              onChange={(value) => setStyling({ bgImage: value, bgType: 'image' })}
              placeholder="https://"
            />
            <Segmented
              label="Position"
              value={styling.bgPosition || 'center'}
              options={[
                { label: 'Top', value: 'center top' },
                { label: 'Center', value: 'center' },
                { label: 'Bottom', value: 'center bottom' },
              ]}
              onChange={(value) => setStyling({ bgPosition: value })}
            />
            <Segmented
              label="Sizing"
              value={styling.bgSize || 'cover'}
              options={[
                { label: 'Cover', value: 'cover' },
                { label: 'Contain', value: 'contain' },
              ]}
              onChange={(value) => setStyling({ bgSize: value })}
            />
            {styling.bgImage && (
              <>
                <Segmented
                  label="Effect"
                  value={styling.bgEffectMode || 'opacity'}
                  options={[
                    { label: 'Opacity', value: 'opacity' },
                    { label: 'Blur', value: 'blur' },
                  ]}
                  onChange={(value) =>
                    setStyling(
                      value === 'opacity'
                        ? { bgEffectMode: 'opacity', bgBlur: 0 }
                        : { bgEffectMode: 'blur', bgOpacity: 100 },
                    )
                  }
                />
                {(styling.bgEffectMode || 'opacity') === 'opacity' ? (
                  <RangeSetting
                    label="Image opacity"
                    value={Math.max(0, Math.min(100, styling.bgOpacity ?? 100))}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(value) => setStyling({ bgOpacity: value })}
                  />
                ) : (
                  <RangeSetting
                    label="Image blur"
                    value={Math.max(0, Math.min(100, styling.bgBlur ?? 0))}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(value) => setStyling({ bgBlur: value })}
                  />
                )}
                <ToggleSetting
                  label="Overlay tint"
                  checked={Boolean(styling.bgOverlayEnabled)}
                  onChange={(value) => setStyling({ bgOverlayEnabled: value })}
                />
                {styling.bgOverlayEnabled && (
                  <>
                    <ColorCodeSetting
                      label="Overlay color"
                      value={styling.bgOverlayColor || '#0f172a'}
                      onChange={(value) => setStyling({ bgOverlayColor: value })}
                    />
                    <RangeSetting
                      label="Overlay opacity"
                      value={styling.bgOverlayOpacity ?? 45}
                      min={0}
                      max={95}
                      unit="%"
                      onChange={(value) => setStyling({ bgOverlayOpacity: value })}
                    />
                  </>
                )}
              </>
            )}
          </>
        )}
        <ColorSetting
          label="Text color"
          value={styling.textColor || ''}
          placeholder="Theme text color"
          onChange={(value) => setStyling({ textColor: value })}
        />
      </SettingsSection>

      <SettingsSection title="Borders">
        <ToggleSetting
          label="Top border"
          checked={Boolean(styling.borderTop)}
          onChange={(value) => setStyling({ borderTop: value })}
        />
        <ToggleSetting
          label="Bottom border"
          checked={Boolean(styling.borderBottom)}
          onChange={(value) => setStyling({ borderBottom: value })}
        />
        {(styling.borderTop || styling.borderBottom) && (
          <ColorSetting
            label="Border color"
            value={styling.borderColor || ''}
            placeholder="Theme border"
            onChange={(value) => setStyling({ borderColor: value })}
          />
        )}
      </SettingsSection>

      <SettingsSection title="Custom CSS">
        <textarea
          rows={5}
          placeholder={`/* Scope styles to this footer */\nfooter a:hover { text-decoration: underline; }`}
          value={styling.customCss || ''}
          onChange={(e) => setStyling({ customCss: e.target.value })}
          style={{
            ...inputStyle,
            background: '#f8fafc',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
            fontSize: 12,
            lineHeight: 1.5,
            minHeight: 104,
            resize: 'vertical',
          }}
        />
      </SettingsSection>
    </div>
  );
};

// ─── 2. GROUP BLOCK SETTINGS (Flagship Container Block) ──────

const GroupBlockSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  padding: Sides;
  device: Device;
  setDevice: (d: Device) => void;
  renameNode: (name: string) => void;
  setProps: (updates: Record<string, unknown>) => void;
  setLayout: (updates: Record<string, unknown>) => void;
  setStyling: (updates: Record<string, unknown>) => void;
  updateResponsive: (updates: Record<string, unknown>) => void;
  onAddChild: () => void;
}> = ({
  node,
  props,
  padding,
  device,
  setDevice,
  renameNode,
  setProps,
  setLayout,
  setStyling,
  updateResponsive,
  onAddChild,
}) => {
  const baseLayout = node.layout || {
    direction: 'vertical' as const,
    width: { mode: 'fill' as const },
    height: { mode: 'fit' as const },
    mainAxisDistribution: 'start' as const,
    crossAxisAlignment: 'stretch' as const,
    gap: 16,
    padding,
    wrap: false,
    overflow: 'visible' as const,
  };

  const override = node.responsive?.[device] || {};
  const hasOverride =
    device !== 'desktop' &&
    Boolean(
      override.visible !== undefined ||
        override.direction ||
        override.gap !== undefined ||
        override.mainAxisDistribution ||
        override.crossAxisAlignment ||
        override.width ||
        override.height ||
        override.wrap !== undefined ||
        override.padding,
    );

  const isDesktop = device === 'desktop';
  const activeDirection =
    override.direction ||
    (device === 'mobile' && baseLayout.direction === 'horizontal'
      ? 'vertical'
      : baseLayout.direction || 'vertical');
  const activeDistribution = override.mainAxisDistribution || baseLayout.mainAxisDistribution || 'start';
  const activeAlign = override.crossAxisAlignment || baseLayout.crossAxisAlignment || 'stretch';
  const activeGap = override.gap ?? baseLayout.gap ?? 16;
  const activeWrap = override.wrap ?? baseLayout.wrap ?? false;
  const activeWidth = override.width || baseLayout.width || { mode: 'fill' };
  const activeHeight = override.height || baseLayout.height || { mode: 'fit' };
  const activePadding: Sides = { ...padding, ...(override.padding || {}) };
  const activeMargin: Sides = {
    top: baseLayout.margin?.top || 0,
    right: baseLayout.margin?.right || 0,
    bottom: baseLayout.margin?.bottom || 0,
    left: baseLayout.margin?.left || 0,
  };

  const writeLayout = (updates: Record<string, unknown>) => {
    if (isDesktop) setLayout(updates);
    else updateResponsive({ [device]: { ...override, ...updates } });
  };

  const resetDeviceOverride = () => {
    updateResponsive({ [device]: {} });
  };

  const childCount = node.children?.length || 0;
  const styling = node.styling || { bgType: 'inherit' };
  const bgMode =
    props.backgroundMediaType === 'video'
      ? 'video'
      : styling.bgType === 'color' || styling.bgType === 'gradient' || styling.bgType === 'image'
        ? styling.bgType
        : 'inherit';
  const groupBgImage = props.backgroundImageUrl || styling.bgImage || '';
  const gradientStart = styling.bgGradientStart || '#eff6ff';
  const gradientEnd = styling.bgGradientEnd || '#dbeafe';
  const gradientDirection = styling.bgGradientDirection || '135deg';
  const updateGradient = (updates: Record<string, string>) => {
    const start = updates.bgGradientStart || gradientStart;
    const end = updates.bgGradientEnd || gradientEnd;
    const direction = updates.bgGradientDirection || gradientDirection;
    setStyling({ ...updates, bgType: 'gradient', bgGradient: `linear-gradient(${direction}, ${start}, ${end})` });
  };

  const applyPreset = (preset: 'row' | 'stack' | 'spread' | '2col' | '3col' | '4col') => {
    if (preset === 'row') {
      writeLayout({
        direction: 'horizontal',
        mainAxisDistribution: 'start',
        crossAxisAlignment: 'center',
        wrap: true,
        gap: 24,
      });
    } else if (preset === 'stack') {
      writeLayout({
        direction: 'vertical',
        mainAxisDistribution: 'start',
        crossAxisAlignment: 'start',
        wrap: false,
        gap: 14,
      });
    } else if (preset === 'spread') {
      writeLayout({
        direction: 'horizontal',
        mainAxisDistribution: 'space-between',
        crossAxisAlignment: 'center',
        wrap: true,
        gap: 20,
      });
    } else if (preset === '2col' || preset === '3col' || preset === '4col') {
      writeLayout({
        direction: 'horizontal',
        mainAxisDistribution: 'space-between',
        crossAxisAlignment: 'start',
        wrap: true,
        gap: preset === '2col' ? 40 : preset === '3col' ? 32 : 24,
      });
      // Give child groups crisp equal percentage basis on desktop
      if (isDesktop && node.children?.length) {
        const pct = preset === '2col' ? 47 : preset === '3col' ? 30 : 22;
        const { updateFooterTreeNodeLayout } = useEditorContextStore.getState();
        node.children.forEach((child) => {
          if (child.nodeType === 'group') {
            updateFooterTreeNodeLayout(child.id, {
              width: { mode: 'custom', value: pct, unit: '%' },
            });
          }
        });
      }
    }
  };

  const presets: Array<{ id: 'row' | 'stack' | 'spread' | '2col' | '3col' | '4col'; label: string; icon: React.ReactNode }> = [
    { id: 'row', label: 'Row', icon: <ArrowRight size={14} /> },
    { id: 'stack', label: 'Stack', icon: <Rows3 size={14} /> },
    { id: 'spread', label: 'Spread', icon: <Space size={14} /> },
    { id: '2col', label: '2 Col', icon: <Columns2 size={14} /> },
    { id: '3col', label: '3 Col', icon: <Columns3 size={14} /> },
    { id: '4col', label: '4 Col', icon: <Columns4 size={14} /> },
  ];

  const shadowValue = !styling.boxShadow
    ? 'none'
    : styling.boxShadow.includes('0 1px 3px')
      ? 'soft'
      : styling.boxShadow.includes('0 4px 12px')
        ? 'medium'
        : styling.boxShadow.includes('0 10px 28px')
          ? 'strong'
          : 'soft';

  const shadowMap: Record<string, string> = {
    none: '',
    soft: '0 1px 3px rgba(15, 23, 42, 0.08), 0 1px 2px rgba(15, 23, 42, 0.04)',
    medium: '0 4px 12px rgba(15, 23, 42, 0.1), 0 2px 4px rgba(15, 23, 42, 0.05)',
    strong: '0 10px 28px rgba(15, 23, 42, 0.16), 0 4px 10px rgba(15, 23, 42, 0.08)',
  };

  return (
    <div style={contentStyle}>
      {/* Group Name & Quick Add */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <input
            value={node.name || 'Group'}
            onChange={(e) => renameNode(e.target.value)}
            aria-label="Group name"
            placeholder="Group name"
            style={{ ...inputStyle, fontWeight: 600 }}
          />
          <button
            type="button"
            onClick={onAddChild}
            title="Add block inside group"
            style={{
              height: 34,
              padding: '0 11px',
              borderRadius: 6,
              border: '1px solid #bfdbfe',
              background: '#eff6ff',
              color: '#1d4ed8',
              fontSize: 12,
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 5,
              cursor: 'pointer',
              flexShrink: 0,
            }}
          >
            <Plus size={13} /> Add
          </button>
        </div>
        <span style={{ fontSize: 11.5, color: '#64748b' }}>
          Contains {childCount} {childCount === 1 ? 'block' : 'blocks'}
        </span>
      </div>

      {/* Unified Device Scope */}
      <DeviceScopeBar
        device={device}
        setDevice={setDevice}
        hasOverride={hasOverride}
        onReset={hasOverride ? resetDeviceOverride : undefined}
      />

      {/* Quick Layout Presets */}
      <SettingsSection title="Quick Layouts">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
          {presets.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => applyPreset(p.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                height: 34,
                padding: '0 8px',
                borderRadius: 6,
                border: '1px solid #e2e8f0',
                background: '#f8fafc',
                color: '#334155',
                fontSize: 12,
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.12s ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.borderColor = '#93c5fd';
                e.currentTarget.style.background = '#eff6ff';
                e.currentTarget.style.color = '#1d4ed8';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.borderColor = '#e2e8f0';
                e.currentTarget.style.background = '#f8fafc';
                e.currentTarget.style.color = '#334155';
              }}
            >
              {p.icon}
              <span>{p.label}</span>
            </button>
          ))}
        </div>
      </SettingsSection>

      {/* Core Layout */}
      <SettingsSection title={`Layout (${device[0].toUpperCase() + device.slice(1)})`}>
        {!isDesktop && (
          <ToggleSetting
            label={`Show on ${device}`}
            checked={override.visible !== false}
            onChange={(value) => writeLayout({ visible: value })}
          />
        )}
        <Segmented
          label="Direction"
          value={activeDirection === 'horizontal' ? 'horizontal' : 'vertical'}
          options={[
            { label: 'Row', value: 'horizontal', icon: <ArrowRight size={13} /> },
            { label: 'Column', value: 'vertical', icon: <ArrowDown size={13} /> },
          ]}
          onChange={(value) => writeLayout({ direction: value })}
        />
        <SelectSetting
          label="Distribute (main axis)"
          value={activeDistribution}
          options={[
            { label: 'Start', value: 'start' },
            { label: 'Center', value: 'center' },
            { label: 'End', value: 'end' },
            { label: 'Space between', value: 'space-between' },
            { label: 'Space around', value: 'space-around' },
            { label: 'Space evenly', value: 'space-evenly' },
          ]}
          onChange={(value) => writeLayout({ mainAxisDistribution: value })}
        />
        <Segmented
          label="Align (cross axis)"
          value={activeAlign}
          options={[
            { label: 'Start', value: 'start' },
            { label: 'Center', value: 'center' },
            { label: 'End', value: 'end' },
            { label: 'Stretch', value: 'stretch' },
          ]}
          onChange={(value) => writeLayout({ crossAxisAlignment: value })}
        />
        <RangeSetting
          label="Gap"
          value={activeGap}
          min={0}
          max={96}
          onChange={(value) => writeLayout({ gap: value })}
        />
        {activeDirection === 'horizontal' && (
          <ToggleSetting
            label="Wrap onto multiple rows"
            checked={Boolean(activeWrap)}
            icon={<WrapText size={13} />}
            onChange={(value) => writeLayout({ wrap: value })}
          />
        )}
      </SettingsSection>

      {/* Size & Overflow */}
      <SettingsSection title="Size & Overflow">
        <SizingSetting label="Width" value={activeWidth} onChange={(value) => writeLayout({ width: value })} />
        <SizingSetting label="Height" value={activeHeight} onChange={(value) => writeLayout({ height: value })} />
        {isDesktop && (
          <>
            <RangeSetting
              label="Max width (0 = none)"
              value={baseLayout.maxWidth || 0}
              min={0}
              max={1440}
              step={10}
              onChange={(value) => setLayout({ maxWidth: value || undefined })}
            />
            <Segmented
              label="Overflow"
              value={baseLayout.overflow || 'visible'}
              options={[
                { label: 'Visible', value: 'visible' },
                { label: 'Hidden', value: 'hidden' },
                { label: 'Scroll', value: 'auto' },
              ]}
              onChange={(value) => setLayout({ overflow: value })}
            />
          </>
        )}
      </SettingsSection>

      {/* Spacing */}
      <SettingsSection title={`Padding (${device[0].toUpperCase() + device.slice(1)})`}>
        <PaddingSettings value={activePadding} onChange={(value) => writeLayout({ padding: value })} />
      </SettingsSection>
      {isDesktop && (
        <SettingsSection title="Margin">
          <PaddingSettings value={activeMargin} onChange={(value) => setLayout({ margin: value })} />
        </SettingsSection>
      )}

      {/* Design / Background (Base shared across breakpoints) */}
      <SettingsSection title="Background & Surface">
        <Segmented
          label="Fill"
          value={bgMode}
          options={[
            { label: 'None', value: 'inherit' },
            { label: 'Color', value: 'color' },
            { label: 'Gradient', value: 'gradient' },
            { label: 'Image', value: 'image' },
            { label: 'Video', value: 'video' },
          ]}
          onChange={(value) => {
            if (value === 'inherit') {
              setProps({ backgroundMediaType: 'none' });
              setStyling({ bgType: 'inherit' });
            } else if (value === 'color') {
              setProps({ backgroundMediaType: 'none' });
              setStyling({ bgType: 'color', bgColor: styling.bgColor || '#f8fafc' });
            } else if (value === 'gradient') {
              setProps({ backgroundMediaType: 'none' });
              setStyling({
                bgType: 'gradient',
                bgGradientStart: gradientStart,
                bgGradientEnd: gradientEnd,
                bgGradientDirection: gradientDirection,
                bgGradient: `linear-gradient(${gradientDirection}, ${gradientStart}, ${gradientEnd})`,
              });
            } else if (value === 'image') {
              setProps({ backgroundMediaType: 'image' });
              setStyling({ bgType: 'image' });
            } else {
              setProps({ backgroundMediaType: 'video' });
              setStyling({ bgType: 'color', bgColor: styling.bgColor || '#0f172a' });
            }
          }}
        />
        {bgMode === 'color' && (
          <ColorCodeSetting
            label="Background color"
            value={styling.bgColor || '#f8fafc'}
            onChange={(value) => setStyling({ bgColor: value, bgType: 'color' })}
          />
        )}
        {bgMode === 'gradient' && (
          <>
            <ColorCodeSetting
              label="Start color"
              value={gradientStart}
              onChange={(value) => updateGradient({ bgGradientStart: value })}
            />
            <ColorCodeSetting
              label="End color"
              value={gradientEnd}
              onChange={(value) => updateGradient({ bgGradientEnd: value })}
            />
            <SelectSetting
              label="Direction"
              value={gradientDirection}
              options={[
                { label: 'Left to right', value: '90deg' },
                { label: 'Top to bottom', value: '180deg' },
                { label: 'Diagonal ↗', value: '45deg' },
                { label: 'Diagonal ↘', value: '135deg' },
              ]}
              onChange={(value) => updateGradient({ bgGradientDirection: value })}
            />
          </>
        )}
        {bgMode === 'image' && (
          <>
            <ImageUploadSetting
              label="Background image"
              value={groupBgImage}
              onChange={(value) => {
                setProps({ backgroundImageUrl: value });
                setStyling({ bgImage: value, bgType: 'image' });
              }}
            />
            <TextSetting
              label="Image URL"
              value={groupBgImage}
              onChange={(value) => {
                setProps({ backgroundImageUrl: value });
                setStyling({ bgImage: value, bgType: 'image' });
              }}
              placeholder="https://"
            />
            <Segmented
              label="Sizing"
              value={styling.bgSize || 'cover'}
              options={[
                { label: 'Cover', value: 'cover' },
                { label: 'Contain', value: 'contain' },
              ]}
              onChange={(value) => setStyling({ bgSize: value })}
            />
            <Segmented
              label="Position"
              value={styling.bgPosition || 'center'}
              options={[
                { label: 'Top', value: 'center top' },
                { label: 'Center', value: 'center' },
                { label: 'Bottom', value: 'center bottom' },
              ]}
              onChange={(value) => setStyling({ bgPosition: value })}
            />
            {groupBgImage && (
              <>
                <Segmented
                  label="Effect"
                  value={styling.bgEffectMode || 'opacity'}
                  options={[
                    { label: 'Opacity', value: 'opacity' },
                    { label: 'Blur', value: 'blur' },
                  ]}
                  onChange={(value) =>
                    setStyling(
                      value === 'opacity'
                        ? { bgEffectMode: 'opacity', bgBlur: 0 }
                        : { bgEffectMode: 'blur', bgOpacity: 100 },
                    )
                  }
                />
                {(styling.bgEffectMode || 'opacity') === 'opacity' ? (
                  <RangeSetting
                    label="Opacity"
                    value={Math.max(0, Math.min(100, styling.bgOpacity ?? 100))}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(value) => setStyling({ bgOpacity: value })}
                  />
                ) : (
                  <RangeSetting
                    label="Blur"
                    value={Math.max(0, Math.min(100, styling.bgBlur ?? 0))}
                    min={0}
                    max={100}
                    unit="%"
                    onChange={(value) => setStyling({ bgBlur: value })}
                  />
                )}
              </>
            )}
          </>
        )}
        {bgMode === 'video' && (
          <TextSetting
            label="Video URL (.mp4)"
            value={props.backgroundVideoUrl || ''}
            onChange={(value) => setProps({ backgroundVideoUrl: value })}
            placeholder="https://example.com/bg.mp4"
          />
        )}
        {(bgMode === 'image' || bgMode === 'video' || bgMode === 'color') && (
          <>
            <ToggleSetting
              label="Overlay tint"
              checked={Boolean(props.backgroundOverlay)}
              onChange={(value) => setProps({ backgroundOverlay: value })}
            />
            {props.backgroundOverlay && (
              <>
                <ColorCodeSetting
                  label="Overlay color"
                  value={props.backgroundOverlayColor || '#000000'}
                  onChange={(value) => setProps({ backgroundOverlayColor: value })}
                />
                <RangeSetting
                  label="Overlay opacity"
                  value={props.backgroundOverlayOpacity ?? 28}
                  min={0}
                  max={90}
                  unit="%"
                  onChange={(value) => setProps({ backgroundOverlayOpacity: value })}
                />
              </>
            )}
          </>
        )}
        <RangeSetting
          label="Group opacity"
          value={styling.opacity !== undefined ? Math.round(styling.opacity * 100) : 100}
          min={10}
          max={100}
          unit="%"
          onChange={(value) => setStyling({ opacity: value / 100 })}
        />
      </SettingsSection>

      {/* Border & Shadow */}
      <SettingsSection title="Border & Shadow">
        <Segmented
          label="Border style"
          value={styling.borderStyle || 'none'}
          options={[
            { label: 'None', value: 'none' },
            { label: 'Solid', value: 'solid' },
            { label: 'Dashed', value: 'dashed' },
            { label: 'Dotted', value: 'dotted' },
          ]}
          onChange={(value) =>
            setStyling({
              borderStyle: value,
              borderWidth: value === 'none' ? 0 : styling.borderWidth || 1,
            })
          }
        />
        {styling.borderStyle && styling.borderStyle !== 'none' && (
          <>
            <RangeSetting
              label="Border width"
              value={styling.borderWidth || 1}
              min={1}
              max={10}
              onChange={(value) => setStyling({ borderWidth: value })}
            />
            <ColorCodeSetting
              label="Border color"
              value={styling.borderColor || '#cbd5e1'}
              onChange={(value) => setStyling({ borderColor: value })}
            />
          </>
        )}
        <RangeSetting
          label="Corner radius"
          value={styling.borderRadius || 0}
          min={0}
          max={48}
          onChange={(value) => setStyling({ borderRadius: value })}
        />
        <Segmented
          label="Shadow"
          value={shadowValue}
          options={[
            { label: 'None', value: 'none' },
            { label: 'Soft', value: 'soft' },
            { label: 'Med', value: 'medium' },
            { label: 'Strong', value: 'strong' },
          ]}
          onChange={(value) => setStyling({ boxShadow: shadowMap[value] })}
        />
      </SettingsSection>

      {/* Block Link */}
      <SettingsSection title="Clickable Group Link">
        <TextSetting
          label="URL (optional)"
          value={props.link || ''}
          onChange={(value) => setProps({ link: value })}
          placeholder="/collections/all or https://"
        />
        {props.link && (
          <ToggleSetting
            label="Open in new tab"
            checked={Boolean(props.openInNewTab)}
            onChange={(value) => setProps({ openInNewTab: value })}
          />
        )}
      </SettingsSection>
    </div>
  );
};

// ─── 3. COLUMN LINKS / MENU SETTINGS ─────────────────────────

const ColumnLinksSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  renameNode: (name: string) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, renameNode, padding, setPadding }) => {
  const links: Array<{ label: string; href: string; badge?: string; openInNewTab?: boolean }> =
    Array.isArray(props.links) ? props.links : [];

  const updateLink = (idx: number, patch: Partial<(typeof links)[0]>) => {
    setProps({ links: links.map((l, i) => (i === idx ? { ...l, ...patch } : l)) });
  };
  const moveLink = (idx: number, dir: -1 | 1) => {
    const next = [...links];
    const target = idx + dir;
    if (target < 0 || target >= next.length) return;
    [next[idx], next[target]] = [next[target], next[idx]];
    setProps({ links: next });
  };
  const removeLink = (idx: number) => {
    setProps({ links: links.filter((_, i) => i !== idx) });
  };
  const addLink = () => {
    setProps({ links: [...links, { label: 'New Link', href: '/', badge: '', openInNewTab: false }] });
  };

  return (
    <div style={contentStyle}>
      <SettingsSection title="Column Heading">
        <TextSetting
          label="Heading text"
          value={props.heading ?? ''}
          placeholder="Quick Links (leave empty to hide)"
          onChange={(value) => {
            setProps({ heading: value });
            if (value.trim()) renameNode(value.trim());
          }}
        />
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
          {Object.entries(MENU_PRESETS).map(([key, preset]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setProps({ heading: preset.heading, links: preset.links });
                renameNode(preset.heading);
              }}
              style={{
                padding: '4px 8px',
                borderRadius: 5,
                border: '1px solid #cbd5e1',
                background: '#f8fafc',
                color: '#334155',
                fontSize: 11.5,
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Load {preset.heading}
            </button>
          ))}
        </div>
      </SettingsSection>

      <SettingsSection title={`Links (${links.length})`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {links.map((link, idx) => (
            <div key={idx} style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  value={link.label || ''}
                  onChange={(e) => updateLink(idx, { label: e.target.value })}
                  placeholder="Label"
                  style={{ ...inputStyle, fontWeight: 600 }}
                />
                <button type="button" onClick={() => moveLink(idx, -1)} disabled={idx === 0} style={{ ...iconBtnStyle, opacity: idx === 0 ? 0.35 : 1 }} title="Move up">
                  <ArrowUp size={12} />
                </button>
                <button type="button" onClick={() => moveLink(idx, 1)} disabled={idx === links.length - 1} style={{ ...iconBtnStyle, opacity: idx === links.length - 1 ? 0.35 : 1 }} title="Move down">
                  <ArrowDown size={12} />
                </button>
                <button type="button" onClick={() => removeLink(idx)} style={{ ...iconBtnStyle, color: '#ef4444' }} title="Delete link">
                  <Trash2 size={12} />
                </button>
              </div>
              <input
                value={link.href || ''}
                onChange={(e) => updateLink(idx, { href: e.target.value })}
                placeholder="/path or https://"
                style={{ ...inputStyle, fontSize: 12, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
              />
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <input
                  value={link.badge || ''}
                  onChange={(e) => updateLink(idx, { badge: e.target.value })}
                  placeholder="Badge (e.g. New)"
                  style={{ ...inputStyle, fontSize: 12, minHeight: 30, flex: 1 }}
                />
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11.5, color: '#475569', whiteSpace: 'nowrap', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(link.openInNewTab)}
                    onChange={(e) => updateLink(idx, { openInNewTab: e.target.checked })}
                    style={{ accentColor: '#2563eb' }}
                  />
                  New tab
                </label>
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={addLink}
            style={{
              height: 36,
              borderRadius: 6,
              border: '1px dashed #93c5fd',
              background: '#eff6ff',
              color: '#1d4ed8',
              fontSize: 12.5,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
            }}
          >
            <Plus size={14} /> Add Link
          </button>
        </div>
      </SettingsSection>

      <SettingsSection title="Style & Alignment">
        <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
        <RangeSetting
          label="Heading size"
          value={props.headingSize ?? 14}
          min={11}
          max={28}
          onChange={(value) => setProps({ headingSize: value })}
        />
        <SelectSetting
          label="Heading weight"
          value={String(props.headingWeight ?? 700)}
          options={FONT_WEIGHT_OPTIONS}
          onChange={(value) => setProps({ headingWeight: Number(value) })}
        />
        <RangeSetting
          label="Link font size"
          value={props.fontSize ?? 14}
          min={11}
          max={22}
          onChange={(value) => setProps({ fontSize: value })}
        />
        <RangeSetting
          label="Link spacing"
          value={props.gap ?? props.verticalGap ?? 10}
          min={2}
          max={36}
          onChange={(value) => setProps({ gap: value, verticalGap: value })}
        />
        <ColorSetting label="Heading color" value={props.headingColor || ''} onChange={(value) => setProps({ headingColor: value })} />
        <ColorSetting label="Link color" value={props.color || ''} onChange={(value) => setProps({ color: value })} />
        <ColorSetting label="Hover color" value={props.hoverColor || ''} onChange={(value) => setProps({ hoverColor: value })} />
        <ToggleSetting
          label="Collapse as accordion on mobile"
          checked={props.accordionOnMobileCustomized ? props.accordionOnMobile !== false : true}
          onChange={(value) => setProps({ accordionOnMobile: value, accordionOnMobileCustomized: true })}
        />
      </SettingsSection>

      <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
      <BlockResponsiveSettings node={node} props={props} padding={padding} />
    </div>
  );
};

// ─── 4. HEADING & TEXT SETTINGS ──────────────────────────────

const TextBlockSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title={node.nodeType === 'heading' ? 'Heading' : 'Text'}>
      <RichTextSetting label="Content" value={props.text || ''} onChange={(value) => setProps({ text: value })} />
      <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
    </SettingsSection>
    <SettingsSection title="Typography">
      <SelectSetting
        label="Preset"
        value={props.typographyPreset || 'default'}
        options={[...TYPOGRAPHY_OPTIONS, { label: 'Custom', value: 'custom' }]}
        onChange={(value) =>
          setProps({
            typographyPreset: value,
            ...(node.nodeType === 'heading' && /^h[1-6]$/.test(value) ? { level: value } : {}),
          })
        }
      />
      {node.nodeType === 'heading' && (
        <SelectSetting
          label="HTML tag"
          value={props.level || 'h3'}
          options={[1, 2, 3, 4, 5, 6].map((n) => ({ label: `H${n}`, value: `h${n}` }))}
          onChange={(value) => setProps({ level: value })}
        />
      )}
      <RangeSetting
        label="Font size"
        value={props.fontSize || (node.nodeType === 'heading' ? 16 : 14)}
        min={10}
        max={56}
        onChange={(value) => setProps({ fontSize: value, typographyPreset: 'custom' })}
      />
      <SelectSetting
        label="Font weight"
        value={String(props.fontWeight ?? (node.nodeType === 'heading' ? 700 : 400))}
        options={FONT_WEIGHT_OPTIONS}
        onChange={(value) => setProps({ fontWeight: Number(value) })}
      />
      {node.nodeType === 'text' && (
        <RangeSetting
          label="Line height"
          value={Math.round((props.lineHeight || 1.6) * 10) / 10}
          min={1}
          max={2.4}
          step={0.1}
          unit=""
          onChange={(value) => setProps({ lineHeight: value })}
        />
      )}
      <Segmented
        label="Case"
        value={props.textTransform || 'none'}
        options={[
          { label: 'Normal', value: 'none' },
          { label: 'UPPER', value: 'uppercase' },
          { label: 'Title', value: 'capitalize' },
        ]}
        onChange={(value) => setProps({ textTransform: value })}
      />
      <ColorSetting label="Text color" value={props.color || ''} onChange={(value) => setProps({ color: value })} />
    </SettingsSection>
    <SettingsSection title="Layout & Box">
      <Segmented
        label="Width"
        value={props.widthMode || 'fit'}
        options={[
          { label: 'Fit', value: 'fit' },
          { label: 'Fill', value: 'fill' },
        ]}
        onChange={(value) => setProps({ widthMode: value })}
      />
      <SelectSetting
        label="Max width"
        value={props.maxWidth || 'normal'}
        options={[
          { label: 'Narrow (320px)', value: 'narrow' },
          { label: 'Normal (480px)', value: 'normal' },
          { label: 'Full width', value: 'none' },
        ]}
        onChange={(value) => setProps({ maxWidth: value })}
      />
      <ToggleSetting
        label="Background box"
        checked={Boolean(props.hasBackground)}
        onChange={(value) => setProps({ hasBackground: value })}
      />
      {props.hasBackground && (
        <>
          <ColorCodeSetting
            label="Box background"
            value={props.backgroundColor || '#f1f5f9'}
            onChange={(value) => setProps({ backgroundColor: value })}
          />
          <RangeSetting
            label="Corner radius"
            value={props.borderRadius ?? 6}
            min={0}
            max={32}
            onChange={(value) => setProps({ borderRadius: value })}
          />
        </>
      )}
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 5. LOGO SETTINGS ────────────────────────────────────────

const LogoBlockSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => {
  const logoType = props.logoType || (props.imageUrl || props.src ? (props.text ? 'both' : 'image') : 'both');
  return (
    <div style={contentStyle}>
      <SettingsSection title="Logo Display">
        <Segmented
          label="Type"
          value={logoType}
          options={[
            { label: 'Both', value: 'both' },
            { label: 'Image', value: 'image' },
            { label: 'Text', value: 'text' },
          ]}
          onChange={(value) => setProps({ logoType: value })}
        />
        <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
        <TextSetting label="Link URL" value={props.link || props.url || '/'} onChange={(value) => setProps({ link: value, url: value })} placeholder="/" />
        <ToggleSetting label="Open in new tab" checked={Boolean(props.openInNewTab)} onChange={(value) => setProps({ openInNewTab: value })} />
      </SettingsSection>

      {logoType !== 'text' && (
        <SettingsSection title="Logo Image">
          <ImageUploadSetting
            label="Upload logo"
            value={props.imageUrl || props.image || props.src || ''}
            onChange={(value) => setProps({ imageUrl: value, image: value, src: value })}
          />
          <TextSetting
            label="Image URL"
            value={props.imageUrl || props.image || props.src || ''}
            onChange={(value) => setProps({ imageUrl: value, image: value, src: value })}
            placeholder="https://"
          />
          <Segmented
            label="Size unit"
            value={props.sizeUnit || 'px'}
            options={[
              { label: 'Pixels', value: 'px' },
              { label: 'Percent', value: '%' },
            ]}
            onChange={(value) => setProps({ sizeUnit: value })}
          />
          <RangeSetting
            label={props.sizeUnit === '%' ? 'Width' : 'Height'}
            value={props.sizeUnit === '%' ? (props.logoWidth || props.width || 100) : (props.logoHeight || props.height || 40)}
            min={props.sizeUnit === '%' ? 10 : 16}
            max={props.sizeUnit === '%' ? 100 : 180}
            unit={props.sizeUnit === '%' ? '%' : 'px'}
            onChange={(value) =>
              setProps(props.sizeUnit === '%' ? { logoWidth: value, width: value } : { logoHeight: value, height: value })
            }
          />
          <ToggleSetting label="Custom mobile height" checked={Boolean(props.customMobileSize)} onChange={(value) => setProps({ customMobileSize: value })} />
          {props.customMobileSize && (
            <RangeSetting label="Mobile height" value={props.mobileHeight || 34} min={16} max={120} onChange={(value) => setProps({ mobileHeight: value })} />
          )}
          <SelectSetting
            label="Frame shape"
            value={props.shape || 'none'}
            options={[
              { label: 'None', value: 'none' },
              { label: 'Square', value: 'square' },
              { label: 'Rounded', value: 'rounded' },
              { label: 'Circle', value: 'circle' },
              { label: 'Pill', value: 'pill' },
            ]}
            onChange={(value) => setProps({ shape: value })}
          />
          {props.shape === 'rounded' && (
            <RangeSetting label="Corner radius" value={props.borderRadius ?? 8} min={0} max={48} onChange={(value) => setProps({ borderRadius: value })} />
          )}
          <RangeSetting label="Image padding" value={props.imagePadding ?? 0} min={0} max={24} onChange={(value) => setProps({ imagePadding: value })} />
          <ColorSetting label="Frame background" value={props.imageBg === 'transparent' ? '' : (props.imageBg || '')} onChange={(value) => setProps({ imageBg: value || 'transparent' })} />
          <SelectSetting
            label="Shadow"
            value={props.shadow || 'none'}
            options={[
              { label: 'None', value: 'none' },
              { label: 'Soft', value: 'soft' },
              { label: 'Medium', value: 'medium' },
              { label: 'Strong', value: 'strong' },
            ]}
            onChange={(value) => setProps({ shadow: value })}
          />
        </SettingsSection>
      )}

      {logoType !== 'image' && (
        <SettingsSection title="Wordmark Text">
          <ToggleSetting label="Two-line wordmark" checked={Boolean(props.isTwoLines)} onChange={(value) => setProps({ isTwoLines: value })} />
          {props.isTwoLines ? (
            <>
              <TextSetting label="Line 1" value={props.upperText || ''} onChange={(value) => setProps({ upperText: value })} />
              <TextSetting label="Line 2" value={props.lowerText || ''} onChange={(value) => setProps({ lowerText: value })} />
              <ColorSetting label="Line 2 color" value={props.secondLineColor || ''} onChange={(value) => setProps({ secondLineColor: value })} />
              <RangeSetting label="Line 2 size" value={props.secondLineSize || 11} min={8} max={24} onChange={(value) => setProps({ secondLineSize: value })} />
            </>
          ) : (
            <TextSetting
              label="Brand name"
              value={props.text || props.brandName || ''}
              onChange={(value) => setProps({ text: value, brandName: value })}
            />
          )}
          <SelectSetting
            label="Font preset"
            value={props.fontPreset || 'heading'}
            options={[
              { label: 'Heading', value: 'heading' },
              { label: 'Body', value: 'body' },
              { label: 'Subheading', value: 'subheading' },
              { label: 'Accent', value: 'accent' },
            ]}
            onChange={(value) => setProps({ fontPreset: value })}
          />
          <RangeSetting
            label="Font size"
            value={props.firstLineSize || props.fontSize || 20}
            min={12}
            max={48}
            onChange={(value) => setProps({ firstLineSize: value, fontSize: value })}
          />
          <SelectSetting
            label="Font weight"
            value={String(props.firstLineWeight || props.fontWeight || 800)}
            options={FONT_WEIGHT_OPTIONS}
            onChange={(value) => setProps({ firstLineWeight: Number(value), fontWeight: Number(value) })}
          />
          <ColorSetting
            label="Text color"
            value={props.color || props.firstLineColor || ''}
            onChange={(value) => setProps({ color: value, firstLineColor: value })}
          />
          {logoType === 'both' && (
            <RangeSetting label="Gap between icon & text" value={props.logoGap ?? 8} min={0} max={32} onChange={(value) => setProps({ logoGap: value })} />
          )}
        </SettingsSection>
      )}

      <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
      <BlockResponsiveSettings node={node} props={props} padding={padding} />
    </div>
  );
};

// ─── 6. ICON SETTINGS ────────────────────────────────────────

const IconBlockSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="Icon">
      <SelectSetting
        label="Icon glyph"
        value={String(props.iconName || 'star').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}
        options={ICON_OPTIONS}
        onChange={(value) => setProps({ iconName: value, imageUrl: '' })}
      />
      <ImageUploadSetting
        label="Or custom image"
        value={props.imageUrl || ''}
        onChange={(value) => setProps({ imageUrl: value, image: value, iconType: value ? 'image' : 'lucide' })}
      />
      <RangeSetting label="Size" value={props.size || 24} min={12} max={96} onChange={(value) => setProps({ size: value })} />
      <RangeSetting label="Stroke width" value={props.strokeWidth ?? 2} min={1} max={3} step={0.25} unit="" onChange={(value) => setProps({ strokeWidth: value })} />
      <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
    </SettingsSection>
    <SettingsSection title="Appearance">
      <ColorSetting label="Icon color" value={props.color || ''} onChange={(value) => setProps({ color: value })} />
      <ColorSetting label="Background badge" value={props.bgColor || ''} onChange={(value) => setProps({ bgColor: value })} />
      {props.bgColor && (
        <>
          <RangeSetting label="Badge padding" value={props.iconPadding ?? 10} min={0} max={28} onChange={(value) => setProps({ iconPadding: value })} />
          <RangeSetting label="Badge radius" value={props.borderRadius ?? 8} min={0} max={64} onChange={(value) => setProps({ borderRadius: value })} />
        </>
      )}
    </SettingsSection>
    <SettingsSection title="Link">
      <TextSetting label="URL (optional)" value={props.link || ''} onChange={(value) => setProps({ link: value })} placeholder="https://" />
      {props.link && <ToggleSetting label="Open in new tab" checked={Boolean(props.openInNewTab)} onChange={(value) => setProps({ openInNewTab: value })} />}
      <TextSetting label="Accessible label" value={props.alt || ''} onChange={(value) => setProps({ alt: value })} placeholder="Describe icon" />
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 7. BUTTON SETTINGS ──────────────────────────────────────

const ButtonBlockSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="Content">
      <TextSetting label="Label" value={props.label || ''} onChange={(value) => setProps({ label: value })} />
      <TextSetting label="Link URL" value={props.link || ''} onChange={(value) => setProps({ link: value })} placeholder="/collections/all" />
      <ToggleSetting label="Open in new tab" checked={Boolean(props.openInNewTab)} onChange={(value) => setProps({ openInNewTab: value })} />
      <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
    </SettingsSection>
    <SettingsSection title="Style">
      <SelectSetting
        label="Variant"
        value={props.variant || 'primary'}
        options={[
          { label: 'Primary', value: 'primary' },
          { label: 'Secondary', value: 'secondary' },
          { label: 'Outline', value: 'outline' },
          { label: 'Link', value: 'link' },
          { label: 'Custom', value: 'custom' },
        ]}
        onChange={(value) => setProps({ variant: value })}
      />
      <Segmented
        label="Size"
        value={props.size || 'md'}
        options={[
          { label: 'Small', value: 'sm' },
          { label: 'Medium', value: 'md' },
          { label: 'Large', value: 'lg' },
        ]}
        onChange={(value) => setProps({ size: value })}
      />
      {props.variant !== 'link' && (
        <RangeSetting label="Corner radius" value={props.borderRadius ?? 6} min={0} max={48} onChange={(value) => setProps({ borderRadius: value })} />
      )}
      {props.variant === 'custom' && (
        <>
          <ColorCodeSetting label="Background" value={props.buttonBackground || props.buttonColor || '#2563eb'} onChange={(value) => setProps({ buttonBackground: value, buttonColor: value })} />
          <ColorCodeSetting label="Text color" value={props.buttonTextColor || '#ffffff'} onChange={(value) => setProps({ buttonTextColor: value })} />
          <ColorSetting label="Border color" value={props.buttonBorderColor || ''} onChange={(value) => setProps({ buttonBorderColor: value })} />
        </>
      )}
    </SettingsSection>
    <SettingsSection title="Width">
      <Segmented
        label="Desktop"
        value={props.widthMode || 'fit'}
        options={[
          { label: 'Fit', value: 'fit' },
          { label: 'Fill', value: 'fill' },
          { label: 'Custom', value: 'custom' },
        ]}
        onChange={(value) => setProps({ widthMode: value })}
      />
      {props.widthMode === 'custom' && (
        <RangeSetting label="Desktop width" value={props.customWidth || 180} min={80} max={480} onChange={(value) => setProps({ customWidth: value })} />
      )}
      <Segmented
        label="Mobile"
        value={props.mobileWidthMode || 'fit'}
        options={[
          { label: 'Fit', value: 'fit' },
          { label: 'Fill', value: 'fill' },
          { label: 'Custom', value: 'custom' },
        ]}
        onChange={(value) => setProps({ mobileWidthMode: value })}
      />
      {props.mobileWidthMode === 'custom' && (
        <RangeSetting label="Mobile width" value={props.mobileCustomWidth || 180} min={80} max={480} onChange={(value) => setProps({ mobileCustomWidth: value })} />
      )}
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 8. IMAGE SETTINGS ───────────────────────────────────────

const ImageBlockSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="Image">
      <ImageUploadSetting label="Upload image" value={props.src || ''} onChange={(value) => setProps({ src: value })} />
      <TextSetting label="Image URL" value={props.src || ''} onChange={(value) => setProps({ src: value })} placeholder="https://" />
      <TextSetting label="Alt text" value={props.alt || ''} onChange={(value) => setProps({ alt: value })} placeholder="Describe image" />
      <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
      <TextSetting label="Link URL (optional)" value={props.link || ''} onChange={(value) => setProps({ link: value })} placeholder="https://" />
      {props.link && <ToggleSetting label="Open in new tab" checked={Boolean(props.openInNewTab)} onChange={(value) => setProps({ openInNewTab: value })} />}
    </SettingsSection>
    <SettingsSection title="Sizing & Fit">
      <SelectSetting
        label="Aspect ratio"
        value={props.aspectRatio || 'auto'}
        options={[
          { label: 'Auto (Natural)', value: 'auto' },
          { label: 'Square (1:1)', value: 'square' },
          { label: 'Portrait (3:4)', value: 'portrait' },
          { label: 'Landscape (4:3)', value: 'landscape' },
        ]}
        onChange={(value) => setProps({ aspectRatio: value })}
      />
      <Segmented
        label="Object fit"
        value={props.objectFit || 'contain'}
        options={[
          { label: 'Contain', value: 'contain' },
          { label: 'Cover', value: 'cover' },
        ]}
        onChange={(value) => setProps({ objectFit: value })}
      />
      <SizingSetting label="Desktop width" value={{ mode: props.widthMode || 'fill', value: props.customWidth, unit: 'px' }} onChange={(value) => setProps({ widthMode: value.mode, customWidth: value.value })} />
      <SizingSetting label="Mobile width" value={{ mode: props.mobileWidthMode || props.widthMode || 'fill', value: props.mobileCustomWidth ?? props.customWidth, unit: 'px' }} onChange={(value) => setProps({ mobileWidthMode: value.mode, mobileCustomWidth: value.value })} />
    </SettingsSection>
    <SettingsSection title="Border & Corners">
      <RangeSetting label="Corner radius" value={props.borderRadius ?? 0} min={0} max={48} onChange={(value) => setProps({ borderRadius: value })} />
      <Segmented
        label="Border"
        value={props.borderStyle || 'none'}
        options={[
          { label: 'None', value: 'none' },
          { label: 'Solid', value: 'solid' },
          { label: 'Dashed', value: 'dashed' },
        ]}
        onChange={(value) => setProps({ borderStyle: value, borderWidth: value === 'none' ? 0 : props.borderWidth || 1 })}
      />
      {props.borderStyle && props.borderStyle !== 'none' && (
        <>
          <RangeSetting label="Border width" value={props.borderWidth || 1} min={1} max={8} onChange={(value) => setProps({ borderWidth: value })} />
          <ColorCodeSetting label="Border color" value={props.borderColor || '#cbd5e1'} onChange={(value) => setProps({ borderColor: value })} />
        </>
      )}
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 9. NEWSLETTER SETTINGS ──────────────────────────────────

const NewsletterSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="Layout">
      <Segmented
        label="Form layout"
        value={props.layout || 'vertical'}
        options={[
          { label: 'Stacked', value: 'vertical' },
          { label: 'Inline', value: 'horizontal' },
        ]}
        onChange={(value) => setProps({ layout: value })}
      />
      <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
      <Segmented
        label="Width"
        value={props.widthMode || 'fill'}
        options={[
          { label: 'Fill', value: 'fill' },
          { label: 'Custom', value: 'custom' },
        ]}
        onChange={(value) => setProps({ widthMode: value })}
      />
      {props.widthMode === 'custom' && (
        <RangeSetting label="Custom width" value={props.customWidth || 380} min={200} max={760} onChange={(value) => setProps({ customWidth: value })} />
      )}
    </SettingsSection>

    <SettingsSection title="Heading & Copy">
      <TextSetting label="Heading" value={props.heading || ''} onChange={(value) => setProps({ heading: value })} />
      <SelectSetting label="Heading preset" value={props.headingPreset || 'h3'} options={TYPOGRAPHY_OPTIONS} onChange={(value) => setProps({ headingPreset: value })} />
      <ColorSetting label="Heading color" value={props.headingColor || ''} onChange={(value) => setProps({ headingColor: value })} />
      <TextSetting label="Description" value={props.description || ''} onChange={(value) => setProps({ description: value })} multiline />
      <ColorSetting label="Text color" value={props.color || ''} onChange={(value) => setProps({ color: value })} />
    </SettingsSection>

    <SettingsSection title="Email Input">
      <TextSetting label="Placeholder" value={props.placeholder || 'Enter your email...'} onChange={(value) => setProps({ placeholder: value })} />
      <SelectSetting
        label="Border style"
        value={props.inputBorder || 'all'}
        options={[
          { label: 'All sides', value: 'all' },
          { label: 'Underline', value: 'underline' },
          { label: 'None', value: 'none' },
        ]}
        onChange={(value) => setProps({ inputBorder: value })}
      />
      <RangeSetting label="Corner radius" value={props.inputRadius ?? 6} min={0} max={50} onChange={(value) => setProps({ inputRadius: value, inputStyle: 'custom' })} />
      <ColorCodeSetting label="Background" value={props.inputBackground || '#ffffff'} onChange={(value) => setProps({ inputBackground: value, inputStyle: 'custom' })} />
      <ColorCodeSetting label="Text color" value={props.inputColor || '#0f172a'} onChange={(value) => setProps({ inputColor: value, inputStyle: 'custom' })} />
      <ColorCodeSetting label="Border color" value={props.inputBorderColor || '#cbd5e1'} onChange={(value) => setProps({ inputBorderColor: value, inputStyle: 'custom' })} />
    </SettingsSection>

    <SettingsSection title="Submit Button">
      <SelectSetting
        label="Style"
        value={props.buttonStyle || 'primary'}
        options={[
          { label: 'Primary', value: 'primary' },
          { label: 'Secondary', value: 'secondary' },
          { label: 'Link', value: 'link' },
          { label: 'Custom', value: 'custom' },
        ]}
        onChange={(value) => setProps({ buttonStyle: value })}
      />
      {props.buttonStyle === 'custom' && (
        <>
          <ColorCodeSetting label="Button background" value={props.buttonBackground || '#2563eb'} onChange={(value) => setProps({ buttonBackground: value })} />
          <ColorCodeSetting label="Button text" value={props.buttonTextColor || '#ffffff'} onChange={(value) => setProps({ buttonTextColor: value })} />
        </>
      )}
      {props.buttonStyle === 'link' && (
        <ColorSetting label="Link color" value={props.buttonColor || ''} onChange={(value) => setProps({ buttonColor: value })} />
      )}
      <Segmented
        label="Display"
        value={props.buttonDisplay || 'text'}
        options={[
          { label: 'Text', value: 'text' },
          { label: 'Arrow', value: 'arrow' },
        ]}
        onChange={(value) => setProps({ buttonDisplay: value })}
      />
      {(props.buttonDisplay || 'text') === 'text' && (
        <TextSetting label="Button label" value={props.buttonText || 'Subscribe'} onChange={(value) => setProps({ buttonText: value })} />
      )}
      {props.layout === 'horizontal' && (
        <ToggleSetting label="Attach button to input" checked={props.integratedButton !== false} onChange={(value) => setProps({ integratedButton: value })} />
      )}
    </SettingsSection>

    <SettingsSection title="Consent & Feedback">
      <ToggleSetting label="Show consent note" checked={props.showConsent !== false} onChange={(value) => setProps({ showConsent: value })} />
      {props.showConsent !== false && (
        <TextSetting label="Consent text" value={props.consentText || ''} onChange={(value) => setProps({ consentText: value })} />
      )}
      <TextSetting label="Success message" value={props.successMessage || 'Thank you for subscribing!'} onChange={(value) => setProps({ successMessage: value })} />
    </SettingsSection>

    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 10. SOCIAL LINKS SETTINGS ───────────────────────────────

const SocialLinksBlockSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => {
  const existing: Array<{ platform: string; url?: string; enabled?: boolean }> = Array.isArray(props.platforms)
    ? props.platforms
    : [];
  const merged = SOCIAL_PLATFORMS.map((p) => {
    const found = existing.find((item) => item.platform.toLowerCase() === p.id);
    return found || { platform: p.id, url: '', enabled: false };
  });

  const updatePlatform = (id: string, patch: { url?: string; enabled?: boolean }) => {
    setProps({
      platforms: merged.map((entry) => (entry.platform === id ? { ...entry, ...patch } : entry)),
    });
  };

  return (
    <div style={contentStyle}>
      <SettingsSection title="Style">
        <Segmented
          label="Variant"
          value={props.variant || 'minimal'}
          options={[
            { label: 'Minimal', value: 'minimal' },
            { label: 'Circle', value: 'circle' },
            { label: 'Square', value: 'square' },
            { label: 'Outline', value: 'outline' },
          ]}
          onChange={(value) => setProps({ variant: value })}
        />
        <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
        <RangeSetting label="Icon size" value={props.iconSize ?? 18} min={12} max={36} onChange={(value) => setProps({ iconSize: value })} />
        <RangeSetting label="Gap" value={props.gap ?? 12} min={4} max={36} onChange={(value) => setProps({ gap: value })} />
        <ColorSetting label="Icon color" value={props.color || ''} onChange={(value) => setProps({ color: value })} />
        {props.variant && props.variant !== 'minimal' && (
          <ColorSetting label="Badge background" value={props.bgColor || ''} onChange={(value) => setProps({ bgColor: value })} />
        )}
        <ColorSetting label="Hover color" value={props.hoverColor || ''} onChange={(value) => setProps({ hoverColor: value })} />
      </SettingsSection>

      <SettingsSection title="Profiles">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {SOCIAL_PLATFORMS.map((p) => {
            const item = merged.find((m) => m.platform === p.id)!;
            return (
              <div key={p.id} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '8px', borderRadius: 6, background: item.enabled ? '#eff6ff' : '#f8fafc', border: `1px solid ${item.enabled ? '#bfdbfe' : '#e2e8f0'}` }}>
                <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12.5, fontWeight: 600, color: '#1e293b', cursor: 'pointer' }}>
                  <span>{p.label}</span>
                  <input
                    type="checkbox"
                    checked={Boolean(item.enabled)}
                    onChange={(e) => updatePlatform(p.id, { enabled: e.target.checked, url: item.url || (e.target.checked ? `https://${p.id}.com` : '') })}
                    style={{ width: 16, height: 16, accentColor: '#2563eb' }}
                  />
                </label>
                {item.enabled && (
                  <input
                    value={item.url || ''}
                    onChange={(e) => updatePlatform(p.id, { url: e.target.value })}
                    placeholder="https://"
                    style={{ ...inputStyle, minHeight: 30, fontSize: 12 }}
                  />
                )}
              </div>
            );
          })}
        </div>
      </SettingsSection>

      <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
      <BlockResponsiveSettings node={node} props={props} padding={padding} />
    </div>
  );
};

// ─── 11. CONTACT INFO SETTINGS ───────────────────────────────

const ContactInfoSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  renameNode: (name: string) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, renameNode, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="Contact Details">
      <TextSetting
        label="Heading"
        value={props.heading || ''}
        onChange={(value) => {
          setProps({ heading: value });
          if (value.trim()) renameNode(value.trim());
        }}
        placeholder="Contact Us"
      />
      <TextSetting label="Phone" value={props.phone || ''} onChange={(value) => setProps({ phone: value })} placeholder="+1 (800) 123-4567" />
      <TextSetting label="Email" value={props.email || ''} onChange={(value) => setProps({ email: value })} placeholder="support@example.com" />
      <TextSetting label="Address" value={props.address || ''} onChange={(value) => setProps({ address: value })} multiline />
      <TextSetting label="Business hours" value={props.hours || ''} onChange={(value) => setProps({ hours: value })} placeholder="Mon - Fri: 9am - 6pm" />
    </SettingsSection>
    <SettingsSection title="Style">
      <Segmented
        label="Layout"
        value={props.layout || 'vertical'}
        options={[
          { label: 'Stacked', value: 'vertical' },
          { label: 'Inline', value: 'horizontal' },
        ]}
        onChange={(value) => setProps({ layout: value })}
      />
      <ToggleSetting label="Show icons" checked={props.showIcons !== false} onChange={(value) => setProps({ showIcons: value })} />
      <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
      <RangeSetting label="Font size" value={props.fontSize ?? 13} min={11} max={20} onChange={(value) => setProps({ fontSize: value })} />
      <RangeSetting label="Item gap" value={props.gap ?? 10} min={4} max={28} onChange={(value) => setProps({ gap: value })} />
      <ColorSetting label="Heading color" value={props.headingColor || ''} onChange={(value) => setProps({ headingColor: value })} />
      <ColorSetting label="Text color" value={props.color || ''} onChange={(value) => setProps({ color: value })} />
      <ColorSetting label="Icon color" value={props.iconColor || ''} onChange={(value) => setProps({ iconColor: value })} />
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 12. POLICY LINKS SETTINGS ───────────────────────────────

const PolicyLinksSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => {
  const links: Array<{ label: string; href: string }> = Array.isArray(props.links) ? props.links : [];
  return (
    <div style={contentStyle}>
      <SettingsSection title={`Policy Links (${links.length})`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {links.map((link, idx) => (
            <div key={idx} style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  value={link.label || ''}
                  onChange={(e) => setProps({ links: links.map((l, i) => (i === idx ? { ...l, label: e.target.value } : l)) })}
                  placeholder="Policy label"
                  style={{ ...inputStyle, fontWeight: 600 }}
                />
                <button type="button" onClick={() => setProps({ links: links.filter((_, i) => i !== idx) })} style={{ ...iconBtnStyle, color: '#ef4444' }} title="Remove policy">
                  <Trash2 size={12} />
                </button>
              </div>
              <input
                value={link.href || ''}
                onChange={(e) => setProps({ links: links.map((l, i) => (i === idx ? { ...l, href: e.target.value } : l)) })}
                placeholder="/policies/..."
                style={{ ...inputStyle, fontSize: 12, fontFamily: 'ui-monospace, SFMono-Regular, monospace' }}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() => setProps({ links: [...links, { label: 'New Policy', href: '/policies/custom' }] })}
            style={{
              height: 34,
              borderRadius: 6,
              border: '1px dashed #93c5fd',
              background: '#eff6ff',
              color: '#1d4ed8',
              fontSize: 12.5,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
            }}
          >
            <Plus size={14} /> Add Policy Link
          </button>
        </div>
      </SettingsSection>
      <SettingsSection title="Appearance">
        <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
        <Segmented
          label="Separator"
          value={props.separator ?? '·'}
          options={[
            { label: 'Dot ·', value: '·' },
            { label: 'Pipe |', value: '|' },
            { label: 'Slash /', value: '/' },
            { label: 'None', value: '' },
          ]}
          onChange={(value) => setProps({ separator: value })}
        />
        <RangeSetting label="Gap" value={props.gap ?? 16} min={4} max={40} onChange={(value) => setProps({ gap: value })} />
        <RangeSetting label="Font size" value={props.fontSize ?? 12} min={10} max={18} onChange={(value) => setProps({ fontSize: value })} />
        <Segmented
          label="Case"
          value={props.case || 'default'}
          options={[
            { label: 'Default', value: 'default' },
            { label: 'UPPERCASE', value: 'uppercase' },
          ]}
          onChange={(value) => setProps({ case: value })}
        />
        <ColorSetting label="Text color" value={props.color || ''} onChange={(value) => setProps({ color: value })} />
        <ToggleSetting label="Open links in new tab" checked={Boolean(props.openInNewTab)} onChange={(value) => setProps({ openInNewTab: value })} />
      </SettingsSection>
      <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
      <BlockResponsiveSettings node={node} props={props} padding={padding} />
    </div>
  );
};

// ─── 13. PAYMENT ICONS SETTINGS ──────────────────────────────

const PaymentIconsSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => {
  const existing: Array<{ id: string; name: string; enabled?: boolean }> = Array.isArray(props.methods)
    ? props.methods
    : PAYMENT_METHODS.slice(0, 6).map((m) => ({ ...m, enabled: true }));

  const isEnabled = (id: string) => {
    const found = existing.find((m) => m.id === id);
    return found ? found.enabled !== false : false;
  };

  const toggleMethod = (id: string, name: string) => {
    const found = existing.find((m) => m.id === id);
    if (found) {
      setProps({
        methods: existing.map((m) => (m.id === id ? { ...m, enabled: m.enabled === false } : m)),
      });
    } else {
      setProps({ methods: [...existing, { id, name, enabled: true }] });
    }
  };

  return (
    <div style={contentStyle}>
      <SettingsSection title="Accepted Methods">
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
          {PAYMENT_METHODS.map((m) => {
            const active = isEnabled(m.id);
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => toggleMethod(m.id, m.name)}
                style={{
                  height: 34,
                  padding: '0 10px',
                  borderRadius: 6,
                  border: `1px solid ${active ? '#93c5fd' : '#e2e8f0'}`,
                  background: active ? '#eff6ff' : '#f8fafc',
                  color: active ? '#1d4ed8' : '#64748b',
                  fontSize: 12,
                  fontWeight: active ? 600 : 500,
                  cursor: 'pointer',
                  textAlign: 'left',
                }}
              >
                {active ? '✓ ' : ''}{m.name}
              </button>
            );
          })}
        </div>
      </SettingsSection>
      <SettingsSection title="Appearance">
        <Segmented
          label="Badge size"
          value={props.size || 'medium'}
          options={[
            { label: 'Small', value: 'small' },
            { label: 'Medium', value: 'medium' },
            { label: 'Large', value: 'large' },
          ]}
          onChange={(value) => setProps({ size: value })}
        />
        <AlignmentSetting value={props.alignment || 'right'} onChange={(value) => setProps({ alignment: value })} />
        <RangeSetting label="Gap" value={props.gap ?? 8} min={2} max={32} onChange={(value) => setProps({ gap: value })} />
        <ToggleSetting label="Grayscale / Monochrome" checked={Boolean(props.grayscale)} onChange={(value) => setProps({ grayscale: value })} />
      </SettingsSection>
      <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
      <BlockResponsiveSettings node={node} props={props} padding={padding} />
    </div>
  );
};

// ─── 14. COPYRIGHT SETTINGS ──────────────────────────────────

const CopyrightSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="Notice">
      <TextSetting
        label="Copyright text"
        value={props.text ?? '© {year} BillionBiz. All rights reserved.'}
        onChange={(value) => setProps({ text: value })}
        multiline
      />
      <p style={{ margin: 0, fontSize: 11.5, color: '#64748b' }}>
        Use <code>{'{year}'}</code> to insert the current year automatically.
      </p>
      <ToggleSetting
        label="Show powered by BillionBiz"
        checked={Boolean(props.showPlatformCredit)}
        onChange={(value) => setProps({ showPlatformCredit: value })}
      />
    </SettingsSection>
    <SettingsSection title="Appearance">
      <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
      <ColorSetting label="Text color" value={props.color || ''} onChange={(value) => setProps({ color: value })} />
      <RangeSetting label="Font size" value={props.fontSize ?? 12} min={10} max={18} onChange={(value) => setProps({ fontSize: value })} />
      <Segmented
        label="Case"
        value={props.case || 'default'}
        options={[
          { label: 'Default', value: 'default' },
          { label: 'UPPERCASE', value: 'uppercase' },
        ]}
        onChange={(value) => setProps({ case: value })}
      />
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 15. TRUST BADGES SETTINGS ───────────────────────────────

const TrustBadgesSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => {
  const badges: Array<{ id: string; icon: string; title: string; subtitle?: string; enabled?: boolean }> =
    Array.isArray(props.badges) ? props.badges : [];

  const updateBadge = (idx: number, patch: Partial<(typeof badges)[0]>) => {
    setProps({ badges: badges.map((b, i) => (i === idx ? { ...b, ...patch } : b)) });
  };

  return (
    <div style={contentStyle}>
      <SettingsSection title={`Badges (${badges.length})`}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {badges.map((b, idx) => (
            <div key={b.id || idx} style={cardStyle}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <input
                  type="checkbox"
                  checked={b.enabled !== false}
                  onChange={(e) => updateBadge(idx, { enabled: e.target.checked })}
                  style={{ accentColor: '#2563eb' }}
                />
                <input
                  value={b.title || ''}
                  onChange={(e) => updateBadge(idx, { title: e.target.value })}
                  placeholder="Badge title"
                  style={{ ...inputStyle, fontWeight: 600 }}
                />
                <button type="button" onClick={() => setProps({ badges: badges.filter((_, i) => i !== idx) })} style={{ ...iconBtnStyle, color: '#ef4444' }} title="Remove badge">
                  <Trash2 size={12} />
                </button>
              </div>
              <input
                value={b.subtitle || ''}
                onChange={(e) => updateBadge(idx, { subtitle: e.target.value })}
                placeholder="Subtitle (optional)"
                style={{ ...inputStyle, fontSize: 12, minHeight: 30 }}
              />
              <SelectSetting
                label="Icon"
                value={b.icon || 'shield'}
                options={TRUST_ICON_OPTIONS}
                onChange={(value) => updateBadge(idx, { icon: value })}
              />
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setProps({
                badges: [
                  ...badges,
                  { id: `tb-${Date.now()}`, icon: 'shield', title: 'Quality Guaranteed', subtitle: 'Verified store', enabled: true },
                ],
              })
            }
            style={{
              height: 34,
              borderRadius: 6,
              border: '1px dashed #93c5fd',
              background: '#eff6ff',
              color: '#1d4ed8',
              fontSize: 12.5,
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              cursor: 'pointer',
            }}
          >
            <Plus size={14} /> Add Trust Badge
          </button>
        </div>
      </SettingsSection>
      <SettingsSection title="Layout & Colors">
        <Segmented
          label="Layout"
          value={props.layout || 'horizontal'}
          options={[
            { label: 'Row', value: 'horizontal' },
            { label: 'Stack', value: 'vertical' },
          ]}
          onChange={(value) => setProps({ layout: value })}
        />
        <Segmented
          label="Card style"
          value={props.cardStyle || 'bordered'}
          options={[
            { label: 'Bordered', value: 'bordered' },
            { label: 'Subtle', value: 'subtle' },
            { label: 'Clean', value: 'clean' },
          ]}
          onChange={(value) => setProps({ cardStyle: value })}
        />
        <AlignmentSetting value={props.alignment || 'center'} onChange={(value) => setProps({ alignment: value })} />
        <RangeSetting label="Gap" value={props.gap ?? 12} min={4} max={36} onChange={(value) => setProps({ gap: value })} />
        <ColorSetting label="Card background" value={props.cardBg || ''} onChange={(value) => setProps({ cardBg: value })} />
        <ColorSetting label="Border color" value={props.borderColor || ''} onChange={(value) => setProps({ borderColor: value })} />
        <ColorSetting label="Text color" value={props.textColor || ''} onChange={(value) => setProps({ textColor: value })} />
        <ColorSetting label="Icon color" value={props.iconColor || ''} onChange={(value) => setProps({ iconColor: value })} />
      </SettingsSection>
      <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
      <BlockResponsiveSettings node={node} props={props} padding={padding} />
    </div>
  );
};

// ─── 16. APP DOWNLOAD SETTINGS ───────────────────────────────

const AppDownloadSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="Content">
      <TextSetting label="Heading" value={props.heading || ''} onChange={(value) => setProps({ heading: value })} placeholder="Get the App" />
      <TextSetting label="Subheading" value={props.subheading || ''} onChange={(value) => setProps({ subheading: value })} placeholder="Shop faster on mobile" />
      <ToggleSetting label="Show App Store badge" checked={props.showApple !== false} onChange={(value) => setProps({ showApple: value })} />
      {props.showApple !== false && (
        <TextSetting label="App Store URL" value={props.appleUrl || ''} onChange={(value) => setProps({ appleUrl: value })} placeholder="https://apps.apple.com/..." />
      )}
      <ToggleSetting label="Show Google Play badge" checked={props.showGoogle !== false} onChange={(value) => setProps({ showGoogle: value })} />
      {props.showGoogle !== false && (
        <TextSetting label="Google Play URL" value={props.googleUrl || ''} onChange={(value) => setProps({ googleUrl: value })} placeholder="https://play.google.com/..." />
      )}
    </SettingsSection>
    <SettingsSection title="Style">
      <Segmented
        label="Layout"
        value={props.layout || 'row'}
        options={[
          { label: 'Row', value: 'row' },
          { label: 'Stack', value: 'column' },
        ]}
        onChange={(value) => setProps({ layout: value })}
      />
      <Segmented
        label="Badge theme"
        value={props.badgeStyle || 'dark'}
        options={[
          { label: 'Dark', value: 'dark' },
          { label: 'Light', value: 'light' },
          { label: 'Outline', value: 'outline' },
        ]}
        onChange={(value) => setProps({ badgeStyle: value })}
      />
      <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
      <RangeSetting label="Gap" value={props.gap ?? 10} min={4} max={28} onChange={(value) => setProps({ gap: value })} />
      <ColorSetting label="Heading color" value={props.headingColor || ''} onChange={(value) => setProps({ headingColor: value })} />
      <ColorSetting label="Subheading color" value={props.color || ''} onChange={(value) => setProps({ color: value })} />
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 17. LOCALIZATION SETTINGS ───────────────────────────────

const LocalizationSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="Selectors">
      <ToggleSetting label="Show country / currency" checked={props.showCountry !== false} onChange={(value) => setProps({ showCountry: value })} />
      {props.showCountry !== false && (
        <TextSetting label="Default country / currency" value={props.currentCountry || 'United States (USD $)'} onChange={(value) => setProps({ currentCountry: value })} />
      )}
      <ToggleSetting label="Show language selector" checked={props.showLanguage !== false} onChange={(value) => setProps({ showLanguage: value })} />
      {props.showLanguage !== false && (
        <TextSetting label="Default language" value={props.currentLanguage || 'English (US)'} onChange={(value) => setProps({ currentLanguage: value })} />
      )}
    </SettingsSection>
    <SettingsSection title="Appearance">
      <AlignmentSetting value={props.alignment || 'left'} onChange={(value) => setProps({ alignment: value })} />
      <RangeSetting label="Gap" value={props.gap ?? 10} min={4} max={28} onChange={(value) => setProps({ gap: value })} />
      <RangeSetting label="Corner radius" value={props.borderRadius ?? 6} min={0} max={24} onChange={(value) => setProps({ borderRadius: value })} />
      <ColorSetting label="Background" value={props.bgColor || ''} onChange={(value) => setProps({ bgColor: value })} />
      <ColorSetting label="Border color" value={props.borderColor || ''} onChange={(value) => setProps({ borderColor: value })} />
      <ColorSetting label="Text color" value={props.textColor || ''} onChange={(value) => setProps({ textColor: value })} />
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 18. MAP PREVIEW SETTINGS ────────────────────────────────

const MapPreviewSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  renameNode: (name: string) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, renameNode, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="Location">
      <TextSetting
        label="Label / Title"
        value={props.title || ''}
        onChange={(value) => {
          setProps({ title: value });
          if (value.trim()) renameNode(value.trim());
        }}
        placeholder="Flagship Store"
      />
      <TextSetting
        label="Address"
        value={props.location || ''}
        onChange={(value) => setProps({ location: value })}
        placeholder="123 Commerce Way, New York, NY 10001"
        multiline
      />
      <ToggleSetting label="Show address badge overlay" checked={props.showPin !== false} onChange={(value) => setProps({ showPin: value })} />
    </SettingsSection>
    <SettingsSection title="Display">
      <Segmented
        label="Map type"
        value={props.mapType || 'roadmap'}
        options={[
          { label: 'Roadmap', value: 'roadmap' },
          { label: 'Satellite', value: 'satellite' },
        ]}
        onChange={(value) => setProps({ mapType: value })}
      />
      <RangeSetting label="Zoom level" value={props.zoom ?? 14} min={8} max={18} unit="" onChange={(value) => setProps({ zoom: value })} />
      <RangeSetting label="Height" value={props.height ?? 160} min={100} max={380} onChange={(value) => setProps({ height: value })} />
      <RangeSetting label="Corner radius" value={props.borderRadius ?? 8} min={0} max={28} onChange={(value) => setProps({ borderRadius: value })} />
      <Segmented
        label="Width"
        value={props.widthMode === 'custom' ? 'custom' : 'fill'}
        options={[
          { label: 'Fill', value: 'fill' },
          { label: 'Custom', value: 'custom' },
        ]}
        onChange={(value) => setProps({ widthMode: value })}
      />
      {props.widthMode === 'custom' && (
        <RangeSetting label="Custom width" value={props.customWidth || 320} min={160} max={640} onChange={(value) => setProps({ customWidth: value })} />
      )}
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 19. CUSTOM HTML SETTINGS ────────────────────────────────

const CustomHtmlSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="HTML Snippet">
      <textarea
        rows={8}
        value={props.html || ''}
        onChange={(e) => setProps({ html: e.target.value })}
        placeholder="<div>Your custom HTML...</div>"
        style={{
          ...inputStyle,
          background: '#f8fafc',
          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
          fontSize: 12,
          lineHeight: 1.5,
          minHeight: 160,
          resize: 'vertical',
        }}
      />
      <p style={{ margin: 0, fontSize: 11.5, color: '#64748b' }}>
        Supports safe embed badges, verification seals, and custom markup.
      </p>
      <Segmented
        label="Width"
        value={props.widthMode || 'fit'}
        options={[
          { label: 'Fit', value: 'fit' },
          { label: 'Fill', value: 'fill' },
        ]}
        onChange={(value) => setProps({ widthMode: value })}
      />
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 20. DIVIDER SETTINGS ────────────────────────────────────

const DividerSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
  setPadding: (padding: Sides) => void;
}> = ({ node, props, setProps, padding, setPadding }) => (
  <div style={contentStyle}>
    <SettingsSection title="Line">
      <Segmented
        label="Style"
        value={props.style || 'solid'}
        options={[
          { label: 'Solid', value: 'solid' },
          { label: 'Dashed', value: 'dashed' },
          { label: 'Dotted', value: 'dotted' },
        ]}
        onChange={(value) => setProps({ style: value })}
      />
      <RangeSetting label="Thickness" value={props.thickness ?? 1} min={1} max={12} onChange={(value) => setProps({ thickness: value })} />
      <RangeSetting label="Length" value={props.length ?? 100} min={10} max={100} unit="%" onChange={(value) => setProps({ length: value, width: `${value}%` })} />
      <RangeSetting label="Vertical spacing" value={props.spacing ?? 12} min={0} max={48} onChange={(value) => setProps({ spacing: value })} />
      <AlignmentSetting value={props.alignment || 'center'} onChange={(value) => setProps({ alignment: value })} />
      <ColorSetting label="Line color" value={props.color || ''} onChange={(value) => setProps({ color: value })} />
    </SettingsSection>
    <SettingsSection title="Padding"><PaddingSettings value={padding} onChange={setPadding} /></SettingsSection>
    <BlockResponsiveSettings node={node} props={props} padding={padding} />
  </div>
);

// ─── 21. SPACER SETTINGS ─────────────────────────────────────

const SpacerSettings: React.FC<{
  node: FooterTreeNode;
  props: Record<string, any>;
  setProps: (updates: Record<string, unknown>) => void;
  padding: Sides;
}> = ({ node, props, setProps, padding }) => {
  const desktopSize = props.size ?? props.height ?? 32;
  const tabletSize = props.responsiveSize?.tablet ?? Math.round(desktopSize * 0.75);
  const mobileSize = props.responsiveSize?.mobile ?? Math.round(desktopSize * 0.5);
  return (
    <div style={contentStyle}>
      <SettingsSection title="Space Size">
        <RangeSetting
          label="Desktop height"
          value={desktopSize}
          min={4}
          max={160}
          onChange={(value) => setProps({ size: value, height: value })}
        />
        <RangeSetting
          label="Tablet height"
          value={tabletSize}
          min={0}
          max={160}
          onChange={(value) => setProps({ responsiveSize: { ...(props.responsiveSize || {}), tablet: value } })}
        />
        <RangeSetting
          label="Mobile height"
          value={mobileSize}
          min={0}
          max={160}
          onChange={(value) => setProps({ responsiveSize: { ...(props.responsiveSize || {}), mobile: value } })}
        />
      </SettingsSection>
      <BlockResponsiveSettings node={node} props={props} padding={padding} />
    </div>
  );
};

// ─── Shared UI Primitives ────────────────────────────────────

const DeviceScopeBar: React.FC<{
  device: Device;
  setDevice: (d: Device) => void;
  hasOverride?: boolean;
  onReset?: () => void;
}> = ({ device, setDevice, hasOverride, onReset }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
      <span style={{ fontSize: 12, fontWeight: 600, color: '#334155' }}>Device Scope</span>
      <div style={{ display: 'flex', gap: 2, padding: 3, borderRadius: 6, background: '#f1f5f9' }}>
        {([
          { id: 'desktop', icon: <Monitor size={14} />, label: 'Desktop' },
          { id: 'tablet', icon: <Tablet size={14} />, label: 'Tablet' },
          { id: 'mobile', icon: <Smartphone size={14} />, label: 'Mobile' },
        ] as Array<{ id: Device; icon: React.ReactNode; label: string }>).map((d) => {
          const active = device === d.id;
          return (
            <button
              key={d.id}
              type="button"
              title={d.label}
              aria-label={d.label}
              onClick={() => setDevice(d.id)}
              style={{
                width: 30,
                height: 26,
                border: 0,
                borderRadius: 4,
                background: active ? '#fff' : 'transparent',
                color: active ? '#2563eb' : '#64748b',
                boxShadow: active ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
              }}
            >
              {d.icon}
            </button>
          );
        })}
      </div>
    </div>
    {hasOverride && onReset && (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '5px 8px', borderRadius: 5, background: '#eff6ff', border: '1px solid #bfdbfe' }}>
        <span style={{ fontSize: 11, fontWeight: 600, color: '#1d4ed8' }}>Custom {device} overrides active</span>
        <button type="button" onClick={onReset} style={{ border: 0, background: 'none', color: '#2563eb', fontSize: 11, fontWeight: 700, cursor: 'pointer', padding: 0 }}>Reset</button>
      </div>
    )}
  </div>
);

const SettingsSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 6, borderTop: '1px solid #f1f5f9' }}>
    <h4 style={{ margin: 0, color: '#64748b', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
      {title}
    </h4>
    {children}
  </section>
);

const AlignmentSetting: React.FC<{ value: string; onChange: (value: string) => void }> = ({ value, onChange }) => (
  <Segmented
    label="Alignment"
    value={value}
    options={[
      { label: 'Left', value: 'left', icon: <AlignLeft size={13} /> },
      { label: 'Center', value: 'center', icon: <AlignCenter size={13} /> },
      { label: 'Right', value: 'right', icon: <AlignRight size={13} /> },
    ]}
    onChange={onChange}
  />
);

const TextSetting: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  multiline?: boolean;
}> = ({ label, value, onChange, placeholder, multiline }) => (
  <label style={rowStyle}>
    <span style={labelStyle}>{label}</span>
    {multiline ? (
      <textarea
        rows={3}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        style={{ ...inputStyle, minHeight: 68, resize: 'vertical' }}
      />
    ) : (
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        style={inputStyle}
      />
    )}
  </label>
);

const RichTextSetting: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => {
  const editorRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const editor = editorRef.current;
    if (!editor || editor.contains(document.activeElement)) return;
    const nextHtml = footerTextForEditor(value);
    if (editor.innerHTML !== nextHtml) editor.innerHTML = nextHtml;
  }, [value]);

  const runCommand = (command: string, argument?: string) => {
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    document.execCommand(command, false, argument);
    onChange(sanitizeFooterRichText(editor.innerHTML));
  };

  const toolbarButton: React.CSSProperties = {
    width: 28,
    height: 26,
    border: '1px solid transparent',
    borderRadius: 4,
    background: '#fff',
    color: '#334155',
    fontSize: 12.5,
    fontWeight: 600,
    cursor: 'pointer',
  };

  return (
    <div style={rowStyle}>
      <span style={labelStyle}>{label}</span>
      <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 3, padding: 4, border: '1px solid #cbd5e1', borderBottom: 0, borderRadius: '6px 6px 0 0', background: '#f8fafc' }} role="toolbar" aria-label="Text formatting">
        <button type="button" title="Bold" onMouseDown={(e) => e.preventDefault()} onClick={() => runCommand('bold')} style={toolbarButton}><strong>B</strong></button>
        <button type="button" title="Italic" onMouseDown={(e) => e.preventDefault()} onClick={() => runCommand('italic')} style={{ ...toolbarButton, fontStyle: 'italic' }}>I</button>
        <button type="button" title="Insert link" onMouseDown={(e) => e.preventDefault()} onClick={() => { const url = window.prompt('Enter a link URL'); if (url) runCommand('createLink', url); }} style={toolbarButton}>↗</button>
        <button type="button" title="Bulleted list" onMouseDown={(e) => e.preventDefault()} onClick={() => runCommand('insertUnorderedList')} style={toolbarButton}>•≡</button>
      </div>
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        onInput={(event) => onChange(sanitizeFooterRichText(event.currentTarget.innerHTML))}
        style={{ ...inputStyle, minHeight: 82, borderRadius: '0 0 6px 6px', lineHeight: 1.5, overflowWrap: 'anywhere' }}
      />
    </div>
  );
};

const SelectSetting: React.FC<{
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}> = ({ label, value, options, onChange }) => (
  <label style={rowStyle}>
    <span style={labelStyle}>{label}</span>
    <select value={value} onChange={(event) => onChange(event.target.value)} style={inputStyle}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>{option.label}</option>
      ))}
    </select>
  </label>
);

const ImageUploadSetting: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => {
  const inputRef = React.useRef<HTMLInputElement>(null);

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      window.alert('Choose an image file.');
      event.target.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') onChange(reader.result);
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <div style={rowStyle}>
      <span style={labelStyle}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 8, border: '1px solid #cbd5e1', borderRadius: 6, background: '#fff' }}>
        <div style={{ width: 44, height: 38, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', border: '1px solid #e2e8f0', borderRadius: 4, background: '#f8fafc', color: '#94a3b8', fontSize: 10 }}>
          {value ? <img src={value} alt="" style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} /> : 'Empty'}
        </div>
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <button type="button" onClick={() => inputRef.current?.click()} style={{ padding: '6px 10px', border: '1px solid #cbd5e1', borderRadius: 5, background: '#f8fafc', color: '#1e293b', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Upload</button>
          {value && <button type="button" onClick={() => onChange('')} style={{ padding: '4px', border: 0, background: 'transparent', color: '#dc2626', fontSize: 12, fontWeight: 500, cursor: 'pointer' }}>Remove</button>}
        </div>
        <input ref={inputRef} type="file" accept="image/*" onChange={handleUpload} style={{ display: 'none' }} />
      </div>
    </div>
  );
};

const Segmented: React.FC<{
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
}> = ({ label, value, options, onChange }) => (
  <div style={rowStyle}>
    {label && <span style={labelStyle}>{label}</span>}
    <div style={{ display: 'flex', gap: 3, padding: 3, borderRadius: 6, background: '#f1f5f9' }}>
      {options.map((option) => {
        const active = value === option.value;
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => onChange(option.value)}
            style={{
              flex: 1,
              minWidth: 0,
              padding: '5px 6px',
              border: 'none',
              borderRadius: 4,
              background: active ? '#fff' : 'transparent',
              color: active ? '#2563eb' : '#64748b',
              boxShadow: active ? '0 1px 2px rgba(0,0,0,0.08)' : 'none',
              fontSize: 11.5,
              fontWeight: active ? 600 : 500,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 4,
              whiteSpace: 'nowrap',
            }}
          >
            {option.icon}
            <span>{option.label}</span>
          </button>
        );
      })}
    </div>
  </div>
);

const RangeSetting: React.FC<{
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  onChange: (value: number) => void;
}> = ({ label, value, min, max, step = 1, unit = 'px', onChange }) => (
  <label style={rowStyle}>
    <span style={{ ...labelStyle, display: 'flex', justifyContent: 'space-between', marginBottom: 2 }}>
      <span>{label}</span>
      <span style={{ color: '#2563eb', fontWeight: 600, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
        {value}{unit}
      </span>
    </span>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={Math.max(min, Math.min(max, Number(value) || 0))}
      onChange={(event) => onChange(Number(event.target.value))}
      style={{ width: '100%', accentColor: '#2563eb', cursor: 'pointer' }}
    />
  </label>
);

const ColorSetting: React.FC<{
  label: string;
  value: string;
  placeholder?: string;
  onChange: (value: string) => void;
}> = ({ label, value, placeholder = 'Theme color', onChange }) => (
  <label style={rowStyle}>
    <span style={labelStyle}>{label}</span>
    <span style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 6, background: '#fff' }}>
      <input
        type="color"
        value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#0f172a'}
        onChange={(event) => onChange(event.target.value)}
        style={{ width: 22, height: 22, padding: 0, border: 0, background: 'none', cursor: 'pointer' }}
      />
      <span style={{ color: value ? '#0f172a' : '#64748b', fontSize: 12, fontFamily: value ? 'monospace' : 'inherit', flex: 1 }}>
        {value || placeholder}
      </span>
      {value && (
        <button type="button" onClick={() => onChange('')} style={{ padding: 0, border: 0, color: '#64748b', background: 'none', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
          Clear
        </button>
      )}
    </span>
  </label>
);

const ColorCodeSetting: React.FC<{
  label: string;
  value: string;
  onChange: (value: string) => void;
}> = ({ label, value, onChange }) => (
  <label style={rowStyle}>
    <span style={labelStyle}>{label}</span>
    <span style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '5px 8px', border: '1px solid #cbd5e1', borderRadius: 6, background: '#fff' }}>
      <input
        type="color"
        value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'}
        onChange={(event) => onChange(event.target.value)}
        style={{ width: 22, height: 22, padding: 0, border: 0, background: 'none', cursor: 'pointer' }}
      />
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="#ffffff"
        style={{ ...inputStyle, minHeight: 22, border: 0, padding: '2px 0', fontFamily: 'monospace', fontSize: 12 }}
      />
    </span>
  </label>
);

const ToggleSetting: React.FC<{
  label: string;
  checked: boolean;
  icon?: React.ReactNode;
  onChange: (checked: boolean) => void;
}> = ({ label, checked, icon, onChange }) => (
  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '3px 0', color: '#1e293b', fontSize: 12.5, fontWeight: 600, cursor: 'pointer' }}>
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>{icon}{label}</span>
    <input
      type="checkbox"
      checked={checked}
      onChange={(event) => onChange(event.target.checked)}
      style={{ width: 16, height: 16, accentColor: '#2563eb', cursor: 'pointer' }}
    />
  </label>
);

const SizingSetting: React.FC<{
  label: string;
  value: Sizing;
  onChange: (value: Sizing) => void;
}> = ({ label, value, onChange }) => (
  <div style={rowStyle}>
    <span style={labelStyle}>{label}</span>
    <Segmented
      label=""
      value={value.mode}
      options={[
        { label: 'Fit', value: 'fit' },
        { label: 'Fill', value: 'fill' },
        { label: 'Custom', value: 'custom' },
      ]}
      onChange={(mode) => onChange({ ...value, mode: mode as Sizing['mode'] })}
    />
    {value.mode === 'custom' && (
      <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
        <input
          type="number"
          min={0}
          value={value.value ?? 100}
          onChange={(event) => onChange({ ...value, value: Number(event.target.value) })}
          style={inputStyle}
        />
        <select
          value={value.unit || '%'}
          onChange={(event) => onChange({ ...value, unit: event.target.value as Sizing['unit'] })}
          style={{ ...inputStyle, width: 72 }}
        >
          <option value="%">%</option>
          <option value="px">px</option>
        </select>
      </div>
    )}
  </div>
);

const PaddingSettings: React.FC<{ value: Sides; onChange: (value: Sides) => void }> = ({ value, onChange }) => {
  const [linked, setLinked] = React.useState(
    value.top === value.right && value.right === value.bottom && value.bottom === value.left,
  );
  const updateSide = (side: keyof Sides, next: number) => {
    const clamped = Math.max(0, next);
    if (linked) onChange({ top: clamped, right: clamped, bottom: clamped, left: clamped });
    else onChange({ ...value, [side]: clamped });
  };
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
      <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={() => setLinked((l) => !l)}
          title={linked ? 'Unlink sides' : 'Link all sides'}
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            fontSize: 11,
            fontWeight: 600,
            color: linked ? '#2563eb' : '#64748b',
            background: linked ? '#eff6ff' : 'transparent',
            border: `1px solid ${linked ? '#bfdbfe' : '#e2e8f0'}`,
            borderRadius: 4,
            padding: '2px 6px',
            cursor: 'pointer',
          }}
        >
          {linked ? <Link2 size={11} /> : <Unlink2 size={11} />}
          {linked ? 'Linked' : 'Per side'}
        </button>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        {(['top', 'right', 'bottom', 'left'] as const).map((side) => (
          <label key={side} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span style={{ width: 42, color: '#64748b', fontSize: 11.5, textTransform: 'capitalize' }}>{side}</span>
            <input
              type="number"
              min={0}
              value={value[side]}
              onChange={(event) => updateSide(side, Number(event.target.value))}
              style={{ ...inputStyle, minHeight: 30, padding: '4px 6px', fontSize: 12 }}
            />
          </label>
        ))}
      </div>
    </div>
  );
};

const BlockResponsiveSettings: React.FC<{ node: FooterTreeNode; props: Record<string, any>; padding: Sides }> = ({
  node,
  props,
  padding,
}) => {
  const updateFooterTreeNodeResponsive = useEditorContextStore((state) => state.updateFooterTreeNodeResponsive);
  const [breakpoint, setBreakpoint] = React.useState<Device>('mobile');
  const current = node.responsive?.[breakpoint] || {};
  const update = (updates: Record<string, unknown>) =>
    updateFooterTreeNodeResponsive(node.id, {
      [breakpoint]: { ...current, ...updates },
    });
  const responsivePadding: Sides = { ...padding, ...(current.padding || {}) };
  const naturalFit = [
    'heading',
    'text',
    'copyright',
    'payment-icons',
    'button',
    'social-links',
    'logo',
    'icon',
    'trust-badge',
    'app-download',
    'localization',
  ].includes(node.nodeType);
  const baseWidthMode =
    breakpoint === 'mobile'
      ? props.mobileWidthMode || props.widthMode || (naturalFit ? 'fit' : 'fill')
      : props.widthMode || (naturalFit ? 'fit' : 'fill');
  const baseWidth: Sizing = current.width || {
    mode: baseWidthMode,
    value: breakpoint === 'mobile' ? props.mobileCustomWidth ?? props.customWidth : props.customWidth,
    unit: 'px',
  };

  return (
    <>
      <SettingsSection title="Effects & Motion">
        <EffectsMotionOverrideControls
          title="Override Theme"
          value={node.props?.effectsOverride}
          onChange={(next) =>
            useEditorContextStore.getState().updateFooterTreeNodeProps(node.id, { effectsOverride: next })
          }
          showMediaHover={node.nodeType === 'image' || node.nodeType === 'logo'}
        />
      </SettingsSection>
      <SettingsSection title="Responsive Overrides">
      <Segmented
        label=""
        value={breakpoint}
        options={[
          { label: 'Desktop', value: 'desktop' },
          { label: 'Tablet', value: 'tablet' },
          { label: 'Mobile', value: 'mobile' },
        ]}
        onChange={(value) => setBreakpoint(value as Device)}
      />
      <ToggleSetting
        label={`Visible on ${breakpoint}`}
        checked={current.visible !== false}
        onChange={(value) => update({ visible: value })}
      />
      <SizingSetting label="Width" value={baseWidth} onChange={(value) => update({ width: value })} />
      <PaddingSettings value={responsivePadding} onChange={(value) => update({ padding: value })} />
    </SettingsSection>
    </>
  );
};
