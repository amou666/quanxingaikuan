import { useEffect, useRef, useState, type DragEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  aiAnalyzeVariants,
  getTask,
  unwrapApiData,
} from '../api/client';
import { useToast } from '../components/common/ToastProvider';
import BackButton from '../components/common/BackButton';
import { useGenerationSubmit } from '../hooks/useGenerationSubmit';
import { useGenerationReferenceImage } from '../hooks/useGenerationReferenceImage';
import { cleanSuggestionText, normalizeCategory, suggestionLabel } from '../utils/text';
import type { AnalysisResult, GenerationTask } from '@fashionai/shared';
import {
  Check,
  Download,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Sparkles,
  Upload,
  X,
  RefreshCw,
} from 'lucide-react';

type QuickIntent = {
  label: string;
  prompt: string;
};

const QUICK_INTENTS: QuickIntent[] = [
  { label: '创意改款', prompt: '根据这件首饰的品类、材质和卖点，直接生成 4 个更好卖的改款方案' },
  { label: '按原款升级', prompt: '不改变原款核心风格，升级轮廓、材质、工艺细节和卖点，生成 4 个更好卖的方案' },
  { label: '直播爆款感', prompt: '改成更适合直播间售卖的款式，卖点更明显，生成 4 种方案' },
  { label: '高级一点', prompt: '改得更高级、更有质感，减少廉价感，生成 4 种方案' },
];

type DynamicIntent = {
  label: string;
  prompt: string;
};

