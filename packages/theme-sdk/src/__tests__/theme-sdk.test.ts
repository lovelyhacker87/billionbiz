import { describe, expect, it } from 'vitest';
import {
  BRIDGE_CHANNEL,
  EditorToPreviewMessageSchema,
  PreviewToEditorMessageSchema,
  isTrustedPlatformOrigin,
} from '../bridge.js';
import { StoreProjectManifestSchema, tokensToCssVariables } from '../schema.js';
import { buildStarterProjectBundle } from '../starter-templates.js';

describe('@billionbiz/theme-sdk schema & starter templates', () => {
  const templates = ['minimal', 'boutique', 'catalog'] as const;

  for (const templateId of templates) {
    it(`builds a valid StoreProjectManifest for "${templateId}"`, () => {
      const bundle = buildStarterProjectBundle({
        storeName: 'Urban Loom',
        templateId,
        currency: 'INR',
        contactEmail: 'hello@urbanloom.in',
      });

      const parsed = StoreProjectManifestSchema.parse(bundle.manifest);
      expect(parsed.schemaVersion).toBe(1);
      expect(parsed.templateId).toBe(templateId);
      expect(parsed.store.name).toBe('Urban Loom');
      expect(parsed.store.currency).toBe('INR');
      expect(Object.keys(parsed.pages).length).toBeGreaterThanOrEqual(3);
      expect(parsed.pages.home).toBeDefined();
      expect(parsed.pages.about).toBeDefined();
      expect(parsed.pages.contact).toBeDefined();
      expect(parsed.header.links.length).toBeGreaterThanOrEqual(2);
      expect(parsed.footer.columns.length).toBeGreaterThanOrEqual(1);
      expect(bundle.collections.length).toBeGreaterThanOrEqual(2);
      expect(bundle.products.length).toBeGreaterThanOrEqual(4);
    });
  }

  it('converts theme tokens to isolated CSS custom properties', () => {
    const bundle = buildStarterProjectBundle({
      storeName: 'Atelier Test',
      templateId: 'boutique',
      currency: 'USD',
    });

    const cssVars = tokensToCssVariables(bundle.manifest.tokens);
    expect(cssVars['--bb-primary']).toBe('#7C2D12');
    expect(cssVars['--bb-accent']).toBe('#B45309');
    expect(cssVars['--bb-bg']).toBe('#FAF8F5');
    expect(cssVars['--bb-font-heading']).toContain('Playfair Display');
    expect(cssVars['--bb-font-body']).toContain('DM Sans');
    expect(cssVars['--bb-radius']).toBe('4px');
  });

  it('rejects invalid hex colors in theme tokens', () => {
    const bundle = buildStarterProjectBundle({
      storeName: 'Invalid Store',
      templateId: 'minimal',
      currency: 'INR',
    });

    const invalid = {
      ...bundle.manifest,
      tokens: {
        ...bundle.manifest.tokens,
        colors: {
          ...bundle.manifest.tokens.colors,
          primary: 'not-a-hex',
        },
      },
    };
    expect(() => StoreProjectManifestSchema.parse(invalid)).toThrow();
  });
});

describe('@billionbiz/theme-sdk iframe bridge', () => {
  it('validates editor-to-preview messages', () => {
    const bundle = buildStarterProjectBundle({
      storeName: 'Bridge Store',
      templateId: 'minimal',
      currency: 'INR',
    });

    const validPatch = EditorToPreviewMessageSchema.parse({
      channel: BRIDGE_CHANNEL,
      type: 'EDITOR_PATCH_MANIFEST',
      manifest: bundle.manifest,
    });
    expect(validPatch.type).toBe('EDITOR_PATCH_MANIFEST');

    const validSelect = EditorToPreviewMessageSchema.parse({
      channel: BRIDGE_CHANNEL,
      type: 'EDITOR_SELECT_SECTION',
      sectionId: 'sec-hero',
    });
    expect(validSelect.type).toBe('EDITOR_SELECT_SECTION');
    if (validSelect.type === 'EDITOR_SELECT_SECTION') {
      expect(validSelect.scrollIntoView).toBe(true);
    }

    const validNav = EditorToPreviewMessageSchema.parse({
      channel: BRIDGE_CHANNEL,
      type: 'EDITOR_NAVIGATE_PAGE',
      pageSlug: 'about',
    });
    expect(validNav.type).toBe('EDITOR_NAVIGATE_PAGE');
    if (validNav.type === 'EDITOR_NAVIGATE_PAGE') {
      expect(validNav.pageSlug).toBe('about');
    }

    expect(() =>
      EditorToPreviewMessageSchema.parse({
        channel: 'wrong-channel',
        type: 'EDITOR_SELECT_SECTION',
        sectionId: 'sec-hero',
      }),
    ).toThrow();
  });

  it('validates preview-to-editor messages', () => {
    const readyMsg = PreviewToEditorMessageSchema.parse({
      channel: BRIDGE_CHANNEL,
      type: 'PREVIEW_READY',
      currentPageSlug: 'home',
    });
    expect(readyMsg.type).toBe('PREVIEW_READY');

    const actionMsg = PreviewToEditorMessageSchema.parse({
      channel: BRIDGE_CHANNEL,
      type: 'PREVIEW_QUICK_ACTION',
      sectionId: 'sec-1',
      action: 'move_up',
    });
    expect(actionMsg.type).toBe('PREVIEW_QUICK_ACTION');
    if (actionMsg.type === 'PREVIEW_QUICK_ACTION') {
      expect(actionMsg.action).toBe('move_up');
    }

    const selectMsg = PreviewToEditorMessageSchema.parse({
      channel: BRIDGE_CHANNEL,
      type: 'PREVIEW_SELECT_SECTION',
      sectionId: 'sec-1',
    });
    expect(selectMsg.type).toBe('PREVIEW_SELECT_SECTION');
    if (selectMsg.type === 'PREVIEW_SELECT_SECTION') {
      expect(selectMsg.sectionId).toBe('sec-1');
    }
  });

  it('allows only trusted platform origins and rejects spoofed domains', () => {
    expect(isTrustedPlatformOrigin('http://localhost:3000', 'billionbiz.tech')).toBe(true);
    expect(isTrustedPlatformOrigin('http://127.0.0.1:3001', 'billionbiz.tech')).toBe(true);
    expect(isTrustedPlatformOrigin('http://urban-loom.lvh.me:3001', 'billionbiz.tech')).toBe(true);
    expect(isTrustedPlatformOrigin('https://billionbiz.tech', 'billionbiz.tech')).toBe(true);
    expect(isTrustedPlatformOrigin('https://app.billionbiz.tech', 'billionbiz.tech')).toBe(true);
    expect(isTrustedPlatformOrigin('https://urban-loom.billionbiz.tech', 'billionbiz.tech')).toBe(
      true,
    );

    expect(isTrustedPlatformOrigin('https://evil-billionbiz.tech', 'billionbiz.tech')).toBe(false);
    expect(isTrustedPlatformOrigin('https://billionbiz.tech.evil.com', 'billionbiz.tech')).toBe(
      false,
    );
    expect(isTrustedPlatformOrigin('not-a-url', 'billionbiz.tech')).toBe(false);
  });
});
