/**
 * BillionBiz Origin-Verified 2-Way postMessage Iframe Bridge (bb-bridge/2.0)
 */
import { z } from 'zod';

export const BRIDGE_PROTOCOL_VERSION = 'bb-bridge/2.0' as const;

export const BridgeEnvelopeBase = z.object({
  protocol: z.literal(BRIDGE_PROTOCOL_VERSION),
  sessionId: z.string().uuid(),
  seq: z.number().int().nonnegative(),
  timestamp: z.number(),
});

export const HostToStorefrontMessageSchema = z.discriminatedUnion('type', [
  BridgeEnvelopeBase.extend({
    type: z.literal('INIT_HANDSHAKE'),
    storeId: z.string().uuid(),
    activePageId: z.string(),
    draftTokenHash: z.string(),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('PATCH_CSS_VARS'),
    cssVars: z.record(z.string(), z.string()),
    customCss: z.string().optional(),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('PATCH_MANIFEST_SLICE'),
    slice: z.enum(['design', 'brand', 'settings', 'globalChrome', 'page', 'pdpTree']),
    pageId: z.string().optional(),
    payload: z.unknown(),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('SELECT_NODE'),
    scope: z.enum(['header', 'footer', 'section', 'block', 'pdp-block']),
    nodeId: z.string(),
    scrollIntoView: z.boolean().default(true),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('SET_PREVIEW_CONTEXT'),
    productHandle: z.string().optional(),
    collectionHandle: z.string().optional(),
    orderNumber: z.string().optional(),
    authPersona: z.enum(['guest', 'logged_in', 'vip']).optional(),
    cartSimulation: z.enum(['empty', 'populated', 'free_shipping_met']).optional(),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('SIMULATE_LOADER'),
    trigger: z.enum(['play', 'stop']),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('SET_VIEWPORT_MODE'),
    viewport: z.enum(['desktop', 'tablet', 'mobile']),
    interactionLocked: z.boolean().default(false),
  }),
]);

export const StorefrontToHostMessageSchema = z.discriminatedUnion('type', [
  BridgeEnvelopeBase.extend({
    type: z.literal('IFRAME_READY'),
    currentPath: z.string(),
    renderedPageId: z.string(),
    hydrationMs: z.number(),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('NODE_CLICKED'),
    scope: z.enum(['header', 'footer', 'section', 'block', 'pdp-block']),
    nodeId: z.string(),
    parentSectionId: z.string().optional(),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('NODE_HOVERED'),
    nodeId: z.string().nullable(),
    rect: z
      .object({ top: z.number(), left: z.number(), width: z.number(), height: z.number() })
      .nullable(),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('ROUTE_NAVIGATED'),
    path: z.string(),
    resolvedPageId: z.string(),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('AUDIT_DOM_SNAPSHOT'),
    missingAltCount: z.number().int(),
    h1Count: z.number().int(),
    headerHeightPx: z.number(),
    brokenLinkUrls: z.array(z.string()),
    lcpEstimateMs: z.number().optional(),
    clsScore: z.number().optional(),
  }),
  BridgeEnvelopeBase.extend({
    type: z.literal('FLOATING_COLLISION_TELEMETRY'),
    activeWidgets: z.array(z.string()),
    overlapDetected: z.boolean(),
  }),
]);

export type HostToStorefrontMessage = z.infer<typeof HostToStorefrontMessageSchema>;
export type StorefrontToHostMessage = z.infer<typeof StorefrontToHostMessageSchema>;
