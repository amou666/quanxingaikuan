/**
 * PANTONE TCX color catalog organized by hue families.
 * Categorizes all ~2311 PANTONE TCX colors into 10 hue-based groups
 * using HEX→HSL conversion for browsing and searching.
 */
import { PANTONE_TCX_HEX } from './pantone-tcx';

export interface PantoneColor {
  code: string;
  hex: string;
}

/**
 * Convert HEX color to HSL values.
 * @returns h: 0-360, s: 0-100, l: 0-100
 */
export function hexToHsl(hex: string): { h: number; s: number; l: number } {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h: number;
  if (max === r) {
    h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
  } else if (max === g) {
    h = ((b - r) / d + 2) / 6;
  } else {
    h = ((r - g) / d + 4) / 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

/**
 * Classify a color into one of 10 hue families based on HSL values.
 * Priority: achromatic → earth brown → hue-based category.
 */
export function categorizeByHue(h: number, s: number, l: number): string {
  // Priority 1: Achromatic (whites, grays, blacks)
  if (s < 12) return '\u9ed1\u767d\u7070';

  // Priority 2: Earth brown (warm hue + moderate saturation + moderate lightness)
  if (h >= 15 && h < 70 && s >= 15 && s < 55 && l >= 15 && l < 60) {
    return '\u5927\u5730\u68d5';
  }

  // Priority 3: Hue-based categories
  if (h >= 345 || h < 15) return '\u7ea2\u8272\u7cfb';
  if (h >= 15 && h < 45) return '\u6a59\u8272\u7cfb';
  if (h >= 45 && h < 70) return '\u9ec4\u8272\u7cfb';
  if (h >= 70 && h < 165) return '\u7eff\u8272\u7cfb';
  if (h >= 165 && h < 200) return '\u9752\u84dd\u8272\u7cfb';
  if (h >= 200 && h < 260) return '\u84dd\u8272\u7cfb';
  if (h >= 260 && h < 310) return '\u7d2b\u8272\u7cfb';
  if (h >= 310 && h < 345) return '\u7c89\u8272\u7cfb';

  return '\u7ea2\u8272\u7cfb';
}

/** Ordered list of 10 hue family names for UI rendering */
export const HUE_FAMILY_NAMES = [
  '\u7ea2\u8272\u7cfb',
  '\u6a59\u8272\u7cfb',
  '\u9ec4\u8272\u7cfb',
  '\u7eff\u8272\u7cfb',
  '\u9752\u84dd\u8272\u7cfb',
  '\u84dd\u8272\u7cfb',
  '\u7d2b\u8272\u7cfb',
  '\u7c89\u8272\u7cfb',
  '\u9ed1\u767d\u7070',
  '\u5927\u5730\u68d5',
];

/**
 * Pre-computed PANTONE catalog grouped by hue family.
 * Computed once at module load from PANTONE_TCX_HEX.
 */
export const PANTONE_CATALOG: Record<string, PantoneColor[]> = {};

// Initialize catalog
for (const name of HUE_FAMILY_NAMES) {
  PANTONE_CATALOG[name] = [];
}

for (const [code, hex] of Object.entries(PANTONE_TCX_HEX)) {
  const { h, s, l } = hexToHsl(hex);
  const family = categorizeByHue(h, s, l);
  PANTONE_CATALOG[family].push({ code, hex });
}

/**
 * Search PANTONE colors by code substring or HEX value.
 * Returns matches across all hue families.
 */
export function searchPantoneColors(query: string): PantoneColor[] {
  if (!query || query.length < 2) return [];
  const q = query.toLowerCase().trim();
  const results: PantoneColor[] = [];

  for (const [code, hex] of Object.entries(PANTONE_TCX_HEX)) {
    if (code.includes(q) || hex.toLowerCase() === q) {
      results.push({ code, hex });
    }
  }

  return results;
}
