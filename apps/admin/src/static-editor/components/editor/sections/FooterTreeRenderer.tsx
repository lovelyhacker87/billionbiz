// ============================================================
// FOOTER TREE RENDERER — Central Preview & Storefront Renderer
// Fully recursive renderer for FooterTreeNode[] structures.
// Supports responsive overrides, hover/selection outlines,
// interactive click-to-select, and live functional components.
// ============================================================

import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getEditorPath } from '../utils/editorNavigation';
import { getEffectsOverrideAttrs } from '../ui/EffectsMotionOverrideControls';
import {
  Plus,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  LayoutGrid,
  Phone,
  Mail,
  MapPin,
  Clock,
  ShieldCheck,
  RotateCcw,
  Truck,
  Headphones,
  Globe,
  ChevronDown,
  Star,
  Heart,
  Apple,
  ArrowRight,
  Banana,
  Wine as BottleWine,
  Box,
  Carrot,
  MessageCircle,
  CheckSquare,
  Clipboard,
  Milk,
  MilkOff,
  WashingMachine,
  Eye,
  Flame,
  Leaf,
  BriefcaseBusiness,
  Zap,
  Brush,
  LockKeyhole,
  Nut,
  PawPrint,
  Plane,
  Sprout,
  Tag,
  BadgeHelp,
  Ruler,
  Utensils,
  Shirt,
  Footprints,
  PersonStanding,
  Snowflake,
  Timer,
  Citrus,
  SprayCan,
  WheatOff,
  Music2,
  Video,
} from 'lucide-react';
import { useEditorContextStore } from '../../../store/editorContextStore';
import { useLandingEditorStore } from '../../../store/landingEditorStore';
import type { FooterTreeNode } from '../engine/footerTreeTypes';
import { sanitizeFooterRichText } from '../engine/footerRichText';

// ─── SOCIAL ICONS ─────────────────────────────────────────────

const SocialIconRenderer: React.FC<{ platform: string; size?: number }> = ({ platform, size = 18 }) => {
  const p = platform.toLowerCase();
  switch (p) {
    case 'twitter':
    case 'x':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
          <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
        </svg>
      );
    case 'instagram':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      );
    case 'facebook':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
          <path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036c-2.148 0-2.797 1.054-2.797 2.68v1.291h4.156l-.558 3.667h-3.598v7.98h-4.566z" />
        </svg>
      );
    case 'linkedin':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
          <path d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14m-.5 15.5v-5.3a3.26 3.26 0 0 0-3.26-3.26c-.85 0-1.84.52-2.28 1.3v-1.11h-2.79v8.37h2.79v-4.93c0-.77.62-1.4 1.39-1.4a1.4 1.4 0 0 1 1.4 1.4v4.93h2.75M6.88 8.56a1.68 1.68 0 0 0 1.68-1.68c0-.93-.75-1.69-1.68-1.69a1.69 1.69 0 0 0-1.69 1.69c0 .93.76 1.68 1.69 1.68m1.39 9.94v-8.37H5.5v8.37h2.77z" />
        </svg>
      );
    case 'youtube':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
          <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
        </svg>
      );
    case 'spotify':
      return <Music2 size={size} />;
    case 'whatsapp':
      return <MessageCircle size={size} />;
    case 'tiktok':
      return <Music2 size={size} />;
    case 'pinterest':
      return <span style={{ width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', borderRadius: '50%', background: 'currentColor', color: 'var(--footer-icon-cutout, #fff)', fontFamily: 'Georgia, serif', fontSize: size * 0.75, fontWeight: 700 }}>P</span>;
    case 'tumblr':
      return <span style={{ width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'Georgia, serif', fontSize: size, fontWeight: 700 }}>t</span>;
    case 'vimeo':
      return <Video size={size} />;
    case 'threads':
      return <span style={{ width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.9, fontWeight: 600 }}>@</span>;
    case 'snapchat':
      return <span style={{ width: size, height: size, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.85, fontWeight: 700 }}>👻</span>;
    case 'bluesky':
      return <Globe size={size} />;
    default:
      return <ExternalLink size={size} />;
  }
};

const FOOTER_ICON_MAP: Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>> = {
  star: Star,
  heart: Heart,
  shield: ShieldCheck,
  check: CheckCircle2,
  phone: Phone,
  mail: Mail,
  map: MapPin,
  clock: Clock,
  truck: Truck,
  support: Headphones,
  globe: Globe,
  refresh: RotateCcw,
  apple: Apple,
  arrow: ArrowRight,
  banana: Banana,
  bottle: BottleWine,
  box: Box,
  carrot: Carrot,
  'chat-bubble': MessageCircle,
  'check-box': CheckSquare,
  clipboard: Clipboard,
  dairy: Milk,
  'dairy-free': MilkOff,
  dryer: WashingMachine,
  eye: Eye,
  fire: Flame,
  'gluten-free': WheatOff,
  leaf: Leaf,
  leather: BriefcaseBusiness,
  'lightning-bolt': Zap,
  lipstick: Brush,
  lock: LockKeyhole,
  'map-pin': MapPin,
  'nut-free': Nut,
  pants: BriefcaseBusiness,
  'paw-print': PawPrint,
  pepper: Citrus,
  perfume: SprayCan,
  plane: Plane,
  plant: Sprout,
  'price-tag': Tag,
  'question-mark': BadgeHelp,
  recycle: RotateCcw,
  return: RotateCcw,
  ruler: Ruler,
  'serving-dish': Utensils,
  shirt: Shirt,
  shoe: Footprints,
  silhouette: PersonStanding,
  snowflake: Snowflake,
  stopwatch: Timer,
  washing: WashingMachine,
  'social-bluesky': Globe,
  'social-facebook': ExternalLink,
  'social-instagram': ExternalLink,
  'social-linkedin': ExternalLink,
  'social-pinterest': ExternalLink,
  'social-snapchat': ExternalLink,
  'social-spotify': Music2,
  'social-threads': MessageCircle,
  'social-tiktok': Music2,
  'social-tumblr': ExternalLink,
  'social-x': ExternalLink,
  'social-vimeo': Video,
  'social-youtube': ExternalLink,
  'social-whatsapp': MessageCircle,
};

// ─── PAYMENT BADGES ──────────────────────────────────────────

const PaymentBadgeRenderer: React.FC<{ provider: string; size?: 'small' | 'medium' | 'large' }> = ({
  provider,
  size = 'medium',
}) => {
  const p = (provider || '').toLowerCase().replace(/[-_\s]/g, '');
  const height = size === 'small' ? '20px' : size === 'large' ? '28px' : '24px';
  const padding = size === 'small' ? '2px 6px' : '3px 8px';

  return (
    <div
      style={{
        height,
        padding,
        backgroundColor: '#ffffff',
        border: '1px solid #e2e8f0',
        borderRadius: '4px',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
        boxSizing: 'border-box',
      }}
    >
      {p === 'visa' && (
        <span style={{ fontWeight: 800, fontStyle: 'italic', fontSize: '12px', color: '#1a1f71', letterSpacing: '0.04em' }}>
          VISA
        </span>
      )}
      {p === 'mastercard' && (
        <div style={{ display: 'inline-flex', alignItems: 'center' }}>
          <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#eb001b', display: 'inline-block' }} />
          <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: '#f79e1b', display: 'inline-block', marginLeft: '-5px', opacity: 0.9 }} />
        </div>
      )}
      {p === 'paypal' && (
        <span style={{ fontWeight: 800, fontSize: '11px', color: '#003087' }}>
          Pay<span style={{ color: '#0079c1' }}>Pal</span>
        </span>
      )}
      {(p === 'applepay' || p === 'apple') && (
        <span style={{ fontWeight: 700, fontSize: '11px', color: '#000000' }}>
          Pay
        </span>
      )}
      {(p === 'googlepay' || p === 'gpay') && (
        <span style={{ fontWeight: 700, fontSize: '11px', color: '#5f6368' }}>
          GPay
        </span>
      )}
      {(p === 'amex' || p === 'americanexpress') && (
        <span style={{ fontWeight: 800, fontSize: '10px', color: '#006fcf' }}>
          AMEX
        </span>
      )}
      {p === 'discover' && (
        <span style={{ fontWeight: 800, fontSize: '10px', color: '#ff6000' }}>
          DISCOVER
        </span>
      )}
      {p === 'stripe' && (
        <span style={{ fontWeight: 800, fontSize: '11px', color: '#635bff' }}>
          stripe
        </span>
      )}
      {!['visa', 'mastercard', 'paypal', 'applepay', 'apple', 'googlepay', 'gpay', 'amex', 'americanexpress', 'discover', 'stripe'].includes(p) && (
        <span style={{ fontWeight: 700, fontSize: '10px', color: '#475569', textTransform: 'uppercase' }}>
          {provider}
        </span>
      )}
    </div>
  );
};

// ─── NEWSLETTER COMPONENT RENDERER ───────────────────────────

