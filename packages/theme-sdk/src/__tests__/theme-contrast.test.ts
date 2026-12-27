import { describe, expect, it } from 'vitest';
import {
  classifyContrast,
  contrastRatio,
  evaluateThemeContrast,
  suggestAccessibleInk,
} from '../v2/theme-contrast.js';

describe('theme-contrast (WCAG 2.1 guard)', () => {
  it('computes AAA contrast for #03313A text on #FFBC11 accent', () => {
    const ratio = contrastRatio('#03313A', '#FFBC11');
    expect(ratio).toBeGreaterThanOrEqual(7);
    expect(classifyContrast(ratio)).toBe('AAA');
  });

  it('flags low contrast pairs and suggests accessible ink', () => {
    const results = evaluateThemeContrast({
      background: '#FFFFFF',
      surface: '#FAFAFA',
      text: '#D1D5DB', // intentionally weak on white
      mutedText: '#6B7280',
      primary: '#03313A',
      primaryForeground: '#FFFFFF',
      accent: '#FFBC11',
    });
    const bodyCheck = results.find((r) => r.pair === 'Body / Background');
    expect(bodyCheck?.passesAA).toBe(false);
    expect(bodyCheck?.suggestedFg).toBe('#03313A');
    expect(suggestAccessibleInk('#FFBC11')).toBe('#03313A');
  });

  it('passes AA on BillionBiz default white-first tokens', () => {
    const results = evaluateThemeContrast({
      background: '#FFFFFF',
      surface: '#FAFAFA',
      text: '#111827',
      mutedText: '#4B5563',
      primary: '#03313A',
      primaryForeground: '#FFFFFF',
      accent: '#FFBC11',
    });
    for (const row of results) {
      expect(row.passesAA).toBe(true);
    }
  });
});
