/**
 * BillionBiz Enhanced Design JSON Engine v2.0
 */
import { z } from 'zod';
import {
  ButtonsInputsModuleSchema,
  ColorsModuleSchema,
  CustomCssModuleSchema,
  EffectsMotionModuleSchema,
  ExperienceModuleSchema,
  LayoutModuleSchema,
  TypographyModuleSchema,
} from './store-manifest-v2.js';

export const DesignJsonScopeSchema = z.enum([
  'full',
  'colors',
  'typography',
  'buttons',
  'layout',
  'effects',
  'custom-css',
  'experience',
]);

export type DesignJsonScope = z.infer<typeof DesignJsonScopeSchema>;

const EnvelopeHeaderSchema = z.object({
  name: z.string().trim().min(1).max(60),
  description: z.string().trim().max(240).default(''),
  platform: z.literal('billionbiz'),
  schemaVersion: z.enum(['1.0.0', '2.0.0']),
  exportedAt: z.string().datetime(),
});

export const FullDesignTokensSchema = z
  .object({
    colors: ColorsModuleSchema,
    typography: TypographyModuleSchema,
    buttons: ButtonsInputsModuleSchema,
    layout: LayoutModuleSchema,
    effects: EffectsMotionModuleSchema,
    customCss: CustomCssModuleSchema,
    experience: ExperienceModuleSchema,
  })
  .strict();

export const DesignJsonEnvelopeV2Schema = z.discriminatedUnion('scope', [
  EnvelopeHeaderSchema.extend({
    scope: z.literal('full'),
    tokens: FullDesignTokensSchema,
  }).strict(),
  EnvelopeHeaderSchema.extend({
    scope: z.literal('colors'),
    tokens: ColorsModuleSchema.strict(),
  }).strict(),
  EnvelopeHeaderSchema.extend({
    scope: z.literal('typography'),
    tokens: TypographyModuleSchema.strict(),
  }).strict(),
  EnvelopeHeaderSchema.extend({
    scope: z.literal('buttons'),
    tokens: ButtonsInputsModuleSchema.strict(),
  }).strict(),
  EnvelopeHeaderSchema.extend({
    scope: z.literal('layout'),
    tokens: LayoutModuleSchema.strict(),
  }).strict(),
  EnvelopeHeaderSchema.extend({
    scope: z.literal('effects'),
    tokens: EffectsMotionModuleSchema.strict(),
  }).strict(),
  EnvelopeHeaderSchema.extend({
    scope: z.literal('custom-css'),
    tokens: CustomCssModuleSchema.strict(),
  }).strict(),
  EnvelopeHeaderSchema.extend({
    scope: z.literal('experience'),
    tokens: ExperienceModuleSchema.strict(),
  }).strict(),
]);

export type DesignJsonEnvelopeV2 = z.infer<typeof DesignJsonEnvelopeV2Schema>;

export interface DesignImportValidationReport {
  ok: boolean;
  migratedFromVersion?: '1.0.0';
  errors: Array<{ path: string; message: string }>;
  wcagWarnings: Array<{
    pair: string;
    foreground: string;
    background: string;
    ratio: number;
    level: 'FAIL' | 'AA_LARGE' | 'AA' | 'AAA';
  }>;
  isIdentical: boolean;
  changedKeys: Array<{ path: string; before: unknown; after: unknown }>;
  swatchPreview: string[];
  normalizedEnvelope?: DesignJsonEnvelopeV2;
}

/** Rejects markdown fences or conversational prose outside the root JSON object */
export function assertRawJsonOnly(rawText: string): string {
  const trimmed = rawText.trim();
  if (trimmed.includes('```')) {
    throw new Error('Markdown code fences (```) are not allowed. Paste raw JSON only.');
  }
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) {
    throw new Error("Input must begin with '{' and end with '}' with zero surrounding prose.");
  }
  return trimmed;
}
