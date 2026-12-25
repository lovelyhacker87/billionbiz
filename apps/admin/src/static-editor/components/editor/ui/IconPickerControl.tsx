import React, { useState, useRef } from 'react';
import {
  ShoppingCart, ShoppingBag, ShoppingBasket, Wallet, Zap, CreditCard, ArrowRight, Check, Heart,
  Bookmark, Star, Sparkles, Gift, Truck, ShieldCheck, Share2, Plus, Lock,
  Flame, Tag, Package, Info, Award, RefreshCw, Clock, Globe, Phone, Mail,
  MessageCircle, Compass, ExternalLink, Download, Play, Eye, Layers,
  HelpCircle, ThumbsUp, Crown, Percent, CheckCircle2, UploadCloud, Search, ScanSearch, ZoomIn, X,
  AlignLeft, AlignCenter, AlignRight, User, CircleUser, UserRound, UserCheck, Users, UserCog,
  Menu, AlignJustify, LayoutGrid, PanelLeft, List, Home, Bell, Settings, Store, MapPin,
} from 'lucide-react';
import { FloatingIconPicker } from './FloatingIconPicker';

export type IconPickerContext = 'all' | 'cart' | 'account' | 'wishlist' | 'search' | 'menu';

export interface IconOptionEntry {
  id: string;
  label: string;
  category: 'Commerce' | 'Actions' | 'Trust' | 'Communication';
  contexts?: Array<Exclude<IconPickerContext, 'all'>>;
  icon: React.ComponentType<{ size?: number | string; color?: string; strokeWidth?: number; style?: React.CSSProperties }>;
}

