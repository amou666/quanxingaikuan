import { useState, useRef, useCallback, useEffect } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useActiveStyle } from '../contexts/ActiveStyleContext';
import { useGenerationHistory } from '../contexts/GenerationHistoryContext';
import type { GenerationRecord } from '../contexts/GenerationHistoryContext';
import { useGenerationReferenceImage } from '../hooks/useGenerationReferenceImage';
import { useDragScroll } from '../hooks/useDragScroll';
import { useGenerationAiAnalysis } from '../hooks/useGenerationAiAnalysis';
import { useFeatureModes } from '../hooks/useFeatureModes';
// 注：款式选择由 AppLayout 路由级款式选择器提供，本页不再独立挂载
import ImagePreviewPortal from '../components/common/ImagePreviewPortal';
import BackButton from '../components/common/BackButton';
import { useToast } from '../components/common/ToastProvider';
import MaterialSelector from '../components/generation/MaterialSelector';
import CategorySelector from '../components/generation/CategorySelector';
import GenderSelector from '../components/generation/GenderSelector';
import ResultPanel from '../components/generation/ResultPanel';
import FusionControls from '../components/generation/FusionControls';
import SeriesControls from '../components/generation/SeriesControls';
import type { SeriesOption } from '../components/generation/SeriesControls';
import RecolorControls from '../components/generation/RecolorControls';
import AiVariantPicker from '../components/generation/AiVariantPicker';
import AnalysisSummary from '../components/generation/AnalysisSummary';
import { usePolling } from '../hooks/usePolling';
import { useRecolorState } from '../hooks/useRecolorState';
import { getFriendlyError } from '../utils/appErrors';
import { RECOLOR_RETAIN_TEXT, formatTargetColors, getRecolorTargetColors, getTaskGenerationOptions, parseAnalysisResult } from '../utils/generationRecord';
import { cleanSuggestionText, normalizeCategory } from '../utils/text';
import type {
  GenderGroup,
  GenerationWorkspaceCache,
  PatternSource,
  ReshapeAutoIntent,
} from '../features/generation/types';
import { buildGenerationOptions } from '../features/generation/buildGenerationOptions';
import {
  bossPlanItems,
} from '../features/generation/salesKit';
import {
  formatPantoneColor as formatPantoneColorBase,
  getColorHex as getColorHexBase,
  getSmartFallbackColors as getSmartFallbackColorsBase,
  isRecolorFeature,
} from '../features/generation/recolorUtils';
import {
  CUSTOM_COLOR_SWATCHES,
  MAX_CUSTOM_COLORS,
  PANTONE_CODES,
  RECOLOR_PALETTES,
} from '../features/generation/recolorConfig';
import {
  ADD_ELEMENT_AUTO_FALLBACKS,
  PATTERN_LIBRARY,
  PATTERN_POSITIONS,
  RESHAPE_AUTO_FALLBACKS,
  SERIES_ASSORTMENTS,
  SERIES_AUDIENCES,
  SERIES_CHANNELS,
  SERIES_COST_LEVELS,
  SERIES_DIRECTIONS,
  SERIES_HOOK_TYPES,
  SERIES_PRICE_BANDS,
  SERIES_SEASONS,
  SERIES_VARIATION_LEVELS,
  getFusionVariantRatios,
} from '../features/generation/generationOptions';
import {
  createTask,
  getOptions,
  getTask,
  listTasks,
  type OptionItem,
  unwrapApiData,
} from '../api/client';
import {
  FEATURE_CONFIGS,
  CATEGORY_OPTIONS,
  ADD_ON_ELEMENTS,
} from '@fashionai/shared/src/constants';
import type { AnalysisResult } from '@fashionai/shared';
import {
  Upload,
  Loader2,
  Sparkles,
  ArrowLeft,
  Image as ImageIcon,
  ChevronDown,
  ChevronUp,
  History,
  Palette,
  RefreshCw,
  Shirt,
  SwatchBook,
  Blend,
  Layers3,
  Coins,
} from 'lucide-react';

const FEATURE_ICON_MAP: Record<string, any> = {
  Palette,
  Shirt,
  Sparkles,
  SwatchBook,
  Blend,
  Layers3,
};

const formatPantoneColor = (name: string) => formatPantoneColorBase(name, PANTONE_CODES);
const getSmartFallbackColors = (analysis?: Partial<AnalysisResult>) =>
  getSmartFallbackColorsBase(analysis, formatPantoneColor);
const getColorHex = (colorName: string) =>
  getColorHexBase(colorName, {
    customColorSwatches: CUSTOM_COLOR_SWATCHES,
    recolorPalettes: RECOLOR_PALETTES,
  });

const getWorkspaceCacheKey = (userId?: number | string | null, styleId?: string | null) =>
  `fashion_generation_workspace_${userId || localStorage.getItem('fashion_user_id') || 'guest'}_${styleId || 'none'}`;

const getLegacyWorkspaceCacheKey = (userId?: number | string | null) =>
  `fashion_generation_workspace_${userId || localStorage.getItem('fashion_user_id') || 'guest'}`;

const isRequestTimeout = (err: any) =>
  err?.code === 'ECONNABORTED' ||
  String(err?.message || '').toLowerCase().includes('timeout') ||
  String(err?.message || '').includes('超时');

const toSeriesOptions = (items: OptionItem[], fallback: SeriesOption[]): SeriesOption[] => {
  const mapped = items
    .filter((item) => item.isEnabled !== false)
    .map((item) => ({
      key: item.key,
      label: item.label,
      prompt: typeof item.category === 'string' ? item.category : item.label,
    }));
  return mapped.length > 0 ? mapped : fallback;
};

// normalizeCategory, cleanSuggestionText, suggestionLabel 从 ../utils/text 统一导入

