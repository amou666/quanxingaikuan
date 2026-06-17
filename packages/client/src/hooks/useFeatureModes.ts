import { useCallback, useState } from 'react';
import {
  aiAnalyzeVariants,
  unwrapApiData,
} from '../api/client';
import { useToast } from '../components/common/ToastProvider';
import { useAuth } from '../contexts/AuthContext';
import { cleanSuggestionText, suggestionLabel, normalizeCategory } from '../utils/text';
import type {
  AddElementIntent,
  AddElementManualType,
  AddElementMode,
  PatternPlacement,
  PatternSource,
  ReshapeAutoIntent,
} from '../features/generation/types';
import type { AnalysisResult, GenderGroup } from '../features/generation/types';

export type ReshapeMode = 'manual' | 'auto';

export interface FeatureModesSnapshot {
  genderGroup: GenderGroup;
  category: string;
  material: string;
  changeMaterialSelection: string[];
  requirements: string;
  selectedElements: string[];
  addElementMode: AddElementMode;
  addManualType: AddElementManualType;
  autoAddElementIntent: string;
  selectedAddElementQuick: string;
  autoAddElementSuggestions: AddElementIntent[];
  addElementSuggestionLoading: boolean;
  patternSource: PatternSource;
  patternPosition: string;
  patternDescription: string;
  selectedPatternLibrary: string;
  patternFusionMode: string;
  patternIntensity: string;
  addElementCostLevel: string;
  patternAttachMode: boolean;
  patternPlacement: PatternPlacement;
  silhouette: string;
  reshapeMode: ReshapeMode;
  autoReshapeIntent: string;
  selectedAutoQuick: string;
  autoReshapeSuggestions: ReshapeAutoIntent[];
  autoSuggestionLoading: boolean;
  fusionBlendA: number;
  seriesDirection: string;
  seriesVariation: string;
  seriesAdvancedEnabled: boolean;
  seriesChannel: string;
  seriesPriceBand: string;
  seriesAudience: string;
  seriesSeason: string;
  seriesCostLevel: string;
  seriesHookType: string;
  seriesAssortment: string;
}

const DEFAULTS: FeatureModesSnapshot = {
  genderGroup: '',
  category: '',
  material: '',
  changeMaterialSelection: [],
  requirements: '',
  selectedElements: [],
  addElementMode: 'auto',
  addManualType: 'element',
  autoAddElementIntent: '',
  selectedAddElementQuick: '',
  autoAddElementSuggestions: [],
  addElementSuggestionLoading: false,
  patternSource: 'ai',
  patternPosition: 'auto',
  patternDescription: '',
  selectedPatternLibrary: '',
  patternFusionMode: 'auto',
  patternIntensity: 'clear',
  addElementCostLevel: 'normal',
  patternAttachMode: false,
  patternPlacement: { x: 50, y: 45, scale: 26 },
  silhouette: '',
  reshapeMode: 'auto',
  autoReshapeIntent: '',
  selectedAutoQuick: '',
  autoReshapeSuggestions: [],
  autoSuggestionLoading: false,
  fusionBlendA: 50,
  seriesDirection: 'commercial',
  seriesVariation: 'normal',
  seriesAdvancedEnabled: false,
  seriesChannel: '',
  seriesPriceBand: '',
  seriesAudience: '',
  seriesSeason: '',
  seriesCostLevel: '',
  seriesHookType: '',
  seriesAssortment: '',
};

export type FeatureModesValue<K extends keyof FeatureModesSnapshot = keyof FeatureModesSnapshot> = FeatureModesSnapshot[K];
export type FeatureModesSetter<K extends keyof FeatureModesSnapshot> = (
  value: FeatureModesSnapshot[K] | ((prev: FeatureModesSnapshot[K]) => FeatureModesSnapshot[K])
) => void;

export interface UseFeatureModesOptions {
  /**
   * 调用 applyRecommendedColors 时需要触发的副作用（页面层会读 useRecolorState）。
   * 默认 no-op。force=true 时应覆盖用户已有色；force=false 时保留用户选择。
   */
  onApplyRecommendedColors?: (analysis: AnalysisResult, options?: { force?: boolean }) => void;
  /**
   * 初始值：用于从 sessionStorage 恢复（持久化快照）。
   * 会与 DEFAULTS 浅合并：initial 中存在的字段会覆盖默认值。
   */
  initial?: Partial<FeatureModesSnapshot>;
}

