import { shippingRates, shippingZones } from '@billionbiz/db/schema/store-projects';
import { withTenantContext } from '@billionbiz/db/tenant-context';
import { eq } from 'drizzle-orm';
import { blueprintDb } from '../db.js';
import { getMerchantProviderCredentials } from '../modules/commerce/commerce-effects.js';
import { valkeyCache } from '../valkey.js';

export interface GstBreakdown {
  taxMinor: number;
  cgstMinor: number;
  sgstMinor: number;
  igstMinor: number;
  taxInclusive: boolean;
  isIntraState: boolean;
  originState: string;
  destinationState: string;
  taxRatePercent: number;
}

/**
 * Computes Indian GST breakdown (CGST + SGST intra-state vs IGST inter-state).
 */
export function calculateGst(params: {
  taxableAmountMinor: number;
  taxRatePercent: number;
  taxInclusive: boolean;
  originState: string;
  destinationState: string;
}): GstBreakdown {
  const rate = Math.max(0, Math.min(28, params.taxRatePercent));
  const origin = params.originState.trim().toLowerCase();
  const dest = params.destinationState.trim().toLowerCase();
  const isIntraState = Boolean(origin && dest && origin === dest);

  const taxMinor =
    rate === 0
      ? 0
      : params.taxInclusive
        ? Math.round(params.taxableAmountMinor - params.taxableAmountMinor / (1 + rate / 100))
        : Math.round((params.taxableAmountMinor * rate) / 100);

  const cgstMinor = isIntraState ? Math.floor(taxMinor / 2) : 0;
  const sgstMinor = isIntraState ? taxMinor - cgstMinor : 0;
  const igstMinor = isIntraState ? 0 : taxMinor;

  return {
    taxMinor,
    cgstMinor,
    sgstMinor,
    igstMinor,
    taxInclusive: params.taxInclusive,
    isIntraState,
    originState: params.originState,
    destinationState: params.destinationState,
    taxRatePercent: rate,
  };
}

export interface ShippingQuoteOption {
  id: string;
  name: string;
  carrier: string;
  amountMinor: number;
  estimatedDays: string;
  codAvailable: boolean;
}

/**
 * Looks up Shiprocket pincode serviceability & ETA (cached 6h in Valkey).
 */