export const PLATFORM_ICON_LIBRARY: IconOptionEntry[] = [
  { id: 'home', label: 'Home', category: 'Actions', icon: Home },
  { id: 'store', label: 'Storefront', category: 'Commerce', contexts: ['cart'], icon: Store },
  { id: 'shopping-cart', label: 'Cart Classic', category: 'Commerce', contexts: ['cart'], icon: ShoppingCart },
  { id: 'shopping-bag', label: 'Shopping Bag', category: 'Commerce', contexts: ['cart'], icon: ShoppingBag },
  { id: 'shopping-basket', label: 'Market Basket', category: 'Commerce', contexts: ['cart'], icon: ShoppingBasket },
  { id: 'wallet', label: 'Wallet', category: 'Commerce', contexts: ['cart'], icon: Wallet },
  { id: 'package', label: 'Order Box', category: 'Commerce', contexts: ['cart'], icon: Package },
  { id: 'credit-card', label: 'Express Card', category: 'Commerce', contexts: ['cart'], icon: CreditCard },
  { id: 'user', label: 'Profile Outline', category: 'Communication', contexts: ['account'], icon: User },
  { id: 'circle-user', label: 'Profile Circle', category: 'Communication', contexts: ['account'], icon: CircleUser },
  { id: 'user-round', label: 'Profile Round', category: 'Communication', contexts: ['account'], icon: UserRound },
  { id: 'user-check', label: 'Verified Member', category: 'Communication', contexts: ['account'], icon: UserCheck },
  { id: 'user-cog', label: 'Account Settings', category: 'Communication', contexts: ['account'], icon: UserCog },
  { id: 'users', label: 'Family / Group', category: 'Communication', contexts: ['account'], icon: Users },
  { id: 'heart', label: 'Heart Outline', category: 'Actions', contexts: ['wishlist'], icon: Heart },
  { id: 'bookmark', label: 'Saved Bookmark', category: 'Actions', contexts: ['wishlist'], icon: Bookmark },
  { id: 'star', label: 'Favorite Star', category: 'Actions', contexts: ['wishlist'], icon: Star },
  { id: 'sparkles', label: 'Curated Picks', category: 'Actions', contexts: ['wishlist'], icon: Sparkles },
  { id: 'crown', label: 'VIP Wishlist', category: 'Commerce', contexts: ['wishlist'], icon: Crown },
  { id: 'search', label: 'Search Glass', category: 'Actions', contexts: ['search'], icon: Search },
  { id: 'scan-search', label: 'Visual Search', category: 'Actions', contexts: ['search'], icon: ScanSearch },
  { id: 'zoom-in', label: 'Zoom Lookup', category: 'Actions', contexts: ['search'], icon: ZoomIn },
  { id: 'compass', label: 'Explore Catalog', category: 'Trust', contexts: ['search'], icon: Compass },
  { id: 'menu', label: 'Hamburger Classic', category: 'Actions', contexts: ['menu'], icon: Menu },
  { id: 'align-justify', label: 'Full Bars', category: 'Actions', contexts: ['menu'], icon: AlignJustify },
  { id: 'layout-grid', label: 'Grid Menu', category: 'Actions', contexts: ['menu'], icon: LayoutGrid },
  { id: 'panel-left', label: 'Drawer Panel', category: 'Actions', contexts: ['menu'], icon: PanelLeft },
  { id: 'list', label: 'Menu List', category: 'Actions', contexts: ['menu'], icon: List },
  { id: 'zap', label: 'Lightning', category: 'Commerce', icon: Zap },
  { id: 'tag', label: 'Price Tag', category: 'Commerce', icon: Tag },
  { id: 'percent', label: 'Discount', category: 'Commerce', icon: Percent },
  { id: 'gift', label: 'Gift', category: 'Commerce', icon: Gift },
  { id: 'arrow-right', label: 'Arrow', category: 'Actions', icon: ArrowRight },
  { id: 'plus', label: 'Plus', category: 'Actions', icon: Plus },
  { id: 'check', label: 'Check', category: 'Actions', icon: Check },
  { id: 'check-circle', label: 'Verified', category: 'Actions', icon: CheckCircle2 },
  { id: 'flame', label: 'Flame', category: 'Actions', icon: Flame },
  { id: 'share-2', label: 'Share', category: 'Actions', icon: Share2 },
  { id: 'download', label: 'Download', category: 'Actions', icon: Download },
  { id: 'external-link', label: 'External', category: 'Actions', icon: ExternalLink },
  { id: 'play', label: 'Play', category: 'Actions', icon: Play },
  { id: 'eye', label: 'Preview', category: 'Actions', icon: Eye },
  { id: 'thumbs-up', label: 'Thumbs Up', category: 'Actions', icon: ThumbsUp },
  { id: 'truck', label: 'Delivery', category: 'Trust', icon: Truck },
  { id: 'shield-check', label: 'Shield', category: 'Trust', icon: ShieldCheck },
  { id: 'lock', label: 'Secure Lock', category: 'Trust', icon: Lock },
  { id: 'award', label: 'Warranty', category: 'Trust', icon: Award },
  { id: 'refresh-cw', label: 'Returns', category: 'Trust', icon: RefreshCw },
  { id: 'clock', label: 'Fast Timer', category: 'Trust', icon: Clock },
  { id: 'globe', label: 'Worldwide', category: 'Trust', icon: Globe },
  { id: 'layers', label: 'Layers', category: 'Trust', icon: Layers },
  { id: 'bell', label: 'Alerts Bell', category: 'Communication', icon: Bell },
  { id: 'settings', label: 'Settings', category: 'Actions', icon: Settings },
  { id: 'map-pin', label: 'Location Pin', category: 'Communication', icon: MapPin },
  { id: 'phone', label: 'Phone', category: 'Communication', icon: Phone },
  { id: 'mail', label: 'Email', category: 'Communication', icon: Mail },
  { id: 'message-circle', label: 'Chat', category: 'Communication', icon: MessageCircle },
  { id: 'help-circle', label: 'Help', category: 'Communication', icon: HelpCircle },
  { id: 'info', label: 'Info', category: 'Communication', icon: Info },
];

const ICON_ALIASES: Record<string, string> = {
  Home: 'home',
  Store: 'store',
  Bell: 'bell',
  Grid: 'layout-grid',
  Menu: 'menu',
  Search: 'search',
  User: 'user',
  Tag: 'tag',
  MessageCircle: 'message-circle',
  Settings: 'settings',
  MapPin: 'map-pin',
  ShoppingCart: 'shopping-cart',
  ShoppingBag: 'shopping-bag',
  Zap: 'zap',
  Heart: 'heart',
  ShieldCheck: 'shield-check',
  Truck: 'truck',
  RefreshCw: 'refresh-cw',
  'rotate-ccw': 'refresh-cw',
  Award: 'award',
  Sparkles: 'sparkles',
  Star: 'star',
  Share2: 'share-2',
};

