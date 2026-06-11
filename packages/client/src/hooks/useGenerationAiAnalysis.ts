import { useCallback, useEffect, useRef, useState } from 'react';
import { aiAnalyzeVariants, unwrapApiData } from '../api/client';
import { useToast } from '../components/common/ToastProvider';
import { useAuth } from '../contexts/AuthContext';
import { cleanSuggestionText, suggestionLabel } from '../utils/text';
import type { AnalysisResult, ReshapeAutoIntent } from '../features/generation/types';

const MAX_SELECTED_VARIANTS = 4;

export interface DiversityOptions {
  selectedStyles: string[];
  selectedCategories: string[];
  selectedScenes: string[];
  selectedMaterials: string[];
}

export interface DiversityToggleApi {
  toggleStyle: (value: string) => void;
  toggleCategory: (value: string) => void;
  toggleScene: (value: string) => void;
  toggleMaterial: (value: string) => void;
}

export interface UseGenerationAiAnalysisReturn extends DiversityToggleApi {
  // 智能分析结果
  aiAnalysisLoading: boolean;
  aiAnalysisResults: string[];
  selectedVariants: number[];

  // 多样性选项（跨风格 / 跨品类 / 多场景 / 材质混搭）
  diversity: DiversityOptions;
  diversityExpanded: boolean;
  setDiversityExpanded: React.Dispatch<React.SetStateAction<boolean>>;

  // 操作
  toggleVariantSelection: (index: number) => void;
  setAiAnalysisResults: (results: string[]) => void;
  setSelectedVariants: (variants: number[]) => void;
  setSelectedStyles: (values: string[]) => void;
  setSelectedCategories: (values: string[]) => void;
  setSelectedScenes: (values: string[]) => void;
  setSelectedMaterials: (values: string[]) => void;

  // 智能分析主入口
  analyze: (params: {
    referenceImageId: string | null;
    category: string;
    genderGroup: string;
    material?: string;
    requirements?: string;
  }) => Promise<void>;

  // 重置
  reset: () => void;
}

/**
 * AI 智能分析 hook。
 *
 * 状态：
 * - 智能分析（4 个 useState）：loading / results / selectedVariants / diversityExpanded
 * - 多样性（4 个 useState）：selectedStyles / Categories / Scenes / Materials
 *
 * 操作：
 * - analyze() — 智能分析主入口
 * - toggleStyle/Category/Scene/Material() — 多样性 chip 切换
 * - toggleVariantSelection() — 款式选择（最多 4 个）
 * - reset() — 清空所有状态
 *
 * 与 GenerationPage 顶层解耦点：
 * - 错误提示：通过 onError 回调注入（页面层负责 setError）
 * - 加载分析：loadSharedAnalysis 通过 ensureAnalysis 回调注入（避免 hook 直接 import 业务侧工具）
 * - 颜色应用：applyRecommendedColors 通过 onAnalysisReady 回调注入
 */
