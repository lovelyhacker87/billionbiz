import { describe, expect, it } from 'vitest';
import { v2 } from '../index.js';

describe('Layer 0 — Foundations (v2)', () => {
  it('stacks all 6 floating widgets without overlap on mobile with safe area', () => {
    const offsets = v2.resolveFloatingOffsets(
      [
        {
          id: 'mobile-bottom-bar',
          visible: true,
          corner: 'bottom-full',
          heightPx: 64,
          widthPx: 390,
          baseEdgeOffsetPx: 0,
        },
        {
          id: 'cookie-consent',
          visible: true,
          corner: 'bottom-full',
          heightPx: 72,
          widthPx: 390,
          baseEdgeOffsetPx: 0,
        },
        {
          id: 'whatsapp-widget',
          visible: true,
          corner: 'bottom-right',
          heightPx: 52,
          widthPx: 52,
          baseEdgeOffsetPx: 16,
        },
        {
          id: 'back-to-top',
          visible: true,
          corner: 'bottom-right',
          heightPx: 44,
          widthPx: 44,
          baseEdgeOffsetPx: 16,
        },
      ],
      20,
    );

    expect(offsets['mobile-bottom-bar'].bottomPx).toBe(0);
    // Cookie bar clears bottom bar (64) + safe area (20)
    expect(offsets['cookie-consent'].bottomPx).toBe(84);
    // WhatsApp clears cookie bar (84 + 72 + 8 = 164) + base edge offset (16)
    expect(offsets['whatsapp-widget'].bottomPx).toBe(180);
    // Back-to-top clears WhatsApp (180 + 52) + stack gap (12)
    expect(offsets['back-to-top'].bottomPx).toBe(244);
    expect(offsets['back-to-top'].zIndex).toBeGreaterThan(offsets['mobile-bottom-bar'].zIndex);
  });

  it('rejects markdown code fences and surrounding prose in Design JSON imports', () => {
    expect(() => v2.assertRawJsonOnly('```json\n{"a":1}\n```')).toThrow(/fences/i);
    expect(() => v2.assertRawJsonOnly('Here is your JSON: {"a":1}')).toThrow(/begin with/i);
    expect(v2.assertRawJsonOnly('  {"scope":"colors"}  ')).toBe('{"scope":"colors"}');
  });

  it('validates bb-bridge/2.0 host and storefront messages', () => {
    const base = {
      protocol: v2.BRIDGE_PROTOCOL_VERSION,
      sessionId: '11111111-1111-4111-8111-111111111111',
      seq: 1,
      timestamp: Date.now(),
    };
    const hostMsg = v2.HostToStorefrontMessageSchema.parse({
      ...base,
      type: 'PATCH_CSS_VARS',
      cssVars: { '--bb-primary': '#03313A' },
    });
    expect(hostMsg.type).toBe('PATCH_CSS_VARS');

    const sfMsg = v2.StorefrontToHostMessageSchema.parse({
      ...base,
      type: 'IFRAME_READY',
      currentPath: '/',
      renderedPageId: 'landing-page',
      hydrationMs: 120,
    });
    expect(sfMsg.type).toBe('IFRAME_READY');
  });
});