export interface UseFeatureModesReturn extends FeatureModesSnapshot {
  snapshot: FeatureModesSnapshot;
  // ---- 通用基线 ----
  setGenderGroup: FeatureModesSetter<'genderGroup'>;
  setCategory: FeatureModesSetter<'category'>;
  setMaterial: FeatureModesSetter<'material'>;
  setRequirements: FeatureModesSetter<'requirements'>;
  setChangeMaterialSelection: FeatureModesSetter<'changeMaterialSelection'>;
  setSelectedElements: FeatureModesSetter<'selectedElements'>;
  // ---- 加卖点 ----
  setAddElementMode: FeatureModesSetter<'addElementMode'>;
  setAddManualType: FeatureModesSetter<'addManualType'>;
  setAutoAddElementIntent: FeatureModesSetter<'autoAddElementIntent'>;
  setSelectedAddElementQuick: FeatureModesSetter<'selectedAddElementQuick'>;
  setAutoAddElementSuggestions: FeatureModesSetter<'autoAddElementSuggestions'>;
  setAddElementSuggestionLoading: FeatureModesSetter<'addElementSuggestionLoading'>;
  // ---- 图案吸附 ----
  setPatternSource: FeatureModesSetter<'patternSource'>;
  setPatternPosition: FeatureModesSetter<'patternPosition'>;
  setPatternDescription: FeatureModesSetter<'patternDescription'>;
  setSelectedPatternLibrary: FeatureModesSetter<'selectedPatternLibrary'>;
  setPatternFusionMode: FeatureModesSetter<'patternFusionMode'>;
  setPatternIntensity: FeatureModesSetter<'patternIntensity'>;
  setAddElementCostLevel: FeatureModesSetter<'addElementCostLevel'>;
  setPatternAttachMode: FeatureModesSetter<'patternAttachMode'>;
  setPatternPlacement: FeatureModesSetter<'patternPlacement'>;
  // ---- 改版型 ----
  setSilhouette: FeatureModesSetter<'silhouette'>;
  setReshapeMode: FeatureModesSetter<'reshapeMode'>;
  setAutoReshapeIntent: FeatureModesSetter<'autoReshapeIntent'>;
  setSelectedAutoQuick: FeatureModesSetter<'selectedAutoQuick'>;
  setAutoReshapeSuggestions: FeatureModesSetter<'autoReshapeSuggestions'>;
  setAutoSuggestionLoading: FeatureModesSetter<'autoSuggestionLoading'>;
  // ---- 融合 / 爆款 ----
  setFusionBlendA: FeatureModesSetter<'fusionBlendA'>;
  setSeriesDirection: FeatureModesSetter<'seriesDirection'>;
  setSeriesVariation: FeatureModesSetter<'seriesVariation'>;
  setSeriesAdvancedEnabled: FeatureModesSetter<'seriesAdvancedEnabled'>;
  setSeriesChannel: FeatureModesSetter<'seriesChannel'>;
  setSeriesPriceBand: FeatureModesSetter<'seriesPriceBand'>;
  setSeriesAudience: FeatureModesSetter<'seriesAudience'>;
  setSeriesSeason: FeatureModesSetter<'seriesSeason'>;
  setSeriesCostLevel: FeatureModesSetter<'seriesCostLevel'>;
  setSeriesHookType: FeatureModesSetter<'seriesHookType'>;
  setSeriesAssortment: FeatureModesSetter<'seriesAssortment'>;

  // ---- 异步操作 ----
  loadAutoReshapeSuggestions: (analysis: AnalysisResult) => Promise<void>;
  loadAutoAddElementSuggestions: (analysis: AnalysisResult) => Promise<void>;
  applyRecommendedColors: (analysis: AnalysisResult, options?: { force?: boolean }) => void;

  // ---- 重置 ----
  reset: () => void;
  resetAll: () => void;
}

/**
 * 6 大功能模式的状态机 hook。
 *
 * 收纳的参数：
 * - 通用基线（人群/品类/材质/需求/材质选择/元素）
 * - 加卖点（mode/manualType/intent/quick/建议/loading）
 * - 图案吸附（source/position/description/library/attachMode/placement）
 * - 改版型（silhouette/reshapeMode/intent/quick/建议/loading）
 * - 融合（blendA）
 * - 爆款（direction/variation）
 *
 * 设计要点：
 * - **单一数据源**：所有 30 个字段合并到一个 useState 对象，snapshot 与各 setter 写入完全同步
 * - setter 支持 callback 形式 `(prev) => next`，与 React.useState 兼容
 * - 异步 handler 内部用 setState((prev) => ...) 函数式更新，避免闭包陈旧
 * - reset / resetAll 一键清空所有字段到默认值
 */
