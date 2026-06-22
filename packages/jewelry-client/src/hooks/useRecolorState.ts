import { useState, useEffect, useMemo, useCallback } from 'react';
import { parsePantoneCode, getPantoneHex, PANTONE_CATALOG, HUE_FAMILY_NAMES, searchPantoneColors } from '@fashionai/shared';

/** 单次最多支持的自定义颜色数 */
const MAX_CUSTOM_COLORS = 6;

/** 把 "12-3456" → "PANTONE 12-3456 TCX"；已带 PANTONE 前缀的保持不变 */
const formatPantoneColor = (name: string) => {
  const cleanName = name.trim();
  if (!cleanName) return cleanName;
  if (/^PANTONE\s/i.test(cleanName)) return cleanName;
  if (cleanName.includes('/ PANTONE ')) return cleanName;
  if (/^\d{2}-\d{4}$/.test(cleanName)) return `PANTONE ${cleanName} TCX`;
  return cleanName;
};

/** 从 PANTONE 颜色串中取中文名（按 "/" 切分） */
const getPantoneColorName = (value: string) => value.split('/')[0].trim();

/** 把用户输入的颜色文本解析为数组，支持 "、" "," ";" "，" "\n" 分隔 */
const parseCustomColors = (value: string) =>
  value
    .split(/[、,，;；\n]+/)
    .map((color) => color.trim())
    .filter(Boolean)
    .map(formatPantoneColor)
    .slice(0, MAX_CUSTOM_COLORS);

/** 兜底查找色卡 hex：扫所有 palette 直到命中；找不到返回灰色 */
const getFallbackColorHex = (colorName: string): string => {
  // 实际查找由 hook 内的 getColorHex 完成；此处仅做最末兜底
  return '#e5e7eb';
};

interface RecolorPreset {
  id: string;
  name: string;
  colors: string[];
  createdAt: string;
}

type RecolorPaletteItem = { name: string; color: string };

interface UseRecolorStateOptions {
  recolorPalettes?: Record<string, RecolorPaletteItem[]>;
  pantoneCodes?: Record<string, string>;
  customColorSwatches?: RecolorPaletteItem[];
}

const getPresetStorageKey = (userId?: number | string | null) =>
  `jewelry_recolor_presets_${userId || localStorage.getItem('fashionai_jewelry_user_id') || 'guest'}`;