export interface IconConfigValue {
  showIcon?: boolean;
  iconType?: string;
  customIconUrl?: string;
  iconPosition?: 'left' | 'right' | 'top' | 'icon-only';
  iconSize?: number;
  iconGap?: number;
  iconAlign?: 'left' | 'center' | 'right';
}

export const RenderedPlatformIcon: React.FC<{
  iconType?: string;
  customIconUrl?: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
  style?: React.CSSProperties;
}> = ({ iconType = 'shopping-bag', customIconUrl, size = 16, color, strokeWidth, style }) => {
  if (customIconUrl) {
    return (
      <img
        src={customIconUrl}
        alt=""
        style={{
          width: `${size}px`,
          height: `${size}px`,
          objectFit: 'contain',
          flexShrink: 0,
          display: 'inline-block',
          ...style,
        }}
      />
    );
  }

  const normalizedId = ICON_ALIASES[iconType] || iconType?.toLowerCase() || 'shopping-bag';
  const entry = PLATFORM_ICON_LIBRARY.find((item) => item.id === normalizedId) || PLATFORM_ICON_LIBRARY[1];
  const IconComp = entry.icon;
  return <IconComp size={size} color={color} strokeWidth={strokeWidth} style={{ flexShrink: 0, ...style }} />;
};

interface IconPickerControlProps {
  value: IconConfigValue;
  onChange: (updates: Partial<IconConfigValue>) => void;
  showAlignmentControls?: boolean;
  showPositionControls?: boolean;
  showSizeControls?: boolean;
  showToggle?: boolean;
  label?: string;
  iconContext?: IconPickerContext;
}

