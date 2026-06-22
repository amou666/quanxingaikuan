import type { Dispatch, RefObject, SetStateAction } from 'react';
import { Check, ChevronDown, Palette, Save, Search, Sparkles, Trash2, X } from 'lucide-react';
import { HUE_FAMILY_NAMES, PANTONE_CATALOG } from '@fashionai/shared';
import {
  CUSTOM_COLOR_SWATCHES,
  MAX_CUSTOM_COLORS,
  RECOLOR_FAMILIES,
  RECOLOR_PALETTES,
} from '../../features/generation/recolorConfig';
import { getPantoneColorName } from '../../features/generation/recolorUtils';

type ColorPickerTab = 'quick' | 'catalog';
type PantoneColor = { code: string; hex: string };
type RecolorPreset = {
  id: string;
  name: string;
  colors: string[];
  createdAt: string;
};

interface RecolorControlsProps {
  targetColors: string[];
  recommendedColors?: string[];
  onApplyRecommendedColors?: () => void;
  selectedColorFamily: string;
  onSelectedColorFamilyChange: (value: string) => void;
  onCustomTargetColorChange: (value: string) => void;
  familiesExpanded: boolean;
  onFamiliesExpandedChange: (value: boolean) => void;
  formatPantoneColor: (name: string) => string;
  getColorHex: (name: string) => string;
  showCustomColorPicker: boolean;
  onShowCustomColorPickerChange: Dispatch<SetStateAction<boolean>>;
  customColors: string[];
  colorPickerTab: ColorPickerTab;
  onColorPickerTabChange: (value: ColorPickerTab) => void;
  customColorSet: Set<string>;
  toggleCustomColor: (colorName: string, alternate?: string) => void;
  getSwatchAlternate: (name: string) => string | undefined;
  catalogSearch: string;
  onCatalogSearchChange: (value: string) => void;
  hueTabsRef: RefObject<HTMLDivElement | null>;
  isDragging: boolean;
  onIsDraggingChange: (value: boolean) => void;
  dragStartX: number;
  onDragStartXChange: (value: number) => void;
  scrollLeft: number;
  onScrollLeftChange: (value: number) => void;
  catalogHueFamily: string;
  onCatalogHueFamilyChange: (value: string) => void;
  catalogColors: PantoneColor[];
  isPantoneSelected: (code: string) => boolean;
  codeToNameMap: Record<string, string>;
  getPantoneAlternate: (code: string) => string | undefined;
  presetName: string;
  onPresetNameChange: (value: string) => void;
  handleSaveRecolorPreset: () => void;
  recolorPresets: RecolorPreset[];
  presetsExpanded: boolean;
  onPresetsExpandedChange: (value: boolean) => void;
  applyRecolorPreset: (preset: RecolorPreset) => void;
  deleteRecolorPreset: (presetId: string) => void;
}

