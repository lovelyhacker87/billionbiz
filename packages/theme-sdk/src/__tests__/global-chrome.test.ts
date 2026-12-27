import { describe, expect, it } from 'vitest';
import {
  HEADER_PRESETS,
  computeChromeSpacing,
  evaluateDisplayRule,
  parseConsentCookie,
  runChromeAudit,
  serializeConsentCookie,
} from '../global-chrome-engines.js';
import { StoreProjectManifestSchema } from '../schema.js';
import { buildStarterProjectBundle } from '../starter-templates.js';

describe('global-chrome-engines', () => {
  it('keeps legacy v1 manifests 100% valid without globalChrome', () => {
    const legacy = buildStarterProjectBundle({
      templateId: 'minimal',
      storeName: 'Acme Store',
      currency: 'INR',
    }).manifest;
    const parsed = StoreProjectManifestSchema.safeParse(legacy);
    expect(parsed.success).toBe(true);
  });

  it('computes density spacing multipliers accurately', () => {
    expect(computeChromeSpacing('compact').headerHeightPx).toBe(52);
    expect(computeChromeSpacing('balanced').headerHeightPx).toBe(64);
    expect(computeChromeSpacing('airy').headerHeightPx).toBe(80);
  });

  it('evaluates display rules for device, auth, cart, schedule, and routes', () => {
    const now = new Date('2026-12-27T12:00:00Z');
    expect(evaluateDisplayRule({ devices: ['mobile'] }, { device: 'desktop', now })).toBe(false);
    expect(evaluateDisplayRule({ devices: ['mobile'] }, { device: 'mobile', now })).toBe(true);
    expect(evaluateDisplayRule({ authState: 'guest_only' }, { isAuthenticated: true, now })).toBe(
      false,
    );
    expect(evaluateDisplayRule({ cartState: 'non_empty_only' }, { cartCount: 0, now })).toBe(false);
    expect(
      evaluateDisplayRule({ denyRoutes: ['/checkout'] }, { pathname: '/checkout/shipping', now }),
    ).toBe(false);
    expect(evaluateDisplayRule({ startsAt: '2026-12-28T00:00:00Z' }, { pathname: '/', now })).toBe(
      false,
    );
  });

  it('exposes 8 one-click header presets', () => {
    expect(HEADER_PRESETS).toHaveLength(8);
  });

  it('round-trips consent cookie payload safely', () => {
    const header = serializeConsentCookie({ analytics: true, marketing: false });
    const parsed = parseConsentCookie(header);
    expect(parsed?.essential).toBe(true);
    expect(parsed?.analytics).toBe(true);
    expect(parsed?.marketing).toBe(false);
  });

  it('audits tall headers and low contrast announcements', () => {
    const m = buildStarterProjectBundle({
      templateId: 'minimal',
      storeName: 'Acme Store',
      currency: 'INR',
    }).manifest;
    const result = runChromeAudit({
      ...m,
      header: {
        ...m.header,
        showAnnouncement: true,
        announcementBg: '#FFFFFF',
        announcementColor: '#F3F4F6',
        utilityBar: { enabled: true },
        secondaryNav: { enabled: true, links: [] },
      },
      globalChrome: {
        density: 'airy',
        cookieConsent: { enabled: true, privacyHref: '' },
      },
    });
    expect(result.score).toBeLessThan(70);
    expect(result.issues.some((i) => i.id === 'mobile-header-tall')).toBe(true);
    expect(result.issues.some((i) => i.id === 'announcement-low-contrast')).toBe(true);
    expect(result.issues.some((i) => i.id === 'consent-missing-privacy')).toBe(true);
  });
});