export const IconPickerControl: React.FC<IconPickerControlProps> = ({
  value,
  onChange,
  showAlignmentControls = true,
  showPositionControls = true,
  showSizeControls = true,
  showToggle = true,
  label = 'Icon Customization',
  iconContext = 'all',
}) => {
  const [isLibraryOpen, setIsLibraryOpen] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const libraryBtnRef = useRef<HTMLButtonElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showIcon = value.showIcon !== false;
  const iconType = value.iconType || 'shopping-bag';
  const customIconUrl = value.customIconUrl || '';
  const iconPosition = value.iconPosition || 'left';
  const iconSize = value.iconSize ?? 16;
  const iconGap = value.iconGap ?? 8;
  const iconAlign = value.iconAlign || 'center';

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError('');

    if (!file.type.startsWith('image/') && !file.name.toLowerCase().endsWith('.svg')) {
      setUploadError('Please upload an SVG, PNG, JPG, or WebP icon.');
      return;
    }
    if (file.size > 512 * 1024) {
      setUploadError('Icon file must be under 512 KB.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      onChange({
        showIcon: true,
        customIconUrl: String(reader.result || ''),
        iconType: 'custom',
      });
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div style={{
      border: '1px solid #e2e8f0',
      borderRadius: '10px',
      padding: '12px',
      backgroundColor: '#f8fafc',
      display: 'flex',
      flexDirection: 'column',
      gap: '10px',
    }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a' }}>{label}</span>
        {showToggle && (
          <label style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '11.5px', fontWeight: 600, color: '#475569', cursor: 'pointer' }}>
            <input
              type="checkbox"
              checked={showIcon}
              onChange={(e) => onChange({ showIcon: e.target.checked })}
              style={{ accentColor: '#2563eb' }}
            />
            Show Icon
          </label>
        )}
      </div>

      {showIcon && (
        <>
          {/* Current Icon Preview + Library / Upload Actions */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}>
              <RenderedPlatformIcon iconType={iconType} customIconUrl={customIconUrl} size={18} color="#0f172a" />
            </div>

            <button
              ref={libraryBtnRef}
              type="button"
              onClick={() => setIsLibraryOpen(true)}
              style={{
                flex: 1,
                padding: '7px 10px',
                borderRadius: '7px',
                border: '1px solid #cbd5e1',
                backgroundColor: '#ffffff',
                color: '#0f172a',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              Choose Icon
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".svg,image/*"
              onChange={handleUpload}
              style={{ display: 'none' }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Upload custom SVG/PNG icon"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '7px 10px',
                borderRadius: '7px',
                border: '1px solid #2563eb',
                backgroundColor: '#2563eb',
                color: '#ffffff',
                fontSize: '11.5px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <UploadCloud size={13} />
              Upload
            </button>

            {customIconUrl && (
              <button
                type="button"
                onClick={() => onChange({ customIconUrl: '', iconType: 'shopping-bag' })}
                title="Remove uploaded icon"
                style={{
                  padding: '6px',
                  borderRadius: '7px',
                  border: '1px solid #fecaca',
                  backgroundColor: '#fef2f2',
                  color: '#dc2626',
                  cursor: 'pointer',
                }}
              >
                <X size={13} />
              </button>
            )}
          </div>

          {uploadError && (
            <span style={{ fontSize: '11px', color: '#dc2626', fontWeight: 500 }}>{uploadError}</span>
          )}

          {/* Universal Floating Icon Picker Portal */}
          {isLibraryOpen && (
            <FloatingIconPicker
              anchorEl={libraryBtnRef.current}
              selectedIconId={iconType}
              customIconUrl={customIconUrl}
              iconContext={iconContext}
              title={label}
              onSelect={(updates) => onChange(updates)}
              onClose={() => setIsLibraryOpen(false)}
            />
          )}

          {/* Position */}
          {showPositionControls && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <span style={{ fontSize: '11px', fontWeight: 600, color: '#475569' }}>Icon Position</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '4px' }}>
                {([
                  { id: 'left', label: 'Left' },
                  { id: 'right', label: 'Right' },
                  { id: 'top', label: 'Top' },
                  { id: 'icon-only', label: 'Only' },
                ] as const).map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    onClick={() => onChange({ iconPosition: pos.id })}
                    style={{
                      padding: '5px 4px',
                      fontSize: '11px',
                      fontWeight: 600,
                      borderRadius: '6px',
                      border: iconPosition === pos.id ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                      backgroundColor: iconPosition === pos.id ? '#eff6ff' : '#ffffff',
                      color: iconPosition === pos.id ? '#1d4ed8' : '#334155',
                      cursor: 'pointer',
                    }}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size & Spacing */}
          {showSizeControls && (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: '10px' }}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#475569' }}>
                  <span>Size</span>
                  <strong>{iconSize}px</strong>
                </div>
                <input
                  type="range"
                  min={12}
                  max={28}
                  value={iconSize}
                  onChange={(e) => onChange({ iconSize: Number(e.target.value) })}
                  style={{ width: '100%', accentColor: '#2563eb' }}
                />
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: '#475569' }}>
                  <span>Spacing</span>
                  <strong>{iconGap}px</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={iconGap}
                  onChange={(e) => onChange({ iconGap: Number(e.target.value) })}
                  style={{ width: '100%', accentColor: '#2563eb' }}
                />
              </div>
            </div>
          )}

          {/* Alignment */}
          {showAlignmentControls && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '11px', fontWeight: 600, color: '#475569' }}>Content Alignment</span>
              <div style={{ display: 'flex', gap: '4px' }}>
                {([
                  { id: 'left', icon: AlignLeft },
                  { id: 'center', icon: AlignCenter },
                  { id: 'right', icon: AlignRight },
                ] as const).map((al) => {
                  const AlIcon = al.icon;
                  return (
                    <button
                      key={al.id}
                      type="button"
                      onClick={() => onChange({ iconAlign: al.id })}
                      style={{
                        width: '28px',
                        height: '26px',
                        borderRadius: '6px',
                        border: iconAlign === al.id ? '1.5px solid #0f172a' : '1px solid #cbd5e1',
                        backgroundColor: iconAlign === al.id ? '#0f172a' : '#ffffff',
                        color: iconAlign === al.id ? '#ffffff' : '#475569',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                      }}
                    >
                      <AlIcon size={13} />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