export default function GenerationPage() {
  const params = useParams<{ feature: string }>();
  const feature: string = params.feature ?? '';
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const { user, refreshUser } = useAuth();
  const { activeStyleId, currentReferenceImageId, isReady, setCurrentReferenceImageId } = useActiveStyle();

  const featConfig = FEATURE_CONFIGS.find((f) => f.key === feature);
  const isRecolor = isRecolorFeature(feature);
  const isReshape = feature === 'reshape';
  const isAddElement = feature === 'add_element';
  const isChangeMaterial = feature === 'change_material';
  const isFusion = feature === 'fusion';
  const isSeries = feature === 'series';
  const [seriesDirectionOptions, setSeriesDirectionOptions] = useState<SeriesOption[]>(SERIES_DIRECTIONS);
  const [seriesVariationOptions, setSeriesVariationOptions] = useState<SeriesOption[]>(SERIES_VARIATION_LEVELS);
  const [seriesChannelOptions, setSeriesChannelOptions] = useState<SeriesOption[]>(SERIES_CHANNELS);
  const [seriesPriceBandOptions, setSeriesPriceBandOptions] = useState<SeriesOption[]>(SERIES_PRICE_BANDS);
  const [seriesAudienceOptions, setSeriesAudienceOptions] = useState<SeriesOption[]>(SERIES_AUDIENCES);
  const [seriesSeasonOptions, setSeriesSeasonOptions] = useState<SeriesOption[]>(SERIES_SEASONS);
  const [seriesCostLevelOptions, setSeriesCostLevelOptions] = useState<SeriesOption[]>(SERIES_COST_LEVELS);
  const [seriesHookTypeOptions, setSeriesHookTypeOptions] = useState<SeriesOption[]>(SERIES_HOOK_TYPES);
  const [seriesAssortmentOptions, setSeriesAssortmentOptions] = useState<SeriesOption[]>(SERIES_ASSORTMENTS);

  useEffect(() => {
    let mounted = true;
    const loadSeriesOptions = async () => {
      if (!isSeries) return;
      try {
        const [
          directionRes,
          variationRes,
          channelRes,
          priceBandRes,
          audienceRes,
          seasonRes,
          costLevelRes,
          hookTypeRes,
          assortmentRes,
        ] = await Promise.all([
          getOptions('series_direction'),
          getOptions('series_variation'),
          getOptions('series_channel'),
          getOptions('series_price_band'),
          getOptions('series_audience'),
          getOptions('series_season'),
          getOptions('series_cost_level'),
          getOptions('series_hook_type'),
          getOptions('series_assortment'),
        ]);
        if (!mounted) return;
        setSeriesDirectionOptions(toSeriesOptions(unwrapApiData<OptionItem[]>(directionRes) || [], SERIES_DIRECTIONS));
        setSeriesVariationOptions(toSeriesOptions(unwrapApiData<OptionItem[]>(variationRes) || [], SERIES_VARIATION_LEVELS));
        setSeriesChannelOptions(toSeriesOptions(unwrapApiData<OptionItem[]>(channelRes) || [], SERIES_CHANNELS));
        setSeriesPriceBandOptions(toSeriesOptions(unwrapApiData<OptionItem[]>(priceBandRes) || [], SERIES_PRICE_BANDS));
        setSeriesAudienceOptions(toSeriesOptions(unwrapApiData<OptionItem[]>(audienceRes) || [], SERIES_AUDIENCES));
        setSeriesSeasonOptions(toSeriesOptions(unwrapApiData<OptionItem[]>(seasonRes) || [], SERIES_SEASONS));
        setSeriesCostLevelOptions(toSeriesOptions(unwrapApiData<OptionItem[]>(costLevelRes) || [], SERIES_COST_LEVELS));
        setSeriesHookTypeOptions(toSeriesOptions(unwrapApiData<OptionItem[]>(hookTypeRes) || [], SERIES_HOOK_TYPES));
        setSeriesAssortmentOptions(toSeriesOptions(unwrapApiData<OptionItem[]>(assortmentRes) || [], SERIES_ASSORTMENTS));
      } catch {
        if (!mounted) return;
        setSeriesDirectionOptions(SERIES_DIRECTIONS);
        setSeriesVariationOptions(SERIES_VARIATION_LEVELS);
        setSeriesChannelOptions(SERIES_CHANNELS);
        setSeriesPriceBandOptions(SERIES_PRICE_BANDS);
        setSeriesAudienceOptions(SERIES_AUDIENCES);
        setSeriesSeasonOptions(SERIES_SEASONS);
        setSeriesCostLevelOptions(SERIES_COST_LEVELS);
        setSeriesHookTypeOptions(SERIES_HOOK_TYPES);
        setSeriesAssortmentOptions(SERIES_ASSORTMENTS);
      }
    };

    loadSeriesOptions();
    return () => {
      mounted = false;
    };
  }, [isSeries]);

  // 从首页工作台预设图片：通过 location.state.preselectImageId 带图进入
  // 关键：useState 初始值就根据是否有 preselectImageId 决定，避免首帧闪现上传区域
  const navigationState = (location.state ?? {}) as {
    preselectImageId?: string;
    missingReferenceImage?: boolean;
  };
  const preselectImageId = navigationState?.preselectImageId;
  const missingReferenceImage = !!navigationState?.missingReferenceImage;

  // ---- 参考图准备阶段（上传 / 分析 / 预选）由 useGenerationReferenceImage 接管 ----
  const refWorkspace = useGenerationReferenceImage({
    activeStyleId,
    preselectImageId,
  });
  const {
    referenceImage, preview, uploading, analyzing, analysisStatus, analysisError, analysis,
    secondaryImage, secPreview, secUploading,
    upload, uploadSecondary, analyze, resetAll,
    setReferenceImage, setPreview, setAnalysis, setSecondaryImage, setSecPreview,
    preselectLoading, preselectFailed, retryPreselect,
  } = refWorkspace;

  // ---- 6 大功能模式 + 通用基线 25 个 useState 由 useFeatureModes 接管 ----
  const featureModes = useFeatureModes({
    onApplyRecommendedColors: (a, options) => {
      // force=true 时覆盖用户已有色；否则只在用户未选时应用
      if (!options?.force && (customTargetColor.trim() || selectedColorFamily)) return;
      const aiColors = Array.isArray(a.recommendedColors)
        ? a.recommendedColors.filter(Boolean).slice(0, MAX_CUSTOM_COLORS).map(formatPantoneColor)
        : [];
      const recommendedColors = aiColors.length > 0 ? aiColors : getSmartFallbackColors(a);
      setSelectedColorFamily('');
      setCustomTargetColor(recommendedColors.join('、'));
    },
  });
  const { applyRecommendedColors, genderGroup, category, material, changeMaterialSelection, requirements, setGenderGroup, setCategory, setMaterial, setChangeMaterialSelection, setRequirements } = featureModes;
  const { selectedElements, addElementMode, addManualType, autoAddElementIntent, selectedAddElementQuick, autoAddElementSuggestions, patternSource, patternPosition, patternDescription, selectedPatternLibrary, patternAttachMode, patternPlacement, setPatternPlacement, setSelectedElements, setAddElementMode, setAddManualType, setAutoAddElementIntent, setSelectedAddElementQuick, setAutoAddElementSuggestions, setPatternSource, setPatternPosition, setPatternDescription, setSelectedPatternLibrary, setPatternAttachMode } = featureModes;
  const [draggingPattern, setDraggingPattern] = useState(false);
  const { silhouette, reshapeMode, autoReshapeIntent, selectedAutoQuick, autoReshapeSuggestions, autoSuggestionLoading, addElementSuggestionLoading, fusionBlendA, setFusionBlendA, seriesDirection, seriesVariation, seriesAdvancedEnabled, seriesChannel, seriesPriceBand, seriesAudience, seriesSeason, seriesCostLevel, seriesHookType, seriesAssortment, setSilhouette, setReshapeMode, setAutoReshapeIntent, setSelectedAutoQuick, setAutoReshapeSuggestions, setSeriesDirection, setSeriesVariation, setSeriesAdvancedEnabled, setSeriesChannel, setSeriesPriceBand, setSeriesAudience, setSeriesSeason, setSeriesCostLevel, setSeriesHookType, setSeriesAssortment, loadAutoReshapeSuggestions, loadAutoAddElementSuggestions, resetAll: resetAllFeatureModes } = featureModes;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // ---- 每模块独立任务状态（key = feature） ----
  // 用 Map 而不是单变量，切换 feature 不丢其他模块正在生成的任务
  interface PerFeatureTask {
    taskId: string | null;
    taskStatus: string;
    taskResult: any;
    syncFailureCount?: number;
    syncError?: string | null;
  }
  const [perFeatureTasks, setPerFeatureTasks] = useState<Record<string, PerFeatureTask>>({});
  // 镜像到 ref：pollTask 是异步函数，await 期间闭包可能陈旧，读 ref 保证拿到最新值
  const perFeatureTasksRef = useRef<Record<string, PerFeatureTask>>({});
  useEffect(() => { perFeatureTasksRef.current = perFeatureTasks; }, [perFeatureTasks]);
  // 当前 feature 的任务视图（从 Map 派生）
  const currentTask = perFeatureTasks[feature] ?? { taskId: null, taskStatus: '', taskResult: null };
  const taskId = currentTask.taskId;
  const taskStatus = currentTask.taskStatus;
  const taskResult = currentTask.taskResult;
  // 更新指定 feature 任务状态的辅助方法
  const updateFeatureTask = useCallback(
    (featureKey: string, patch: Partial<PerFeatureTask>) => {
      setPerFeatureTasks((prev) => ({
        ...prev,
        [featureKey]: { ...(prev[featureKey] ?? { taskId: null, taskStatus: '', taskResult: null }), ...patch },
      }));
    },
    [],
  );
  const clearFeatureTask = useCallback((featureKey: string) => {
    setPerFeatureTasks((prev) => {
      const { [featureKey]: _removed, ...rest } = prev;
      return rest;
    });
  }, []);

  const recoverRecentCreatedTask = useCallback(
    async (criteria: { feature: string; referenceImageId: string; styleProjectId?: string | null }) => {
      try {
        const res = await listTasks({ page: 1, pageSize: 10 });
        const data = unwrapApiData<{ items?: any[] }>(res);
        const recentThreshold = Date.now() - 3 * 60 * 1000;
        return (data?.items || []).find((item) => {
          const createdAt = new Date(item.createdAt).getTime();
          const isRecent = Number.isFinite(createdAt) && createdAt >= recentThreshold;
          const sameStyle = criteria.styleProjectId
            ? item.styleProjectId === criteria.styleProjectId
            : true;
          return (
            isRecent &&
            item.feature === criteria.feature &&
            item.referenceImageId === criteria.referenceImageId &&
            sameStyle &&
            ['queued', 'processing', 'succeeded'].includes(item.status)
          );
        }) || null;
      } catch {
        return null;
      }
    },
    [],
  );

  // 生成历史记录 — 从全局 Context 获取
  const { history, addRecord, showHistory, toggleHistory, expandedRecord, setExpandedRecord } = useGenerationHistory();
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [analysisExpanded, setAnalysisExpanded] = useState(false);
  const appliedAnalysisRef = useRef<AnalysisResult | null>(null);
  useEffect(() => {
    setAnalysisExpanded(false);
  }, [referenceImage?.id]);
  const {
    selectedColorFamily,
    setSelectedColorFamily,
    customTargetColor,
    setCustomTargetColor,
    showCustomColorPicker,
    setShowCustomColorPicker,
    colorPickerTab,
    setColorPickerTab,
    catalogHueFamily,
    setCatalogHueFamily,
    catalogSearch,
    setCatalogSearch,
    recolorPresets,
    presetName,
    setPresetName,
    familiesExpanded,
    setFamiliesExpanded,
    presetsExpanded,
    setPresetsExpanded,
    customColors,
    targetColors,
    targetColorSummary,
    customColorSet,
    catalogColors,
    codeToNameMap,
    isPantoneSelected,
    toggleCustomColor,
    getSwatchAlternate,
    getPantoneAlternate,
    handleSaveRecolorPreset,
    applyRecolorPreset,
    deleteRecolorPreset,
  } = useRecolorState(user?.id, {
    recolorPalettes: RECOLOR_PALETTES,
    pantoneCodes: PANTONE_CODES,
    customColorSwatches: CUSTOM_COLOR_SWATCHES,
  });

  useEffect(() => {
    if (!analysis) return;
    if (!category && analysis.category) setCategory(normalizeCategory(analysis.category));
    if (!material && analysis.material) setMaterial(analysis.material);
    if (appliedAnalysisRef.current !== analysis) {
      appliedAnalysisRef.current = analysis;
      applyRecommendedColors(analysis);
    }
  }, [analysis, applyRecommendedColors, category, material, setCategory, setMaterial]);

  // ---- AI 智能分析 + 多样性选项（10 个 useState + 6 个 handler）由 useGenerationAiAnalysis 接管 ----
  const aiAnalysis = useGenerationAiAnalysis({
    onError: (msg) => setError(msg),
    ensureAnalysis: () => loadSharedAnalysis(),
    onAnalysisReady: (a) => applyRecommendedColors(a),
  });
  const {
    aiAnalysisLoading, aiAnalysisResults, selectedVariants,
    setAiAnalysisResults, setSelectedVariants,
    diversity: {
      selectedStyles, selectedCategories, selectedScenes, selectedMaterials,
    },
    setSelectedStyles, setSelectedCategories, setSelectedScenes, setSelectedMaterials,
    diversityExpanded, setDiversityExpanded,
    toggleStyle, toggleCategory, toggleScene, toggleMaterial,
    toggleVariantSelection, analyze: runAiAnalyze,
  } = aiAnalysis;

  // Drag scroll state for hue family tabs — 改由 useDragScroll 接管
  const {
    containerRef: hueTabsRef, isDragging, setIsDragging,
    dragStartX, setDragStartX, scrollLeft, setScrollLeft,
  } = useDragScroll();

  const fileRef = useRef<HTMLInputElement>(null);
  const secFileRef = useRef<HTMLInputElement>(null);
  const patternAttachRef = useRef<HTMLDivElement>(null);
  const workspaceCacheHydratedRef = useRef<string | null>(null);
  const workspaceCacheCanPersistRef = useRef(false);

  // 注：clearWorkspaceForReferenceChange 已移除（原为参考图切换时的清空逻辑，但实际未被任何 UI 入口调用；保留各 setter 在用到的位置单独重置即可）

  // 注：preselectImageId / missingReferenceImage 已在 hook 之前声明；preselect 加载由 useGenerationReferenceImage 内部 useEffect 处理（去重 + 错误 toast）

  useEffect(() => {
    const cacheKey = getWorkspaceCacheKey(user?.id, activeStyleId);
    const legacyCacheKey = getLegacyWorkspaceCacheKey(user?.id);
    if (workspaceCacheHydratedRef.current === cacheKey) return;
    workspaceCacheHydratedRef.current = cacheKey;

    try {
      const raw = sessionStorage.getItem(cacheKey) || sessionStorage.getItem(legacyCacheKey);
      if (!raw) return;
      const cached = JSON.parse(raw) as Partial<GenerationWorkspaceCache>;
      if (!cached.referenceImage?.id) return;

      const expectedReferenceId = preselectImageId || currentReferenceImageId || cached.referenceImage.id;
      if (cached.referenceImage.id !== expectedReferenceId) return;

      setReferenceImage(cached.referenceImage);
      setPreview(`/uploads/${cached.referenceImage.filePath}`);
      setCurrentReferenceImageId(cached.referenceImage.id);
      setSecondaryImage(cached.secondaryImage || null);
      setSecPreview(cached.secondaryImage?.filePath ? `/uploads/${cached.secondaryImage.filePath}` : null);
      setAnalysis(cached.analysis || null);
      setGenderGroup(cached.genderGroup || '');
      setCategory(cached.category || '');
      setMaterial(cached.material || '');
      setChangeMaterialSelection(cached.changeMaterialSelection || []);
      setRequirements(cached.requirements || '');
      setSelectedElements(cached.selectedElements || []);
      setAddElementMode(cached.addElementMode || 'manual');
      setAddManualType(cached.addManualType || 'element');
      setAutoAddElementIntent(cached.autoAddElementIntent || '');
      setSelectedAddElementQuick(cached.selectedAddElementQuick || '');
      setAutoAddElementSuggestions(cached.autoAddElementSuggestions || []);
      setPatternSource(cached.patternSource || 'ai');
      setPatternPosition(cached.patternPosition || '胸前小图');
      setPatternDescription(cached.patternDescription || '');
      setSelectedPatternLibrary(cached.selectedPatternLibrary || '');
      setPatternAttachMode(!!cached.patternAttachMode);
      setPatternPlacement(cached.patternPlacement || { x: 50, y: 45, scale: 26 });
      setSilhouette(cached.silhouette || '');
      setReshapeMode(cached.reshapeMode || 'manual');
      setAutoReshapeIntent(cached.autoReshapeIntent || '');
      setSelectedAutoQuick(cached.selectedAutoQuick || '');
      setAutoReshapeSuggestions(cached.autoReshapeSuggestions || []);
      setFusionBlendA(cached.fusionBlendA ?? 50);
      setSeriesDirection(cached.seriesDirection || 'commercial');
      setSeriesVariation(cached.seriesVariation || 'normal');
      setSeriesAdvancedEnabled(Boolean(cached.seriesAdvancedEnabled));
      setSeriesChannel(cached.seriesChannel === 'livestream' ? '' : cached.seriesChannel || '');
      setSeriesPriceBand(cached.seriesPriceBand === 'volume' ? '' : cached.seriesPriceBand || '');
      setSeriesAudience(cached.seriesAudience === 'auto' ? '' : cached.seriesAudience || '');
      setSeriesSeason(cached.seriesSeason === 'auto' ? '' : cached.seriesSeason || '');
      setSeriesCostLevel(cached.seriesCostLevel === 'safe' ? '' : cached.seriesCostLevel || '');
      setSeriesHookType(cached.seriesHookType === 'auto' ? '' : cached.seriesHookType || '');
      setSeriesAssortment(cached.seriesAssortment === 'balanced' ? '' : cached.seriesAssortment || '');
      setSelectedColorFamily(cached.selectedColorFamily || '');
      setCustomTargetColor(cached.customTargetColor || '');
      // task 状态从 cache 恢复时按 feature 写入 map
      if (cached.taskId) {
        setPerFeatureTasks((prev) => ({
          ...prev,
          [cached.taskFeature || cached.taskResult?.feature || feature]: {
            taskId: cached.taskId ?? null,
            taskStatus: cached.taskStatus || '',
            taskResult: cached.taskResult || null,
          },
        }));
      }
      // history is now managed by GenerationHistoryContext (sessionStorage)
      setAiAnalysisResults(cached.aiAnalysisResults || []);
      setSelectedVariants(cached.selectedVariants || []);
      setSelectedStyles(cached.selectedStyles || []);
      setSelectedCategories(cached.selectedCategories || []);
      setSelectedScenes(cached.selectedScenes || []);
      setSelectedMaterials(cached.selectedMaterials || []);
      setDiversityExpanded(!!cached.diversityExpanded);
    } catch {
      sessionStorage.removeItem(cacheKey);
      sessionStorage.removeItem(legacyCacheKey);
    }
  }, [activeStyleId, currentReferenceImageId, preselectImageId, setCurrentReferenceImageId, user?.id]);

  // 注：preselect 加载由 useGenerationReferenceImage 内部 useEffect 处理（去重 + 错误 toast）

  useEffect(() => {
    if (!workspaceCacheCanPersistRef.current) {
      workspaceCacheCanPersistRef.current = true;
      return;
    }

    const cacheKey = getWorkspaceCacheKey(user?.id, activeStyleId);
    if (!referenceImage) {
      sessionStorage.removeItem(cacheKey);
      return;
    }
    if (activeStyleId && referenceImage.styleProjectId && referenceImage.styleProjectId !== activeStyleId) {
      return;
    }

    const cache: GenerationWorkspaceCache = {
      referenceImage,
      secondaryImage,
      analysis,
      genderGroup,
      category,
      material,
      changeMaterialSelection,
      requirements,
      selectedElements,
      addElementMode,
      addManualType,
      autoAddElementIntent,
      selectedAddElementQuick,
      autoAddElementSuggestions,
      patternSource,
      patternPosition,
      patternDescription,
      selectedPatternLibrary,
      patternAttachMode,
      patternPlacement,
      silhouette,
      reshapeMode,
      autoReshapeIntent,
      selectedAutoQuick,
      autoReshapeSuggestions,
      fusionBlendA,
      seriesDirection,
      seriesVariation,
      seriesAdvancedEnabled,
      seriesChannel,
      seriesPriceBand,
      seriesAudience,
      seriesSeason,
      seriesCostLevel,
      seriesHookType,
      seriesAssortment,
      selectedColorFamily,
      customTargetColor,
      // 持久化当前 feature 的 task 状态
      taskId,
      taskFeature: feature,
      taskStatus,
      taskResult,
      aiAnalysisResults,
      selectedVariants,
      selectedStyles,
      selectedCategories,
      selectedScenes,
      selectedMaterials,
      diversityExpanded,
    };

    try {
      sessionStorage.setItem(cacheKey, JSON.stringify(cache));
    } catch {
      // Session storage can fail when the browser quota is full; ignore and keep the in-memory state.
    }
  }, [
    addElementMode,
    addManualType,
    activeStyleId,
    aiAnalysisResults,
    analysis,
    autoAddElementIntent,
    autoAddElementSuggestions,
    autoReshapeIntent,
    autoReshapeSuggestions,
    category,
    customTargetColor,
    diversityExpanded,
    fusionBlendA,
    genderGroup,
    material,
    patternAttachMode,
    patternDescription,
    patternPlacement,
    patternPosition,
    patternSource,
    referenceImage,
    requirements,
    reshapeMode,
    secondaryImage,
    selectedAddElementQuick,
    selectedAutoQuick,
    selectedCategories,
    selectedColorFamily,
    selectedElements,
    selectedMaterials,
    selectedPatternLibrary,
    selectedScenes,
    selectedStyles,
    selectedVariants,
    seriesDirection,
    seriesVariation,
    seriesAdvancedEnabled,
    seriesChannel,
    seriesPriceBand,
    seriesAudience,
    seriesSeason,
    seriesCostLevel,
    seriesHookType,
    seriesAssortment,
    silhouette,
    perFeatureTasks,
    feature,
    user?.id,
  ]);

  // 终态判断（基于当前 feature 的任务视图）
  const isTerminal = ['succeeded', 'failed', 'refunded', 'cancelled', 'sync_failed', 'timeout'].includes(taskStatus);
  // 现在 perFeatureTasks 已经按 feature 分桶，currentTask 永远是当前 feature 的；
  // taskId 存在即代表"该 feature 有未完成任务"
  const isGenerating = !!taskId && !isTerminal;
  const isAutoReshape = isReshape && reshapeMode === 'auto';
  const isManualReshape = isReshape && reshapeMode === 'manual';
  const isAutoAddElement = isAddElement && addElementMode === 'auto';
  const showsAutoCategoryConfirm = isAutoReshape || isAutoAddElement;
  const requiresManualBaseParams = isManualReshape || (isAddElement && addElementMode === 'manual');
  const requiresCategoryParam = requiresManualBaseParams || isRecolor || isChangeMaterial || isFusion || isSeries;
  const missingCategoryParam = requiresCategoryParam && !category;
  const missingManualBaseParams = requiresManualBaseParams && (!genderGroup || !category || !material);
  const manualReshapeMissingAiVariants = isManualReshape && aiAnalysisResults.length === 0;
  const manualReshapeMissingVariantSelection = isManualReshape && aiAnalysisResults.length > 0 && selectedVariants.length === 0;
  const selectedVariantLabels = isManualReshape
    ? selectedVariants
        .map((index) => aiAnalysisResults[index])
        .filter((item): item is string => Boolean(item))
        .map(cleanSuggestionText)
    : [];
  const selectedElementLabels = selectedElements
    .map((key) => ADD_ON_ELEMENTS.find((item) => item.key === key)?.label || key)
    .filter(Boolean);

  const fusionRatios = getFusionVariantRatios(fusionBlendA);
  const selectedSeriesDirection =
    seriesDirectionOptions.find((item) => item.key === seriesDirection) ||
    seriesDirectionOptions[1] ||
    SERIES_DIRECTIONS[1];
  const selectedSeriesVariation =
    seriesVariationOptions.find((item) => item.key === seriesVariation) ||
    seriesVariationOptions[1] ||
    SERIES_VARIATION_LEVELS[1];
  const selectedSeriesChannel = seriesChannelOptions.find((item) => item.key === seriesChannel) || seriesChannelOptions[0] || SERIES_CHANNELS[0];
  const selectedSeriesPriceBand =
    seriesPriceBandOptions.find((item) => item.key === seriesPriceBand) || seriesPriceBandOptions[0] || SERIES_PRICE_BANDS[0];
  const selectedSeriesAudience =
    seriesAudienceOptions.find((item) => item.key === seriesAudience) || seriesAudienceOptions[0] || SERIES_AUDIENCES[0];
  const selectedSeriesSeason = seriesSeasonOptions.find((item) => item.key === seriesSeason) || seriesSeasonOptions[0] || SERIES_SEASONS[0];
  const selectedSeriesCostLevel =
    seriesCostLevelOptions.find((item) => item.key === seriesCostLevel) || seriesCostLevelOptions[0] || SERIES_COST_LEVELS[0];
  const selectedSeriesHookType =
    seriesHookTypeOptions.find((item) => item.key === seriesHookType) || seriesHookTypeOptions[0] || SERIES_HOOK_TYPES[0];
  const selectedSeriesAssortment =
    seriesAssortmentOptions.find((item) => item.key === seriesAssortment) || seriesAssortmentOptions[0] || SERIES_ASSORTMENTS[0];

  // 处理文件上传 — 转发到 hook
  const handleFileSelect = useCallback(async (file: File, isSecondary = false) => {
    if (isSecondary) {
      try {
        await uploadSecondary(file);
      } catch {
        // hook 内部已 toast
      }
      return;
    }
    try {
      const uploaded = await upload(file);
      if (uploaded?.id) {
        setCurrentReferenceImageId(uploaded.id);
      }
    } catch {
      // hook 内部已 toast
    }
  }, [setCurrentReferenceImageId, upload, uploadSecondary]);

  // 处理拖拽
  const handleDrop = useCallback((e: React.DragEvent, isSecondary = false) => {
    e.preventDefault();
    const file = e.dataTransfer.files[0];
    if (file && file.type.startsWith('image/')) {
      handleFileSelect(file, isSecondary);
    }
  }, [handleFileSelect]);

  // loadAutoReshapeSuggestions / loadAutoAddElementSuggestions 已由 useFeatureModes 接管
  // applyRecommendedColors 已通过 onApplyRecommendedColors 回调实现

  const loadSharedAnalysis = async (options: { forceApplyColors?: boolean } = {}) => {
    if (!referenceImage) return null;
    // hook.analyze 已 toast + 写 analysis；我们再补上业务侧副作用
    const data = await analyze();
    if (!data) return null;
    if (data?.category && !category) setCategory(data.category);
    if (data?.material) setMaterial(data.material);
    // force 参数直接透传到 callback，让 callback 决定是否覆盖用户已选颜色
    applyRecommendedColors(data, { force: options.forceApplyColors });
    return data as AnalysisResult;
  };

  // 分析图片
  const handleAnalyze = async () => {
    if (!referenceImage) return;
    try {
      await loadSharedAnalysis({ forceApplyColors: isRecolor });
    } catch (err: any) {
      setError(err?.message || '分析失败');
    }
  };

  const handleSmartColor = async () => {
    if (analysis) {
      // 强制覆盖：force=true 让 callback 应用推荐色
      applyRecommendedColors(analysis, { force: true });
      return;
    }
    await handleAnalyze();
  };

  const recolorRecommendedColors = analysis
    ? (() => {
        const aiColors = Array.isArray(analysis.recommendedColors)
          ? analysis.recommendedColors.filter(Boolean).slice(0, MAX_CUSTOM_COLORS).map(formatPantoneColor)
          : [];
        return aiColors.length > 0 ? aiColors : getSmartFallbackColors(analysis);
      })()
    : [];

  // AI智能分析入口 — 委托给 useGenerationAiAnalysis
  const handleAiAnalyze = async () => {
    if (!referenceImage) {
      setError('请先上传参考图片');
      return;
    }
    if (missingCategoryParam) {
      setError('请选择品类');
      return;
    }
    if (requiresManualBaseParams) {
      if (!genderGroup) {
        setError('请选择适用人群');
        return;
      }
      if (!category) {
        setError('请选择品类');
        return;
      }
      if (!material) {
        setError('请选择材质');
        return;
      }
    }
    await runAiAnalyze({
      referenceImageId: referenceImage.id,
      genderGroup,
      category,
      material,
      requirements,
    });
  };

  // 提交任务
  const handleSubmit = async () => {
    if (!referenceImage) {
      setError('请先上传参考图片');
      return;
    }
    if (missingCategoryParam) {
      setError('请选择品类');
      return;
    }
    if (isRecolor && targetColors.length === 0) {
      setError('请选择色系或输入目标颜色');
      return;
    }
    if (isFusion && !secondaryImage) {
      setError('请先上传图 B，用于两款合一');
      return;
    }
    if (requiresManualBaseParams) {
      if (!genderGroup) {
        setError('请选择适用人群');
        return;
      }
      if (!category) {
        setError('请选择品类');
        return;
      }
      if (!material) {
        setError('请选择材质');
        return;
      }
    }
    if (isChangeMaterial && changeMaterialSelection.length < 4) {
      setError(`请选择4个目标材质（已选 ${changeMaterialSelection.length}/4）`);
      return;
    }
    if (manualReshapeMissingAiVariants) {
      setError('请先生成40种改款方案');
      return;
    }
    if (manualReshapeMissingVariantSelection) {
      setError('请至少选择1个 AI 推荐改款方案');
      return;
    }
    if (isAddElement && addElementMode === 'manual' && addManualType === 'pattern' && patternSource === 'upload' && !secondaryImage) {
      setError('请先上传图案参考图');
      return;
    }

    const userRequirements = requirements.trim();
    const generationOptions = buildGenerationOptions({
      feature,
      userRequirements,
      isRecolor,
      isAutoReshape,
      isAutoAddElement,
      isChangeMaterial,
      isFusion,
      isSeries,
      selectedColorFamily,
      targetColors,
      autoReshapeIntent,
      autoAddElementIntent,
      changeMaterialSelection,
      fusionBlendA,
      fusionRatios,
      seriesAdvancedEnabled,
      selectedSeriesDirection,
      selectedSeriesVariation,
      selectedSeriesChannel,
      selectedSeriesPriceBand,
      selectedSeriesAudience,
      selectedSeriesSeason,
      selectedSeriesCostLevel,
      selectedSeriesHookType,
      selectedSeriesAssortment,
      selectedElementLabels,
      addManualType,
      patternSource,
      patternPosition,
      patternDescription,
      selectedPatternLibrary,
      hasPatternReference: !!secondaryImage,
      patternAttachMode,
      patternPlacement,
      silhouette,
      selectedVariants,
      aiAnalysisResults,
    });

    // Collect generated variants for reshape feature
    const generatedVariants = feature === 'reshape'
      ? history
          .filter(h => h.feature === 'reshape' && h.silhouette)
          .map(h => h.silhouette)
      : undefined;

    setSubmitting(true);
    setError('');
    // 提交时覆盖当前 feature 的旧任务为 "提交中" 态（不清掉，避免轮询窗口漏掉）
    updateFeatureTask(feature, { taskId: null, taskStatus: 'submitting', taskResult: null });
    const analyzedCategory = analysis?.category ? normalizeCategory(analysis.category) : '';
    const submittedCategory = showsAutoCategoryConfirm
      ? (category || analyzedCategory || 'auto')
      : isAutoReshape
        ? (analyzedCategory || category || 'auto')
        : (category || 'top');
    const submittedMaterial = (isAutoReshape || isAutoAddElement)
      ? (analysis?.material || material || undefined)
      : isChangeMaterial
        ? changeMaterialSelection[0]
        : (material || undefined);
    const submittedStyleProjectId = activeStyleId || referenceImage.styleProjectId || undefined;
    try {
      const res = await createTask({
        feature,
        category: submittedCategory,
        material: submittedMaterial,
        requirements: userRequirements || undefined,
        generationOptions,
        referenceImageId: referenceImage.id,
        secondaryImageId: (feature === 'fusion' || (isAddElement && addManualType === 'pattern' && patternSource === 'upload'))
          ? (secondaryImage?.id || undefined)
          : undefined,
        styleProjectId: submittedStyleProjectId,
        generatedVariants,
        genderGroup: genderGroup || undefined,
      });
      const task = unwrapApiData<any>(res);
      // 写入当前 feature 的任务槽，不影响其他 feature
      updateFeatureTask(task.feature || feature, {
        taskId: task.id,
        taskStatus: 'queued',
        taskResult: null,
        syncFailureCount: 0,
        syncError: null,
      });
      await refreshUser();
    } catch (err: any) {
      if (isRequestTimeout(err)) {
        toast.warn('提交超时，正在尝试恢复刚创建的任务...');
        const recovered = await recoverRecentCreatedTask({
          feature,
          referenceImageId: referenceImage.id,
          styleProjectId: submittedStyleProjectId,
        });
        if (recovered?.id) {
          updateFeatureTask(recovered.feature || feature, {
            taskId: recovered.id,
            taskStatus: recovered.status === 'succeeded' ? 'processing' : recovered.status || 'queued',
            taskResult: null,
            syncFailureCount: 0,
            syncError: null,
          });
          setError('');
          toast.success('已恢复刚创建的任务，继续同步生成进度');
          await refreshUser();
        } else {
          updateFeatureTask(feature, {
            taskId: null,
            taskStatus: 'timeout',
            taskResult: null,
            syncFailureCount: 0,
            syncError: '提交超时，任务可能已创建',
          });
          setError('提交超时，任务可能已创建。请稍后在首页最近生成或图库生成记录中查看结果，避免重复提交。');
          await refreshUser().catch(() => {});
        }
      } else {
        updateFeatureTask(feature, { taskStatus: 'failed', taskResult: null, syncError: err?.message || '创建任务失败' });
        setError(err?.message || '创建任务失败');
      }
    } finally {
      setSubmitting(false);
    }
  };

  // 轮询任务状态 — 轮询所有 in-flight 的 feature 任务
  const pollTask = async () => {
    // 读 ref：pollTask 是 async，await 期间闭包可能陈旧，ref 永远是最新值
    const tasks = perFeatureTasksRef.current;
    // 找出所有还在跑（queued/processing）的 feature 任务
    const inflightKeys = Object.entries(tasks)
      .filter(([, t]) => t.taskId && t.taskStatus !== 'succeeded' && t.taskStatus !== 'failed' && t.taskStatus !== 'refunded')
      .map(([k]) => k);
    if (inflightKeys.length === 0) return;

    for (const fk of inflightKeys) {
      const t = tasks[fk];
      if (!t.taskId) continue;
      try {
        const res = await getTask(t.taskId);
        const task = unwrapApiData<any>(res);
        if (!task) continue;
        // 写入对应 feature 槽位
        updateFeatureTask(fk, {
          taskStatus: task.status,
          taskResult: (task.status === 'succeeded' || task.status === 'failed') ? task : t.taskResult,
          syncFailureCount: 0,
          syncError: null,
        });
        if (task.status === 'succeeded' || task.status === 'failed') {
          await refreshUser();

          // 成功时记录生成参数
          if (task.status === 'succeeded' && task.resultImage) {
            const taskOptions = getTaskGenerationOptions(task);
            const taskAnalysis = parseAnalysisResult(task.analysisResult);
            const taskFeature = task.feature || fk || '';
            const recordTargetColors = getRecolorTargetColors(taskOptions);
            const recordTargetColorSummary = formatTargetColors(recordTargetColors, task.requirements || targetColorSummary);
            const record: GenerationRecord = {
              id: task.id,
              feature: taskFeature,
              category: task.category || taskAnalysis.category || category || analysis?.category || 'auto',
              material: task.material || taskAnalysis.material || material || analysis?.material || '',
              changeMaterialSelection: Array.isArray(taskOptions.targetMaterials) ? [...taskOptions.targetMaterials] : [...changeMaterialSelection],
              silhouette: taskOptions.reshapeIntent || silhouette,
              requirements: task.requirements || taskOptions.userRequirements || requirements,
              selectedElements: Array.isArray(taskOptions.elementLabels) ? [...taskOptions.elementLabels] : [...selectedElements],
              analysisColor: taskAnalysis.color || analysis?.color || '',
              analysisStyle: taskAnalysis.style || analysis?.style || '',
              referenceImageId: task.referenceImageId || referenceImage?.id || '',
              referenceImagePath: task.referenceImage?.filePath || '',
              resultImagePath: task.resultImage.filePath,
              createdAt: task.createdAt ? new Date(task.createdAt).toLocaleString() : new Date().toLocaleString(),
              colorFamily: taskFeature === 'recolor' ? (recordTargetColorSummary || taskOptions.targetFamily || '自定义颜色') : undefined,
              targetColors: recordTargetColors,
              targetColorSummary: recordTargetColorSummary,
              genderGroup,
            };
            addRecord(record);
          }
        }
      } catch (err: any) {
        const nextFailureCount = (t.syncFailureCount || 0) + 1;
        const message = err?.message || '任务状态同步失败';
        if (nextFailureCount >= 3) {
          updateFeatureTask(fk, {
            taskStatus: 'sync_failed',
            taskResult: t.taskResult,
            syncFailureCount: nextFailureCount,
            syncError: message,
          });
          setError(`任务状态同步失败，请打开任务详情查看最新结果。任务 ID：${t.taskId}`);
          toast.warn('任务状态同步失败，请到任务详情或最近生成查看结果');
        } else {
          updateFeatureTask(fk, {
            syncFailureCount: nextFailureCount,
            syncError: message,
          });
        }
      }
    }
  };

  // 轮询条件：任一 feature 还有 in-flight 任务就继续轮询
  const hasInflight = Object.values(perFeatureTasks).some(
    (t) => t.taskId && !['succeeded', 'failed', 'refunded', 'cancelled', 'sync_failed', 'timeout'].includes(t.taskStatus),
  );
  usePolling(pollTask, hasInflight);

  // 完全重来 — 只清当前 feature
  const handleReset = () => {
    resetAll();        // hook 接管的主图 + 次图 + 分析 + draggingPattern
    resetAllFeatureModes(); // 6 大模式 + 通用基线 25 个 useState
    setCurrentReferenceImageId(null);
    setSelectedColorFamily('');
    setCustomTargetColor('');
    clearFeatureTask(feature);
    setError('');
  };

  // 调整参数再生成 — 只清当前 feature
  const handleRegenerate = () => {
    clearFeatureTask(feature);
    setError('');
  };

  // 下载结果
    const handleDownload = (filePath?: string, feat?: string) => {
      const path = filePath || taskResult?.resultImage?.filePath;
      if (!path) return;
    const url = `/uploads/${path}`;
    const a = document.createElement('a');
    a.href = url;
    a.download = `fashionai_${feat || feature}_${Date.now()}.png`;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
      document.body.removeChild(a);
    };

    // 获取品类标签
    const getCategoryLabel = (key: string) => CATEGORY_OPTIONS.find((c) => c.key === key)?.label || key;
  // getFeatureLabel 已删除（实际未使用，调用方有同等内联实现）
  const applyAutoReshapeIntent = (item: ReshapeAutoIntent) => {
    setSelectedAutoQuick(item.label);
    setAutoReshapeIntent(item.prompt);
    setError('');
  };

  // 状态2：上下文就绪但没有活跃款式 → 跳回首页让用户选款，避免闪动
  useEffect(() => {
    if (isReady && !activeStyleId) {
      navigate('/');
    }
  }, [isReady, activeStyleId, navigate]);

  // 所有 hooks 已在此之上调用完毕；下面根据上下文状态决定渲染内容

  // 状态1：上下文未初始化完成 → 显示加载态
  if (!isReady) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={28} className="animate-spin text-blue-400" />
      </div>
    );
  }

  if (!activeStyleId) {
    return null;
  }

  // 状态3：正在加载预选图片 → 显示加载态，避免先闪现上传区域再切换到图片
  //       如果加载失败（图片被删 / 网络错误 / 超时），改为可恢复的兜底 UI，避免卡死
  if (preselectImageId && referenceImage?.id !== preselectImageId) {
    if (preselectFailed) {
      return (
        <div className="mx-auto max-w-md py-20 text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100">
            <Upload size={22} className="text-amber-600" />
          </div>
          <h3 className="text-base font-semibold text-slate-900">预选参考图加载失败</h3>
          <p className="mt-2 text-sm text-slate-500">
            指定的参考图已失效或网络异常，请重新上传后再继续。
          </p>
          <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={retryPreselect}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-blue-600 px-4 text-sm font-medium text-white shadow-sm hover:bg-blue-700"
            >
              <RefreshCw size={15} />
              重试加载
            </button>
            <button
              type="button"
              onClick={() => navigate('/')}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft size={15} />
              返回首页重选
            </button>
          </div>
        </div>
      );
    }
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-3">
        <Loader2 size={28} className="animate-spin text-blue-400" />
        <p className="text-sm text-slate-500">
          正在加载参考图片
          {preselectLoading ? '...' : ''}
        </p>
        <p className="text-xs text-slate-400">最多等待 12 秒</p>
      </div>
    );
  }

  const submitDisabled =
    !referenceImage ||
    submitting ||
    uploading ||
    secUploading ||
    isGenerating ||
    missingCategoryParam ||
    missingManualBaseParams ||
    manualReshapeMissingAiVariants ||
    manualReshapeMissingVariantSelection ||
    (isRecolor && targetColors.length === 0) ||
    (isChangeMaterial && changeMaterialSelection.length < 4) ||
    (isFusion && !secondaryImage);

  const manualReshapeGateLabel = manualReshapeMissingAiVariants
    ? '先生成40款方案'
    : manualReshapeMissingVariantSelection
      ? '请选择AI改款方案'
      : '';
  const primarySubmitLabel = manualReshapeGateLabel || '开始生成';
  const retrySubmitLabel = manualReshapeGateLabel || '重新生成';

