import { z } from 'zod';
import { StoreProjectManifestSchema } from './schema.js';

export const BRIDGE_CHANNEL = 'billionbiz:editor-bridge:v1';

export const EditorToPreviewMessageSchema = z.discriminatedUnion('type', [
  z.object({
    channel: z.literal(BRIDGE_CHANNEL),
    type: z.literal('EDITOR_PATCH_MANIFEST'),
    manifest: StoreProjectManifestSchema,
  }),
  z.object({
    channel: z.literal(BRIDGE_CHANNEL),
    type: z.literal('EDITOR_SELECT_SECTION'),
    sectionId: z.string().nullable(),
    scrollIntoView: z.boolean().default(true),
  }),
  z.object({
    channel: z.literal(BRIDGE_CHANNEL),
    type: z.literal('EDITOR_NAVIGATE_PAGE'),
    pageSlug: z.string(),
  }),
  z.object({
    channel: z.literal(BRIDGE_CHANNEL),
    type: z.literal('EDITOR_HOVER_SECTION'),
    sectionId: z.string().nullable(),
  }),
  z.object({
    channel: z.literal(BRIDGE_CHANNEL),
    type: z.literal('EDITOR_TEST_TOAST'),
    variant: z.enum(['cart_added', 'wishlist', 'success', 'error']),
    message: z.string().max(140).optional(),
  }),
]);

export const PreviewToEditorMessageSchema = z.discriminatedUnion('type', [
  z.object({
    channel: z.literal(BRIDGE_CHANNEL),
    type: z.literal('PREVIEW_READY'),
    currentPageSlug: z.string(),
  }),
  z.object({
    channel: z.literal(BRIDGE_CHANNEL),
    type: z.literal('PREVIEW_SELECT_SECTION'),
    sectionId: z.string(),
  }),
  z.object({
    channel: z.literal(BRIDGE_CHANNEL),
    type: z.literal('PREVIEW_QUICK_ACTION'),
    sectionId: z.string(),
    action: z.enum(['move_up', 'move_down', 'duplicate', 'delete']),
  }),
  z.object({
    channel: z.literal(BRIDGE_CHANNEL),
    type: z.literal('PREVIEW_ROUTE_CHANGED'),
    pathname: z.string(),
  }),
]);

export type EditorToPreviewMessage = z.infer<typeof EditorToPreviewMessageSchema>;
export type PreviewToEditorMessage = z.infer<typeof PreviewToEditorMessageSchema>;

/** Strict origin check so untrusted frames can never inject state into the editor or preview */
export function isTrustedPlatformOrigin(origin: string, rootDomain: string): boolean {
  try {
    const url = new URL(origin);
    const host = url.hostname.toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.lvh.me')) {
      return true;
    }
    const cleanRoot = rootDomain.toLowerCase().replace(/^\./, '');
    return host === cleanRoot || host.endsWith(`.${cleanRoot}`);
  } catch {
    return false;
  }
}
