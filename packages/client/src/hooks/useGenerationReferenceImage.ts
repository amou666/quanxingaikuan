import { useCallback, useEffect, useRef, useState } from 'react';
import {
  analyzeImage,
  getImage,
  uploadImage,
  unwrapApiData,
} from '../api/client';
import { useToast } from '../components/common/ToastProvider';
import type { AnalysisResult, ImageAsset } from '@fashionai/shared';
import { isReferenceSelectableRole } from '@fashionai/shared/src/constants';

export type ReferenceAnalysisStatus = 'idle' | 'analyzing' | 'ready' | 'failed';

const parseCachedAnalysis = (value?: string | null): AnalysisResult | null => {
  if (!value) return null;
  try {
    return JSON.parse(value) as AnalysisResult;
  } catch {
    return null;
  }
};

export interface UseGenerationReferenceImageOptions {
  activeStyleId?: string | null;
  /** 预选图 ID（来自首页 / ActiveStyleContext）。 */
  preselectImageId?: string | null;
  /** 预选图对象（刚提取/上传后跳转时可直接使用，避免再按 ID 拉取一次失败）。 */
  preselectImage?: ImageAsset | null;
  /**
   * 是否允许二次参考图（融合 / 图案吸附等场景需要）。
   * 关闭后 upload() 不接受 isSecondary=true 的调用。
   */
  enableSecondary?: boolean;
  /**
   * 强制二次图所属项目 ID（用于融合 / 图案吸附时把次图挂到主图项目下）。
   * 不传则用 activeStyleId。
   */
  secondaryProjectId?: string | null;
}

export interface UseGenerationReferenceImageReturn {
  // ---- 主参考图 ----
  referenceImage: ImageAsset | null;
  preview: string | null;
  uploading: boolean;
  analyzing: boolean;
  analysisStatus: ReferenceAnalysisStatus;
  analysisError: string;
  analysis: AnalysisResult | null;
  upload: (file: File) => Promise<ImageAsset | null>;
  analyze: (options?: { silent?: boolean }) => Promise<AnalysisResult | null>;
  /** 主动设置主参考图（从 cache 恢复 / 切项目时用）。 */
  setReferenceImage: (image: ImageAsset | null) => void;
  setPreview: (preview: string | null) => void;
  setAnalysis: (analysis: AnalysisResult | null) => void;

  // ---- 预选图加载状态（供父组件骨架屏 / 兜底使用） ----
  /** 正在尝试加载 preselectImageId。 */
  preselectLoading: boolean;
  /** 加载 preselectImageId 失败（图片已失效 / 网络错误），父组件应降级到上传区。 */
  preselectFailed: boolean;
  /** 父组件可主动重新触发预选图加载（用户点\"重试\"时调用）。 */
  retryPreselect: () => void;

  // ---- 二次参考图（融合 / 图案吸附） ----
  secondaryImage: ImageAsset | null;
  secPreview: string | null;
  secUploading: boolean;
  setSecondaryImage: (image: ImageAsset | null) => void;
  setSecPreview: (preview: string | null) => void;
  uploadSecondary: (file: File, options?: { role?: string }) => Promise<ImageAsset | null>;
  clearSecondary: () => void;

  // ---- 状态机重置 ----
  reset: () => void;
  resetAll: () => void;
}

/**
 * "图片准备阶段"统一封装：
 * - 上传主图 / 次图
 * - 预选图恢复
 * - AI 分析（自动 or 手动）
 * - 状态机重置
 * - 主动 setter（让父组件从 cache 恢复 / 切换项目时写入）
 *
 * 错误一律 toast，不再静默。
 */
