import type { AnalysisResult } from '@fashionai/shared';
import { getPantoneHex, parsePantoneCode } from '@fashionai/shared';

export const isRecolorFeature = (feature?: string) => feature === 'recolor';

export const formatPantoneColor = (name: string, pantoneCodes: Record<string, string>) => {
  const cleanName = name.trim();
  if (!cleanName) return cleanName;
  if (/^PANTONE\s/i.test(cleanName)) return cleanName;
  if (cleanName.includes('/ PANTONE ')) return cleanName;
  if (/^\d{2}-\d{4}$/.test(cleanName)) return `PANTONE ${cleanName} TCX`;
  const pantone = pantoneCodes[cleanName];
  return pantone ? `${cleanName} / ${pantone}` : cleanName;
};

export const getPantoneColorName = (value: string) => value.split('/')[0].trim();

export const getSmartFallbackColors = (
  analysis: Partial<AnalysisResult> | undefined,
  formatColor: (name: string) => string,
) => {
  const colorText = `${analysis?.color || ''} ${analysis?.material || ''} ${analysis?.style || ''}`.toLowerCase();

  if (colorText.includes('red') || colorText.includes('红')) {
    return ['奶白', '藏青', '杏色', '炭灰'].map(formatColor);
  }
  if (colorText.includes('black') || colorText.includes('黑')) {
    return ['古董白', '酒红', '橄榄绿', '香槟金'].map(formatColor);
  }
  if (colorText.includes('blue') || colorText.includes('蓝')) {
    return ['奶油白', '焦糖', '鼠尾草绿', '浅粉'].map(formatColor);
  }
  if (colorText.includes('knit') || colorText.includes('针织')) {
    return ['燕麦', '奶油白', '雾霾蓝', '酒红'].map(formatColor);
  }

  return ['奶白', '杏色', '藏青', '浅粉'].map(formatColor);
};

export const getColorHex = (
  colorName: string,
  options: {
    customColorSwatches: Array<{ name: string; color: string }>;
    recolorPalettes: Record<string, Array<{ name: string; color: string }>>;
  },
) => {
  const code = parsePantoneCode(colorName);
  if (code) {
    const hex = getPantoneHex(code);
    if (hex) return hex;
  }

  const cleanName = getPantoneColorName(colorName);
  const swatch = options.customColorSwatches.find((item) => item.name === cleanName);
  if (swatch) return swatch.color;

  for (const palette of Object.values(options.recolorPalettes)) {
    const match = palette.find((item) => item.name === cleanName);
    if (match) return match.color;
  }

  return '#e5e7eb';
};