export default function ReshapeMindPage() {
  const { refreshUser } = useAuth();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [dynamicIntents, setDynamicIntents] = useState<DynamicIntent[]>([]);
  const [suggestionLoading, setSuggestionLoading] = useState(false);
  const [intent, setIntent] = useState('');
  const [selectedQuick, setSelectedQuick] = useState('');
  const [taskResult, setTaskResult] = useState<GenerationTask | null>(null);
  const [taskStatus, setTaskStatus] = useState('');

  const reference = useGenerationReferenceImage({});
  const referenceImage = reference.referenceImage;
  const preview = reference.preview;
  const uploading = reference.uploading;
  const analyzing = reference.analyzing;

  const submit = useGenerationSubmit({
    onSucceeded: (task) => {
      refreshUser().catch(() => toast.warn('积分同步失败，请稍后刷新'));
      if (task.id) {
        getTask(task.id)
          .then((res) => setTaskResult(unwrapApiData<GenerationTask>(res)))
          .catch(() => toast.warn('任务详情拉取失败，请到任务中心查看'));
      }
      toast.success('生成完成');
    },
    onFailed: () => {
      refreshUser().catch(() => toast.warn('积分同步失败，请稍后刷新'));
    },
  });

  const isTerminal = submit.status === 'succeeded' || submit.status === 'failed';
  const isSubmitting = submit.isBusy;

  useEffect(() => {
    if (submit.task) {
      setTaskStatus(submit.task.status);
    }
  }, [submit.task]);

  useEffect(() => {
    return () => reference.reset();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const loadDynamicIntents = async (result: AnalysisResult) => {
    setSuggestionLoading(true);
    try {
      const res = await aiAnalyzeVariants({
        purpose: 'reshape',
        genderGroup: 'unisex',
        category: normalizeCategory(result.category),
        material: result.material || undefined,
        requirements: `基于这件首饰生成适合非专业老板点击的一键改款方向。识别信息：品类=${result.category}，轮廓=${result.silhouette}，颜色=${result.color}，材质=${result.material}，风格=${result.style}，元素=${result.elements?.join('、') || '无'}。`,
      });
      refreshUser().catch(() => toast.warn('积分同步失败，请稍后刷新'));
      const data = unwrapApiData<{ variants?: string[] }>(res);
      const unique = Array.from(new Set((data?.variants ?? []).map(cleanSuggestionText).filter(Boolean))).slice(0, 12);
      setDynamicIntents(unique.map((item) => ({
        label: suggestionLabel(item),
        prompt: `按这个方向改：${item}。围绕这个方向生成 4 个不同但都可生产、可售卖的方案。`,
      })));
    } catch {
      toast.warn('获取推荐改法失败，请直接输入想法');
      setDynamicIntents([]);
    } finally {
      setSuggestionLoading(false);
    }
  };

  const runAnalysis = async () => {
    setSuggestionLoading(true);
    setDynamicIntents([]);
    const data = await reference.analyze();
    if (data) {
      setAnalysis(data);
      await loadDynamicIntents(data);
    } else {
      setAnalysis(null);
      setDynamicIntents([]);
      setSuggestionLoading(false);
    }
  };

  const handleFileSelect = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      toast.warn('请上传图片文件');
      return;
    }
    setTaskResult(null);
    setTaskStatus('');
    try {
      await reference.upload(file);
      setAnalysis(null);
      setDynamicIntents([]);
    } catch {
      // useGenerationReferenceImage handles toast.
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) void handleFileSelect(file);
  };

  const applyQuickIntent = (item: QuickIntent) => {
    setSelectedQuick(item.label);
    setIntent(item.prompt);
  };

  const handleSubmit = async () => {
    if (!referenceImage) {
      toast.warn('请先上传参考图片');
      return;
    }
    const trimmedIntent = intent.trim();
    setTaskResult(null);
    setTaskStatus('');
    const created = await submit.submit({
      feature: 'reshape',
      category: normalizeCategory(analysis?.category),
      material: analysis?.material || undefined,
      requirements: undefined,
      generationOptions: {
        mode: 'auto',
        reshapeIntent: trimmedIntent || undefined,
        userRequirements: trimmedIntent || undefined,
      },
      referenceImageId: referenceImage.id,
      genderGroup: 'unisex',
    });
    if (created?.id) {
      await refreshUser();
    }
  };

  const handleDownload = () => {
    if (!taskResult?.resultImage) return;
    const link = document.createElement('a');
    link.href = `/uploads/${taskResult.resultImage.filePath}`;
    link.download = taskResult.resultImage.originalName || 'boss-reshape-result.png';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const resetAll = () => {
    reference.reset();
    setAnalysis(null);
    setDynamicIntents([]);
    setSuggestionLoading(false);
    setIntent('');
    setSelectedQuick('');
    setTaskResult(null);
    setTaskStatus('');
    submit.reset();
  };

  return (
    <div className="min-h-screen bg-app-shell">
      <div className="mx-auto max-w-7xl space-y-5 p-4 lg:p-6">
        <BackButton title="一键改款版" subtitle="上传图片，说一句想法，AI 一次给 4 个可选方案。" />

        <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_390px] gap-5">
          <div className="min-w-0 space-y-5">
            <section className="card p-5">
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-semibold text-gray-900">参考图片</h2>
                {referenceImage && (
                  <button
                    type="button"
                    className="p-2 rounded-lg text-gray-400 hover:bg-gray-100 hover:text-gray-700"
                    onClick={resetAll}
                    title="重新上传"
                  >
                    <RotateCcw size={16} />
                  </button>
                )}
              </div>

              {preview ? (
                <div className="relative rounded-lg border border-gray-200 bg-gray-50 overflow-hidden">
                  <img src={preview} alt="参考图片" className="w-full max-h-[580px] object-contain" />
                  <button
                    type="button"
                    className="absolute top-3 right-3 p-2 rounded-full bg-white/90 text-gray-500 shadow hover:text-gray-800"
                    onClick={resetAll}
                    title="移除图片"
                  >
                    <X size={16} />
                  </button>
                </div>
              ) : (
                <div
                  className="min-h-[360px] rounded-lg border-2 border-dashed border-gray-300 bg-gray-50 flex flex-col items-center justify-center text-center cursor-pointer hover:border-brand-400 transition-colors"
                  onClick={() => fileRef.current?.click()}
                  onDragOver={(event) => event.preventDefault()}
                  onDrop={handleDrop}
                >
                  {uploading ? (
                    <Loader2 size={32} className="text-brand-600 animate-spin mb-3" />
                  ) : (
                    <Upload size={32} className="text-gray-400 mb-3" />
                  )}
                  <p className="text-sm font-medium text-gray-600">点击或拖拽上传首饰图片</p>
                  <p className="text-xs text-gray-400 mt-1">JPG、PNG、WEBP</p>
                </div>
              )}

              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void handleFileSelect(file);
                }}
              />

              {referenceImage && (
                <div className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
                  {analyzing ? (
                    <span className="inline-flex items-center gap-1.5">
                      <Loader2 size={13} className="animate-spin" />
                      AI 正在识别原款...
                    </span>
                  ) : analysis ? (
                    <span>
                      AI 已识别：{analysis.category} / {analysis.silhouette} / {analysis.material} / {analysis.color}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void runAnalysis()}
                      disabled={analyzing}
                      className="inline-flex items-center gap-1.5 text-brand-600 hover:text-brand-700 disabled:opacity-50"
                    >
                      <Sparkles size={13} />
                      点击分析图片
                    </button>
                  )}
                </div>
              )}
            </section>

            <section className="card p-5">
              <h2 className="font-semibold text-gray-900 mb-3">想怎么改</h2>
              <textarea
                className="input min-h-[96px] resize-y text-base"
                value={intent}
                onChange={(event) => {
                  setIntent(event.target.value);
                  setSelectedQuick('');
                }}
                placeholder="直接说人话：比如加小钻、链条更细、改成吊坠、增加礼物感"
              />

              <div className="mt-4 space-y-4">
                <div>
                  <div className="mb-2 flex items-center justify-between text-xs font-medium text-gray-500">
                    <div className="flex items-center gap-2">
                      <Sparkles size={13} className="text-brand-500" />
                      适合这件首饰的改法
                    </div>
                    {referenceImage && analysis && !suggestionLoading && (
                      <button
                        type="button"
                        onClick={() => void loadDynamicIntents(analysis)}
                        className="flex items-center gap-1 rounded-md px-2 py-0.5 text-gray-400 hover:text-brand-600 hover:bg-brand-50 transition-colors"
                        title="刷新推荐改法"
                      >
                        <RefreshCw size={13} />
                      </button>
                    )}
                  </div>

                  {!referenceImage ? (
                    <div className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-3 py-4 text-center text-sm text-gray-400">
                      上传图片后点击分析，AI 会给出这件款适合的改法
                    </div>
                  ) : suggestionLoading ? (
                    <div className="rounded-lg bg-brand-50 px-3 py-4 text-sm text-brand-700 flex items-center justify-center gap-2">
                      <Loader2 size={16} className="animate-spin" />
                      AI 正在生成适合这件款的改法...
                    </div>
                  ) : dynamicIntents.length > 0 ? (
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
                      {dynamicIntents.map((item) => (
                        <button
                          key={item.prompt}
                          type="button"
                          onClick={() => applyQuickIntent(item)}
                          className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm transition-colors ${
                            selectedQuick === item.label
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
                    {QUICK_INTENTS.map((item) => (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => applyQuickIntent(item)}
                        className={`min-h-[42px] rounded-lg border px-3 py-2 text-sm transition-colors ${
                          selectedQuick === item.label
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
            </section>
          </div>

          <aside className="min-w-0 space-y-5 self-start xl:sticky xl:top-4">
            <section className="card p-5">
              <h2 className="font-semibold text-gray-900 mb-3">生成设置</h2>
              <div className="space-y-2 text-sm text-gray-600">
                <div className="flex items-center gap-2">
                  <Check size={15} className="text-green-600" />
                  同一张图展示 4 个方案
                </div>
                <div className="flex items-center gap-2">
                  <Check size={15} className="text-green-600" />
                  AI 自动判断品类、部位、材质
                </div>
                <div className="flex items-center gap-2">
                  <Check size={15} className="text-green-600" />
                  保留原款核心识别点
                </div>
              </div>

              <button
                type="button"
                onClick={handleSubmit}
                disabled={!referenceImage || isSubmitting}
                className="mt-5 w-full py-3 rounded-lg bg-brand-600 text-white font-semibold hover:bg-brand-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Sparkles size={18} />
                )}
                一键生成 4 款 · 10 积分
              </button>
            </section>

            <section className="card p-5">
              <h2 className="font-semibold text-gray-900 mb-3">结果</h2>
              {!submit.task && (
                <div className="rounded-lg border border-dashed border-gray-200 p-8 text-center">
                  <ImageIcon size={30} className="mx-auto text-gray-300 mb-2" />
                  <p className="text-sm text-gray-400">生成后在这里看 4 款对比图</p>
                </div>
              )}

              {submit.task && !isTerminal && (
                <div className="rounded-lg bg-brand-50 p-5 text-center">
                  <Loader2 size={28} className="mx-auto text-brand-600 animate-spin mb-2" />
                  <p className="text-sm font-medium text-brand-700">正在生成...</p>
                  <p className="text-xs text-brand-500 mt-1">状态：{taskStatus || 'queued'}</p>
                </div>
              )}

              {taskResult?.status === 'failed' && (
                <div className="rounded-lg bg-red-50 border border-red-100 p-4 text-sm text-red-600">
                  {taskResult.errorMessage || '生成失败'}
                </div>
              )}

              {taskResult?.status === 'succeeded' && taskResult.resultImage && (
                <div className="space-y-3">
                  <div className="rounded-lg overflow-hidden border border-gray-200 bg-gray-50">
                    <img
                      src={`/uploads/${taskResult.resultImage.filePath}`}
                      alt="生成结果"
                      className="w-full object-contain"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={handleDownload}
                    className="w-full py-2.5 rounded-lg bg-gray-900 text-white font-medium hover:bg-gray-800 flex items-center justify-center gap-2"
                  >
                    <Download size={16} />
                    下载结果图
                  </button>
                </div>
              )}
            </section>
          </aside>
        </div>
      </div>
    </div>
  );
}