export function useGenerationReferenceImage(
  options: UseGenerationReferenceImageOptions = {},
): UseGenerationReferenceImageReturn {
  const {
    activeStyleId,
    preselectImageId,
    preselectImage,
    enableSecondary = true,
    secondaryProjectId,
  } = options;
  const toast = useToast();

  // ---- 主图 state (必须先声明，effect 才能引用) ----
  const [referenceImage, setReferenceImage] = useState<ImageAsset | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisStatus, setAnalysisStatus] = useState<ReferenceAnalysisStatus>('idle');
  const [analysisError, setAnalysisError] = useState('');
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const autoAnalyzeImageIdRef = useRef<string | null>(null);

  // 预选图防 React StrictMode 双调用 + 失败可重试
  const preselectHandledRef = useRef<string | null>(null);
  // 镜像 referenceImage 到 ref：让 effect 不再依赖 referenceImage，避免用户上传新图时 effect 重跑
  const referenceImageIdRef = useRef<string | null>(null);
  const referenceImageProjectIdRef = useRef<string | null>(null);
  useEffect(() => {
    referenceImageIdRef.current = referenceImage?.id ?? null;
    referenceImageProjectIdRef.current = referenceImage?.styleProjectId ?? null;
  }, [referenceImage]);

  const [preselectLoading, setPreselectLoading] = useState(false);
  const [preselectFailed, setPreselectFailed] = useState(false);
  const [preselectNonce, setPreselectNonce] = useState(0); // 点重试时 bump，强制 effect 再跑

  const canUsePreselectedImage = useCallback((image: ImageAsset | null | undefined) => {
    if (!image?.id) return false;
    if (!isReferenceSelectableRole(image.role)) return false;
    if (activeStyleId && image.styleProjectId && image.styleProjectId !== activeStyleId) return false;
    return true;
  }, [activeStyleId]);

  // ---- 次图 state ----
  const [secondaryImage, setSecondaryImage] = useState<ImageAsset | null>(null);
  const [secPreview, setSecPreview] = useState<string | null>(null);
  const [secUploading, setSecUploading] = useState(false);

  // ---- 通用 setter 包装（暴露给父组件用于 cache 恢复） ----
  const setReferenceImageExternal = useCallback((image: ImageAsset | null) => {
    setReferenceImage(image);
    const cached = parseCachedAnalysis(image?.analysisResult);
    setAnalysis(cached);
    setAnalysisError('');
    setAnalysisStatus(cached ? 'ready' : 'idle');
    if (!image) autoAnalyzeImageIdRef.current = null;
  }, []);

  const setPreviewExternal = useCallback((next: string | null) => {
    setPreview(next);
  }, []);

  const setAnalysisExternal = useCallback((next: AnalysisResult | null) => {
    setAnalysis(next);
    setAnalysisError('');
    setAnalysisStatus(next ? 'ready' : 'idle');
  }, []);

  // ---- 上传主图 ----
  const upload = useCallback(
    async (file: File): Promise<ImageAsset | null> => {
      if (uploading) return null;
      setUploading(true);
      setAnalysis(null);
      setAnalysisError('');
      setAnalysisStatus('idle');
      const localPreview = URL.createObjectURL(file);
      setPreview(localPreview);
      try {
        const res = await uploadImage(file, {
          styleProjectId: activeStyleId || undefined,
          createProject: !activeStyleId,
        });
        const img = unwrapApiData<ImageAsset>(res);
        setReferenceImage(img);
        const cached = parseCachedAnalysis(img?.analysisResult);
        setAnalysis(cached);
        setAnalysisStatus(cached ? 'ready' : 'idle');
        if (img?.filePath) {
          setPreview(`/uploads/${img.filePath}`);
        }
        return img ?? null;
      } catch (err: any) {
        setPreview(null);
        toast.error(`图片上传失败：${err?.message || '请稍后重试'}`);
        throw err;
      } finally {
        setUploading(false);
        try {
          URL.revokeObjectURL(localPreview);
        } catch {
          /* noop */
        }
      }
    },
    [activeStyleId, toast, uploading],
  );

  // ---- 上传次图 ----
  const uploadSecondary = useCallback(
    async (file: File, uploadOptions: { role?: string } = {}) => {
      if (!enableSecondary) {
        toast.warn('当前功能不支持二次参考图');
        return null;
      }
      if (secUploading) return null;
      setSecUploading(true);
      const localPreview = URL.createObjectURL(file);
      setSecPreview(localPreview);
      try {
        const res = await uploadImage(file, {
          styleProjectId: secondaryProjectId || activeStyleId || referenceImageProjectIdRef.current || undefined,
          role: uploadOptions.role || 'secondary_reference',
          createProject: !activeStyleId && !referenceImageProjectIdRef.current,
        });
        const img = unwrapApiData<ImageAsset>(res);
        setSecondaryImage(img);
        if (img?.filePath) {
          setSecPreview(`/uploads/${img.filePath}`);
        }
        return img ?? null;
      } catch (err: any) {
        setSecPreview(null);
        toast.error(`次图上传失败：${err?.message || '请稍后重试'}`);
        throw err;
      } finally {
        setSecUploading(false);
        try {
          URL.revokeObjectURL(localPreview);
        } catch {
          /* noop */
        }
      }
      return null;
    },
    [activeStyleId, enableSecondary, secUploading, secondaryProjectId, toast],
  );

  // ---- AI 分析 ----
  const analyze = useCallback(async (analyzeOptions: { silent?: boolean } = {}): Promise<AnalysisResult | null> => {
    if (!referenceImage) {
      if (!analyzeOptions.silent) toast.warn('请先上传参考图');
      return null;
    }
    if (analyzing) return null;
    setAnalyzing(true);
    setAnalysisStatus('analyzing');
    setAnalysisError('');
    try {
      const res = await analyzeImage(referenceImage.id);
      const data = unwrapApiData<AnalysisResult>(res);
      setAnalysis(data);
      setAnalysisStatus('ready');
      return data;
    } catch (err: any) {
      const message = err?.message || '分析失败，可继续生成或稍后重试';
      setAnalysis(null);
      setAnalysisError(message);
      setAnalysisStatus('failed');
      if (!analyzeOptions.silent) {
        toast.error(`AI 分析失败：${message}`);
      }
      return null;
    } finally {
      setAnalyzing(false);
    }
  }, [analyzing, referenceImage, toast]);

  useEffect(() => {
    if (!referenceImage) {
      setAnalysis(null);
      setAnalysisError('');
      setAnalysisStatus('idle');
      autoAnalyzeImageIdRef.current = null;
      return;
    }

    const cached = parseCachedAnalysis(referenceImage.analysisResult);
    if (cached) {
      setAnalysis(cached);
      setAnalysisError('');
      setAnalysisStatus('ready');
      autoAnalyzeImageIdRef.current = referenceImage.id;
      return;
    }

    if (autoAnalyzeImageIdRef.current === referenceImage.id) return;
    autoAnalyzeImageIdRef.current = referenceImage.id;
    void analyze({ silent: true });
    // analyze intentionally omitted: it changes while analyzing and would retrigger this auto-start effect.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [referenceImage?.id]);

  // ---- 重置主图 ----
  const reset = useCallback(() => {
    setReferenceImage(null);
    setPreview(null);
    setAnalysis(null);
    setAnalysisError('');
    setAnalysisStatus('idle');
    autoAnalyzeImageIdRef.current = null;
  }, []);

  // ---- 重置主图 + 次图 ----
  const resetAll = useCallback(() => {
    setReferenceImage(null);
    setPreview(null);
    setAnalysis(null);
    setAnalysisError('');
    setAnalysisStatus('idle');
    autoAnalyzeImageIdRef.current = null;
    setSecondaryImage(null);
    setSecPreview(null);
  }, []);

  const clearSecondary = useCallback(() => {
    setSecondaryImage(null);
    setSecPreview(null);
  }, []);

  // ---- 预选图恢复 ----
  useEffect(() => {
    if (!preselectImageId) return;
    // 已成功加载过这个 ID → 不重复发请求
    if (preselectHandledRef.current === preselectImageId) return;
    // 刚上传 / 提取后跳转过来的图片对象，优先直接恢复，避免页面间按 ID 再拉取时遇到同步竞态。
    if (preselectImage?.id === preselectImageId) {
      if (!canUsePreselectedImage(preselectImage)) {
        setPreselectLoading(false);
        setPreselectFailed(true);
        toast.warn('预选参考图不可用于当前项目，请重新选择');
        return;
      }
      preselectHandledRef.current = preselectImageId;
      setReferenceImage(preselectImage);
      const cached = parseCachedAnalysis(preselectImage.analysisResult);
      setAnalysis(cached);
      setAnalysisStatus(cached ? 'ready' : 'idle');
      setAnalysisError('');
      setPreview(`/uploads/${preselectImage.filePath}`);
      setPreselectLoading(false);
      setPreselectFailed(false);
      return;
    }
    // 当前 referenceImage 已经是这个 ID（父组件可能从 cache 恢复了）→ 仅打标
    // 读 ref 而非闭包里的 referenceImage，避免 effect 依赖 referenceImage
    if (referenceImageIdRef.current === preselectImageId) {
      preselectHandledRef.current = preselectImageId;
      return;
    }

    setPreselectLoading(true);
    setPreselectFailed(false);

    let cancelled = false;
    // 12s 超时：万一 getImage 卡住，自动降级到上传区，避免骨架屏卡死
    const timeoutId = window.setTimeout(() => {
      if (cancelled) return;
      setPreselectLoading(false);
      setPreselectFailed(true);
      toast.warn('预选参考图加载超时，请重新上传');
    }, 12000);

    getImage(preselectImageId)
      .then((res) => {
        // BUG-13 修复：cancelled 必须在所有 setState 前检查
        if (cancelled) return;
        window.clearTimeout(timeoutId);
        const img = unwrapApiData<ImageAsset | null>(res);
        if (img && img.id) {
          if (!canUsePreselectedImage(img)) {
            setPreselectLoading(false);
            setPreselectFailed(true);
            toast.warn('预选参考图不可用于当前项目，请重新选择');
            return;
          }
          // 关键：只有真正成功后才打标 + 写入 referenceImage
          preselectHandledRef.current = preselectImageId;
          setReferenceImage(img);
          const cached = parseCachedAnalysis(img.analysisResult);
          setAnalysis(cached);
          setAnalysisStatus(cached ? 'ready' : 'idle');
          setAnalysisError('');
          setPreview(`/uploads/${img.filePath}`);
          setPreselectLoading(false);
        } else {
          // 后端返回 200 但 body 为空 / 解析失败 → 视为失败
          setPreselectLoading(false);
          setPreselectFailed(true);
          toast.warn('预选参考图已失效，请重新上传');
        }
      })
      .catch(() => {
        if (cancelled) return;
        window.clearTimeout(timeoutId);
        setPreselectLoading(false);
        setPreselectFailed(true);
        toast.warn('预选参考图加载失败，请重新上传');
      });
    return () => {
      cancelled = true;
      window.clearTimeout(timeoutId);
    };
  }, [canUsePreselectedImage, preselectImage, preselectImageId, preselectNonce, toast]);

  // 父组件 / 用户点"重试"时调用
  const retryPreselect = useCallback(() => {
    if (!preselectImageId) return;
    preselectHandledRef.current = null; // 清掉成功标记
    setPreselectFailed(false);
    setPreselectLoading(true);
    setPreselectNonce((n) => n + 1);
  }, [preselectImageId]);

  return {
    // 主图
    referenceImage,
    preview,
    uploading,
    analyzing,
    analysisStatus,
    analysisError,
    analysis,
    upload,
    analyze,
    setReferenceImage: setReferenceImageExternal,
    setPreview: setPreviewExternal,
    setAnalysis: setAnalysisExternal,
    // 次图
    secondaryImage,
    secPreview,
    secUploading,
    setSecondaryImage,
    setSecPreview,
    uploadSecondary,
    clearSecondary,
    // 重置
    reset,
    resetAll,
    // 预选图加载状态
    preselectLoading,
    preselectFailed,
    retryPreselect,
  };
}
