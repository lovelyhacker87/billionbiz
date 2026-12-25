import { cn } from '@billionbiz/ui';
import type { ButtonHTMLAttributes, HTMLAttributes, ReactNode } from 'react';
import { type StorefrontProductSummary, formatThemeMoney } from './types';

// ── 1. Canonical Reusable Button Block ───────────────────────────────────────

export interface StoreButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'accent';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

const BUTTON_VARIANTS: Record<NonNullable<StoreButtonProps['variant']>, string> = {
  primary: 'bg-[var(--bb-primary,#0f172a)] text-[var(--bb-primary-text,#ffffff)] hover:opacity-90',
  accent: 'bg-[var(--bb-accent,#059669)] text-white hover:opacity-90',
  secondary: 'bg-slate-100 text-slate-900 hover:bg-slate-200',
  outline: 'border border-slate-300 bg-white text-slate-900 hover:bg-slate-50',
  ghost: 'bg-transparent text-slate-700 hover:bg-slate-100',
};

const BUTTON_SIZES: Record<NonNullable<StoreButtonProps['size']>, string> = {
  sm: 'h-9 px-3.5 text-xs font-semibold',
  md: 'h-10 px-5 text-sm font-semibold',
  lg: 'h-12 px-7 text-sm font-semibold',
};

export function StoreButton({
  className,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  type = 'button',
  ...props
}: StoreButtonProps) {
  return (
    <button
      type={type}
      style={{ borderRadius: 'var(--bb-btn-radius, 10px)' }}
      className={cn(
        'inline-flex items-center justify-center gap-2 whitespace-nowrap transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/30 disabled:pointer-events-none disabled:opacity-50 cursor-pointer',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        fullWidth && 'w-full',
        className,
      )}
      {...props}
    />
  );
}

// ── 2. Canonical Reusable Add-to-Cart Button Block ───────────────────────────
// Used identically in Product Cards, Product Detail, Cart Upsells & Quick Views.

export interface AddToCartButtonProps {
  onAdd: () => void;
  disabled?: boolean;
  inStock?: boolean;
  loading?: boolean;
  added?: boolean;
  label?: string;
  outOfStockLabel?: string;
  variant?: StoreButtonProps['variant'];
  size?: StoreButtonProps['size'];
  fullWidth?: boolean;
  className?: string;
}

export function AddToCartButton({
  onAdd,
  disabled,
  inStock = true,
  loading = false,
  added = false,
  label = 'Add to cart',
  outOfStockLabel = 'Sold out',
  variant = 'primary',
  size = 'md',
  fullWidth = true,
  className,
}: AddToCartButtonProps) {
  const display = !inStock
    ? outOfStockLabel
    : loading
      ? 'Adding...'
      : added
        ? 'Added to bag ✓'
        : label;

  return (
    <StoreButton
      variant={added ? 'accent' : variant}
      size={size}
      fullWidth={fullWidth}
      disabled={disabled || !inStock || loading}
      onClick={onAdd}
      className={className}
      data-bb-block="add-to-cart"
    >
      {display}
    </StoreButton>
  );
}

// ── 3. Canonical Reusable Price Display Block ────────────────────────────────

export interface PriceDisplayProps {
  priceMinor: number;
  compareAtMinor?: number | null;
  currency?: string;
  showCompareAt?: boolean;
  showDiscountBadge?: boolean;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function PriceDisplay({
  priceMinor,
  compareAtMinor,
  currency = 'INR',
  showCompareAt = true,
  showDiscountBadge = false,
  size = 'md',
  className,
}: PriceDisplayProps) {
  const hasDiscount = Boolean(compareAtMinor && compareAtMinor > priceMinor);
  const discountPct = hasDiscount
    ? Math.round(((compareAtMinor! - priceMinor) / compareAtMinor!) * 100)
    : 0;

  return (
    <div
      className={cn('inline-flex flex-wrap items-center gap-2', className)}
      data-bb-block="price-display"
    >
      <span
        className={cn(
          'font-semibold tracking-tight text-[var(--bb-heading,#0f172a)]',
          size === 'sm' && 'text-sm',
          size === 'md' && 'text-base',
          size === 'lg' && 'text-2xl',
        )}
      >
        {formatThemeMoney(priceMinor, currency)}
      </span>
      {showCompareAt && hasDiscount && (
        <span
          className={cn(
            'text-[var(--bb-muted,#64748b)] line-through',
            size === 'lg' ? 'text-base' : 'text-xs',
          )}
        >
          {formatThemeMoney(compareAtMinor!, currency)}
        </span>
      )}
      {showDiscountBadge && hasDiscount && discountPct > 0 && (
        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
          {discountPct}% OFF
        </span>
      )}
    </div>
  );
}

// ── 4. Canonical Reusable Quantity Stepper Block ─────────────────────────────

export interface QuantityStepperProps {
  value: number;
  onChange: (next: number) => void;
  min?: number;
  max?: number;
  size?: 'sm' | 'md';
  className?: string;
}

export function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 99,
  size = 'md',
  className,
}: QuantityStepperProps) {
  const btnCls = size === 'sm' ? 'h-8 w-8 text-sm' : 'h-10 w-10 text-base';
  return (
    <div
      className={cn(
        'inline-flex items-center overflow-hidden rounded-lg border border-slate-200 bg-white',
        className,
      )}
      data-bb-block="quantity-stepper"
    >
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={value <= min}
        onClick={() => onChange(Math.max(min, value - 1))}
        className={cn(
          'grid place-items-center text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer',
          btnCls,
        )}
      >
        −
      </button>
      <span
        className={cn(
          'min-w-[2.25rem] text-center font-semibold text-slate-900',
          size === 'sm' ? 'text-xs' : 'text-sm',
        )}
      >
        {value}
      </span>
      <button
        type="button"
        aria-label="Increase quantity"
        disabled={value >= max}
        onClick={() => onChange(Math.min(max, value + 1))}
        className={cn(
          'grid place-items-center text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer',
          btnCls,
        )}
      >
        +
      </button>
    </div>
  );
}

