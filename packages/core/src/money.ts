/**
 * Pure integer minor-unit money math helpers (paise for INR, cents for USD).
 * Never use floating-point arithmetic for cart totals, taxes, discounts, or payments.
 */

export function assertSafeMinorUnits(amountMinor: number, label = 'amount'): number {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new Error(`${label} must be a safe integer in minor units`);
  }
  return amountMinor;
}

export function addMinor(...amounts: number[]): number {
  let total = 0;
  for (const amount of amounts) {
    total += assertSafeMinorUnits(amount);
  }
  return assertSafeMinorUnits(total, 'sum');
}

export function multiplyMinor(unitPriceMinor: number, quantity: number): number {
  assertSafeMinorUnits(unitPriceMinor, 'unitPriceMinor');
  if (!Number.isSafeInteger(quantity) || quantity < 0) {
    throw new Error('quantity must be a non-negative integer');
  }
  return assertSafeMinorUnits(unitPriceMinor * quantity, 'lineTotal');
}

/**
 * Applies basis-point percentage (e.g., 1800 = 18.00%, 500 = 5.00%) using integer half-up rounding.
 */
export function calculatePercentageMinor(amountMinor: number, basisPoints: number): number {
  assertSafeMinorUnits(amountMinor, 'amountMinor');
  if (!Number.isSafeInteger(basisPoints) || basisPoints < 0 || basisPoints > 10_000) {
    throw new Error('basisPoints must be an integer between 0 and 10000');
  }
  return Math.floor((amountMinor * basisPoints + 5000) / 10_000);
}

export interface CartLineInput {
  unitPriceMinor: number;
  quantity: number;
}

export interface DiscountRuleInput {
  code: string;
  type: 'PERCENTAGE' | 'FIXED' | 'FREE_SHIPPING';
  value: number; // integer 0-100 for PERCENTAGE, minor units for FIXED, ignored for FREE_SHIPPING
  minSubtotalMinor?: number;
  usageLimit?: number | null;
  usedCount?: number;
  isActive?: boolean;
  expiresAt?: Date | null;
}

export interface CartTotalsBreakdown {
  subtotalMinor: number;
  discountMinor: number;
  shippingMinor: number;
  taxMinor: number;
  totalMinor: number;
  appliedDiscountCode: string | null;
  discountError: string | null;
}

export function calculateCartTotals(input: {
  lines: CartLineInput[];
  shippingMinor?: number;
  taxRateBasisPoints?: number; // e.g., 1800 = 18% GST
  taxInclusive?: boolean;
  discount?: DiscountRuleInput | null;
  now?: Date;
}): CartTotalsBreakdown {
  const subtotalMinor = input.lines.reduce(
    (sum, line) => addMinor(sum, multiplyMinor(line.unitPriceMinor, line.quantity)),
    0,
  );
  const baseShippingMinor = assertSafeMinorUnits(input.shippingMinor ?? 0, 'shippingMinor');
  const taxBps = input.taxRateBasisPoints ?? 0;
  const now = input.now ?? new Date();

  let discountMinor = 0;
  let shippingMinor = baseShippingMinor;
  let appliedDiscountCode: string | null = null;
  let discountError: string | null = null;

  if (input.discount) {
    const d = input.discount;
    if (d.isActive === false) {
      discountError = 'Discount code is inactive';
    } else if (d.expiresAt && d.expiresAt.getTime() < now.getTime()) {
      discountError = 'Discount code has expired';
    } else if (
      d.usageLimit !== undefined &&
      d.usageLimit !== null &&
      (d.usedCount ?? 0) >= d.usageLimit
    ) {
      discountError = 'Discount usage limit reached';
    } else if (d.minSubtotalMinor && subtotalMinor < d.minSubtotalMinor) {
      discountError = 'Order subtotal does not meet minimum requirement';
    } else {
      appliedDiscountCode = d.code.toUpperCase();
      if (d.type === 'PERCENTAGE') {
        const clampedPct = Math.max(0, Math.min(100, d.value));
        discountMinor = calculatePercentageMinor(subtotalMinor, clampedPct * 100);
      } else if (d.type === 'FIXED') {
        discountMinor = Math.min(subtotalMinor, Math.max(0, assertSafeMinorUnits(d.value)));
      } else if (d.type === 'FREE_SHIPPING') {
        shippingMinor = 0;
      }
    }
  }

  const discountedSubtotalMinor = Math.max(0, subtotalMinor - discountMinor);
  let taxMinor = 0;
  let totalMinor = 0;

  if (taxBps > 0) {
    if (input.taxInclusive) {
      taxMinor = Math.floor(
        (discountedSubtotalMinor * taxBps + Math.floor((10_000 + taxBps) / 2)) / (10_000 + taxBps),
      );
      totalMinor = addMinor(discountedSubtotalMinor, shippingMinor);
    } else {
      taxMinor = calculatePercentageMinor(discountedSubtotalMinor, taxBps);
      totalMinor = addMinor(discountedSubtotalMinor, shippingMinor, taxMinor);
    }
  } else {
    totalMinor = addMinor(discountedSubtotalMinor, shippingMinor);
  }

  return {
    subtotalMinor,
    discountMinor,
    shippingMinor,
    taxMinor,
    totalMinor,
    appliedDiscountCode,
    discountError,
  };
}