export default function RecolorControls({
  targetColors,
  recommendedColors = [],
  onApplyRecommendedColors,
  selectedColorFamily,
  onSelectedColorFamilyChange,
  onCustomTargetColorChange,
  familiesExpanded,
  onFamiliesExpandedChange,
  formatPantoneColor,
  getColorHex,
  showCustomColorPicker,
  onShowCustomColorPickerChange,
  customColors,
  colorPickerTab,
  onColorPickerTabChange,
  customColorSet,
  toggleCustomColor,
  getSwatchAlternate,
  catalogSearch,
  onCatalogSearchChange,
  hueTabsRef,
  isDragging,
  onIsDraggingChange,
  dragStartX,
  onDragStartXChange,
  scrollLeft,
  onScrollLeftChange,
  catalogHueFamily,
  onCatalogHueFamilyChange,
  catalogColors,
  isPantoneSelected,
  codeToNameMap,
  getPantoneAlternate,
  presetName,
  onPresetNameChange,
  handleSaveRecolorPreset,
  recolorPresets,
  presetsExpanded,
  onPresetsExpandedChange,
  applyRecolorPreset,
  deleteRecolorPreset,
}: RecolorControlsProps) {
  const canApplyRecommendedColors = recommendedColors.length > 0 && Boolean(onApplyRecommendedColors);

  return (
    <div className="card p-5">
      <div className="mb-3 space-y-2">
        <div>
          <h3 className="font-semibold text-gray-900">目标颜色</h3>
          <p className="text-xs text-gray-500 mt-0.5">只改变衣服颜色，其他设计保持不变。</p>
        </div>
        {targetColors.length > 0 && (
          <div className="flex items-center gap-2 rounded-lg bg-brand-50 px-2.5 py-2">
            <span className="text-xs text-brand-600 shrink-0">当前</span>
            <div className="flex flex-1 items-center gap-1.5 min-w-0 overflow-hidden" title={targetColors.join('、')}>
              {targetColors.map((color) => (
                <span
                  key={color}
                  className="h-5 w-5 shrink-0 rounded-full border border-white shadow-sm"
                  style={{ backgroundColor: getColorHex(color) }}
                />
              ))}
            </div>
            {canApplyRecommendedColors && (
              <button
                type="button"
                onClick={onApplyRecommendedColors}
                className="ml-auto inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-xs font-medium text-brand-600 shadow-sm transition-colors hover:bg-brand-100"
                title={`应用推荐色：${recommendedColors.join('、')}`}
              >
                <Sparkles size={13} />
                推荐色
              </button>
            )}
          </div>
        )}
      </div>

      <div className="mt-3 rounded-lg bg-gray-50 border border-gray-200">
        <button
          type="button"
          onClick={() => onFamiliesExpandedChange(!familiesExpanded)}
          className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-gray-100/50 transition-colors rounded-t-lg"
        >
          <span className="text-xs font-medium text-gray-700">快速色系</span>
          <ChevronDown size={14} className={`text-gray-400 transition-transform ${familiesExpanded ? 'rotate-0' : '-rotate-90'}`} />
        </button>

        {familiesExpanded && (
          <div className="px-3 pb-3 animate-expand-down">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {RECOLOR_FAMILIES.map((family) => {
                const palette = RECOLOR_PALETTES[family] || [];
                return (
                  <button
                    key={family}
                    onClick={() => {
                      onSelectedColorFamilyChange(selectedColorFamily === family ? '' : family);
                      onCustomTargetColorChange('');
                    }}
                    className={`px-3 py-2 rounded-lg text-sm transition-colors border text-left ${
                      selectedColorFamily === family
                        ? 'bg-brand-600 text-white border-brand-600'
                        : 'bg-white text-gray-700 hover:bg-gray-50 border-gray-200'
                    }`}
                  >
                    <span className="flex items-center justify-between gap-2">
                      <span>{family}</span>
                      <span className="flex -space-x-1">
                        {palette.map((item) => (
                          <span
                            key={item.name}
                            className="w-4 h-4 rounded-full border border-white shadow-sm"
                            style={{ backgroundColor: item.color }}
                            title={formatPantoneColor(item.name)}
                          />
                        ))}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      <div className="mt-3 relative">
        <button
          type="button"
          onClick={() => onShowCustomColorPickerChange((prev) => !prev)}
          className="input pr-12 min-h-[42px] flex items-center text-left"
          title={customColors.length > 0 ? customColors.join('、') : '点击右侧色卡选择颜色'}
        >
          {customColors.length > 0 ? (
            <span className="flex items-center gap-2">
              {customColors.map((color) => (
                <span
                  key={color}
                  className="w-6 h-6 rounded-full border border-white shadow-sm"
                  style={{ backgroundColor: getColorHex(color) }}
                />
              ))}
            </span>
          ) : (
            <span className="text-gray-400">点击右侧色卡选择颜色，最多 4 个</span>
          )}
        </button>
        <button
          type="button"
          onClick={() => onShowCustomColorPickerChange((prev) => !prev)}
          className={`absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-md transition-colors ${
            showCustomColorPicker ? 'bg-brand-50 text-brand-600' : 'text-gray-400 hover:bg-gray-100 hover:text-gray-700'
          }`}
          title="打开色卡选择"
        >
          <Palette size={18} />
        </button>
      </div>

      {showCustomColorPicker && (
        <div className="mt-2 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-medium text-gray-700">色卡选择（最多选 4 个）</span>
            <span className={`text-xs ${customColors.length >= MAX_CUSTOM_COLORS ? 'text-brand-600 font-medium' : 'text-gray-400'}`}>
              {customColors.length}/{MAX_CUSTOM_COLORS}
            </span>
          </div>

          <div className="flex gap-1 mb-3 border-b border-gray-100 pb-2">
            <button
              type="button"
              onClick={() => onColorPickerTabChange('quick')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                colorPickerTab === 'quick' ? 'bg-brand-600 text-white' : 'text-gray-500 hover:bg-gray-100'
              }`}
            >
              快捷色卡
            </button>
            <button
              type="button"
              onClick={() => onColorPickerTabChange('catalog')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                colorPickerTab === 'catalog' ? 'bg-brand-600 text-white' : 'text-gray-500 hover:bg-gray-100'
              }`}
            >
              PANTONE 色库
            </button>
          </div>

          {colorPickerTab === 'quick' && (
            <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-7 lg:grid-cols-8 gap-2 max-h-[50vh] overflow-y-auto">
              {CUSTOM_COLOR_SWATCHES.map((swatch) => {
                const selected = customColorSet.has(swatch.name);
                const disabled = !selected && customColors.length >= MAX_CUSTOM_COLORS;
                return (
                  <button
                    key={swatch.name}
                    type="button"
                    onClick={() => toggleCustomColor(swatch.name, getSwatchAlternate(swatch.name))}
                    disabled={disabled}
                    className={`group flex flex-col items-center gap-1.5 rounded-lg p-1.5 transition-all ${
                      selected
                        ? 'bg-brand-50 ring-1 ring-brand-200'
                        : disabled
                          ? 'opacity-40 cursor-not-allowed grayscale'
                          : 'hover:bg-gray-50 hover:scale-105'
                    }`}
                    title={disabled ? '最多选择 4 个颜色' : swatch.name}
                  >
                    <span
                      className={`relative w-9 h-9 rounded-full border-2 transition-all ${
                        selected
                          ? 'border-brand-500 ring-2 ring-brand-200 scale-110'
                          : disabled
                            ? 'border-gray-200 opacity-50'
                            : 'border-gray-300 group-hover:border-gray-400'
                      }`}
                      style={{ backgroundColor: swatch.color }}
                    >
                      {selected && (
                        <span className="absolute inset-0 flex items-center justify-center">
                          <Check size={18} className="text-white drop-shadow-md" />
                        </span>
                      )}
                    </span>
                    <span className="text-[11px] leading-tight text-center font-medium">{swatch.name}</span>
                  </button>
                );
              })}
            </div>
          )}

          {colorPickerTab === 'catalog' && (
            <div>
              <div className="relative mb-2">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
                <input
                  type="text"
                  className="input h-8 pl-8 pr-8 text-xs"
                  placeholder="搜索 PANTONE 编号（如 16-1439）"
                  value={catalogSearch}
                  onChange={(event) => onCatalogSearchChange(event.target.value)}
                />
                {catalogSearch && (
                  <button
                    type="button"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-600"
                    onClick={() => onCatalogSearchChange('')}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              {catalogSearch.length < 2 && (
                <div
                  ref={hueTabsRef}
                  className="flex gap-1 overflow-x-auto pb-1.5 mb-2 scrollbar-hide cursor-grab active:cursor-grabbing select-none"
                  onPointerDown={(event) => {
                    if (!hueTabsRef.current) return;
                    hueTabsRef.current.setPointerCapture(event.pointerId);
                    onIsDraggingChange(true);
                    onDragStartXChange(event.clientX);
                    onScrollLeftChange(hueTabsRef.current.scrollLeft);
                  }}
                  onPointerUp={(event) => {
                    if (hueTabsRef.current) {
                      hueTabsRef.current.releasePointerCapture(event.pointerId);
                    }
                    onIsDraggingChange(false);
                  }}
                  onPointerLeave={() => onIsDraggingChange(false)}
                  onPointerMove={(event) => {
                    if (!isDragging || !hueTabsRef.current) return;
                    event.preventDefault();
                    const walk = event.clientX - dragStartX;
                    hueTabsRef.current.scrollLeft = scrollLeft - walk;
                  }}
                >
                  {HUE_FAMILY_NAMES.map((name) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => onCatalogHueFamilyChange(name)}
                      className={`shrink-0 px-2 py-1 rounded text-[11px] font-medium transition-colors ${
                        catalogHueFamily === name
                          ? 'bg-brand-600 text-white'
                          : 'text-gray-500 hover:bg-gray-100'
                      }`}
                    >
                      {name}
                      <span className={`ml-0.5 ${catalogHueFamily === name ? 'text-white/70' : 'text-gray-400'}`}>
                        ({PANTONE_CATALOG[name]?.length || 0})
                      </span>
                    </button>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-1.5 max-h-[50vh] overflow-y-auto">
                {catalogColors.map((color) => {
                  const pantoneId = `PANTONE ${color.code} TCX`;
                  const selected = isPantoneSelected(color.code);
                  const name = codeToNameMap[color.code];
                  const disabled = !selected && customColors.length >= MAX_CUSTOM_COLORS;
                  return (
                    <button
                      key={color.code}
                      type="button"
                      onClick={() => toggleCustomColor(pantoneId, getPantoneAlternate(color.code))}
                      disabled={disabled}
                      className={`group flex flex-col items-center gap-0.5 rounded p-1 transition-all ${
                        selected
                          ? 'bg-brand-50 ring-1 ring-brand-200'
                          : disabled
                            ? 'opacity-40 cursor-not-allowed grayscale'
                            : 'hover:bg-gray-50'
                      }`}
                      title={`${pantoneId}${name ? ` (${name})` : ''}`}
                    >
                      <span
                        className={`relative w-8 h-8 rounded border transition-all ${
                          selected
                            ? 'border-brand-500 ring-1 ring-brand-200 scale-110'
                            : disabled
                              ? 'border-gray-200'
                              : 'border-gray-300 group-hover:border-gray-400'
                        }`}
                        style={{ backgroundColor: color.hex }}
                      >
                        {selected && (
                          <span className="absolute inset-0 flex items-center justify-center">
                            <Check size={14} className="text-white drop-shadow-md" />
                          </span>
                        )}
                      </span>
                      <span className="text-[9px] leading-tight text-center text-gray-500 truncate w-full">
                        {name || color.code}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {customColors.length > 0 && (
            <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] text-gray-400 mr-1">已选:</span>
              {customColors.map((color) => {
                const colorName = getPantoneColorName(color);
                return (
                  <span key={color} className="flex items-center gap-1 bg-gray-50 rounded-full px-1.5 py-0.5">
                    <span
                      className="w-4 h-4 rounded-full border border-gray-200"
                      style={{ backgroundColor: getColorHex(color) }}
                    />
                    <span className="text-[11px] text-gray-600 max-w-[80px] truncate">{colorName}</span>
                    <button
                      type="button"
                      className="text-gray-300 hover:text-red-500 transition-colors"
                      onClick={() => toggleCustomColor(color)}
                    >
                      <X size={12} />
                    </button>
                  </span>
                );
              })}
            </div>
          )}
        </div>
      )}

      {targetColors.length > 0 && (
        <div className="mt-3 flex flex-col sm:flex-row sm:items-center gap-2">
          <input
            className="input h-9 text-sm flex-1"
            value={presetName}
            onChange={(event) => onPresetNameChange(event.target.value)}
            placeholder="给这组颜色命名，如：春款主推色"
            maxLength={20}
          />
          <button
            type="button"
            onClick={handleSaveRecolorPreset}
            className="flex items-center justify-center gap-1.5 text-xs px-2.5 py-2 rounded-lg bg-brand-50 text-brand-600 hover:bg-brand-100 transition-colors"
          >
            <Save size={13} /> 保存为账户预设
          </button>
        </div>
      )}

      {recolorPresets.length > 0 && (
        <div className="mt-3 rounded-lg bg-gray-50 border border-gray-200">
          <button
            type="button"
            onClick={() => onPresetsExpandedChange(!presetsExpanded)}
            className="w-full flex items-center justify-between px-3 py-2.5 text-left hover:bg-gray-100/50 transition-colors rounded-t-lg"
          >
            <span className="text-xs font-medium text-gray-700">我的预设</span>
            <ChevronDown size={14} className={`text-gray-400 transition-transform ${presetsExpanded ? 'rotate-0' : '-rotate-90'}`} />
          </button>

          {presetsExpanded && (
            <div className="px-3 pb-3 animate-expand-down">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {recolorPresets.map((preset) => (
                  <div key={preset.id} className="flex items-center gap-1.5 rounded-lg bg-white border border-gray-200 px-2 py-1.5">
                    <button
                      type="button"
                      onClick={() => applyRecolorPreset(preset)}
                      className="flex-1 min-w-0 text-left"
                      title={preset.colors.join('、')}
                    >
                      <div className="text-xs font-medium text-gray-700 truncate mb-1">{preset.name}</div>
                      <div className="flex items-center gap-1.5">
                        {preset.colors.map((color) => (
                          <span
                            key={color}
                            className="w-5 h-5 rounded-full border border-white shadow-sm"
                            style={{ backgroundColor: getColorHex(color) }}
                          />
                        ))}
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRecolorPreset(preset.id)}
                      className="p-1 text-gray-300 hover:text-red-500 transition-colors"
                      title="删除预设"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      <div className="mt-2 text-xs text-gray-500">
        {customColors.length > 0
          ? `将生成 ${customColors.length} 个自定义颜色版本：${customColors.join('、')}`
          : selectedColorFamily
            ? `将生成 ${targetColors.length} 个${selectedColorFamily}版本：${targetColors.join('、')}`
            : '每个色系默认一次生成 4 个颜色版本。'}
      </div>
      <div className="mt-3 rounded-lg bg-gray-50 border border-gray-200 p-3 text-xs text-gray-600">
        <div className="font-medium text-gray-700 mb-1">本次会锁定</div>
        <div className="flex flex-wrap gap-1.5">
          <span className="badge bg-white text-gray-600">版型不变</span>
          <span className="badge bg-white text-gray-600">材质纹理不变</span>
          <span className="badge bg-white text-gray-600">图案位置不变</span>
          <span className="badge bg-white text-gray-600">纽扣领口袖口不变</span>
        </div>
      </div>
    </div>
  );
}