const NewsletterBlock: React.FC<{ props: any; isInteractive?: boolean }> = ({ props }) => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes('@')) {
      setStatus('error');
      setMessage(props.errorMessage || 'Please enter a valid email address.');
      return;
    }

    setStatus('loading');
    // Real asynchronous subscription simulation with validation
    setTimeout(() => {
      setStatus('success');
      setMessage(props.successMessage || 'Thank you for subscribing! Check your inbox for updates.');
      setEmail('');
    }, 600);
  };

  const isVertical = props.layout === 'vertical';
  const integrated = props.integratedButton !== false && !isVertical;
  const inputBorder = props.inputBorder || 'all';
  const inputBorderWidth = props.inputStyle === 'custom' ? Number(props.inputBorderThickness ?? 1) : 1;
  const inputBorderColor = status === 'error' ? '#ef4444' : props.inputStyle === 'custom' ? (props.inputBorderColor || '#cbd5e1') : '#cbd5e1';
  const inputRadius = props.inputStyle === 'custom' ? Number(props.inputRadius ?? 6) : 6;
  const textSizes: Record<string, number> = { paragraph: 14, h1: 32, h2: 26, h3: 20, h4: 17, h5: 15, h6: 14 };
  const headingPreset = props.headingPreset || 'h3';
  const inputPreset = props.inputTextPreset || 'paragraph';
  const buttonStyle = props.buttonStyle || 'primary';
  const submitColor = buttonStyle === 'custom' ? (props.buttonBackground || '#2563eb') : buttonStyle === 'primary' ? 'var(--theme-btn-primary-bg, #111827)' : 'transparent';
  const submitTextColor = buttonStyle === 'custom' ? (props.buttonTextColor || '#ffffff') : buttonStyle === 'link' ? (props.buttonColor || 'inherit') : buttonStyle === 'secondary' ? 'inherit' : 'var(--theme-btn-primary-text, #ffffff)';
  const controlRadius = integrated ? `${inputRadius}px 0 0 ${inputRadius}px` : `${inputRadius}px`;
  const submitRadius = integrated ? `0 ${inputRadius}px ${inputRadius}px 0` : `${inputRadius}px`;
  const borderStyle: React.CSSProperties['border'] = inputBorder === 'none'
    ? 'none'
    : inputBorder === 'underline'
      ? 'none'
      : `${inputBorderWidth}px solid ${inputBorderColor}`;
  const customWidth = props.widthMode === 'custom' && props.customWidth ? `${props.customWidth}px` : undefined;
  const textAlign: React.CSSProperties['textAlign'] = props.alignment || 'left';

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: '8px',
        width: customWidth || '100%',
        height: 'fit-content',
        maxWidth: props.maxWidth ? `${props.maxWidth}px` : customWidth || '100%',
        boxSizing: 'border-box',
        color: props.color || 'inherit',
        textAlign,
      }}
    >
      {props.heading && (
        <h4 style={{ margin: 0, fontSize: `${textSizes[headingPreset] || 20}px`, fontWeight: 700, color: props.headingColor || 'inherit' }}>
          {props.heading}
        </h4>
      )}
      {props.description && (
        <p style={{ margin: 0, fontSize: '13px', opacity: 0.8, lineHeight: 1.5 }}>
          {props.description}
        </p>
      )}

      {status === 'success' ? (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '10px 14px',
            backgroundColor: 'rgba(34, 197, 94, 0.1)',
            color: '#16a34a',
            borderRadius: '8px',
            fontSize: '13px',
            fontWeight: 500,
          }}
        >
          <CheckCircle2 size={16} />
          <span>{message}</span>
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          style={{
            display: 'flex',
            flexDirection: isVertical ? 'column' : 'row',
            alignItems: isVertical ? 'stretch' : 'center',
            gap: integrated ? 0 : '8px',
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
          }}
        >
          <input
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (status === 'error') setStatus('idle');
            }}
            placeholder={props.placeholder || 'Your email address'}
            disabled={status === 'loading'}
            style={{
              flex: isVertical ? 'none' : '1 1 0px',
              minWidth: 0,
              width: isVertical ? '100%' : '100%',
              height: '40px',
              minHeight: '40px',
              maxHeight: '40px',
              lineHeight: '40px',
              padding: '0 14px',
              borderRadius: controlRadius,
              border: borderStyle,
              borderBottom: inputBorder === 'underline' ? `${inputBorderWidth}px solid ${inputBorderColor}` : undefined,
              borderRight: integrated && inputBorder === 'all' ? 'none' : undefined,
              backgroundColor: props.inputStyle === 'custom' ? (props.inputBackground || '#ffffff') : '#ffffff',
              color: props.inputStyle === 'custom' ? (props.inputColor || '#0f172a') : '#0f172a',
              fontSize: `${textSizes[inputPreset] || 14}px`,
              outline: 'none',
              boxSizing: 'border-box',
            }}
          />
          <button
            type="submit"
            disabled={status === 'loading'}
            style={{
              height: '40px',
              minHeight: '40px',
              maxHeight: '40px',
              padding: '0 18px',
              borderRadius: submitRadius,
              border: buttonStyle === 'secondary' ? '1px solid #cfd4dc' : buttonStyle === 'primary' || buttonStyle === 'custom' ? 'none' : '0',
              borderLeft: integrated && buttonStyle === 'secondary' ? '1px solid #cfd4dc' : undefined,
              backgroundColor: submitColor,
              ...(buttonStyle === 'primary'
                ? {
                    backgroundImage: 'var(--theme-btn-primary-bg-image, none)',
                    backgroundSize: 'var(--theme-btn-primary-bg-size, auto)',
                    backgroundPosition: 'var(--theme-btn-primary-bg-position, center)',
                    backgroundRepeat: 'var(--theme-btn-primary-bg-repeat, no-repeat)',
                  }
                : buttonStyle === 'secondary'
                  ? {
                      backgroundImage: 'var(--theme-btn-secondary-bg-image, none)',
                      backgroundSize: 'var(--theme-btn-secondary-bg-size, auto)',
                      backgroundPosition: 'var(--theme-btn-secondary-bg-position, center)',
                      backgroundRepeat: 'var(--theme-btn-secondary-bg-repeat, no-repeat)',
                    }
                  : {}),
              color: submitTextColor,
              fontSize: '13px',
              fontWeight: 600,
              cursor: status === 'loading' ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              whiteSpace: 'nowrap',
              flexShrink: 0,
              width: isVertical ? '100%' : 'auto',
              textDecoration: buttonStyle === 'link' ? 'underline' : 'none',
              boxSizing: 'border-box',
            }}
          >
            {status === 'loading' ? <Loader2 size={14} className="animate-spin" /> : (props.buttonDisplay === 'arrow' ? '→' : (props.buttonText || 'Subscribe'))}
          </button>
        </form>
      )}

      {status === 'error' && (
        <span style={{ fontSize: '12px', color: '#ef4444', display: 'flex', alignItems: 'center', gap: '4px' }}>
          <AlertCircle size={12} /> {message}
        </span>
      )}

      {props.showConsent && props.consentText && (
        <p style={{ margin: '2px 0 0 0', fontSize: '11px', opacity: 0.65 }}>
          {props.consentText}
        </p>
      )}
    </div>
  );
};

// ─── RECURSIVE NODE RENDERER ─────────────────────────────────

interface NodeRendererProps {
  node: FooterTreeNode;
  parentDirection?: 'horizontal' | 'vertical';
  ensureForeground?: boolean;
  isEditorInteractive?: boolean;
  device?: 'desktop' | 'tablet' | 'mobile';
  selectedId: string | null;
  hoveredId: string | 'root' | null;
  onSelect: (nodeId: string) => void;
  onHover: (nodeId: string | null) => void;
  onAddChild: (parentId: string) => void;
}