export function useRecolorState(userId?: number | string | null, options: UseRecolorStateOptions = {}) {
  const recolorPalettes = options.recolorPalettes || {};
  const pantoneCodes = options.pantoneCodes || {};
  const customColorSwatches = options.customColorSwatches || [];
  const [selectedColorFamily, setSelectedColorFamily] = useState('');
  const [customTargetColor, setCustomTargetColor] = useState('');
  const [showCustomColorPicker, setShowCustomColorPicker] = useState(false);
  const [colorPickerTab, setColorPickerTab] = useState<'quick' | 'catalog'>('quick');
  const [catalogHueFamily, setCatalogHueFamily] = useState(HUE_FAMILY_NAMES[0]);
  const [catalogSearch, setCatalogSearch] = useState('');
  const [recolorPresets, setRecolorPresets] = useState<RecolorPreset[]>([]);
  const [presetName, setPresetName] = useState('');
  const [familiesExpanded, setFamiliesExpanded] = useState(true);
  const [presetsExpanded, setPresetsExpanded] = useState(true);

  const formatColor = useCallback((name: string) => {
    const cleanName = name.trim();
    if (!cleanName) return cleanName;
    if (/^PANTONE\s/i.test(cleanName)) return cleanName;
    if (cleanName.includes('/ PANTONE ')) return cleanName;
    if (/^\d{2}-\d{4}$/.test(cleanName)) return `PANTONE ${cleanName} TCX`;
    const pantone = pantoneCodes[cleanName];
    return pantone ? `${cleanName} / ${pantone}` : formatPantoneColor(cleanName);
  }, [pantoneCodes]);

  // Derived state
  const customColors = useMemo(() => parseCustomColors(customTargetColor), [customTargetColor]);
  const selectedPalette = useMemo(
    () => (selectedColorFamily ? recolorPalettes[selectedColorFamily] || [] : []),
    [selectedColorFamily, recolorPalettes],
  );
  const targetColors = useMemo(
    () => customColors.length > 0
      ? customColors
      : selectedPalette.map((item) => formatColor(item.name)),
    [customColors, selectedPalette, formatColor],
  );
  const targetColorSummary = customColors.length > 0 ? customColors.join('、') : selectedColorFamily;
  const customColorSet: Set<string> = useMemo(
    () => new Set<string>(customColors.map((c) => getPantoneColorName(c)).filter((v): v is string => Boolean(v))),
    [customColors],
  );

  // PANTONE code ↔ Chinese name reverse maps
  const codeToNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const [name, pantoneStr] of Object.entries(pantoneCodes)) {
      const code = parsePantoneCode(pantoneStr);
      if (code && !map[code]) map[code] = name;
    }
    return map;
  }, [pantoneCodes]);

  const selectedPantoneCodes = useMemo(() => {
    const codes = new Set<string>();
    for (const color of customColors) {
      const code = parsePantoneCode(color);
      if (code) codes.add(code);
    }
    return codes;
  }, [customColors]);

  const catalogColors = useMemo(() => {
    if (catalogSearch.length >= 2) return searchPantoneColors(catalogSearch);
    return PANTONE_CATALOG[catalogHueFamily] || [];
  }, [catalogSearch, catalogHueFamily]);

  const isPantoneSelected = useCallback(
    (code: string) => {
      if (selectedPantoneCodes.has(code)) return true;
      const name = codeToNameMap[code];
      return name ? customColorSet.has(name) : false;
    },
    [selectedPantoneCodes, codeToNameMap, customColorSet],
  );

  const getSwatchAlternate = useCallback((swatchName: string) => {
    const pantoneStr = pantoneCodes[swatchName];
    if (pantoneStr) {
      const code = parsePantoneCode(pantoneStr);
      if (code) return `PANTONE ${code} TCX`;
    }
    return undefined;
  }, [pantoneCodes]);

  const getPantoneAlternate = useCallback((code: string) => {
    const name = codeToNameMap[code];
    return name || undefined;
  }, [codeToNameMap]);

  const getColorHex = useCallback((colorName: string) => {
    const code = parsePantoneCode(colorName);
    if (code) {
      const hex = getPantoneHex(code);
      if (hex) return hex;
    }

    const cleanName = getPantoneColorName(colorName);
    const swatch = customColorSwatches.find((item) => item.name === cleanName);
    if (swatch) return swatch.color;

    for (const palette of Object.values(recolorPalettes)) {
      const match = palette.find((item) => item.name === cleanName);
      if (match) return match.color;
    }

    return getFallbackColorHex(colorName);
  }, [customColorSwatches, recolorPalettes]);

  const toggleCustomColor = useCallback(
    (colorName: string, alternate?: string) => {
      const currentColors = parseCustomColors(customTargetColor);
      const currentColorNames = currentColors.map(getPantoneColorName);
      const isSelected = currentColorNames.includes(colorName) || (alternate ? currentColorNames.includes(alternate) : false);
      const removeTarget = currentColorNames.includes(colorName) ? colorName : alternate && currentColorNames.includes(alternate) ? alternate : colorName;

      const nextColorNames = isSelected
        ? currentColorNames.filter((c) => c !== removeTarget)
        : currentColors.length >= MAX_CUSTOM_COLORS
          ? currentColorNames
          : [...currentColorNames, colorName];

      setCustomTargetColor(nextColorNames.map(formatColor).join('\u3001'));
      if (nextColorNames.length > 0) setSelectedColorFamily('');
    },
    [customTargetColor, formatColor],
  );

  // Presets
  useEffect(() => {
    try {
      const saved = localStorage.getItem(getPresetStorageKey(userId));
      setRecolorPresets(saved ? JSON.parse(saved) : []);
    } catch {
      setRecolorPresets([]);
    }
  }, [userId]);

  const persistRecolorPresets = (nextPresets: RecolorPreset[]) => {
    setRecolorPresets(nextPresets);
    localStorage.setItem(getPresetStorageKey(userId), JSON.stringify(nextPresets));
  };

  const handleSaveRecolorPreset = () => {
    if (targetColors.length === 0) return;
    const normalizedColors = targetColors.map(formatColor).slice(0, MAX_CUSTOM_COLORS);
    const exists = recolorPresets.some((p) => p.colors.join('|') === normalizedColors.join('|'));
    if (exists) return;
    const nextPreset: RecolorPreset = {
      id: `${Date.now()}`,
      name: presetName.trim() || `预设 ${recolorPresets.length + 1}`,
      colors: normalizedColors,
      createdAt: new Date().toISOString(),
    };
    persistRecolorPresets([nextPreset, ...recolorPresets].slice(0, 12));
    setPresetName('');
  };

  const applyRecolorPreset = (preset: RecolorPreset) => {
    setSelectedColorFamily('');
    setCustomTargetColor(preset.colors.join('、'));
    setShowCustomColorPicker(false);
  };

  const deleteRecolorPreset = (presetId: string) => {
    persistRecolorPresets(recolorPresets.filter((p) => p.id !== presetId));
  };

  const reset = () => {
    setSelectedColorFamily('');
    setCustomTargetColor('');
    setShowCustomColorPicker(false);
    setColorPickerTab('quick');
    setCatalogHueFamily(HUE_FAMILY_NAMES[0]);
    setCatalogSearch('');
    setPresetName('');
    setFamiliesExpanded(true);
    setPresetsExpanded(true);
  };

  return {
    // State
    selectedColorFamily, setSelectedColorFamily,
    customTargetColor, setCustomTargetColor,
    showCustomColorPicker, setShowCustomColorPicker,
    colorPickerTab, setColorPickerTab,
    catalogHueFamily, setCatalogHueFamily,
    catalogSearch, setCatalogSearch,
    recolorPresets, presetName, setPresetName,
    familiesExpanded, setFamiliesExpanded,
    presetsExpanded, setPresetsExpanded,
    // Derived
    customColors, targetColors, targetColorSummary, customColorSet,
    catalogColors, codeToNameMap,
    // Actions
    isPantoneSelected, toggleCustomColor, getSwatchAlternate, getPantoneAlternate,
    handleSaveRecolorPreset, applyRecolorPreset, deleteRecolorPreset,
    getColorHex,
    reset,
  };
}