// ── 5. Canonical Reusable Product Card Block ─────────────────────────────────

export interface ProductCardProps {
  product: StorefrontProductSummary;
  currency?: string;
  href: string;
  onAddToCart?: (product: StorefrontProductSummary, variantId: string) => void;
  showVendor?: boolean;
  showAddToCart?: boolean;
  renderLink?: (props: { href: string; className?: string; children: ReactNode }) => ReactNode;
}

export function ProductCard({
  product,
  currency = 'INR',
  href,
  onAddToCart,
  showVendor = false,
  showAddToCart = true,
  renderLink,
}: ProductCardProps) {
  const defaultVariant = product.variants[0];
  const priceMinor = defaultVariant?.priceMinor ?? 0;
  const compareAtMinor = defaultVariant?.compareAtMinor ?? null;
  const availableQty = defaultVariant
    ? defaultVariant.inventoryQuantity - defaultVariant.reservedQuantity
    : 0;
  const inStock = defaultVariant
    ? !defaultVariant.trackInventory || defaultVariant.allowBackorder || availableQty > 0
    : false;
  const cover = product.media[0];

  const wrapLink = (className: string, children: ReactNode) =>
    renderLink ? (
      renderLink({ href, className, children })
    ) : (
      <a href={href} className={className}>
        {children}
      </a>
    );

  return (
    <article
      className="group flex flex-col overflow-hidden rounded-2xl border border-[var(--bb-border,#e2e8f0)] bg-white transition-shadow hover:shadow-md"
      data-bb-block="product-card"
    >
      {wrapLink(
        'block aspect-square overflow-hidden bg-slate-100',
        cover?.url ? (
          <img
            src={cover.url}
            alt={cover.alt || product.title}
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="grid h-full w-full place-items-center bg-gradient-to-br from-slate-100 to-slate-200/70 text-xs font-medium text-slate-400">
            No image
          </div>
        ),
      )}

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1">
          {showVendor && product.vendor && (
            <div className="text-[11px] font-medium uppercase tracking-wider text-[var(--bb-muted,#64748b)]">
              {product.vendor}
            </div>
          )}
          {wrapLink(
            'line-clamp-2 text-sm font-semibold text-[var(--bb-heading,#0f172a)] hover:underline',
            product.title,
          )}
          <PriceDisplay
            priceMinor={priceMinor}
            compareAtMinor={compareAtMinor}
            currency={currency}
            size="sm"
            showDiscountBadge
          />
        </div>

        {showAddToCart && defaultVariant && onAddToCart && (
          <AddToCartButton
            size="sm"
            inStock={inStock}
            onAdd={() => onAddToCart(product, defaultVariant.id)}
          />
        )}
      </div>
    </article>
  );
}

// ── 6. Reusable Content Primitives ───────────────────────────────────────────

export function StoreHeading({
  level = 'h2',
  className,
  children,
}: {
  level?: 'h1' | 'h2' | 'h3';
  className?: string;
  children: ReactNode;
}) {
  const Tag = level;
  const sizes = {
    h1: 'text-3xl sm:text-4xl font-bold tracking-tight',
    h2: 'text-2xl sm:text-3xl font-bold tracking-tight',
    h3: 'text-lg font-semibold',
  };
  return (
    <Tag
      className={cn('text-[var(--bb-heading,#0f172a)]', sizes[level], className)}
      data-bb-block="heading"
    >
      {children}
    </Tag>
  );
}

export function StoreDivider({ className, ...props }: HTMLAttributes<HTMLHRElement>) {
  return (
    <hr
      className={cn('border-t border-[var(--bb-border,#e2e8f0)]', className)}
      data-bb-block="divider"
      {...props}
    />
  );
}