export async function getShiprocketPincodeQuote(params: {
  tenantId: string;
  pickupPincode: string;
  deliveryPincode: string;
  weightKg: number;
  cod: boolean;
}): Promise<{
  serviceable: boolean;
  codAvailable: boolean;
  etd: string;
  minDays: number | null;
  maxDays: number | null;
  cheapestRateMinor: number | null;
  courierName: string | null;
}> {
  const cacheKey = `sr:pin:${params.tenantId}:${params.pickupPincode}:${params.deliveryPincode}:${params.cod ? 1 : 0}`;
  try {
    const cached = await valkeyCache.get(cacheKey);
    if (cached) return JSON.parse(cached);
  } catch {
    // Fallback
  }

  const sr = await getMerchantProviderCredentials(params.tenantId, 'shiprocket');
  const email = sr?.credentials.email;
  const password = sr?.credentials.password;
  if (!email || !password) {
    return {
      serviceable: true,
      codAvailable: true,
      etd: '3–5 business days',
      minDays: 3,
      maxDays: 5,
      cheapestRateMinor: null,
      courierName: 'Standard Shipping',
    };
  }

  try {
    const authRes = await fetch('https://apiv2.shiprocket.in/v1/external/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    if (!authRes.ok) throw new Error('Shiprocket auth failed');
    const authJson = (await authRes.json()) as { token?: string };
    if (!authJson.token) throw new Error('No Shiprocket token');

    const url = new URL('https://apiv2.shiprocket.in/v1/external/courier/serviceability/');
    url.searchParams.set('pickup_postcode', params.pickupPincode);
    url.searchParams.set('delivery_postcode', params.deliveryPincode);
    url.searchParams.set('cod', params.cod ? '1' : '0');
    url.searchParams.set('weight', String(Math.max(0.1, params.weightKg)));

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${authJson.token}` },
    });
    const json = (await res.json()) as {
      data?: {
        available_courier_companies?: Array<{
          courier_name?: string;
          rate?: number;
          etd?: string;
          estimated_delivery_days?: string | number;
          cod?: number;
        }>;
      };
    };

    const list = json.data?.available_courier_companies ?? [];
    if (list.length === 0) {
      const result = {
        serviceable: false,
        codAvailable: false,
        etd: 'Not serviceable',
        minDays: null,
        maxDays: null,
        cheapestRateMinor: null,
        courierName: null,
      };
      await valkeyCache.set(cacheKey, JSON.stringify(result), 'EX', 21600).catch(() => {});
      return result;
    }

    const sorted = [...list].sort((a, b) => (a.rate ?? 9999) - (b.rate ?? 9999));
    const best = sorted[0]!;
    const days = Number(best.estimated_delivery_days ?? 4) || 4;
    const result = {
      serviceable: true,
      codAvailable: list.some((c) => c.cod === 1),
      etd: best.etd || `${Math.max(1, days - 1)}–${days + 1} days`,
      minDays: Math.max(1, days - 1),
      maxDays: days + 1,
      cheapestRateMinor: best.rate ? Math.round(best.rate * 100) : null,
      courierName: best.courier_name ?? 'Shiprocket',
    };
    await valkeyCache.set(cacheKey, JSON.stringify(result), 'EX', 21600).catch(() => {});
    return result;
  } catch {
    return {
      serviceable: true,
      codAvailable: true,
      etd: '4–6 business days',
      minDays: 4,
      maxDays: 6,
      cheapestRateMinor: null,
      courierName: 'Standard Shipping',
    };
  }
}

/** Computes available shipping quotes from DB zones/rates + optional Shiprocket live rate. */
export async function calculateShippingQuotes(params: {
  tenantId: string;
  country: string;
  state: string;
  postalCode?: string;
  subtotalMinor: number;
  weightGrams: number;
}): Promise<ShippingQuoteOption[]> {
  const rows = await withTenantContext(blueprintDb, params.tenantId, async (tx) => {
    const zones = await tx.select().from(shippingZones).where(eq(shippingZones.isActive, true));
    const rates = await tx.select().from(shippingRates);
    return { zones, rates };
  });

  const matchingZoneIds = new Set(
    rows.zones
      .filter((z) => {
        const countryMatch =
          z.countriesJson.length === 0 ||
          z.countriesJson.map((c) => c.toUpperCase()).includes(params.country.toUpperCase());
        const stateMatch =
          z.statesJson.length === 0 ||
          z.statesJson.map((s) => s.toLowerCase()).includes(params.state.toLowerCase());
        return countryMatch && stateMatch;
      })
      .map((z) => z.id),
  );

  const options: ShippingQuoteOption[] = [];
  for (const r of rows.rates) {
    if (!matchingZoneIds.has(r.zoneId)) continue;
    if (r.type === 'WEIGHT') {
      if (r.minWeightGrams !== null && params.weightGrams < r.minWeightGrams) continue;
      if (r.maxWeightGrams !== null && params.weightGrams > r.maxWeightGrams) continue;
    }
    const free =
      r.type === 'FREE_ABOVE' &&
      r.freeAboveMinor !== null &&
      params.subtotalMinor >= r.freeAboveMinor;
    options.push({
      id: r.id,
      name: r.name,
      carrier: 'Store Shipping',
      amountMinor: free ? 0 : r.amountMinor,
      estimatedDays: r.estimatedDays,
      codAvailable: true,
    });
  }

  if (params.postalCode && /^\d{6}$/.test(params.postalCode)) {
    const srQuote = await getShiprocketPincodeQuote({
      tenantId: params.tenantId,
      pickupPincode: '560001',
      deliveryPincode: params.postalCode,
      weightKg: Math.max(0.5, params.weightGrams / 1000),
      cod: true,
    });
    if (srQuote.serviceable && srQuote.cheapestRateMinor !== null) {
      options.push({
        id: 'shiprocket-live',
        name: `${srQuote.courierName ?? 'Shiprocket'} Express`,
        carrier: srQuote.courierName ?? 'Shiprocket',
        amountMinor: srQuote.cheapestRateMinor,
        estimatedDays: srQuote.etd,
        codAvailable: srQuote.codAvailable,
      });
    }
  }

  if (options.length === 0) {
    options.push({
      id: 'default-free',
      name: params.subtotalMinor >= 99900 ? 'Free Standard Shipping' : 'Standard Shipping',
      carrier: 'Standard',
      amountMinor: params.subtotalMinor >= 99900 ? 0 : 7900,
      estimatedDays: '4–6 business days',
      codAvailable: true,
    });
  }

  return options.sort((a, b) => a.amountMinor - b.amountMinor);
}