export function useGenerationAiAnalysis(options: {
  onError?: (msg: string) => void;
  ensureAnalysis?: () => Promise<AnalysisResult | null>;
  onAnalysisReady?: (analysis: AnalysisResult) => void;
} = {}): UseGenerationAiAnalysisReturn {
  const { onError, ensureAnalysis, onAnalysisReady } = options;
  const toast = useToast();
  const { refreshUser } = useAuth();

  // BUG-7 修复：把会变化的回调镜像到 ref，effect 读 ref 而非 deps 进 callback
  // 避免 GenerationPage 父组件 render 引发 onAnalysisReady 引用变化 → analyze 重建 → 子组件 useCallback 重建
  const onErrorRef = useRef(onError);
  const onAnalysisReadyRef = useRef(onAnalysisReady);
  const ensureAnalysisRef = useRef(ensureAnalysis);
  useEffect(() => { onErrorRef.current = onError; }, [onError]);
  useEffect(() => { onAnalysisReadyRef.current = onAnalysisReady; }, [onAnalysisReady]);
  useEffect(() => { ensureAnalysisRef.current = ensureAnalysis; }, [ensureAnalysis]);

  // ---- AI 智能分析 ----
  const [aiAnalysisLoading, setAiAnalysisLoading] = useState(false);
  const [aiAnalysisResults, setAiAnalysisResults] = useState<string[]>([]);
  const [selectedVariants, setSelectedVariants] = useState<number[]>([]);

  // ---- 多样性选项 ----
  const [selectedStyles, setSelectedStyles] = useState<string[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [selectedScenes, setSelectedScenes] = useState<string[]>([]);
  const [selectedMaterials, setSelectedMaterials] = useState<string[]>([]);
  const [diversityExpanded, setDiversityExpanded] = useState(false);

  const toggleStyle = useCallback((value: string) => {
    setSelectedStyles((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }, []);
  const toggleCategory = useCallback((value: string) => {
    setSelectedCategories((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }, []);
  const toggleScene = useCallback((value: string) => {
    setSelectedScenes((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }, []);
  const toggleMaterial = useCallback((value: string) => {
    setSelectedMaterials((prev) => (prev.includes(value) ? prev.filter((v) => v !== value) : [...prev, value]));
  }, []);

  const toggleVariantSelection = useCallback((index: number) => {
    setSelectedVariants((prev) => {
      if (prev.includes(index)) return prev.filter((i) => i !== index);
      if (prev.length >= MAX_SELECTED_VARIANTS) {
        onErrorRef.current?.(`最多只能选择 ${MAX_SELECTED_VARIANTS} 个款式`);
        return prev;
      }
      return [...prev, index];
    });
  }, []);  // 读 ref 不再依赖 onError

  const analyze = useCallback(
    async (params: {
      referenceImageId: string | null;
      category: string;
      genderGroup: string;
      material?: string;
      requirements?: string;
    }) => {
      if (!params.referenceImageId) {
        onErrorRef.current?.('请先上传参考图片');
        return;
      }
      if (!params.category) {
        onErrorRef.current?.('请选择品类');
        return;
      }

      setAiAnalysisLoading(true);
      setAiAnalysisResults([]);
      setSelectedVariants([]);

      try {
        // 确保有 analysis：优先用现有，否则调 ensureAnalysis 拉取
        let baseAnalysis: AnalysisResult | null = null;
        if (ensureAnalysisRef.current) {
          baseAnalysis = await ensureAnalysisRef.current();
        }
        if (baseAnalysis) {
          onAnalysisReadyRef.current?.(baseAnalysis);
        }

        const res = await aiAnalyzeVariants({
          purpose: 'reshape',
          genderGroup: params.genderGroup || undefined,
          category: params.category,
          material: params.material || undefined,
          requirements: params.requirements || undefined,
          selectedStyles: selectedStyles.length > 0 ? selectedStyles : undefined,
          selectedCategories: selectedCategories.length > 0 ? selectedCategories : undefined,
          selectedScenes: selectedScenes.length > 0 ? selectedScenes : undefined,
          selectedMaterials: selectedMaterials.length > 0 ? selectedMaterials : undefined,
        });
        refreshUser().catch(() => toast.warn('积分同步失败，请稍后刷新'));
        const data = unwrapApiData<{ variants?: string[] }>(res);
        setAiAnalysisResults(data?.variants ?? []);
      } catch (err: any) {
        onErrorRef.current?.(err?.message || 'AI分析失败，请重试');
        toast.error(`AI 分析失败：${err?.message || '请稍后重试'}`);
      } finally {
        setAiAnalysisLoading(false);
      }
    },
    // 移除 onError / onAnalysisReady / ensureAnalysis deps；保留 selectedXxx 因为是 state
    [refreshUser, selectedCategories, selectedMaterials, selectedScenes, selectedStyles, toast],
  );

  const reset = useCallback(() => {
    setAiAnalysisResults([]);
    setSelectedVariants([]);
    setSelectedStyles([]);
    setSelectedCategories([]);
    setSelectedScenes([]);
    setSelectedMaterials([]);
    setDiversityExpanded(false);
    setAiAnalysisLoading(false);
  }, []);

  return {
    aiAnalysisLoading,
    aiAnalysisResults,
    selectedVariants,
    diversity: {
      selectedStyles,
      selectedCategories,
      selectedScenes,
      selectedMaterials,
    },
    diversityExpanded,
    setDiversityExpanded,
    toggleStyle,
    toggleCategory,
    toggleScene,
    toggleMaterial,
    toggleVariantSelection,
    setAiAnalysisResults,
    setSelectedVariants,
    setSelectedStyles,
    setSelectedCategories,
    setSelectedScenes,
    setSelectedMaterials,
    analyze,
    reset,
  };
}

// 重导出供外部使用 ReshapeAutoIntent 类型
export type { ReshapeAutoIntent };