// submitTitle 已删除（实际未在任何 UI 中消费，UI 内嵌的条件渲染更直接）

return (
  <div className="min-h-screen bg-app-shell">
      <div className="mx-auto max-w-7xl space-y-5 p-4 lg:p-6 pb-28 lg:pb-6">
        <BackButton
          to="/"
          title={featConfig?.label || '开始生成'}
          subtitle="少选参数，先出结果；看中的款再提取进看板。"
          rightSlot={
            <div
              className="inline-flex h-9 items-center gap-1.5 rounded-xl px-2.5 text-sm font-semibold text-slate-900 shadow-sm sm:h-10 sm:gap-2 sm:px-3"
              style={{
                background: 'rgba(255,255,255,0.62)',
                backdropFilter: 'blur(12px) saturate(1.4)',
                border: '1px solid rgba(255,255,255,0.68)',
                boxShadow: '0 1px 4px rgba(37,99,235,0.04), inset 0 1px 0 rgba(255,255,255,0.55)',
              }}
              title={`可用积分 ${user?.pointsBalance ?? 0}`}
            >
              <Coins size={16} className="text-amber-500" />
              <span>{user?.pointsBalance ?? 0}</span>
              {user && user.frozenPoints > 0 && (
                <span className="hidden text-xs font-medium text-slate-500 md:inline">
                  冻结 {user.frozenPoints}
                </span>
              )}
            </div>
          }
        />

    <div className="max-w-6xl mx-auto space-y-5">
      {/* 头部 */}
      <div className="space-y-3">
        {/* 5大功能切换标签 - 居中悬浮 */}
        <div className="sticky top-0 z-30 flex justify-center pt-1 pb-2">
          <div className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-2xl border border-gray-100 bg-white/90 p-1 shadow-lg shadow-gray-200/50 backdrop-blur-md">
          {FEATURE_CONFIGS.filter((config) => !config.workbenchOnly).map((config) => {
            const Icon = FEATURE_ICON_MAP[config.icon] || Sparkles;
            const isActive = feature === config.key;
            return (
              <button
                key={config.key}
                type="button"
                onClick={() => {
                  if (!isActive) {
                    navigate(`/generate/${config.key}`, { state: location.state });
                  }
                }}
                className={`flex items-center gap-1.5 shrink-0 rounded-xl px-3.5 py-2 text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-blue-600 text-white shadow-md shadow-blue-500/25'
                    : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Icon size={15} />
                {config.label}
              </button>
            );
          })}
          </div>
        </div>

        {/* 当前功能描述 + 记录按钮 */}
        <div className="flex justify-center items-center gap-2">
          <p className="text-sm text-gray-500 text-center leading-6">
            {isRecolor ? '只换衣服颜色，保留原版型、材质和设计细节。' : featConfig?.description}
            {' - '}{featConfig?.defaultPointsCost} 积分
          </p>
          {history.length > 0 && (
            <button
              type="button"
              onClick={() => toggleHistory()}
              className="group inline-flex items-center gap-2 rounded-xl px-3 py-1 text-sm font-medium text-slate-600 transition-all hover:bg-white/70 hover:text-blue-600 hover:shadow-sm shrink-0 self-center"
              style={{
                background: 'rgba(255,255,255,0.5)',
                backdropFilter: 'blur(8px)',
                border: '1px solid rgba(255,255,255,0.55)',
              }}
            >
              <History size={14} />
              生成记录
              <span className="inline-flex items-center justify-center min-w-[20px] h-4 px-1.5 rounded-md bg-blue-100 text-blue-700 text-[11px] font-semibold">
                {history.length}
              </span>
              {showHistory ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          )}
        </div>
      </div>

      {/* 历史记录面板 */}
      {showHistory && history.length > 0 && (
        <div className="card bg-gray-50 border-gray-200 animate-expand-down">
          <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
            <History size={16} /> 本次生成记录
            <span className="text-xs text-gray-400 font-normal">（共 {history.length} 次）</span>
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {history.map((rec) => {
              const recordIsRecolor = rec.feature === 'recolor';
              const targetColorText = formatTargetColors(rec.targetColors || [], rec.targetColorSummary || rec.colorFamily);
              const recolorVersionCount = rec.targetColors?.length || (targetColorText ? 4 : 0);

              return (
              <div key={rec.id} className="bg-white rounded-lg overflow-hidden border border-gray-200 group">
                <div 
                  className="aspect-[3/4] overflow-hidden bg-gray-100 cursor-pointer hover:opacity-90 transition-opacity"
                  onClick={() => navigate(`/workbench/${rec.id}`)}
                >
                  <img
                    src={`/uploads/${rec.resultImagePath}`}
                    alt="生成结果"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="p-2">
                  <div className="text-xs text-gray-600 mb-1">
                    {recordIsRecolor ? '改色' : getCategoryLabel(rec.category)}
                    {!recordIsRecolor && rec.material && ` / ${rec.material}`}
                  </div>
                  {recordIsRecolor && targetColorText && (
                    <div className="line-clamp-2 text-xs text-slate-500 mb-1.5">目标颜色：{targetColorText}</div>
                  )}
                  {!recordIsRecolor && rec.analysisColor && (
                    <div className="text-xs text-gray-400 mb-1.5">{rec.analysisColor}</div>
                  )}
                  <div className="flex gap-1.5">
                    <button
                      onClick={() => handleDownload(rec.resultImagePath, rec.feature)}
                      className="flex-1 text-xs py-1 px-2 rounded bg-gray-100 text-gray-600 hover:bg-gray-200 transition-colors"
                    >
                      下载
                    </button>
                    <button
                      onClick={() => navigate(`/workbench/${rec.id}`)}
                      className="flex-1 text-xs py-1 px-2 rounded bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                    >
                      工作台
                    </button>
                  </div>
                </div>
                {/* 展开参数 */}
                {expandedRecord === rec.id && (
                  <div className="px-2 pb-2 text-xs text-gray-500 border-t border-gray-100 pt-1.5 space-y-0.5">
                    <div>品类：{getCategoryLabel(rec.category)}</div>
                    {rec.analysisColor && <div>原颜色：{rec.analysisColor}</div>}
                    {recordIsRecolor && targetColorText && <div>目标颜色：{targetColorText}</div>}
                    {recordIsRecolor && recolorVersionCount > 0 && (
                      <div>同画布：{recolorVersionCount} 个颜色版本</div>
                    )}
                    {recordIsRecolor && <div>保留：{RECOLOR_RETAIN_TEXT}</div>}
                    {rec.material && <div>材质：{rec.material}</div>}
                    {rec.silhouette && <div>廓形：{rec.silhouette}</div>}
                    {!recordIsRecolor && rec.analysisStyle && <div>风格：{rec.analysisStyle}</div>}
                    {!recordIsRecolor && rec.selectedElements.length > 0 && <div>元素：{rec.selectedElements.join('、')}</div>}
                    {rec.requirements && <div className="text-gray-400 truncate">{recordIsRecolor ? '补充：' : '需求：'}{rec.requirements}</div>}
                    <div className="text-gray-400">{rec.createdAt}</div>
                  </div>
                )}
                <button
                  onClick={() => setExpandedRecord(expandedRecord === rec.id ? null : rec.id)}
                  className="w-full text-xs text-gray-400 hover:text-gray-600 py-1 border-t border-gray-100"
                >
                  {expandedRecord === rec.id ? '收起参数' : '查看参数'}
                </button>
              </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* 左列 (3/5)：上传 + 所有选项 */}
        <div className="lg:col-span-3 space-y-4">
          {missingReferenceImage && !referenceImage && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-700">
              请先在首页上传或选择参考图片，再进入工作台开始改款。
            </div>
          )}

          {/* 参考图上传 */}
          <div className="card">
            <h3 className="font-semibold text-gray-900 mb-3">{isFusion ? '图 A（主款参考）' : isSeries ? '母款参考' : '参考图片'}</h3>
            {preview ? (
              <div className="relative">
                <div className="aspect-[4/3] rounded-lg overflow-hidden bg-gray-100">
                  <img src={preview} alt="预览" className="w-full h-full object-contain" />
                </div>

                {uploading && (
                  <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
                    <Loader2 size={24} className="animate-spin text-brand-500" />
                  </div>
                )}
              </div>
            ) : (
              <div
                className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center cursor-pointer hover:border-brand-400 hover:bg-brand-50/50 transition-colors"
                onClick={() => fileRef.current?.click()}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDrop(e)}
              >
                <Upload size={28} className="mx-auto text-gray-400 mb-2" />
                <p className="text-sm text-gray-500">{isFusion ? '上传第一款，作为融合主参考' : isSeries ? '上传母款，AI 会基于它扩展成一组爆款方案' : '点击或拖拽上传图片'}</p>
                <p className="text-xs text-gray-400 mt-1">支持 JPG、PNG、WEBP（最大 10MB）</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileSelect(f);
                  }}
                />
              </div>
            )}

            {referenceImage && (
              <div className={`mt-3 rounded-lg border px-3 py-2 text-sm ${
                analysisStatus === 'ready'
                  ? 'border-emerald-100 bg-emerald-50 text-emerald-700'
                  : analysisStatus === 'failed'
                    ? 'border-amber-100 bg-amber-50 text-amber-700'
                    : 'border-blue-100 bg-blue-50 text-blue-700'
              }`}>
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {analysisStatus === 'analyzing' ? (
                      <Loader2 size={15} className="animate-spin" />
                    ) : (
                      <Sparkles size={15} />
                    )}
                    <span>
                      {analysisStatus === 'ready'
                        ? '参考图已分析，6个功能会共用这份结果'
                        : analysisStatus === 'failed'
                          ? 'AI 分析不可用，已切换为手动确认模式，可继续生成'
                          : '参考图分析中，可先选择参数'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void analyze()}
                    disabled={analyzing || submitting || isGenerating}
                    className="shrink-0 rounded-md bg-white/70 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-white disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {analysisStatus === 'ready' ? '重新分析' : '重试'}
                  </button>
                </div>
                {analysisStatus === 'failed' && analysisError && (
                  <p className="mt-1 text-xs opacity-80">{analysisError}</p>
                )}
                {analysisStatus === 'ready' && analysis && (
                  <div className="mt-2 border-t border-white/60 pt-2">
                    <button
                      type="button"
                      onClick={() => setAnalysisExpanded((value) => !value)}
                      className="flex w-full items-center justify-between gap-2 rounded-md px-1 py-1 text-left text-xs font-medium text-emerald-800 hover:bg-white/50"
                    >
                      <span>参考图分析结果</span>
                      {analysisExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    {analysisExpanded && (
                      <div className="mt-2">
                        <AnalysisSummary
                          analysis={analysis}
                          isRecolor={isRecolor}
                          targetColors={targetColors}
                          getColorHex={getColorHex}
                          embedded
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {isReshape && (
            <div className="card">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-gray-100 p-1">
                <button
                  type="button"
                  onClick={() => setReshapeMode('manual')}
                  className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    reshapeMode === 'manual'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  手动版
                </button>
                <button
                  type="button"
                  onClick={() => setReshapeMode('auto')}
                  className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    reshapeMode === 'auto'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  自动版
                </button>
              </div>

              {isAutoReshape && (
                <div className="mt-4 space-y-4">
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">想怎么改</h3>
                    <textarea
                      className="input min-h-[92px] resize-y text-base"
                      value={autoReshapeIntent}
                      onChange={(e) => {
                        setAutoReshapeIntent(e.target.value);
                        setSelectedAutoQuick('');
                      }}
                      placeholder="直接说人话：比如 袖子换皮革、改短一点、加帽子、下摆做特别一点"
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3 text-xs font-medium text-gray-500">
                      <div className="flex items-center gap-2">
                        <Sparkles size={13} className="text-brand-500" />
                        适合这件衣服的改法
                      </div>
                      {referenceImage && analysis && (
                        <button
                          type="button"
                          disabled={autoSuggestionLoading}
                          onClick={() => void loadAutoReshapeSuggestions(analysis)}
                          className="flex items-center gap-1 rounded-md border border-brand-100 bg-brand-50 px-2.5 py-1 text-brand-600 transition-colors hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {autoSuggestionLoading ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : autoReshapeSuggestions.length > 0 ? (
                            <RefreshCw size={13} />
                          ) : (
                            <Sparkles size={13} />
                          )}
                          {autoReshapeSuggestions.length > 0 ? '重新生成' : '生成适合改法'}
                        </button>
                      )}
                    </div>
                    {!referenceImage ? (
                      <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-4 text-center text-sm text-gray-400">
                        上传图片后先做 AI 分析，再生成适合这件款的改法
                      </div>
                    ) : analyzing ? (
                      <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-4 text-center text-sm text-gray-400">
                        AI 正在分析衣服，分析完成后可生成推荐改法
                      </div>
                    ) : !analysis ? (
                      <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-4 text-center text-sm text-gray-400">
                        等参考图分析完成后，可生成适合这件衣服的改法；如果分析失败，请改用手动描述生成
                      </div>
                    ) : autoSuggestionLoading ? (
                      <div className="rounded-lg bg-brand-50 px-3 py-4 text-sm text-brand-700 flex items-center justify-center gap-2">
                        <Loader2 size={16} className="animate-spin" />
                        AI 正在生成适合这件款的改法...
                      </div>
                    ) : autoReshapeSuggestions.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {autoReshapeSuggestions.map((item) => (
                          <button
                            key={item.prompt}
                            type="button"
                            onClick={() => applyAutoReshapeIntent(item)}
                            className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm transition-colors ${
                              selectedAutoQuick === item.label
                                ? 'border-brand-500 bg-brand-50 text-brand-700'
                                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                            }`}
                            title={item.prompt}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-4 text-center text-sm text-gray-400">
                        没拿到推荐时，可以直接输入想法或使用下面的通用按钮
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-medium text-gray-500">通用按钮</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {RESHAPE_AUTO_FALLBACKS.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => applyAutoReshapeIntent(item)}
                          className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm transition-colors ${
                            selectedAutoQuick === item.label
                              ? 'border-brand-500 bg-brand-50 text-brand-700'
                              : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 加卖点专用 */}
          {isAddElement && (
            <div className="card">
              <div className="grid grid-cols-2 gap-2 rounded-lg bg-gray-100 p-1">
                <button
                  type="button"
                  onClick={() => setAddElementMode('manual')}
                  className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    addElementMode === 'manual'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  手动版
                </button>
                <button
                  type="button"
                  onClick={() => setAddElementMode('auto')}
                  className={`rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    addElementMode === 'auto'
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  自动版
                </button>
              </div>

              {isAutoAddElement ? (
                <div className="mt-4 space-y-4">
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">想加什么卖点</h3>
                    <textarea
                      className="input min-h-[92px] resize-y text-base"
                      value={autoAddElementIntent}
                      onChange={(e) => {
                        setAutoAddElementIntent(e.target.value);
                        setSelectedAddElementQuick('');
                      }}
                      placeholder="直接说人话：比如 胸前加美式字母、背后加刺绣、加金属扣、满印小花"
                    />
                  </div>

                  <div>
                    <div className="mb-2 flex items-center justify-between gap-3 text-xs font-medium text-gray-500">
                      <div className="flex items-center gap-2">
                        <Sparkles size={13} className="text-brand-500" />
                        适合这件衣服的卖点
                      </div>
                      {referenceImage && analysis && (
                        <button
                          type="button"
                          disabled={addElementSuggestionLoading}
                          onClick={() => void loadAutoAddElementSuggestions(analysis)}
                          className="flex items-center gap-1 rounded-md border border-brand-100 bg-brand-50 px-2.5 py-1 text-brand-600 transition-colors hover:bg-brand-100 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          {addElementSuggestionLoading ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : autoAddElementSuggestions.length > 0 ? (
                            <RefreshCw size={13} />
                          ) : (
                            <Sparkles size={13} />
                          )}
                          {autoAddElementSuggestions.length > 0 ? '重新生成' : '生成适合卖点'}
                        </button>
                      )}
                    </div>
                    {!referenceImage ? (
                      <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-4 text-center text-sm text-gray-400">
                        上传图片后先做 AI 分析，再生成适合这件款的卖点
                      </div>
                    ) : analyzing ? (
                      <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-4 text-center text-sm text-gray-400">
                        AI 正在分析衣服，分析完成后可生成推荐卖点
                      </div>
                    ) : !analysis ? (
                      <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-4 text-center text-sm text-gray-400">
                        等参考图分析完成后，可生成适合这件衣服的卖点；如果分析失败，请改用手动描述生成
                      </div>
                    ) : addElementSuggestionLoading ? (
                      <div className="rounded-lg bg-brand-50 px-3 py-4 text-sm text-brand-700 flex items-center justify-center gap-2">
                        <Loader2 size={16} className="animate-spin" />
                        AI 正在生成适合这件款的卖点...
                      </div>
                    ) : autoAddElementSuggestions.length > 0 ? (
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {autoAddElementSuggestions.map((item) => (
                          <button
                            key={item.prompt}
                            type="button"
                            onClick={() => {
                              setSelectedAddElementQuick(item.label);
                              setAutoAddElementIntent(item.prompt);
                              setError('');
                            }}
                            className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm transition-colors ${
                              selectedAddElementQuick === item.label
                                ? 'border-brand-500 bg-brand-50 text-brand-700'
                                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                            }`}
                            title={item.prompt}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-4 text-center text-sm text-gray-400">
                        没拿到推荐时，可以直接输入想法或使用下面的通用按钮
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="mb-2 text-xs font-medium text-gray-500">通用按钮</div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {ADD_ELEMENT_AUTO_FALLBACKS.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => {
                            setSelectedAddElementQuick(item.label);
                            setAutoAddElementIntent(item.prompt);
                            setError('');
                          }}
                          className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm transition-colors ${
                            selectedAddElementQuick === item.label
                              ? 'border-brand-500 bg-brand-50 text-brand-700'
                              : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          )}

          {/* 第二张图（两款合一时使用） */}
          {feature === 'fusion' && (
            <div className="card">
              <h3 className="font-semibold text-gray-900 mb-3">第二张参考图（图 B）</h3>
              {secPreview ? (
                <div className="relative">
                  <div className="aspect-[4/3] rounded-lg overflow-hidden bg-gray-100">
                    <img src={secPreview} alt="第二张图" className="w-full h-full object-contain" />
                  </div>

                </div>
              ) : (
                <div
                  className="border-2 border-dashed border-gray-300 rounded-lg p-5 text-center cursor-pointer hover:border-brand-400 transition-colors"
                  onClick={() => secFileRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => handleDrop(e, true)}
                >
                  <ImageIcon size={24} className="mx-auto text-gray-400 mb-1" />
                  <p className="text-sm text-gray-500">上传第二款，提取可融合的结构、元素和风格</p>
                  <p className="text-xs text-gray-400 mt-1">支持 JPG、PNG、WEBP（最大 10MB）</p>
                  <input
                    ref={secFileRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleFileSelect(f, true);
                    }}
                  />
                </div>
              )}
            </div>
          )}

          {/* 品类 */}
          <CategorySelector
            value={category}
            onChange={setCategory}
            required={requiresCategoryParam}
            allowAutoOption={showsAutoCategoryConfirm}
            title={showsAutoCategoryConfirm ? '品类确认' : '品类'}
          />
          {showsAutoCategoryConfirm && (
            <p className="-mt-3 text-xs text-gray-500">
              不确定就保持 AI判断；如果是套装，请手动选择“套装”，AI 会按完整套装处理。
            </p>
          )}

          {isFusion && (
            <FusionControls
              blendA={fusionBlendA}
              ratios={fusionRatios}
              requirements={requirements}
              onBlendAChange={setFusionBlendA}
              onRequirementsChange={setRequirements}
            />
          )}

          {isSeries && (
            <SeriesControls
              directions={seriesDirectionOptions}
              variations={seriesVariationOptions}
              channels={seriesChannelOptions}
              priceBands={seriesPriceBandOptions}
              audiences={seriesAudienceOptions}
              seasons={seriesSeasonOptions}
              costLevels={seriesCostLevelOptions}
              hookTypes={seriesHookTypeOptions}
              assortments={seriesAssortmentOptions}
              direction={seriesDirection}
              variation={seriesVariation}
              advancedEnabled={seriesAdvancedEnabled}
              channel={seriesChannel}
              priceBand={seriesPriceBand}
              audience={seriesAudience}
              season={seriesSeason}
              costLevel={seriesCostLevel}
              hookType={seriesHookType}
              assortment={seriesAssortment}
              requirements={requirements}
              onDirectionChange={setSeriesDirection}
              onVariationChange={setSeriesVariation}
              onAdvancedEnabledChange={setSeriesAdvancedEnabled}
              onChannelChange={setSeriesChannel}
              onPriceBandChange={setSeriesPriceBand}
              onAudienceChange={setSeriesAudience}
              onSeasonChange={setSeriesSeason}
              onCostLevelChange={setSeriesCostLevel}
              onHookTypeChange={setSeriesHookType}
              onAssortmentChange={setSeriesAssortment}
              onRequirementsChange={setRequirements}
            />
          )}

          {/* 目标色系（仅换色功能） */}
          {isRecolor && (
            <RecolorControls
              targetColors={targetColors}
              recommendedColors={recolorRecommendedColors}
              onApplyRecommendedColors={handleSmartColor}
              selectedColorFamily={selectedColorFamily}
              onSelectedColorFamilyChange={setSelectedColorFamily}
              onCustomTargetColorChange={setCustomTargetColor}
              familiesExpanded={familiesExpanded}
              onFamiliesExpandedChange={setFamiliesExpanded}
              formatPantoneColor={formatPantoneColor}
              getColorHex={getColorHex}
              showCustomColorPicker={showCustomColorPicker}
              onShowCustomColorPickerChange={setShowCustomColorPicker}
              customColors={customColors}
              colorPickerTab={colorPickerTab}
              onColorPickerTabChange={setColorPickerTab}
              customColorSet={customColorSet}
              toggleCustomColor={toggleCustomColor}
              getSwatchAlternate={getSwatchAlternate}
              catalogSearch={catalogSearch}
              onCatalogSearchChange={setCatalogSearch}
              hueTabsRef={hueTabsRef}
              isDragging={isDragging}
              onIsDraggingChange={setIsDragging}
              dragStartX={dragStartX}
              onDragStartXChange={setDragStartX}
              scrollLeft={scrollLeft}
              onScrollLeftChange={setScrollLeft}
              catalogHueFamily={catalogHueFamily}
              onCatalogHueFamilyChange={setCatalogHueFamily}
              catalogColors={catalogColors}
              isPantoneSelected={isPantoneSelected}
              codeToNameMap={codeToNameMap}
              getPantoneAlternate={getPantoneAlternate}
              presetName={presetName}
              onPresetNameChange={setPresetName}
              handleSaveRecolorPreset={handleSaveRecolorPreset}
              recolorPresets={recolorPresets}
              presetsExpanded={presetsExpanded}
              onPresetsExpandedChange={setPresetsExpanded}
              applyRecolorPreset={applyRecolorPreset}
              deleteRecolorPreset={deleteRecolorPreset}
            />
          )}
          {/* 性别/年龄组 */}
          {!isRecolor && !isAutoReshape && !isAutoAddElement && !isChangeMaterial && !isFusion && !isSeries && (
            <GenderSelector value={genderGroup} onChange={(value) => setGenderGroup(value as GenderGroup)} required={requiresManualBaseParams} />
          )}

          {/* 材质 */}
          {!isRecolor && !isAutoReshape && !isAutoAddElement && !isFusion && !isSeries && (
            isChangeMaterial ? (
              <MaterialSelector
                value=""
                onChange={() => {}}
                multiValue={changeMaterialSelection}
                onMultiChange={setChangeMaterialSelection}
                maxMultiSelect={4}
                required
              />
            ) : (
              <MaterialSelector value={material} onChange={setMaterial} required={requiresManualBaseParams} />
            )
          )}

          {/* 加卖点-指定版：老板语言优先，不做粗糙贴图定位 */}
          {isAddElement && addElementMode === 'manual' && (
            <div className="card">
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setAddManualType('element');
                    setPatternSource('library');
                  }}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    addManualType === 'element' && patternSource === 'library'
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  指定卖点方向
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddManualType('element');
                    setPatternSource('ai');
                  }}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    addManualType === 'element' && patternSource === 'ai'
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  局部加细节
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAddManualType('pattern');
                    setPatternSource('upload');
                  }}
                  className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                    addManualType === 'pattern'
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  图案参考融合
                </button>
              </div>

              {addManualType === 'element' && (
                <div className="mt-4 space-y-4">
                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">想强化什么卖点？</h3>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {[
                        '更显瘦',
                        '更甜美',
                        '更高级',
                        '更适合直播',
                        '更有差异化',
                        '更年轻潮流',
                        '更实穿通勤',
                        '更有设计感',
                        '更适合小个子',
                      ].map((item) => (
                        <button
                          key={item}
                          type="button"
                          onClick={() => {
                            const current = requirements
                              .split('、')
                              .map((text) => text.trim())
                              .filter(Boolean);
                            const next = current.includes(item)
                              ? current.filter((text) => text !== item)
                              : [...current, item];
                            setRequirements(next.join('、'));
                          }}
                          className={`rounded-lg border px-3 py-2 text-sm transition-colors ${
                            requirements.includes(item)
                              ? 'border-brand-500 bg-brand-50 text-brand-700'
                              : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                          }`}
                        >
                          {item}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">可以加在哪些位置？</h3>
                    <div className="flex flex-wrap gap-2">
                      {['AI判断位置', '领口', '袖口', '胸前', '腰部', '下摆', '背部', '肩部', '口袋附近'].map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => setPatternPosition(pos)}
                          className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                            patternPosition === pos
                              ? 'bg-brand-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">局部细节类型（可选）</h3>
                    <div className="flex flex-wrap gap-2">
                    {ADD_ON_ELEMENTS.map((el) => (
                      <button
                        key={el.key}
                        type="button"
                        onClick={() => {
                          const isSelected = selectedElements.includes(el.key);
                          setSelectedElements(
                            isSelected
                              ? selectedElements.filter((k) => k !== el.key)
                              : [...selectedElements, el.key],
                          );
                        }}
                        className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                          selectedElements.includes(el.key)
                            ? 'bg-brand-600 text-white'
                            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                        }`}
                      >
                        {el.label}
                      </button>
                    ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">补充说明</h3>
                    <textarea
                      className="input min-h-[76px] resize-y"
                      value={patternDescription}
                      onChange={(e) => setPatternDescription(e.target.value)}
                      placeholder="例如：袖口加一点抽绳，直播间好讲；胸前加小面积刺绣，不要太夸张"
                    />
                  </div>
                </div>
              )}

              {addManualType === 'pattern' && (
                <div className="mt-4 space-y-4">
                  <div className="rounded-lg border border-amber-100 bg-amber-50/60 p-3 text-sm text-amber-800">
                    图案参考融合会让 AI 参考图案风格和大致位置，自然融合到衣服上；不做像贴图工具一样的精准定位。
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">大致位置</h3>
                    <div className="flex flex-wrap gap-2">
                      {PATTERN_POSITIONS.map((pos) => (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => setPatternPosition(pos)}
                          className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                            patternPosition === pos
                              ? 'bg-brand-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {pos}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-semibold text-gray-900 mb-2">图案来源</h3>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { key: 'ai', label: 'AI生成' },
                        { key: 'upload', label: '上传图案' },
                        { key: 'library', label: '图案库' },
                      ].map((item) => (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => {
                            const nextSource = item.key as PatternSource;
                            setPatternSource(nextSource);
                          }}
                          className={`rounded-lg border px-3 py-2 text-sm transition-colors ${
                            patternSource === item.key
                              ? 'border-brand-500 bg-brand-50 text-brand-700'
                              : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
                          }`}
                        >
                          {item.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {patternSource === 'upload' && (
                    <div>
                      {secPreview ? (
                        <div className="relative rounded-lg border border-gray-200 bg-gray-50 overflow-hidden">
                          <img src={secPreview} alt="图案参考" className="w-full max-h-[220px] object-contain" />
                        </div>
                      ) : (
                        <div
                          className="border-2 border-dashed border-gray-300 rounded-lg p-5 text-center cursor-pointer hover:border-brand-400 transition-colors"
                          onClick={() => secFileRef.current?.click()}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={(e) => handleDrop(e, true)}
                        >
                          <ImageIcon size={24} className="mx-auto text-gray-400 mb-1" />
                          <p className="text-sm text-gray-500">上传图案、Logo 或花型参考</p>
                          <p className="mt-1 text-xs text-gray-400">AI会参考风格，不做机械贴图</p>
                          <input
                            ref={secFileRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) handleFileSelect(f, true);
                            }}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {patternSource === 'library' && (
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-2">选择图案方向</h3>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {PATTERN_LIBRARY.map((item) => (
                          <button
                            key={item.label}
                            type="button"
                            onClick={() => setSelectedPatternLibrary(item.prompt)}
                            className={`min-h-[38px] rounded-lg border px-2 py-2 text-sm transition-colors ${
                              selectedPatternLibrary === item.prompt
                                ? 'border-brand-500 bg-brand-50 text-brand-700'
                                : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                            }`}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {patternSource === 'ai' && (
                    <div>
                      <h3 className="font-semibold text-gray-900 mb-2">图案描述</h3>
                      <textarea
                        className="input min-h-[76px] resize-y"
                        value={patternDescription}
                        onChange={(e) => setPatternDescription(e.target.value)}
                        placeholder="例如：美式复古字母、可爱小熊、国潮龙纹、黑白小花满印"
                      />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* AI智能分析多样性选项 */}
          {!isRecolor && !isAutoReshape && !isAddElement && !isChangeMaterial && !isFusion && !isSeries && (
            <div className="card">
              <button
                type="button"
                onClick={() => setDiversityExpanded(!diversityExpanded)}
                className="w-full flex items-center justify-between gap-3 text-left"
              >
                <div>
                  <h3 className="font-semibold text-gray-900">款式多样性选项（可选）</h3>
                  <p className="text-xs text-gray-500 mt-1">勾选后可让AI生成更多样化的款式建议</p>
                </div>
                {diversityExpanded ? (
                  <ChevronUp size={18} className="text-gray-400 shrink-0" />
                ) : (
                  <ChevronDown size={18} className="text-gray-400 shrink-0" />
                )}
              </button>

              {diversityExpanded && (
                <div className="mt-4 animate-expand-down">
                  {/* 跨风格融合 */}
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">跨风格融合</h4>
                    <div className="flex flex-wrap gap-2">
                      {['休闲', '正式', '运动', '复古', '前卫', '街头', '极简', '浪漫', '民族风', '朋克'].map((style) => (
                        <button
                          key={style}
                          onClick={() => toggleStyle(style)}
                          className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                            selectedStyles.includes(style)
                              ? 'bg-brand-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {style}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 跨品类创新 */}
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">跨品类创新</h4>
                    <div className="flex flex-wrap gap-2">
                      {['连衣裙', '裤子', '半身裙', '短裤', '马甲', '披肩', '斗篷', '套装', '卫衣', '衬衫'].map((cat) => (
                        <button
                          key={cat}
                          onClick={() => toggleCategory(cat)}
                          className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                            selectedCategories.includes(cat)
                              ? 'bg-brand-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 多场景应用 */}
                  <div className="mb-4">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">多场景应用</h4>
                    <div className="flex flex-wrap gap-2">
                      {['日常', '职场', '派对', '运动', '度假', '约会', '旅行', '居家', '户外', '晚宴'].map((scene) => (
                        <button
                          key={scene}
                          onClick={() => toggleScene(scene)}
                          className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                            selectedScenes.includes(scene)
                              ? 'bg-brand-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {scene}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* 材质混搭 */}
                  <div className="mb-2">
                    <h4 className="text-sm font-medium text-gray-700 mb-2">材质混搭</h4>
                    <div className="flex flex-wrap gap-2">
                      {['牛仔', '丝绸', '皮革', '针织', '蕾丝', '雪纺', '棉麻', '羊毛', '绒面', '薄纱', '网眼', '亮片'].map((mat) => (
                        <button
                          key={mat}
                          onClick={() => toggleMaterial(mat)}
                          className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${
                            selectedMaterials.includes(mat)
                              ? 'bg-brand-600 text-white'
                              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                          }`}
                        >
                          {mat}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 需求描述 */}
          {!isFusion && !isSeries && !isAutoReshape && !isAutoAddElement && <div className="card">
            <h3 className="font-semibold text-gray-900 mb-2">
              {isRecolor ? '补充说明（可选）' : '改款需求（可选）'}
            </h3>
            <textarea
              className="input min-h-[80px] resize-y"
              value={requirements}
              onChange={(e) => setRequirements(e.target.value)}
              placeholder={isRecolor ? '例如：保留白色条纹，只把主体换成酒红色' : '详细描述您的改款需求...'}
            />
          </div>}

          {/* 手动改版型：生成可选方案 */}
          {!isRecolor && !isAutoReshape && !isAddElement && !isChangeMaterial && !isFusion && !isSeries && (
            <>
              <button
                onClick={handleAiAnalyze}
                disabled={!referenceImage || !category || aiAnalysisLoading || missingManualBaseParams}
                className="w-full py-3 rounded-lg border-2 border-brand-500 text-brand-600 font-medium hover:bg-brand-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {aiAnalysisLoading ? (
                  <><Loader2 size={20} className="animate-spin" /> 正在生成方案...</>
                ) : (
                  <><Sparkles size={20} /> 生成40个改款方案</>
                )}
              </button>
            </>
          )}

          {/* AI智能分析款式选择 */}
          {!isRecolor && !isAutoReshape && !isAddElement && !isChangeMaterial && !isFusion && !isSeries && (
            <AiVariantPicker
              variants={aiAnalysisResults}
              selectedVariants={selectedVariants}
              onToggleVariant={toggleVariantSelection}
            />
          )}

          {/* 错误提示 */}
          {error && (
            <div className="text-red-500 text-sm bg-red-50 rounded-lg p-3">{getFriendlyError(error, '生成失败，请稍后重试')}</div>
          )}

          {missingManualBaseParams && (
            <div className="text-amber-700 text-sm bg-amber-50 rounded-lg p-3">
              手动模式需要先选择适用人群、品类和材质，才能进行 AI 分析或生成。
            </div>
          )}

          {!missingManualBaseParams && missingCategoryParam && (
            <div className="text-amber-700 text-sm bg-amber-50 rounded-lg p-3">
              请先选择品类，让 AI 明确当前是在处理上衣、下装、套装还是其他单品。
            </div>
          )}

          {isManualReshape && !missingManualBaseParams && manualReshapeMissingAiVariants && (
            <div className="text-amber-700 text-sm bg-amber-50 rounded-lg p-3">
              改个版型手动版需要先生成40种改款方案后才能生成。
            </div>
          )}

          {isManualReshape && !missingManualBaseParams && manualReshapeMissingVariantSelection && (
            <div className="text-amber-700 text-sm bg-amber-50 rounded-lg p-3">
              请从 AI 推荐方案中至少选择1个款式，最多选择4个款式生成同画布方案。
            </div>
          )}

          {/* 提交按钮 */}
          <button
            onClick={handleSubmit}
            disabled={submitDisabled}
            className="btn btn-primary w-full py-3 text-lg"
          >
            {submitting ? (
              <><Loader2 size={20} className="animate-spin" /> 提交中...</>
            ) : isGenerating ? (
              <><Loader2 size={20} className="animate-spin" /> 正在出图...</>
            ) : isTerminal ? (
              <>
                 <Sparkles size={20} /> {retrySubmitLabel}（{featConfig?.defaultPointsCost} 积分）
              </>
            ) : (
              <>
                 <Sparkles size={20} /> {primarySubmitLabel}（{featConfig?.defaultPointsCost} 积分）
              </>
            )}
          </button>
        </div>

        <div className="lg:col-span-2">
          <ResultPanel
            isGenerating={isGenerating}
            historyLength={history.length}
            taskStatus={taskStatus}
            taskId={taskId}
            isTerminal={isTerminal}
            taskResult={taskResult}
            isRecolor={isRecolor}
            isFusion={isFusion}
            isSeries={isSeries}
            isAutoReshape={isAutoReshape}
            analysis={analysis}
            targetColorSummary={targetColorSummary}
            targetColors={targetColors}
            fusionBlendA={fusionBlendA}
            fusionRatios={fusionRatios}
            requirements={requirements}
            selectedSeriesDirectionLabel={selectedSeriesDirection.label}
            selectedSeriesVariationLabel={selectedSeriesVariation.label}
            selectedSeriesChannelLabel={seriesAdvancedEnabled ? selectedSeriesChannel.label : undefined}
            selectedSeriesPriceBandLabel={seriesAdvancedEnabled ? selectedSeriesPriceBand.label : undefined}
            selectedSeriesAudienceLabel={seriesAdvancedEnabled ? selectedSeriesAudience.label : undefined}
            selectedSeriesSeasonLabel={seriesAdvancedEnabled ? selectedSeriesSeason.label : undefined}
            selectedSeriesCostLevelLabel={seriesAdvancedEnabled ? selectedSeriesCostLevel.label : undefined}
            selectedSeriesHookTypeLabel={seriesAdvancedEnabled ? selectedSeriesHookType.label : undefined}
            selectedSeriesAssortmentLabel={seriesAdvancedEnabled ? selectedSeriesAssortment.label : undefined}
            category={category}
            material={material}
            silhouette={silhouette}
            autoReshapeIntent={autoReshapeIntent}
            selectedElementLabels={selectedElementLabels}
            bossPlanItems={bossPlanItems}
            variantLabels={selectedVariantLabels}
            emptyPrompt="开始生成"
            onPreview={setPreviewImage}
            onDownload={() => handleDownload()}
            onWorkbench={() => navigate(`/workbench/${taskResult.id}`)}
            onRegenerate={handleRegenerate}
            onReset={handleReset}
            getCategoryLabel={getCategoryLabel}
          />
        </div>
      </div>

      <ImagePreviewPortal open={!!previewImage} src={previewImage || ''} alt="放大预览" onClose={() => setPreviewImage(null)} />
      </div>
    </div>
    </div>
  );
}
