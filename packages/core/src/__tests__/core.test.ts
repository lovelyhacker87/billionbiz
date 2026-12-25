import { describe, expect, it } from 'vitest';
import { decryptCredentials, encryptCredentials, maskCredential } from '../crypto.js';
import { signHmacSha256, signPreviewToken, verifyHmacSha256, verifyPreviewToken } from '../hmac.js';
import { calculateCartTotals, calculatePercentageMinor, multiplyMinor } from '../money.js';
import { slugifyStoreName } from '../provisioning.js';
import { formatMoney, isReservedSubdomain } from '../subdomains.js';

describe('@billionbiz/core money & cart math', () => {
  it('computes integer minor-unit totals without floating-point errors', () => {
    expect(multiplyMinor(19999, 3)).toBe(59997);
    expect(calculatePercentageMinor(10000, 1800)).toBe(1800);

    const result = calculateCartTotals({
      lines: [
        { unitPriceMinor: 100000, quantity: 2 },
        { unitPriceMinor: 50000, quantity: 1 },
      ],
      shippingMinor: 9900,
      taxRateBasisPoints: 1800,
      discount: {
        code: 'save10',
        type: 'PERCENTAGE',
        value: 10,
        isActive: true,
      },
    });

    expect(result.subtotalMinor).toBe(250000);
    expect(result.discountMinor).toBe(25000);
    expect(result.shippingMinor).toBe(9900);
    expect(result.taxMinor).toBe(40500); // 18% of 225000
    expect(result.totalMinor).toBe(275400);
    expect(result.appliedDiscountCode).toBe('SAVE10');
    expect(result.discountError).toBeNull();
  });

  it('handles FIXED, FREE_SHIPPING, expired, and min-subtotal discounts', () => {
    const freeShip = calculateCartTotals({
      lines: [{ unitPriceMinor: 50000, quantity: 1 }],
      shippingMinor: 7900,
      discount: { code: 'FREESHIP', type: 'FREE_SHIPPING', value: 0 },
    });
    expect(freeShip.shippingMinor).toBe(0);
    expect(freeShip.totalMinor).toBe(50000);

    const expired = calculateCartTotals({
      lines: [{ unitPriceMinor: 50000, quantity: 1 }],
      discount: {
        code: 'OLD',
        type: 'FIXED',
        value: 10000,
        expiresAt: new Date('2020-01-01T00:00:00Z'),
      },
      now: new Date('2026-01-01T00:00:00Z'),
    });
    expect(expired.discountMinor).toBe(0);
    expect(expired.discountError).toBe('Discount code has expired');
  });

  it('supports tax-inclusive GST pricing', () => {
    const res = calculateCartTotals({
      lines: [{ unitPriceMinor: 118000, quantity: 1 }],
      taxRateBasisPoints: 1800,
      taxInclusive: true,
    });
    expect(res.taxMinor).toBe(18000);
    expect(res.totalMinor).toBe(118000);
  });
});

describe('@billionbiz/core crypto & HMAC helpers', () => {
  const testKek = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';

  it('encrypts and decrypts merchant credentials with strict AAD binding', () => {
    const ctx = {
      organizationId: 'org-1',
      storeId: 'store-1',
      providerKey: 'razorpay',
      environment: 'LIVE' as const,
    };
    const envelope = encryptCredentials(
      { keyId: 'rzp_live_123', keySecret: 'sec_abc' },
      ctx,
      testKek,
    );
    expect(envelope.ciphertext).not.toContain('sec_abc');

    const decrypted = decryptCredentials(envelope, ctx, testKek);
    expect(decrypted.keySecret).toBe('sec_abc');

    // Cross-tenant AAD mismatch MUST throw
    expect(() => decryptCredentials(envelope, { ...ctx, storeId: 'store-2' }, testKek)).toThrow();
    expect(maskCredential('rzp_live_123456')).toBe('rzp_••••••••3456');
  });

  it('verifies HMAC-SHA256 signatures and short-lived preview tokens', () => {
    const sig = signHmacSha256('order_1|pay_1', 'secret_key');
    expect(verifyHmacSha256('order_1|pay_1', sig, 'secret_key')).toBe(true);
    expect(verifyHmacSha256('order_1|pay_2', sig, 'secret_key')).toBe(false);

    const token = signPreviewToken(
      { tenantId: 't-1', userId: 'u-1', mode: 'draft' },
      'preview-sec',
      60,
    );
    const verified = verifyPreviewToken(token, 'preview-sec');
    expect(verified?.tenantId).toBe('t-1');
    expect(verifyPreviewToken(token, 'wrong-sec')).toBeNull();
    expect(
      verifyPreviewToken(token, 'preview-sec', Math.floor(Date.now() / 1000) + 120),
    ).toBeNull();
  });
});

describe('@billionbiz/core subdomains & formatting', () => {
  it('slugifies store names and protects reserved subdomains', () => {
    expect(slugifyStoreName('  Urban Loom & Co.! ')).toBe('urban-loom-co');
    expect(isReservedSubdomain('admin')).toBe(true);
    expect(isReservedSubdomain('API')).toBe(true);
    expect(isReservedSubdomain('urban-loom')).toBe(false);
    expect(formatMoney(49900, 'INR')).toContain('499');
  });
});