export function useFeatureModes(
  options: UseFeatureModesOptions = {},
): UseFeatureModesReturn {
  const { onApplyRecommendedColors, initial } = options;
  const toast = useToast();
  const { refreshUser } = useAuth();

  // ---- 单一 useState 容纳所有 30 个字段 ----
  const [state, setState] = useState<FeatureModesSnapshot>(() => ({
    ...DEFAULTS,
    ...initial,
  }));

  // 通用 set 工具：支持直接值和 callback 两种形式
  const set = useCallback(
    <K extends keyof FeatureModesSnapshot>(
      key: K,
      value:
        | FeatureModesSnapshot[K]
        | ((prev: FeatureModesSnapshot[K]) => FeatureModesSnapshot[K]),
    ) => {
      setState((prev) => {
        const nextValue =
          typeof value === 'function'
            ? (value as (p: FeatureModesSnapshot[K]) => FeatureModesSnapshot[K])(prev[key])
            : value;
        return { ...prev, [key]: nextValue };
      });
    },
    [],
  );

  // ---- 异步操作 ----
  const loadAutoReshapeSuggestions = useCallback(
    async (analysis: AnalysisResult) => {
      set('autoReshapeSuggestions', []);
      set('autoSuggestionLoading', true);
      try {
        const res = await aiAnalyzeVariants({
          purpose: 'reshape',
          genderGroup: 'unisex',
          category: normalizeCategory(analysis.category),
          material: analysis.material || undefined,
          requirements: `基于这件服装生成给非专业老板点击的一键改款方向。识别信息：品类=${analysis.category}，廓形=${analysis.silhouette}，颜色=${analysis.color}，材质=${analysis.material}，风格=${analysis.style}，元素=${analysis.elements?.join('、') || '无'}。要求覆盖适合这件衣服的版型、局部材质、袖子、领口、下摆、口袋、门襟、腰线等真实可生产改法；不要给不适合该品类的方案。`,
        });
        refreshUser().catch(() => toast.warn('积分同步失败，请稍后刷新'));
        const data = unwrapApiData<{ variants?: string[] }>(res);
        const variants: string[] = data?.variants ?? [];
        const unique = Array.from(new Set(variants.map(cleanSuggestionText).filter(Boolean))).slice(0, 12);
        set('autoReshapeSuggestions', unique.map((item) => ({
          label: suggestionLabel(item),
          prompt: `按这个方向改：${item}。围绕这个方向生成4个不同但都可生产、可售卖的方案。`,
        })));
        set('autoSuggestionLoading', false);
      } catch (err: any) {
        toast.warn('获取推荐改法失败，请直接输入想法');
        set('autoReshapeSuggestions', []);
        set('autoSuggestionLoading', false);
      }
    },
    [refreshUser, set, toast],
  );

  const loadAutoAddElementSuggestions = useCallback(
    async (analysis: AnalysisResult) => {
      set('autoAddElementSuggestions', []);
      set('addElementSuggestionLoading', true);
      try {
        const res = await aiAnalyzeVariants({
          purpose: 'add_element',
          genderGroup: 'unisex',
          category: normalizeCategory(analysis.category),
          material: analysis.material || undefined,
          requirements: `基于这件服装生成给非专业老板点击的加卖点方向。识别信息：品类=${analysis.category}，廓形=${analysis.silhouette}，颜色=${analysis.color}，材质=${analysis.material}，风格=${analysis.style}，已有元素=${analysis.elements?.join('、') || '无'}。要求覆盖适合这件衣服的结构元素、局部装饰、图案印花、刺绣、贴布、五金、口袋、拉链、领口、袖口、下摆等真实可生产卖点；不要推荐不适合该品类或会破坏原款材质的方案。`,
        });
        refreshUser().catch(() => toast.warn('积分同步失败，请稍后刷新'));
        const data = unwrapApiData<{ variants?: string[] }>(res);
        const variants: string[] = data?.variants ?? [];
        const unique = Array.from(new Set(variants.map(cleanSuggestionText).filter(Boolean))).slice(0, 12);
        set('autoAddElementSuggestions', unique.map((item) => ({
          label: suggestionLabel(item),
          prompt: `按这个卖点方向改：${item}。围绕这个方向生成4个不同但都可生产、可售卖的加卖点方案。`,
        })));
        set('addElementSuggestionLoading', false);
      } catch (err: any) {
        toast.warn('获取推荐加卖点失败，请直接输入想法');
        set('autoAddElementSuggestions', []);
        set('addElementSuggestionLoading', false);
      }
    },
    [refreshUser, set, toast],
  );

  // ---- 颜色应用（透传到页面层） ----
  // 行为完全由 onApplyRecommendedColors 决定（hook 不做任何事，只做参数转发）。
  // 约定：
  // - force=true 时 callback 应覆盖用户已有色（用于"应用 AI 推荐"按钮）
  // - force=false（默认）时 callback 应保留用户当前选择（用于 AI 分析就绪时静默应用）
  // 调用方在 GenerationPage 内已实现此约定（见 onApplyRecommendedColors 闭包）。
  const applyRecommendedColors = useCallback(
    (analysis: AnalysisResult, options?: { force?: boolean }) => {
      onApplyRecommendedColors?.(analysis, { force: options?.force });
    },
    [onApplyRecommendedColors],
  );

  // ---- 重置 ----
  const reset = useCallback(() => {
    setState({ ...DEFAULTS, ...initial });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial]);

  const resetAll = useCallback(() => {
    setState({ ...DEFAULTS });
  }, []);

  return {
    snapshot: state,
    // 展开 state 所有字段（页面 destructure 友好）
    ...state,
    setGenderGroup: (v) => set('genderGroup', v),
    setCategory: (v) => set('category', v),
    setMaterial: (v) => set('material', v),
    setRequirements: (v) => set('requirements', v),
    setChangeMaterialSelection: (v) => set('changeMaterialSelection', v),
    setSelectedElements: (v) => set('selectedElements', v),
    setAddElementMode: (v) => set('addElementMode', v),
    setAddManualType: (v) => set('addManualType', v),
    setAutoAddElementIntent: (v) => set('autoAddElementIntent', v),
    setSelectedAddElementQuick: (v) => set('selectedAddElementQuick', v),
    setAutoAddElementSuggestions: (v) => set('autoAddElementSuggestions', v),
    setAddElementSuggestionLoading: (v) => set('addElementSuggestionLoading', v),
    setPatternSource: (v) => set('patternSource', v),
    setPatternPosition: (v) => set('patternPosition', v),
    setPatternDescription: (v) => set('patternDescription', v),
    setSelectedPatternLibrary: (v) => set('selectedPatternLibrary', v),
    setPatternFusionMode: (v) => set('patternFusionMode', v),
    setPatternIntensity: (v) => set('patternIntensity', v),
    setAddElementCostLevel: (v) => set('addElementCostLevel', v),
    setPatternAttachMode: (v) => set('patternAttachMode', v),
    setPatternPlacement: (v) => set('patternPlacement', v),
    setSilhouette: (v) => set('silhouette', v),
    setReshapeMode: (v) => set('reshapeMode', v),
    setAutoReshapeIntent: (v) => set('autoReshapeIntent', v),
    setSelectedAutoQuick: (v) => set('selectedAutoQuick', v),
    setAutoReshapeSuggestions: (v) => set('autoReshapeSuggestions', v),
    setAutoSuggestionLoading: (v) => set('autoSuggestionLoading', v),
    setFusionBlendA: (v) => set('fusionBlendA', v),
    setSeriesDirection: (v) => set('seriesDirection', v),
    setSeriesVariation: (v) => set('seriesVariation', v),
    setSeriesAdvancedEnabled: (v) => set('seriesAdvancedEnabled', v),
    setSeriesChannel: (v) => set('seriesChannel', v),
    setSeriesPriceBand: (v) => set('seriesPriceBand', v),
    setSeriesAudience: (v) => set('seriesAudience', v),
    setSeriesSeason: (v) => set('seriesSeason', v),
    setSeriesCostLevel: (v) => set('seriesCostLevel', v),
    setSeriesHookType: (v) => set('seriesHookType', v),
    setSeriesAssortment: (v) => set('seriesAssortment', v),
    loadAutoReshapeSuggestions,
    loadAutoAddElementSuggestions,
    applyRecommendedColors,
    reset,
    resetAll,
  };
}