const NodeRenderer: React.FC<NodeRendererProps> = ({
  node,
  parentDirection = 'horizontal',
  ensureForeground = false,
  isEditorInteractive,
  device,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
  onAddChild,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isSelected = selectedId === node.id;
  const isNodeHovered = hoveredId === node.id;
  const isMobile = device === 'mobile';
  const isTablet = device === 'tablet';

  // Apply responsive overrides if present
  const baseLayout = node.layout || {
    direction: 'horizontal',
    width: { mode: 'fill' },
    height: { mode: 'fit' },
    mainAxisDistribution: 'start',
    crossAxisAlignment: 'stretch',
    gap: 24,
    padding: { top: 0, right: 0, bottom: 0, left: 0 },
  };

  const responsive = node.responsive || {};
  const activeOverride = isMobile ? responsive.mobile : isTablet ? responsive.tablet : responsive.desktop;

  // Respect global visibility toggle (Eye icon in left rail)
  if (node.visible === false) return null;

  // If node is explicitly hidden on this breakpoint, do not render
  if (activeOverride?.visible === false) return null;

  const direction: 'horizontal' | 'vertical' = activeOverride?.direction || baseLayout.direction || 'horizontal';
  const gap = activeOverride?.gap ?? baseLayout.gap ?? 24;
  const mainAxis = activeOverride?.mainAxisDistribution || baseLayout.mainAxisDistribution || 'start';
  const crossAxis = activeOverride?.crossAxisAlignment || baseLayout.crossAxisAlignment || 'stretch';
  const padding = {
    top: activeOverride?.padding?.top ?? baseLayout.padding?.top ?? 0,
    right: activeOverride?.padding?.right ?? baseLayout.padding?.right ?? 0,
    bottom: activeOverride?.padding?.bottom ?? baseLayout.padding?.bottom ?? 0,
    left: activeOverride?.padding?.left ?? baseLayout.padding?.left ?? 0,
  };
  const widthMode = activeOverride?.width?.mode || baseLayout.width?.mode || 'fill';
  const widthValue = activeOverride?.width?.value ?? baseLayout.width?.value;
  const widthUnit = activeOverride?.width?.unit || baseLayout.width?.unit || '%';
  const heightMode = activeOverride?.height?.mode || baseLayout.height?.mode || 'fit';
  const heightValue = activeOverride?.height?.value ?? baseLayout.height?.value;

  // Flexbox CSS translation
  const justifyContentMap: Record<string, string> = {
    start: 'flex-start',
    center: 'center',
    end: 'flex-end',
    'space-between': 'space-between',
    'space-around': 'space-around',
    'space-evenly': 'space-evenly',
  };

  const alignItemsMap: Record<string, string> = {
    start: 'flex-start',
    center: 'center',
    end: 'flex-end',
    stretch: 'stretch',
  };

  const isHorizontalParent = parentDirection === 'horizontal';

  // Group container rendering
  if (node.nodeType === 'group') {
    const children = node.children || [];
    const styling = node.styling || { bgType: 'inherit' };
    const groupProps = node.props || {};
    const groupBackgroundImageUrl = groupProps.backgroundImageUrl || styling.bgImage;
    const groupImageEffect = styling.bgEffectMode || 'opacity';
    const groupImageOpacity = groupImageEffect === 'opacity' ? Math.max(0, Math.min(100, styling.bgOpacity ?? 100)) / 100 : 1;
    const groupImageBlurPx = groupImageEffect === 'blur' ? Math.max(0, Math.min(100, styling.bgBlur ?? 0)) / 5 : 0;

    let computedFlex = 'none';
    let computedWidth = 'auto';
    let computedMinWidth: string | number = 0;

    if (widthMode === 'fill') {
      if (isHorizontalParent) {
        // In a horizontal parent (row):
        if (isMobile) {
          computedFlex = '1 1 0px';
          computedWidth = 'auto';
          computedMinWidth = 0;
        } else if (isTablet) {
          computedFlex = '1 1 calc(50% - 16px)';
          computedWidth = 'auto';
          computedMinWidth = '180px';
        } else {
          // Desktop: flexible column with 200px basis so 5+ columns wrap gracefully to next row instead of crushing to 0px
          computedFlex = '1 1 200px';
          computedWidth = 'auto';
          computedMinWidth = '180px';
        }
      } else {
        // In a vertical parent: stretch full width (100%)
        computedFlex = '0 0 auto';
        computedWidth = '100%';
        computedMinWidth = 0;
      }
    } else if (widthMode === 'fit') {
      computedFlex = isHorizontalParent ? '0 1 auto' : '0 0 auto';
      computedWidth = 'auto';
      computedMinWidth = 0;
    } else if (widthMode === 'custom') {
      // Custom sizing should use the chosen value and unit at every breakpoint.
      // SizingSetting presents 100% when a newly selected Custom mode has no value yet.
      computedFlex = '0 0 auto';
      computedWidth = `${widthValue ?? 100}${widthUnit}`;
      computedMinWidth = 0;
    }

    const maxWidthVal = activeOverride?.maxWidth ?? baseLayout.maxWidth;
    const computedMaxWidth = maxWidthVal ? `${maxWidthVal}px` : undefined;
    const hasExplicitMobileDir = isMobile && Boolean(activeOverride?.direction);
    const mobileDefaultStack = isMobile && !activeOverride?.direction && baseLayout.direction === 'horizontal';
    const groupWrap = activeOverride?.wrap ?? baseLayout.wrap ?? direction === 'horizontal';

    // Detect whether this horizontal Group holds multiple link columns / column groups
    const isLinkColumnChild = (child: FooterTreeNode): boolean => {
      if (child.nodeType === 'column-links' || child.nodeType === 'link-list') return true;
      if (child.nodeType === 'group' && child.children?.length) {
        return child.children.some(
          (gc) => gc.nodeType === 'column-links' || gc.nodeType === 'link-list',
        );
      }
      return false;
    };
    const isWideChild = (child: FooterTreeNode): boolean => {
      if (['newsletter', 'map-preview', 'custom-html', 'divider'].includes(child.nodeType)) return true;
      if (child.nodeType === 'group' && child.children?.length) {
        return (
          child.children.some((gc) => ['newsletter', 'map-preview'].includes(gc.nodeType)) ||
          child.children.length >= 3
        );
      }
      return false;
    };
    const linkColCount = children.filter(isLinkColumnChild).length;
    const isColumnRowGroup =
      direction === 'horizontal' && !hasExplicitMobileDir && children.length >= 2 && linkColCount >= 2;
    const isBottomUtilityRow =
      direction === 'horizontal' &&
      !isColumnRowGroup &&
      !hasExplicitMobileDir &&
      children.some((c) => ['copyright', 'policy-links', 'payment-icons', 'localization'].includes(c.nodeType));

    const groupOverlayColor = groupProps.backgroundOverlayColor || '#000000';
    const groupOverlayAlpha = Math.max(0, Math.min(95, groupProps.backgroundOverlayOpacity ?? 28)) / 100;
    const hexToRgba = (hex: string, alpha: number) => {
      const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
      if (!m) return `rgba(0,0,0,${alpha})`;
      return `rgba(${parseInt(m[1], 16)},${parseInt(m[2], 16)},${parseInt(m[3], 16)},${alpha})`;
    };
    const groupOverlayRgba = hexToRgba(groupOverlayColor, groupOverlayAlpha);
    const groupMargin = baseLayout.margin;

    // On mobile device preview, render link-column rows as a crisp 2-column grid instead of 1 giant stack
    const useMobileTwoColGrid = isMobile && isColumnRowGroup;

    const groupStyle: React.CSSProperties = {
      display: useMobileTwoColGrid ? 'grid' : 'flex',
      gridTemplateColumns: useMobileTwoColGrid ? 'repeat(2, minmax(0, 1fr))' : undefined,
      flexDirection: useMobileTwoColGrid
        ? undefined
        : mobileDefaultStack
          ? 'column'
          : direction === 'horizontal'
            ? 'row'
            : 'column',
      justifyContent: justifyContentMap[mainAxis] || 'flex-start',
      alignItems: useMobileTwoColGrid
        ? 'start'
        : alignItemsMap[crossAxis] || (direction === 'horizontal' ? (isMobile ? 'stretch' : 'center') : 'stretch'),
      gap: useMobileTwoColGrid ? `${Math.min(gap, 24)}px 16px` : `${gap}px`,
      paddingTop: `${padding.top}px`,
      paddingRight: `${padding.right}px`,
      paddingBottom: `${padding.bottom}px`,
      paddingLeft: `${padding.left}px`,
      marginTop: groupMargin?.top ? `${groupMargin.top}px` : undefined,
      marginRight: groupMargin?.right ? `${groupMargin.right}px` : undefined,
      marginBottom: groupMargin?.bottom ? `${groupMargin.bottom}px` : undefined,
      marginLeft: groupMargin?.left ? `${groupMargin.left}px` : undefined,
      overflow: baseLayout.overflow && baseLayout.overflow !== 'visible' ? baseLayout.overflow : undefined,
      flexWrap: groupWrap ? 'wrap' : 'nowrap',
      width: computedWidth,
      flex: computedFlex,
      alignSelf: !isHorizontalParent && (widthMode === 'fit' || widthMode === 'custom') ? 'flex-start' : undefined,
      maxWidth: computedMaxWidth || '100%',
      minWidth: computedMinWidth,
      boxSizing: 'border-box',
      position: 'relative',
      zIndex: ensureForeground ? 1 : undefined,
      borderRadius: styling.borderRadius ? `${styling.borderRadius}px` : undefined,
      borderWidth: styling.borderWidth ? `${styling.borderWidth}px` : undefined,
      borderColor: styling.borderColor || undefined,
      borderStyle: styling.borderStyle && styling.borderStyle !== 'none' ? styling.borderStyle : (styling.borderWidth ? 'solid' : undefined),
      backgroundColor: styling.bgType === 'color' ? styling.bgColor : undefined,
      backgroundImage: styling.bgType === 'gradient'
        ? styling.bgGradient || `linear-gradient(${styling.bgGradientDirection || '90deg'}, ${styling.bgGradientStart || styling.bgColor || '#1d4ed8'}, ${styling.bgGradientEnd || '#7c3aed'})`
        : groupProps.backgroundOverlay && styling.bgType === 'color'
          ? `linear-gradient(${groupOverlayRgba}, ${groupOverlayRgba})`
          : undefined,
      height: heightMode === 'custom' && heightValue ? `${heightValue}${activeOverride?.height?.unit || baseLayout.height?.unit || 'px'}` : heightMode === 'fill' ? '100%' : undefined,
      boxShadow: styling.boxShadow || undefined,
      opacity: styling.opacity !== undefined ? Number(styling.opacity) : undefined,
    };

    // Editor outline styles — 2px solid when selected, 2px dashed when hovered
    const editorOutlineStyle: React.CSSProperties = isEditorInteractive
      ? {
          outline: isSelected ? '2px solid #2563eb' : isNodeHovered ? '2px dashed #2563eb' : 'none',
          outlineOffset: '-2px',
          cursor: 'pointer',
        }
      : {};

    return (
      <div
        data-footer-node-id={node.id}
        {...getEffectsOverrideAttrs(node.props?.effectsOverride)}
        data-footer-row-kind={
          isColumnRowGroup
            ? 'columns'
            : isBottomUtilityRow
              ? 'utility-row'
              : direction === 'horizontal'
                ? 'row'
                : 'col'
        }
        data-footer-wide-span={isHorizontalParent && isWideChild(node) ? 'true' : undefined}
        style={{ ...groupStyle, ...editorOutlineStyle }}
        role={groupProps.link && !isEditorInteractive ? 'link' : undefined}
        tabIndex={groupProps.link && !isEditorInteractive ? 0 : undefined}
        aria-label={groupProps.link ? `Link to ${groupProps.link}` : undefined}
        onMouseOver={(e) => {
          if (!isEditorInteractive) return;
          e.stopPropagation();
          onHover(node.id);
        }}
        onMouseOut={(e) => {
          if (!isEditorInteractive) return;
          e.stopPropagation();
          onHover(null);
        }}
        onClick={(e) => {
          if (isEditorInteractive) {
            e.stopPropagation();
            onSelect(node.id);
            return;
          }
          if (groupProps.link && e.target === e.currentTarget) window.location.href = groupProps.link;
        }}
        onKeyDown={(e) => {
          if (isEditorInteractive || !groupProps.link || (e.key !== 'Enter' && e.key !== ' ')) return;
          window.location.href = groupProps.link;
        }}
      >
        {styling.bgType === 'image' && groupBackgroundImageUrl && (
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none', borderRadius: 'inherit' }}>
            <div
              style={{
                position: 'absolute',
                inset: groupImageBlurPx > 0 ? '-24px' : 0,
                backgroundImage: `url("${groupBackgroundImageUrl}")`,
                backgroundSize: styling.bgSize || 'cover',
                backgroundPosition: styling.bgPosition || 'center',
                backgroundRepeat: 'no-repeat',
                opacity: groupImageOpacity,
                filter: groupImageBlurPx > 0 ? `blur(${groupImageBlurPx}px)` : undefined,
              }}
            />
            {groupProps.backgroundOverlay && <div style={{ position: 'absolute', inset: 0, background: groupOverlayRgba }} />}
          </div>
        )}
        {groupProps.backgroundMediaType === 'video' && groupProps.backgroundVideoUrl && (
          <>
            <video src={groupProps.backgroundVideoUrl} autoPlay muted loop playsInline aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit', pointerEvents: 'none' }} />
            {groupProps.backgroundOverlay && <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, background: groupOverlayRgba, borderRadius: 'inherit', pointerEvents: 'none' }} />}
          </>
        )}
        {/* Group tag badge on top of selected group */}
        {isSelected && isEditorInteractive && (
          <div
            style={{
              position: 'absolute',
              top: '-22px',
              left: '-2px',
              backgroundColor: '#2563eb',
              color: '#ffffff',
              fontSize: '11px',
              fontWeight: 700,
              padding: '2px 8px',
              borderRadius: '4px 4px 0 0',
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              zIndex: 30,
              pointerEvents: 'none',
              userSelect: 'none',
              whiteSpace: 'nowrap',
            }}
          >
            <LayoutGrid size={11} />
            <span>{node.name || 'Group'}</span>
          </div>
        )}

        {children.map((child) => (
          <NodeRenderer
            key={child.id}
            node={child}
            parentDirection={useMobileTwoColGrid ? 'vertical' : mobileDefaultStack ? 'vertical' : direction}
            ensureForeground={Boolean(groupBackgroundImageUrl && styling.bgType === 'image')}
            isEditorInteractive={isEditorInteractive}
            device={device}
            selectedId={selectedId}
            hoveredId={hoveredId}
            onSelect={onSelect}
            onHover={onHover}
            onAddChild={onAddChild}
          />
        ))}
      </div>
    );
  }

  // Leaf component rendering
  const props = node.props || {};
  const isLeafHovered = hoveredId === node.id;

  const isNaturalFit = [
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

  const effectiveWidthMode = activeOverride?.width?.mode || (isMobile && props.mobileWidthMode) || props.widthMode || (isNaturalFit ? 'fit' : 'fill');
  const effectiveCustomWidth = activeOverride?.width?.value ?? (isMobile ? (props.mobileCustomWidth || props.customWidth) : props.customWidth);
  const effectiveCustomWidthUnit = activeOverride?.width?.unit || 'px';

  let leafFlex: string | undefined = undefined;
  let leafWidth: string = 'auto';
  let leafMinWidth: string | number = 0;

  if (isHorizontalParent) {
    if (effectiveWidthMode === 'fill') {
      if (isMobile) {
        leafFlex = '1 1 100%';
        leafWidth = '100%';
        leafMinWidth = '100%';
      } else if (isTablet) {
        leafFlex = '1 1 calc(50% - 12px)';
        leafWidth = 'auto';
        leafMinWidth = '140px';
      } else {
        leafFlex = '1 1 160px';
        leafWidth = 'auto';
        leafMinWidth = '140px';
      }
    } else if (effectiveWidthMode === 'custom' && effectiveCustomWidth) {
      leafFlex = '0 0 auto';
      leafWidth = `${effectiveCustomWidth}${effectiveCustomWidthUnit}`;
      leafMinWidth = 0;
    } else {
      // fit
      leafFlex = '0 0 auto';
      leafWidth = 'auto';
      leafMinWidth = 0;
    }
  } else {
    // Vertical parent: elements stack top-to-bottom
    if (effectiveWidthMode === 'fill') {
      leafFlex = '0 0 auto';
      leafWidth = '100%';
      leafMinWidth = 0;
    } else if (effectiveWidthMode === 'custom' && effectiveCustomWidth) {
      leafFlex = '0 0 auto';
      leafWidth = `${effectiveCustomWidth}${effectiveCustomWidthUnit}`;
      leafMinWidth = 0;
    } else {
      // fit
      leafFlex = '0 0 auto';
      leafWidth = 'fit-content';
      leafMinWidth = 0;
    }
  }

  // Let the parent group's align-items control child placement. An explicit
  // align-self here used to override the group's cross-axis alignment for leaves.
  const leafAlignSelf = props.alignSelf;

  const maxWidthCss = props.maxWidth === 'narrow'
    ? '320px'
    : props.maxWidth === 'normal'
      ? '480px'
      : props.maxWidth === 'none'
        ? '100%'
        : typeof props.maxWidth === 'number'
          ? `${props.maxWidth}px`
          : '100%';
  const leafPaddingValue = activeOverride?.padding || props.padding;
  const leafPadding = typeof leafPaddingValue === 'number'
    ? `${leafPaddingValue}px`
    : leafPaddingValue && typeof leafPaddingValue === 'object'
      ? `${leafPaddingValue.top || 0}px ${leafPaddingValue.right || 0}px ${leafPaddingValue.bottom || 0}px ${leafPaddingValue.left || 0}px`
      : undefined;
  const leafHeight = activeOverride?.height?.mode === 'custom' && activeOverride.height.value
    ? `${activeOverride.height.value}${activeOverride.height.unit || 'px'}`
    : activeOverride?.height?.mode === 'fill'
      ? '100%'
      : node.nodeType === 'newsletter'
        ? 'fit-content'
        : undefined;

  const leafContainerStyle: React.CSSProperties = {
    boxSizing: 'border-box',
    position: 'relative',
    zIndex: ensureForeground ? 1 : undefined,
    flex: leafFlex,
    width: leafWidth,
    minWidth: leafMinWidth,
    alignSelf: leafAlignSelf,
    height: leafHeight,
    maxWidth: maxWidthCss,
    backgroundColor: props.hasBackground ? (props.backgroundColor || '#f2f4f7') : (props.bgColor || undefined),
    borderRadius: props.borderRadius ? `${props.borderRadius}px` : '4px',
    borderWidth: props.borderWidth ? `${props.borderWidth}px` : undefined,
    borderColor: props.borderColor || undefined,
    borderStyle: props.borderWidth ? 'solid' : undefined,
    padding: leafPadding,
    margin: props.margin ? `${props.margin}px` : undefined,
    opacity: props.opacity !== undefined ? Number(props.opacity) : undefined,
    ...(isEditorInteractive
      ? {
          outline: isSelected ? '2px solid #2563eb' : isLeafHovered ? '2px dashed #2563eb' : 'none',
          outlineOffset: '2px',
          cursor: 'pointer',
        }
      : {}),
  };

  const handleClick = (e: React.MouseEvent) => {
    if (!isEditorInteractive) return;
    e.stopPropagation();
    onSelect(node.id);
  };

  const renderLeafContent = () => {
    const typePreset = props.typographyPreset || 'default';
    const typePresetSizes: Record<string, number> = { paragraph: 14, h1: 32, h2: 28, h3: 22, h4: 18, h5: 16, h6: 14 };
    const textFontSize = typePreset === 'custom' ? (props.fontSize || 16) : (typePresetSizes[typePreset] || props.fontSize || 14);

    switch (node.nodeType) {
      case 'heading': {
        const requestedLevel = props.level || (typePreset.startsWith('h') ? typePreset : 'h3');
        const headingLevel = /^h[1-6]$/.test(requestedLevel) ? Number(requestedLevel.slice(1)) : 3;
        return (
          <div
            role="heading"
            aria-level={headingLevel}
            style={{
              margin: 0,
              fontSize: `${textFontSize}px`,
              fontWeight: props.fontWeight || 700,
              color: props.color || 'inherit',
              textAlign: props.alignment || 'left',
              textTransform: props.textTransform || 'none',
              lineHeight: 1.3,
              wordBreak: 'break-word',
              overflowWrap: 'break-word',
            }}
            dangerouslySetInnerHTML={{ __html: sanitizeFooterRichText(props.text || 'Heading') }}
          />
        );
      }

      case 'text':
        return (
          <div
            style={{
              margin: 0,
              fontSize: `${textFontSize}px`,
              fontWeight: props.fontWeight || 400,
              lineHeight: props.lineHeight || 1.6,
              color: props.color || 'inherit',
              textAlign: props.alignment || 'left',
              textTransform: props.textTransform || 'none',
              opacity: props.color ? 1 : 0.85,
              wordBreak: 'break-word',
              overflowWrap: 'break-word',
            }}
            dangerouslySetInnerHTML={{ __html: sanitizeFooterRichText(props.text || '') }}
          />
        );

      case 'logo': {
        const logoType = props.logoType || (props.sourceType === 'image' || props.src || props.imageUrl ? (props.text ? 'both' : 'image') : 'both');
        const isTwoLines = Boolean(props.isTwoLines);
        const upperText = props.upperText || props.text || props.brandName || 'BILLION';
        const lowerText = props.lowerText || 'BIZ COUTURE';
        const logoText = props.text || props.brandName || 'BillionBiz';

        const logoHeight = isMobile && props.customMobileSize ? (props.mobileHeight || 40) : (props.logoHeight || props.height || 40);
        const logoWidth = props.logoWidth || props.desktopWidth || props.width || 140;
        const logoWidthCss = props.sizeUnit === '%' ? `${logoWidth}%` : `${logoWidth}px`;
        const logoFontFamily = ({
          brand: 'var(--theme-font-brand, var(--theme-font-heading, inherit))',
          body: 'var(--theme-font-body, inherit)',
          subheading: 'var(--theme-font-subheading, var(--theme-font-body, inherit))',
          heading: 'var(--theme-font-heading, inherit)',
          accent: 'var(--theme-font-accent, var(--theme-font-heading, inherit))',
          button: 'var(--theme-font-button, var(--theme-font-body, inherit))',
        } as Record<string, string>)[props.fontPreset || 'brand'] || props.fontFamily || 'var(--theme-font-brand, var(--theme-font-heading, inherit))';
        const imageUrl = props.imageUrl || props.image || props.src;

        const shape = props.shape || 'none';
        const borderRadius =
          shape === 'circle'
            ? '50%'
            : shape === 'pill'
            ? '9999px'
            : shape === 'rounded'
            ? `${props.borderRadius ?? 8}px`
            : shape === 'square'
            ? '4px'
            : '0px';

        const border =
          props.borderStyle && props.borderStyle !== 'none'
            ? `${props.borderWidth || 1}px ${props.borderStyle} ${props.borderColor || '#cbd5e1'}`
            : 'none';

        const shadow =
          props.shadow === 'soft'
            ? '0 2px 8px rgba(0,0,0,0.06)'
            : props.shadow === 'medium'
            ? '0 4px 14px rgba(0,0,0,0.12)'
            : props.shadow === 'strong'
            ? '0 8px 24px rgba(0,0,0,0.18)'
            : 'none';

        const imagePadding = props.imagePadding ? `${props.imagePadding}px` : '0px';
        const imageBg = props.imageBg || 'transparent';

        const firstLineSize = props.firstLineSize || props.fontSize || 20;
        const firstLineWeight = props.firstLineWeight || props.fontWeight || 800;
        const firstLineColor = props.firstLineColor || props.textColor || props.color || 'inherit';
        const firstLineSpacing = props.firstLineSpacing || '-0.02em';

        const secondLineSize =
          props.secondLineSize || Math.max(10, Math.round(firstLineSize * 0.58));
        const secondLineWeight = props.secondLineWeight || 600;
        const secondLineColor = props.secondLineColor || props.lowerTextColor || '#64748b';
        const secondLineSpacing = props.secondLineSpacing || '0.08em';

        const logoGap = props.logoGap !== undefined ? `${props.logoGap}px` : '8px';
        const destLink = props.url || props.link || '/';
        const openInNewTab = Boolean(props.openInNewTab);
        const logoJustify =
          props.alignment === 'center' ? 'center' : props.alignment === 'right' ? 'flex-end' : 'flex-start';

        return (
          <div style={{ display: 'flex', justifyContent: logoJustify, width: effectiveWidthMode === 'fill' ? '100%' : 'auto' }}>
          <a
            href={destLink}
            target={openInNewTab ? '_blank' : undefined}
            rel={openInNewTab ? 'noopener noreferrer' : undefined}
            onClick={(e) => {
              if (isEditorInteractive) e.preventDefault();
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: logoGap,
              textDecoration: 'none',
              color: 'inherit',
              cursor: isEditorInteractive ? 'pointer' : 'default',
            }}
          >
            {(logoType === 'image' || logoType === 'both') && imageUrl && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: imagePadding,
                  backgroundColor: imageBg,
                  borderRadius,
                  border,
                  boxShadow: shadow,
                  overflow: 'hidden',
                  flexShrink: 0,
                }}
              >
                <img
                  src={imageUrl}
                  alt={logoText}
                  style={{
                    maxWidth: logoWidthCss,
                    maxHeight: `${logoHeight}px`,
                    width: props.sizeUnit === '%' ? logoWidthCss : undefined,
                    height: `${logoHeight}px`,
                    objectFit: props.objectFit || 'contain',
                    borderRadius: shape === 'circle' ? '50%' : 'inherit',
                    display: 'block',
                  }}
                />
              </div>
            )}
            {(logoType === 'text' || logoType === 'both' || !imageUrl) && (
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {isTwoLines ? (
                  <>
                    <span
                      style={{
                        fontSize: `${firstLineSize}px`,
                        fontWeight: firstLineWeight,
                        color: firstLineColor,
                        letterSpacing: firstLineSpacing,
                        lineHeight: 1.15,
                        fontFamily: logoFontFamily,
                      }}
                    >
                      {upperText}
                    </span>
                    <span
                      style={{
                        fontSize: `${secondLineSize}px`,
                        fontWeight: secondLineWeight,
                        color: secondLineColor,
                        letterSpacing: secondLineSpacing,
                        lineHeight: 1.2,
                        fontFamily: logoFontFamily,
                        textTransform: 'uppercase',
                      }}
                    >
                      {lowerText}
                    </span>
                  </>
                ) : (
                  <span
                    style={{
                      fontSize: `${firstLineSize}px`,
                      fontWeight: firstLineWeight,
                      color: firstLineColor,
                      letterSpacing: firstLineSpacing,
                      lineHeight: 1.15,
                      fontFamily: logoFontFamily,
                    }}
                  >
                    {logoText}
                  </span>
                )}
              </div>
            )}
          </a>
          </div>
        );
      }

      case 'image':
        {
          const imageWidthMode = activeOverride?.width?.mode || (isMobile && props.mobileWidthMode) || props.widthMode || 'fill';
          const imageCustomWidth = activeOverride?.width?.value ?? (isMobile ? (props.mobileCustomWidth || props.customWidth) : props.customWidth);
          const imageCustomWidthUnit = activeOverride?.width?.unit || 'px';
          const aspectRatio = ({ portrait: '3 / 4', square: '1 / 1', landscape: '4 / 3' } as Record<string, string>)[props.aspectRatio] || undefined;
          const imageWidth = imageWidthMode === 'fit' ? 'fit-content' : imageWidthMode === 'custom' && imageCustomWidth ? `${imageCustomWidth}${imageCustomWidthUnit}` : '100%';
          const imageHeightMode = activeOverride?.height?.mode || props.heightMode || 'fit';
          const imageHeight = activeOverride?.height?.mode === 'custom' && activeOverride.height.value
            ? `${activeOverride.height.value}${activeOverride.height.unit || 'px'}`
            : imageHeightMode === 'fill'
              ? '100%'
              : undefined;
          const image = props.src ? (
            <div style={{
              width: imageWidth,
              maxWidth: '100%',
              height: imageHeight,
              aspectRatio: imageHeight ? undefined : aspectRatio,
              overflow: 'hidden',
              border: props.borderStyle && props.borderStyle !== 'none' ? `${props.borderWidth || 1}px ${props.borderStyle} ${props.borderColor || '#cbd5e1'}` : undefined,
              borderRadius: props.borderRadius ? `${props.borderRadius}px` : undefined,
              boxSizing: 'border-box',
              display: 'block',
            }}>
              <img
                src={props.src}
                alt={props.alt || ''}
                style={{
                  width: aspectRatio || imageWidthMode !== 'fit' ? '100%' : 'auto',
                  maxWidth: '100%',
                  height: imageHeight || aspectRatio ? '100%' : 'auto',
                  objectFit: imageHeightMode === 'fill' || imageHeight ? 'cover' : (props.objectFit || 'contain'),
                  display: 'block',
                }}
              />
            </div>
          ) : (
            <div
              role="img"
              aria-label={props.alt || 'Image placeholder'}
              style={{
                width: imageWidth,
                maxWidth: '100%',
                height: 80,
                backgroundColor: '#f1f5f9',
                border: '1px dashed #cbd5e1',
                borderRadius: '6px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#94a3b8',
                fontSize: '12px',
              }}
            >
              Upload image
            </div>
          );

          if (!props.link) {
            const imgJustify = props.alignment === 'center' ? 'center' : props.alignment === 'right' ? 'flex-end' : 'flex-start';
            return <div style={{ display: 'flex', justifyContent: imgJustify, width: '100%' }}>{image}</div>;
          }
          const imgJustify = props.alignment === 'center' ? 'center' : props.alignment === 'right' ? 'flex-end' : 'flex-start';
          return (
            <div style={{ display: 'flex', justifyContent: imgJustify, width: '100%' }}>
              <a
                href={props.link}
                target={props.openInNewTab ? '_blank' : undefined}
                rel={props.openInNewTab ? 'noopener noreferrer' : undefined}
                onClick={(e) => {
                  if (isEditorInteractive) e.preventDefault();
                }}
                style={{ display: 'inline-flex', maxWidth: '100%' }}
              >
                {image}
              </a>
            </div>
          );
        }

      case 'icon': {
        const iconName = String(props.iconName || 'star').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const iconSize = Number(props.size) || 24;
        const imageUrl = props.imageUrl || props.image || '';
        const IconComponent = FOOTER_ICON_MAP[iconName] || Star;
        const iconGlyph = imageUrl
          ? <img src={imageUrl} alt={props.alt || ''} style={{ width: iconSize, height: iconSize, objectFit: 'contain', display: 'block' }} />
          : iconName === 'none'
            ? null
            : iconName.startsWith('social-')
              ? <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', color: props.color || 'currentColor' }}><SocialIconRenderer platform={iconName.slice('social-'.length)} size={iconSize} /></span>
              : <IconComponent size={iconSize} color={props.color || 'currentColor'} strokeWidth={Number(props.strokeWidth) || 2} />;
        const wrappedIcon = props.bgColor ? (
          <span
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: `${props.iconPadding ?? 10}px`,
              backgroundColor: props.bgColor,
              borderRadius: `${props.borderRadius ?? 8}px`,
            }}
          >
            {iconGlyph}
          </span>
        ) : iconGlyph;
        const iconJustify = props.alignment === 'center' ? 'center' : props.alignment === 'right' ? 'flex-end' : 'flex-start';
        return (
          <div style={{ display: 'flex', justifyContent: iconJustify, width: effectiveWidthMode === 'fill' ? '100%' : 'auto' }}>
            {props.link ? (
              <a
                href={props.link}
                target={props.openInNewTab ? '_blank' : undefined}
                rel={props.openInNewTab ? 'noopener noreferrer' : undefined}
                aria-label={props.alt || props.iconName || 'Icon link'}
                onClick={(e) => {
                  if (isEditorInteractive) e.preventDefault();
                }}
                style={{ display: 'inline-flex', color: 'inherit' }}
              >
                {wrappedIcon}
              </a>
            ) : (
              <span role="img" aria-label={props.alt || props.iconName || 'Icon'} style={{ display: 'inline-flex', color: 'inherit' }}>
                {wrappedIcon}
              </span>
            )}
          </div>
        );
      }

      case 'column-links':
      case 'link-list': {
        const links = props.links || [];
        const presetSize: Record<string, number> = { paragraph: 14, h1: 32, h2: 26, h3: 20, h4: 17, h5: 15, h6: 14 };
        const mobileAccordion = isMobile && (props.accordionOnMobileCustomized ? props.accordionOnMobile !== false : true);
        const menuHeading = props.heading || node.name || 'Quick Links';
        const align = props.alignment || 'left';
        const headingFontSize = props.headingSize || (props.headingPreset ? presetSize[props.headingPreset] : 14);
        const headingFontWeight = props.headingWeight || 700;
        const headingColor = props.headingColor || 'inherit';
        const linkFontSize = props.fontSize || (props.linkPreset ? presetSize[props.linkPreset] : 14);
        const linkGap = props.gap ?? props.verticalGap ?? 10;
        const linkColor = props.color || 'inherit';
        const hoverColor = props.hoverColor || 'var(--theme-brand-primary, #000000)';

        const linkList = (
          <ul
            data-menu-name={props.menuName || 'main'}
            style={{
              listStyle: 'none',
              padding: 0,
              margin: 0,
              display: 'flex',
              flexDirection: 'column',
              gap: `${linkGap}px`,
              alignItems: align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start',
            }}
          >
            {links.map((link: any, idx: number) => {
              const url = link.href || link.path || '#';
              return (
                <li key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <a
                    href={url}
                    target={link.openInNewTab ? '_blank' : undefined}
                    rel={link.openInNewTab ? 'noopener noreferrer' : undefined}
                    onClick={(e) => {
                      if (isEditorInteractive) e.preventDefault();
                    }}
                    style={{
                      color: linkColor,
                      textDecoration: 'none',
                      fontSize: `${linkFontSize}px`,
                      opacity: 0.85,
                      transition: 'all 0.15s ease',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.opacity = '1';
                      if (hoverColor) e.currentTarget.style.color = hoverColor;
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '0.85';
                      if (linkColor) e.currentTarget.style.color = linkColor;
                    }}
                  >
                    <span>{link.label}</span>
                    {link.badge && (
                      <span
                        style={{
                          fontSize: '9.5px',
                          fontWeight: 700,
                          backgroundColor: 'var(--theme-btn-primary-bg, var(--theme-brand-primary, #000000))',
                          color: 'var(--theme-btn-primary-text, #ffffff)',
                          padding: '1px 5px',
                          borderRadius: '4px',
                          textTransform: 'uppercase',
                        }}
                      >
                        {link.badge}
                      </span>
                    )}
                  </a>
                </li>
              );
            })}
          </ul>
        );

        return (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '12px',
              width: '100%',
              color: 'inherit',
              textAlign: align,
            }}
          >
            {mobileAccordion ? (
              <details open={mobileMenuOpen} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <summary
                  aria-expanded={mobileMenuOpen}
                  onClick={(event) => {
                    event.preventDefault();
                    setMobileMenuOpen((open) => !open);
                  }}
                  style={{
                    listStyle: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    fontSize: `${headingFontSize}px`,
                    fontWeight: headingFontWeight,
                    color: headingColor,
                  }}
                >
                  <span>{menuHeading}</span>
                  <span
                    aria-hidden="true"
                    style={{
                      width: 22,
                      height: 22,
                      flexShrink: 0,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      border: '1px solid currentColor',
                      borderRadius: '50%',
                      fontSize: 16,
                      fontWeight: 400,
                      lineHeight: 1,
                    }}
                  >
                    {mobileMenuOpen ? '−' : '+'}
                  </span>
                </summary>
                {mobileMenuOpen && linkList}
              </details>
            ) : (
              <>
                {menuHeading && (
                  <h4
                    style={{
                      margin: 0,
                      fontSize: `${headingFontSize}px`,
                      fontWeight: headingFontWeight,
                      color: headingColor,
                      letterSpacing: '-0.01em',
                    }}
                  >
                    {menuHeading}
                  </h4>
                )}
                {linkList}
              </>
            )}
          </div>
        );
      }

      case 'map-preview': {
        const location = props.location || '123 Commerce Way, New York, NY 10001';
        const height = props.height || 160;
        const width = props.widthMode === 'custom' && props.customWidth ? `${props.customWidth}px` : '100%';
        const zoom = props.zoom || 14;
        const mapType = props.mapType || 'roadmap';
        const borderRadius = props.borderRadius ?? 8;
        const showPin = props.showPin !== false;
        const title = props.title || 'Store Location';

        const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(location)}&t=${mapType === 'satellite' ? 'k' : ''}&z=${zoom}&ie=UTF8&iwloc=&output=embed`;

        return (
          <div
            style={{
              width,
              height: `${height}px`,
              borderRadius: `${borderRadius}px`,
              overflow: 'hidden',
              position: 'relative',
              backgroundColor: '#f1f5f9',
              border: '1px solid rgba(0, 0, 0, 0.08)',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              display: 'flex',
              flexDirection: 'column',
              boxSizing: 'border-box',
            }}
          >
            <iframe
              title={`Map of ${location}`}
              src={embedUrl}
              style={{
                width: '100%',
                height: '100%',
                border: 0,
                pointerEvents: isEditorInteractive ? 'none' : 'auto',
              }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
            {showPin && (
              <div
                style={{
                  position: 'absolute',
                  bottom: '8px',
                  left: '8px',
                  backgroundColor: 'rgba(255, 255, 255, 0.94)',
                  backdropFilter: 'blur(4px)',
                  padding: '4px 8px',
                  borderRadius: '6px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: '#0f172a',
                  boxShadow: '0 2px 6px rgba(0, 0, 0, 0.12)',
                  maxWidth: 'calc(100% - 16px)',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                  pointerEvents: 'none',
                }}
              >
                <MapPin size={12} color="#ef4444" style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {title ? `${title}: ` : ''}{location}
                </span>
              </div>
            )}
          </div>
        );
      }

      case 'policy-links': {
        const links = (props.links || []).filter((link: any) => link?.label && link?.href);
        const justify = props.alignment === 'center'
          ? 'center'
          : props.alignment === 'right'
            ? 'flex-end'
            : 'flex-start';

        return (
          <nav aria-label="Policy links" style={{ width: effectiveWidthMode === 'fill' ? '100%' : 'auto' }}>
            <ul
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: justify,
                listStyle: 'none',
                margin: 0,
                padding: 0,
                gap: `${props.gap ?? 16}px`,
              }}
            >
              {links.map((link: any, idx: number) => (
                <li key={`${link.href}-${idx}`} style={{ display: 'inline-flex', alignItems: 'center', gap: `${props.gap ?? 16}px` }}>
                  {idx > 0 && props.separator && (
                    <span aria-hidden="true" style={{ opacity: 0.45 }}>{props.separator}</span>
                  )}
                  <a
                    href={link.href}
                    target={props.openInNewTab ? '_blank' : undefined}
                    rel={props.openInNewTab ? 'noopener noreferrer' : undefined}
                    onClick={(e) => {
                      if (isEditorInteractive) e.preventDefault();
                    }}
                    style={{
                      color: props.color || 'inherit',
                      fontSize: `${props.fontSize || 12}px`,
                      textDecoration: 'none',
                      opacity: 0.72,
                      textTransform: props.case === 'uppercase' ? 'uppercase' : 'none',
                    }}
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        );
      }

      case 'newsletter':
        return <NewsletterBlock props={props} isInteractive={isEditorInteractive} />;

      case 'button':
        {
          const variant = props.variant || 'primary';
          const isLinkStyle = variant === 'link';
          const isSecondary = variant === 'secondary';
          const isOutline = variant === 'outline';
          const isCustom = variant === 'custom';
          const btnSize = props.size || 'md';
          const btnPad = isLinkStyle
            ? '2px 0'
            : btnSize === 'sm'
              ? '6px 14px'
              : btnSize === 'lg'
                ? '12px 24px'
                : '9px 18px';
          const btnFontSize = btnSize === 'sm' ? '12px' : btnSize === 'lg' ? '14.5px' : '13px';
          const customBtnWidth = isMobile
            ? (props.mobileWidthMode === 'custom' ? props.mobileCustomWidth || props.customWidth : undefined)
            : (props.widthMode === 'custom' ? props.customWidth : undefined);
          const resolvedBtnWidth = customBtnWidth
            ? `${customBtnWidth}px`
            : effectiveWidthMode === 'fill'
            ? '100%'
            : undefined;
          const btnJustify = props.alignment === 'center' ? 'center' : props.alignment === 'right' ? 'flex-end' : 'flex-start';
        return (
          <div style={{ display: 'flex', justifyContent: btnJustify, width: effectiveWidthMode === 'fill' ? '100%' : 'auto' }}>
            <a
              href={props.link || '#'}
              target={props.openInNewTab ? '_blank' : undefined}
              rel={props.openInNewTab ? 'noopener noreferrer' : undefined}
              onClick={(e) => {
                if (isEditorInteractive) e.preventDefault();
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: resolvedBtnWidth,
                maxWidth: '100%',
                boxSizing: 'border-box',
                padding: btnPad,
                borderRadius: `${props.borderRadius ?? 6}px`,
                textDecoration: isLinkStyle ? 'underline' : 'none',
                fontWeight: 600,
                fontSize: btnFontSize,
                backgroundColor: isLinkStyle || isOutline
                  ? 'transparent'
                  : isSecondary
                  ? 'var(--theme-btn-secondary-bg, rgba(148, 163, 184, 0.14))'
                  : isCustom
                  ? (props.buttonBackground || props.buttonColor || '#2563eb')
                  : 'var(--theme-btn-primary-bg, var(--theme-brand-primary, #000000))',
                ...(!isLinkStyle && !isOutline && !isCustom
                  ? {
                      backgroundImage: isSecondary
                        ? 'var(--theme-btn-secondary-bg-image, none)'
                        : 'var(--theme-btn-primary-bg-image, none)',
                      backgroundSize: isSecondary
                        ? 'var(--theme-btn-secondary-bg-size, auto)'
                        : 'var(--theme-btn-primary-bg-size, auto)',
                      backgroundPosition: isSecondary
                        ? 'var(--theme-btn-secondary-bg-position, center)'
                        : 'var(--theme-btn-primary-bg-position, center)',
                      backgroundRepeat: isSecondary
                        ? 'var(--theme-btn-secondary-bg-repeat, no-repeat)'
                        : 'var(--theme-btn-primary-bg-repeat, no-repeat)',
                      boxShadow: isSecondary
                        ? 'var(--theme-btn-secondary-shadow, none)'
                        : 'var(--theme-btn-primary-shadow, none)',
                    }
                  : {}),
                color: isCustom
                  ? (props.buttonTextColor || '#ffffff')
                  : isLinkStyle
                  ? 'var(--theme-brand-link, var(--theme-brand-primary, #000000))'
                  : isSecondary || isOutline
                  ? 'var(--theme-btn-secondary-text, inherit)'
                  : 'var(--theme-btn-primary-text, #ffffff)',
                border: isOutline
                  ? '1px solid currentColor'
                  : isSecondary
                  ? 'var(--theme-btn-secondary-border, 1px solid rgba(148, 163, 184, 0.35))'
                  : isCustom && props.buttonBorderColor
                  ? `1px solid ${props.buttonBorderColor}`
                  : isLinkStyle
                  ? 'none'
                  : 'var(--theme-btn-primary-border, none)',
                cursor: 'pointer',
              }}
            >
              {props.label || 'Button'}
            </a>
          </div>
        );
        }

      case 'social-links': {
        const platforms = (props.platforms || []).filter((p: any) => p.enabled);
        const variant = props.variant || 'minimal';
        const iconSize = props.iconSize || 18;
        const badgeDim = iconSize + 16;
        const isMinimal = variant === 'minimal';
        const badgeBg = variant === 'circle' || variant === 'square'
          ? (props.bgColor || 'rgba(148, 163, 184, 0.16)')
          : 'transparent';
        const badgeBorder = variant === 'outline'
          ? `1px solid ${props.bgColor || 'rgba(148, 163, 184, 0.45)'}`
          : 'none';
        const badgeRadius = variant === 'circle' ? '50%' : variant === 'square' || variant === 'outline' ? '8px' : '0px';
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: `${props.gap ?? 12}px`,
              justifyContent: props.alignment === 'center' ? 'center' : props.alignment === 'right' ? 'flex-end' : 'flex-start',
              width: effectiveWidthMode === 'fill' ? '100%' : 'auto',
            }}
          >
            {platforms.map((p: any, idx: number) => (
              <a
                key={idx}
                href={p.url || '#'}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={p.platform}
                onClick={(e) => {
                  if (isEditorInteractive) e.preventDefault();
                }}
                style={{
                  color: props.color || 'inherit',
                  opacity: 0.8,
                  width: isMinimal ? undefined : `${badgeDim}px`,
                  height: isMinimal ? undefined : `${badgeDim}px`,
                  borderRadius: badgeRadius,
                  backgroundColor: badgeBg,
                  border: badgeBorder,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.15s ease',
                  boxSizing: 'border-box',
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.opacity = '1';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                  if (props.hoverColor) e.currentTarget.style.color = props.hoverColor;
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.opacity = '0.8';
                  e.currentTarget.style.transform = 'none';
                  e.currentTarget.style.color = props.color || 'inherit';
                }}
              >
                <SocialIconRenderer platform={p.platform} size={iconSize} />
              </a>
            ))}
          </div>
        );
      }

      case 'payment-icons': {
        const methods = (props.methods && Array.isArray(props.methods))
          ? props.methods.filter((m: any) => m.enabled !== false)
          : (Array.isArray(props.icons)
              ? props.icons.map((id: string) => ({ id, name: id, enabled: true }))
              : [
                  { id: 'visa', name: 'Visa', enabled: true },
                  { id: 'mastercard', name: 'Mastercard', enabled: true },
                  { id: 'amex', name: 'American Express', enabled: true },
                  { id: 'paypal', name: 'PayPal', enabled: true },
                  { id: 'apple-pay', name: 'Apple Pay', enabled: true },
                  { id: 'google-pay', name: 'Google Pay', enabled: true },
                ]);

        const justify =
          props.alignment === 'center'
            ? 'center'
            : props.alignment === 'right'
            ? 'flex-end'
            : props.alignment === 'space-between'
              ? 'space-between'
              : 'flex-start';

        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: justify,
              flexWrap: 'wrap',
              gap: `${props.gap ?? 8}px`,
              width: effectiveWidthMode === 'fill' ? '100%' : 'auto',
              filter: props.grayscale ? 'grayscale(100%)' : undefined,
              opacity: props.grayscale ? 0.8 : 1,
            }}
          >
            {methods.map((m: any, idx: number) => (
              <PaymentBadgeRenderer key={m.id || idx} provider={m.id || m} size={props.size || 'medium'} />
            ))}
          </div>
        );
      }

      case 'copyright': {
        const currentYear = new Date().getFullYear().toString();
        const rawText = props.text || '© {year} BillionBiz. All rights reserved.';
        const text = `${rawText.replace('{year}', currentYear)}${props.showPlatformCredit ? ', Powered by BillionBiz' : ''}`;
        const align = props.alignment || 'left';
        return (
          <div
            style={{
              width: effectiveWidthMode === 'fill' ? '100%' : 'auto',
              textAlign: align,
            }}
          >
            <span
              style={{
                fontSize: `${props.fontSize || 12}px`,
                color: props.color || 'inherit',
                textTransform: props.case === 'uppercase' ? 'uppercase' : 'none',
                opacity: props.color ? 1 : 0.65,
                display: 'inline-block',
                whiteSpace: effectiveWidthMode === 'fit' ? 'nowrap' : 'normal',
                lineHeight: 1.5,
              }}
            >
              {text}
            </span>
          </div>
        );
      }

      case 'contact-info': {
        const gap = props.gap ?? 10;
        const fontSize = props.fontSize || 13;
        const showIcons = props.showIcons !== false;
        const isHoriz = props.layout === 'horizontal';
        const align = props.alignment || 'left';
        const justify = align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start';
        const iconColor = props.iconColor || undefined;
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: `${gap}px`, width: '100%', textAlign: align, color: props.color || 'inherit' }}>
            {props.heading && (
              <h4
                style={{
                  margin: '0 0 2px 0',
                  fontSize: '14px',
                  fontWeight: 700,
                  color: props.headingColor || 'inherit',
                  textTransform: 'uppercase',
                  letterSpacing: '0.04em',
                }}
              >
                {props.heading}
              </h4>
            )}
            <div
              style={{
                display: 'flex',
                flexDirection: isHoriz ? 'row' : 'column',
                flexWrap: isHoriz ? 'wrap' : 'nowrap',
                gap: `${gap}px`,
                justifyContent: justify,
                alignItems: isHoriz ? 'center' : (align === 'center' ? 'center' : align === 'right' ? 'flex-end' : 'flex-start'),
              }}
            >
              {props.address && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '8px', fontSize: `${fontSize}px`, opacity: props.color ? 1 : 0.85, lineHeight: 1.4 }}>
                  {showIcons && <MapPin size={15} style={{ flexShrink: 0, marginTop: '2px', color: iconColor, opacity: iconColor ? 1 : 0.7 }} />}
                  <span>{props.address}</span>
                </div>
              )}
              {props.phone && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: `${fontSize}px`, opacity: props.color ? 1 : 0.85 }}>
                  {showIcons && <Phone size={15} style={{ flexShrink: 0, color: iconColor, opacity: iconColor ? 1 : 0.7 }} />}
                  <a
                    href={`tel:${props.phone.replace(/[^+\d]/g, '')}`}
                    onClick={(e) => { if (isEditorInteractive) e.preventDefault(); }}
                    style={{ color: 'inherit', textDecoration: 'none' }}
                  >
                    {props.phone}
                  </a>
                </div>
              )}
              {props.email && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: `${fontSize}px`, opacity: props.color ? 1 : 0.85 }}>
                  {showIcons && <Mail size={15} style={{ flexShrink: 0, color: iconColor, opacity: iconColor ? 1 : 0.7 }} />}
                  <a
                    href={`mailto:${props.email}`}
                    onClick={(e) => { if (isEditorInteractive) e.preventDefault(); }}
                    style={{ color: 'inherit', textDecoration: 'none' }}
                  >
                    {props.email}
                  </a>
                </div>
              )}
              {props.hours && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: `${fontSize}px`, opacity: props.color ? 1 : 0.85 }}>
                  {showIcons && <Clock size={15} style={{ flexShrink: 0, color: iconColor, opacity: iconColor ? 1 : 0.7 }} />}
                  <span>{props.hours}</span>
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'trust-badge': {
        const badges = (props.badges || []).filter((b: any) => b.enabled !== false);
        const isHoriz = props.layout !== 'vertical';
        const cardStyle = props.cardStyle || 'bordered';
        const justify =
          props.alignment === 'center'
            ? 'center'
            : props.alignment === 'right'
            ? 'flex-end'
            : 'flex-start';

        const getTrustIcon = (iconName: string) => {
          const ic = props.iconColor;
          switch (iconName) {
            case 'shield':
              return <ShieldCheck size={18} style={{ color: ic || '#10b981', flexShrink: 0 }} />;
            case 'check':
              return <CheckCircle2 size={18} style={{ color: ic || '#2563eb', flexShrink: 0 }} />;
            case 'truck':
              return <Truck size={18} style={{ color: ic || '#f59e0b', flexShrink: 0 }} />;
            case 'headphones':
              return <Headphones size={18} style={{ color: ic || '#8b5cf6', flexShrink: 0 }} />;
            case 'return':
              return <RotateCcw size={18} style={{ color: ic || '#06b6d4', flexShrink: 0 }} />;
            case 'lock':
              return <LockKeyhole size={18} style={{ color: ic || '#10b981', flexShrink: 0 }} />;
            case 'star':
              return <Star size={18} style={{ color: ic || '#f59e0b', flexShrink: 0 }} />;
            default:
              return <ShieldCheck size={18} style={{ color: ic || '#10b981', flexShrink: 0 }} />;
          }
        };

        return (
          <div
            style={{
              display: 'flex',
              flexDirection: isHoriz ? 'row' : 'column',
              flexWrap: 'wrap',
              gap: `${props.gap ?? 12}px`,
              alignItems: isHoriz ? 'center' : (props.alignment === 'center' ? 'center' : props.alignment === 'right' ? 'flex-end' : 'flex-start'),
              justifyContent: justify,
              width: effectiveWidthMode === 'fill' ? '100%' : 'auto',
              color: props.textColor || 'inherit',
            }}
          >
            {badges.map((b: any, idx: number) => (
              <div
                key={b.id || idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  padding: cardStyle === 'clean' ? '4px 0' : '8px 12px',
                  borderRadius: '8px',
                  backgroundColor: cardStyle === 'clean' ? 'transparent' : (props.cardBg || (cardStyle === 'subtle' ? 'rgba(148, 163, 184, 0.1)' : 'rgba(148, 163, 184, 0.06)')),
                  border: cardStyle === 'bordered' ? `1px solid ${props.borderColor || 'rgba(148, 163, 184, 0.28)'}` : 'none',
                  minWidth: 0,
                }}
              >
                {getTrustIcon(b.icon)}
                <div style={{ display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontSize: '12px', fontWeight: 700, lineHeight: 1.25, color: 'inherit' }}>
                    {b.title}
                  </span>
                  {b.subtitle && (
                    <span style={{ fontSize: '11px', opacity: 0.7, lineHeight: 1.25, color: 'inherit' }}>
                      {b.subtitle}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        );
      }

      case 'app-download': {
        const isRow = props.layout !== 'column';
        const badgeStyle = props.badgeStyle || 'dark';
        const badgeBg = badgeStyle === 'light' ? '#ffffff' : badgeStyle === 'outline' ? 'transparent' : '#000000';
        const badgeText = badgeStyle === 'dark' ? '#ffffff' : (props.color || '#0f172a');
        const badgeBorder = badgeStyle === 'outline' ? '1px solid currentColor' : badgeStyle === 'light' ? '1px solid #cbd5e1' : 'none';
        const justify =
          props.alignment === 'center'
            ? 'center'
            : props.alignment === 'right'
            ? 'flex-end'
            : 'flex-start';
        return (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', width: effectiveWidthMode === 'fill' ? '100%' : 'auto' }}>
            {props.heading && (
              <h4
                style={{
                  margin: 0,
                  fontSize: '14px',
                  fontWeight: 700,
                  color: props.headingColor || 'inherit',
                  textAlign: props.alignment || 'left',
                }}
              >
                {props.heading}
              </h4>
            )}
            {props.subheading && (
              <p
                style={{
                  margin: 0,
                  fontSize: '12px',
                  color: props.color || 'inherit',
                  opacity: props.color ? 1 : 0.75,
                  textAlign: props.alignment || 'left',
                }}
              >
                {props.subheading}
              </p>
            )}
            <div
              style={{
                display: 'flex',
                flexDirection: isRow ? 'row' : 'column',
                flexWrap: 'wrap',
                gap: `${props.gap ?? 10}px`,
                justifyContent: justify,
                alignItems: isRow ? 'center' : (props.alignment === 'center' ? 'center' : props.alignment === 'right' ? 'flex-end' : 'flex-start'),
              }}
            >
              {props.showApple !== false && (
                <a
                  href={props.appleUrl || '#'}
                  onClick={(e) => { if (isEditorInteractive) e.preventDefault(); }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    backgroundColor: badgeBg,
                    color: badgeText,
                    border: badgeBorder,
                    textDecoration: 'none',
                    boxShadow: badgeStyle === 'outline' ? 'none' : '0 2px 4px rgba(0,0,0,0.08)',
                  }}
                >
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.4c.64-.78 1.08-1.87.96-2.96-1.01.04-2.22.67-2.92 1.48-.61.7-.97 1.83-.83 2.89 1.13.09 2.15-.63 2.79-1.41z" />
                  </svg>
                  <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                    <span style={{ fontSize: '9px', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '0.04em', lineHeight: 1 }}>
                      Download on the
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: 700, lineHeight: 1.2 }}>
                      App Store
                    </span>
                  </div>
                </a>
              )}
              {props.showGoogle !== false && (
                <a
                  href={props.googleUrl || '#'}
                  onClick={(e) => { if (isEditorInteractive) e.preventDefault(); }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '10px',
                    padding: '8px 14px',
                    borderRadius: '8px',
                    backgroundColor: badgeBg,
                    color: badgeText,
                    border: badgeBorder,
                    textDecoration: 'none',
                    boxShadow: badgeStyle === 'outline' ? 'none' : '0 2px 4px rgba(0,0,0,0.08)',
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M3.609 1.814L13.792 12 3.61 22.186c-.368-.387-.61-.958-.61-1.636V3.45c0-.678.242-1.249.61-1.636zM15.207 13.414l2.586 2.586-11.834 6.83 9.248-9.416zm0-2.828L5.959 1.17 17.793 8l-2.586 2.586zm1.414 1.414l3.535-2.04c.883-.51.883-1.336 0-1.846l-3.535-2.04-1.414 1.414 1.414 4.512z" />
                  </svg>
                  <div style={{ display: 'flex', flexDirection: 'column', textAlign: 'left' }}>
                    <span style={{ fontSize: '9px', opacity: 0.8, textTransform: 'uppercase', letterSpacing: '0.04em', lineHeight: 1 }}>
                      GET IT ON
                    </span>
                    <span style={{ fontSize: '13px', fontWeight: 700, lineHeight: 1.2 }}>
                      Google Play
                    </span>
                  </div>
                </a>
              )}
            </div>
          </div>
        );
      }

      case 'localization': {
        const justify =
          props.alignment === 'center'
            ? 'center'
            : props.alignment === 'right'
            ? 'flex-end'
            : 'flex-start';
        const pillStyle: React.CSSProperties = {
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 12px',
          borderRadius: `${props.borderRadius ?? 6}px`,
          backgroundColor: props.bgColor || 'rgba(148, 163, 184, 0.12)',
          border: `1px solid ${props.borderColor || 'rgba(148, 163, 184, 0.35)'}`,
          color: props.textColor || 'inherit',
          fontSize: '12px',
          fontWeight: 600,
          cursor: isEditorInteractive ? 'pointer' : 'default',
          userSelect: 'none',
        };
        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: `${props.gap ?? 10}px`,
              justifyContent: justify,
              width: effectiveWidthMode === 'fill' ? '100%' : 'auto',
            }}
          >
            {props.showCountry !== false && (
              <div style={pillStyle}>
                <Globe size={14} style={{ opacity: 0.8 }} />
                <span>{props.currentCountry || 'United States (USD $)'}</span>
                <ChevronDown size={12} style={{ opacity: 0.6 }} />
              </div>
            )}
            {props.showLanguage !== false && (
              <div style={pillStyle}>
                <span>{props.currentLanguage || 'English (US)'}</span>
                <ChevronDown size={12} style={{ opacity: 0.6 }} />
              </div>
            )}
          </div>
        );
      }

      case 'custom-html':
        return (
          <div
            style={{ width: effectiveWidthMode === 'fill' ? '100%' : 'auto' }}
            dangerouslySetInnerHTML={{ __html: props.html || '<div>Custom HTML Block</div>' }}
          />
        );

      case 'divider': {
        const divWidth = props.length !== undefined ? `${props.length}%` : (props.width || '100%');
        const divStyle = props.style || 'solid';
        const divAlign = props.alignment || 'center';
        const marginLeft = divAlign === 'center' || divAlign === 'right' ? 'auto' : '0';
        const marginRight = divAlign === 'center' || divAlign === 'left' ? 'auto' : '0';
        return (
          <hr
            style={{
              margin: `${props.spacing ?? 12}px ${marginRight} ${props.spacing ?? 12}px ${marginLeft}`,
              border: 'none',
              borderTop: `${props.thickness || 1}px ${divStyle} ${props.color || 'rgba(148, 163, 184, 0.45)'}`,
              width: divWidth,
            }}
          />
        );
      }

      case 'spacer': {
        const desktopH = props.size ?? props.height ?? 32;
        const spacerH = isMobile
          ? (props.responsiveSize?.mobile ?? Math.round(desktopH * 0.5))
          : isTablet
            ? (props.responsiveSize?.tablet ?? Math.round(desktopH * 0.75))
            : desktopH;
        return (
          <div
            aria-hidden="true"
            style={{
              height: `${spacerH}px`,
              width: '100%',
              display: isEditorInteractive ? 'flex' : 'block',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#94a3b8',
              fontSize: 10,
              fontFamily: 'monospace',
              border: isEditorInteractive && (isSelected || isLeafHovered) ? '1px dashed #93c5fd' : undefined,
              backgroundColor: isEditorInteractive && isSelected ? 'rgba(37, 99, 235, 0.04)' : undefined,
            }}
          >
            {isEditorInteractive && (isSelected || isLeafHovered) ? `${spacerH}px` : null}
          </div>
        );
      }

      default:
        return null;
    }
  };

  const isWideLeaf = ['newsletter', 'map-preview', 'custom-html', 'divider'].includes(node.nodeType);

  return (
    <div
      data-footer-node-id={node.id}
      {...getEffectsOverrideAttrs(node.props?.effectsOverride)}
      data-footer-wide-span={isHorizontalParent && isWideLeaf ? 'true' : undefined}
      style={leafContainerStyle}
      onClick={handleClick}
      onMouseOver={(e) => {
        if (!isEditorInteractive) return;
        e.stopPropagation();
        onHover(node.id);
      }}
      onMouseOut={(e) => {
        if (!isEditorInteractive) return;
        e.stopPropagation();
        onHover(null);
      }}
    >
      {renderLeafContent()}
    </div>
  );
};

// ─── MAIN FOOTER TREE RENDERER ───────────────────────────────

interface FooterTreeRendererProps {
  tree?: FooterTreeNode[];
  isEditorInteractive?: boolean;
  device?: 'desktop' | 'tablet' | 'mobile';
}

export const FooterTreeRenderer: React.FC<FooterTreeRendererProps> = ({
  tree: explicitTree,
  isEditorInteractive = false,
  device = 'desktop',
}) => {
  const store = useEditorContextStore();
  const navigate = useNavigate();
  const {
    footerTree,
    pendingFooterTree,
    selectedFooterNodeId,
    selectFooterNode,
    openFooterComponentPicker,
    footerRows,
  } = store;

  const [hoveredId, setHoveredId] = useState<string | 'root' | null>(null);

  // Use explicitTree if provided, or pending template tree during preview, or store footerTree
  const effectiveTree = explicitTree || pendingFooterTree || footerTree;

  // Retrieve root row styling & layout
  const rootRow = footerRows.find((r) => r.id === 'footer-main') || footerRows[0];
  const layout = rootRow?.layout;
  const styling = rootRow?.styling;

  const footerThemeTokens = store.footerSettings?.tokens;
  const backgroundType = styling?.bgType || 'theme';
  const inheritsThemeBackground = backgroundType === 'theme' || backgroundType === 'inherit';
  const bgColor = inheritsThemeBackground
    ? footerThemeTokens?.bgColor || styling?.bgColor || '#ffffff'
    : styling?.bgColor || '#ffffff';
  const bgImage = backgroundType === 'gradient'
    ? styling?.bgGradient || `linear-gradient(${styling?.bgGradientDirection || '90deg'}, ${styling?.bgGradientStart || '#1d4ed8'}, ${styling?.bgGradientEnd || '#7c3aed'})`
    : undefined;
  const footerImageUrl = backgroundType === 'image' ? styling?.bgImage : undefined;
  const footerImageEffect = styling?.bgEffectMode || 'opacity';
  const footerImageOpacity = footerImageEffect === 'opacity' ? Math.max(0, Math.min(100, styling?.bgOpacity ?? 100)) / 100 : 1;
  const footerImageBlurPx = footerImageEffect === 'blur' ? Math.max(0, Math.min(100, styling?.bgBlur ?? 0)) / 5 : 0;
  const textColor = inheritsThemeBackground
    ? footerThemeTokens?.textColor || styling?.textColor || '#0f172a'
    : styling?.textColor || '#0f172a';
  const borderColor = styling?.borderColor || footerThemeTokens?.borderColor || '#e2e8f0';
  const containerMode = layout?.container || 'constrained';

  const paddingY = layout?.paddingY ?? 64;
  const paddingX = layout?.paddingX ?? 32;
  const rootResponsive = rootRow?.responsive?.[device];
  const rootPadding = {
    top: rootResponsive?.padding?.top ?? layout?.paddingTop ?? paddingY,
    right: rootResponsive?.padding?.right ?? layout?.paddingRight ?? paddingX,
    bottom: rootResponsive?.padding?.bottom ?? layout?.paddingBottom ?? paddingY,
    left: rootResponsive?.padding?.left ?? layout?.paddingLeft ?? paddingX,
  };
  const rootGap = rootResponsive?.sectionGap ?? layout?.sectionGap ?? layout?.gap ?? 32;
  const mobileColumnCount = device === 'mobile' ? Math.max(1, Math.min(3, rootRow?.responsive?.mobileColumnCount || 1)) : 1;
  const rootVisibleOnDevice = device === 'mobile'
    ? rootRow?.responsive?.showOnMobile !== false && rootResponsive?.visible !== false
    : device === 'tablet'
      ? rootRow?.responsive?.showOnTablet !== false && rootResponsive?.visible !== false
      : rootRow?.responsive?.showOnDesktop !== false && rootResponsive?.visible !== false;

  const activePanel = useLandingEditorStore((s) => s.activePanel);
  const selectedPageId = useLandingEditorStore((s) => s.selectedPageId);
  const pagesNavLevel = useLandingEditorStore((s) => s.pagesNavLevel);
  const isRightSidebarOpen = useLandingEditorStore((s) => s.isRightSidebarOpen);
  const canSwitchFooter = activePanel === 'pages' && pagesNavLevel === 'page-detail';
  const isFooterEditorActive =
    isEditorInteractive &&
    activePanel === 'pages' &&
    selectedPageId === 'footer-global';
  const isFooterActiveOutline = isFooterEditorActive && isRightSidebarOpen;

  const isRootSelected = isFooterActiveOutline && selectedFooterNodeId === null;
  const isRootHovered = (isFooterEditorActive || canSwitchFooter) && hoveredId === 'root';

  const triggerFooterSwitch = (nodeId: string | null) => {
    const landingStore = useLandingEditorStore.getState();
    if (landingStore.activePanel !== 'pages') return;
    const executeSelect = () => {
      if (landingStore.selectedPageId !== 'footer-global') {
        landingStore.navigateToPage('footer-global', 'footer-main');
        navigate(getEditorPath('footer-global', 'footer-main'));
        useEditorContextStore.getState().setEditorType('footer');
      }
      selectFooterNode(nodeId);
      landingStore.setSelectedSectionId('footer-main');
      landingStore.setSelectedPageId('footer-global');
      landingStore.setActivePanel('pages');
      landingStore.setRightSidebarOpen(true);
    };

    if (landingStore.selectedPageId !== 'footer-global' && landingStore.pagesNavLevel === 'page-detail') {
      landingStore.requestEditorSwitch({
        targetPageId: 'footer-global',
        targetSectionId: 'footer-main',
        targetName: 'Footer Editor',
        onConfirm: executeSelect,
      });
      return;
    }
    executeSelect();
  };

  if (!rootRow?.isVisible || !rootVisibleOnDevice) return null;

  return (
    <footer
      role="contentinfo"
      data-bb-footer-root="true"
      style={{
        backgroundColor: bgColor,
        backgroundImage: bgImage,
        color: textColor,
        borderTop: styling?.borderTop ? `1px solid ${borderColor}` : undefined,
        borderBottom: styling?.borderBottom ? `1px solid ${borderColor}` : undefined,
        width: '100%',
        boxSizing: 'border-box',
        position: 'relative',
        containerType: 'inline-size',
        containerName: 'bb-footer',
        cursor: canSwitchFooter ? 'pointer' : undefined,
        ...(isFooterEditorActive || canSwitchFooter
          ? {
              outline: isRootSelected ? '2px solid #2563eb' : isRootHovered ? '2px dashed #2563eb' : undefined,
              outlineOffset: '-2px',
            }
          : {}),
      }}
      onMouseOver={() => {
        if (!isFooterEditorActive && !canSwitchFooter) return;
        setHoveredId('root');
      }}
      onMouseOut={() => {
        if (!isFooterEditorActive && !canSwitchFooter) return;
        setHoveredId(null);
      }}
      onClick={(e) => {
        if (!isFooterEditorActive && !canSwitchFooter) return;
        e.stopPropagation();
        triggerFooterSwitch(null);
      }}
    >
      {footerImageUrl && (
        <div aria-hidden="true" style={{ position: 'absolute', inset: 0, zIndex: 0, overflow: 'hidden', pointerEvents: 'none' }}>
          <div
            style={{
              position: 'absolute',
              inset: footerImageBlurPx > 0 ? '-24px' : 0,
              backgroundImage: `url("${footerImageUrl}")`,
              backgroundSize: styling?.bgSize || 'cover',
              backgroundPosition: styling?.bgPosition || 'center',
              backgroundRepeat: 'no-repeat',
              opacity: footerImageOpacity,
              filter: footerImageBlurPx > 0 ? `blur(${footerImageBlurPx}px)` : undefined,
            }}
          />
          {styling?.bgOverlayEnabled && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                backgroundColor: styling.bgOverlayColor || '#0f172a',
                opacity: Math.max(0, Math.min(95, styling.bgOverlayOpacity ?? 45)) / 100,
              }}
            />
          )}
        </div>
      )}
      <div
        style={{
          position: 'relative',
          zIndex: 1,
          maxWidth: containerMode === 'full' ? '100%' : (layout?.maxWidth ? `${layout.maxWidth}px` : 'var(--theme-max-width, 1280px)'),
          margin: '0 auto',
          paddingTop: `${rootPadding.top}px`,
          paddingRight: `${rootPadding.right}px`,
          paddingBottom: `${rootPadding.bottom}px`,
          paddingLeft: `${rootPadding.left}px`,
          display: mobileColumnCount > 1 ? 'grid' : 'flex',
          gridTemplateColumns: mobileColumnCount > 1 ? `repeat(${mobileColumnCount}, minmax(0, 1fr))` : undefined,
          flexDirection: 'column',
          gap: `${rootGap}px`,
          boxSizing: 'border-box',
          width: '100%',
          overflow: 'hidden',
        }}
      >
        {effectiveTree.length === 0 && isEditorInteractive ? (
          <div
            onClick={(e) => {
              e.stopPropagation();
              openFooterComponentPicker(null);
            }}
            style={{
              padding: '48px 24px',
              border: '2px dashed #cbd5e1',
              borderRadius: '12px',
              textAlign: 'center',
              color: '#64748b',
              cursor: 'pointer',
              backgroundColor: 'rgba(248, 250, 252, 0.5)',
              width: '100%',
            }}
          >
            <Plus size={24} color="#2563eb" style={{ margin: '0 auto 8px auto' }} />
            <p style={{ margin: '0 0 4px 0', fontSize: '14px', fontWeight: 600, color: '#1e293b' }}>
              Footer is empty
            </p>
            <p style={{ margin: 0, fontSize: '12px' }}>
              Click here to add your first Group or Component
            </p>
          </div>
        ) : (
          effectiveTree.map((node) => (
            <NodeRenderer
              key={node.id}
              node={node}
              parentDirection="vertical"
              isEditorInteractive={isFooterEditorActive}
              device={device}
              selectedId={isFooterActiveOutline ? selectedFooterNodeId : null}
              hoveredId={hoveredId}
              onSelect={(id) => triggerFooterSwitch(id)}
              onHover={setHoveredId}
              onAddChild={(parentId) => openFooterComponentPicker(parentId)}
            />
          ))
        )}
      </div>
      <style>{`
        [data-bb-footer-root] * {
          box-sizing: border-box;
        }
        [data-bb-footer-root] [data-footer-node-id] {
          max-width: 100%;
          min-width: 0;
        }
        /* Smooth responsive columns using real container width (works in editor resize AND real devices!) */
        @container bb-footer (min-width: 901px) {
          [data-footer-row-kind="columns"] {
            display: flex !important;
            flex-direction: row !important;
            flex-wrap: wrap !important;
          }
          [data-footer-row-kind="columns"] > [data-footer-node-id] {
            flex: 1 1 150px !important;
            min-width: 130px !important;
            width: auto !important;
          }
        }
        @container bb-footer (min-width: 561px) and (max-width: 900px) {
          [data-footer-row-kind="columns"] {
            display: grid !important;
            grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)) !important;
            align-items: start !important;
            gap: 28px 24px !important;
          }
          [data-footer-row-kind="columns"] > [data-footer-node-id] {
            width: 100% !important;
            min-width: 0 !important;
            flex: none !important;
          }
          [data-footer-row-kind="columns"] > [data-footer-wide-span="true"] {
            grid-column: 1 / -1 !important;
          }
        }
        @container bb-footer (max-width: 560px) {
          [data-footer-row-kind="columns"] {
            display: grid !important;
            grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
            align-items: start !important;
            gap: 24px 16px !important;
          }
          [data-footer-row-kind="columns"] > [data-footer-node-id] {
            width: 100% !important;
            min-width: 0 !important;
            flex: none !important;
          }
          [data-footer-row-kind="columns"] > [data-footer-wide-span="true"] {
            grid-column: 1 / -1 !important;
          }
          [data-footer-row-kind="utility-row"] {
            flex-direction: column !important;
            align-items: center !important;
            text-align: center !important;
            gap: 14px !important;
          }
          [data-footer-row-kind="utility-row"] > [data-footer-node-id] {
            width: 100% !important;
            display: flex !important;
            justify-content: center !important;
            flex: none !important;
          }
        }
        @container bb-footer (max-width: 360px) {
          [data-footer-row-kind="columns"] {
            grid-template-columns: minmax(0, 1fr) !important;
          }
        }
        /* Mobile editor preview explicit fallback */
        [data-footer-row-kind="columns"] > [data-footer-wide-span="true"] {
          grid-column: 1 / -1;
        }
      `}</style>
      {rootRow?.styling?.customCss ? (
        <style id="footer-custom-css" dangerouslySetInnerHTML={{ __html: rootRow.styling.customCss }} />
      ) : null}
    </footer>
  );
};
