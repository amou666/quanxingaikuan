import {
  CheckCircle,
  Download,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Scissors,
  XCircle,
} from 'lucide-react';
import type { AnalysisResult } from '@fashionai/shared';
import { getFriendlyError } from '../../utils/appErrors';
import { imageAssetUrl, uploadUrl } from '../../utils/imageUrl';

type FusionRatio = { a: number; b: number };

type ResultPanelProps = {
  isGenerating: boolean;
  historyLength: number;
  taskStatus: string;
  taskId: string | null;
  isTerminal: boolean;
  taskResult: any;
  isRecolor: boolean;
  isFusion: boolean;
  isSeries: boolean;
  isAutoReshape: boolean;
  analysis: AnalysisResult | null;
  targetColorSummary: string;
  targetColors: string[];
  fusionBlendA: number;
  fusionRatios: FusionRatio[];
  requirements: string;
  selectedSeriesDirectionLabel: string;
  selectedSeriesVariationLabel: string;
  selectedSeriesChannelLabel?: string;
  selectedSeriesPriceBandLabel?: string;
  selectedSeriesAudienceLabel?: string;
  selectedSeriesSeasonLabel?: string;
  selectedSeriesCostLevelLabel?: string;
  selectedSeriesHookTypeLabel?: string;
  selectedSeriesAssortmentLabel?: string;
  category: string;
  material: string;
  silhouette: string;
  autoReshapeIntent: string;
  selectedElementLabels: string[];
  variantLabels?: string[];
  canExtractSingle?: boolean;
  emptyPrompt: string;
  onPreview: (src: string) => void;
  onDownload: () => void;
  onWorkbench: () => void;
  onRegenerate: () => void;
  onRetrySubmit: () => void;
  getCategoryLabel: (key: string) => string;
};

export default function ResultPanel({
  isGenerating,
  historyLength,
  taskStatus,
  taskId,
  isTerminal,
  taskResult,
  isRecolor,
  isFusion,
  isSeries,
  isAutoReshape,
  analysis,
  targetColorSummary,
  targetColors,
  fusionBlendA,
  fusionRatios,
  requirements,
  selectedSeriesDirectionLabel,
  selectedSeriesVariationLabel,
  selectedSeriesChannelLabel,
  selectedSeriesPriceBandLabel,
  selectedSeriesAudienceLabel,
  selectedSeriesSeasonLabel,
  selectedSeriesCostLevelLabel,
  selectedSeriesHookTypeLabel,
  selectedSeriesAssortmentLabel,
  category,
  material,
  silhouette,
  autoReshapeIntent,
  selectedElementLabels,
  variantLabels = [],
  canExtractSingle = true,
  emptyPrompt,
  onPreview,
  onDownload,
  onWorkbench,
  onRegenerate,
  onRetrySubmit,
  getCategoryLabel,
}: ResultPanelProps) {
  const seriesStrategyLabels = [
    selectedSeriesChannelLabel,
    selectedSeriesPriceBandLabel,
    selectedSeriesAudienceLabel,
    selectedSeriesSeasonLabel,
  ].filter((label) => label && label !== '不指定');
  const seriesConstraintLabels = [
    selectedSeriesCostLevelLabel,
    selectedSeriesHookTypeLabel,
    selectedSeriesAssortmentLabel,
  ].filter((label) => label && label !== '不指定');

  return (
    <div className="lg:sticky lg:top-4 space-y-4">
      {isGenerating && historyLength === 0 && (
        <div className="card flex items-center gap-4 border-brand-200 bg-brand-50/30 p-5">
          <Loader2 size={24} className="animate-spin text-brand-500 shrink-0" />
          <div>
            <p className="font-medium text-gray-700">正在生成...</p>
            <p className="text-sm text-gray-500">
              {taskStatus === 'queued' ? '排队等待中' : 'AI 创作中，约 30-60 秒'}
            </p>
          </div>
        </div>
      )}

      {isGenerating && historyLength > 0 && (
        <div className="aspect-[3/4] rounded-lg border-2 border-dashed border-brand-200 bg-brand-50/30 flex items-center justify-center">
          <div className="text-center px-4">
            <Loader2 size={32} className="animate-spin text-brand-500 mx-auto mb-2" />
            <p className="text-sm text-gray-500">{isRecolor ? '换色生成中...' : '追加生成中...'}</p>
            <p className="text-xs text-gray-400 mt-1">{isRecolor ? 'AI 正在重染目标颜色' : 'AI 正在创作新款式'}</p>
          </div>
        </div>
      )}

      {taskId && taskStatus === 'succeeded' && taskResult?.resultImage && !isGenerating && (
        <div className="card border-green-200 p-5">
          <div className="flex items-center gap-2 mb-3">
            <CheckCircle size={18} className="text-green-500" />
            <h2 className="text-lg font-bold text-green-700">
              {canExtractSingle ? '4 个方案已出，挑 1 个进打样' : '生成完成'}
            </h2>
          </div>
          <div
            className="aspect-[3/4] rounded-lg overflow-hidden bg-gray-100 cursor-pointer hover:opacity-95 transition-opacity"
            onClick={() => onPreview(imageAssetUrl(taskResult.resultImage, 'preview'))}
          >
            <img
              src={imageAssetUrl(taskResult.resultImage, 'preview')}
              alt="生成结果"
              loading="eager"
              decoding="async"
              className="w-full h-full object-contain"
            />
          </div>

          {variantLabels.length > 0 && (
            <div className="mt-3 rounded-lg border border-slate-100 bg-white p-3">
              <div className="mb-2 text-xs font-semibold text-slate-500">款式名称</div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {variantLabels.map((label, index) => (
                  <div key={`${label}-${index}`} className="rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-700">
                    <span className="font-semibold text-slate-900">{index + 1}.</span> {label}
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="mt-3 p-2 bg-gray-50 rounded-lg text-xs text-gray-500 space-y-0.5">
            {isRecolor ? (
              <>
                {analysis?.color && <div>原颜色：{analysis.color}</div>}
                {targetColorSummary && <div>目标颜色：{targetColorSummary}</div>}
                {targetColors.length > 0 && <div>同画布：{targetColors.length} 个颜色版本</div>}
                <div>保留：版型、材质纹理、图案位置和细节</div>
              </>
            ) : isFusion ? (
              <>
                <div>模式：两款合一 / 同画布 4 个方案</div>
                <div>主比例：图 A {fusionBlendA}% / 图 B {100 - fusionBlendA}%</div>
                <div>4款比例：{fusionRatios.map((item) => `A${item.a}/B${item.b}`).join('、')}</div>
                {requirements && <div className="truncate">要求：{requirements}</div>}
              </>
            ) : isSeries ? (
              <>
                <div>模式：一键出爆款方案 / 同画布 4 个方案</div>
                <div>爆款方向：{selectedSeriesDirectionLabel}</div>
                <div>变化幅度：{selectedSeriesVariationLabel}</div>
                {seriesStrategyLabels.length > 0 && <div>策略：{seriesStrategyLabels.join(' / ')}</div>}
                {seriesConstraintLabels.length > 0 && <div>约束：{seriesConstraintLabels.join(' / ')}</div>}
                <div>包含：基础走量款、直播吸睛款、高级质感款、差异卖点款</div>
                {requirements && <div className="truncate">要求：{requirements}</div>}
              </>
            ) : (
              <>
                <div>品类：{getCategoryLabel(category || 'top')}</div>
                {isAutoReshape && <div>模式：改款变款 / 同画布 4 个方案</div>}
                {material && <div>材质：{material}</div>}
                {analysis?.color && <div>颜色：{analysis.color}</div>}
                {!isAutoReshape && silhouette && <div>廓形：{silhouette}</div>}
                {isAutoReshape && autoReshapeIntent && <div className="truncate">想法：{autoReshapeIntent}</div>}
                {selectedElementLabels.length > 0 && <div>元素：{selectedElementLabels.join('、')}</div>}
              </>
            )}
          </div>

          <div className="mt-3 space-y-2">
            {canExtractSingle && (
              <button onClick={onWorkbench} className="btn btn-primary w-full">
                <Scissors size={15} /> 挑 1 个单款
              </button>
            )}
            <div className="grid grid-cols-2 gap-2">
              <button onClick={onDownload} className="btn btn-secondary">
                <Download size={15} /> {canExtractSingle ? '下载原始2x2' : '下载结果'}
              </button>
              <button onClick={onRegenerate} className="btn btn-secondary text-gray-600">
                <RotateCcw size={15} /> 调整参数
              </button>
            </div>
          </div>
        </div>
      )}

      {taskId && isTerminal && taskStatus !== 'succeeded' && (
        <div className="card border-red-200 p-5">
          <div className="flex items-center gap-2 mb-3">
            <XCircle size={18} className="text-red-500" />
            <h2 className="text-lg font-bold text-red-700">这次没生成成功</h2>
          </div>
          <p className="text-sm text-gray-600 mb-2">{getFriendlyError(taskResult?.errorMessage, '生成失败，请稍后重试')}</p>
          <p className="text-sm text-green-600 mb-4">积分已自动退还。可以按原参数再试一次，也可以先调整参数。</p>
          <div className="flex gap-2">
            <button onClick={onRetrySubmit} className="btn btn-primary flex-1">
              <RotateCcw size={15} /> 按原参数再试一次
            </button>
            <button onClick={onRegenerate} className="btn btn-secondary flex-1">
              {isRecolor ? '换颜色调整' : '调整参数'}
            </button>
          </div>
        </div>
      )}

      {!taskId && (
        <div className="card border-dashed border-2 border-gray-200 bg-gray-50/50 px-5 py-16 text-center">
          <ImageIcon size={40} className="mx-auto text-gray-300 mb-3" />
          <p className="text-sm text-gray-400">{isRecolor ? '上传服装图、选择目标颜色后' : '上传图片、选好方向后'}</p>
          <p className="text-sm text-gray-400">点击 {emptyPrompt} 查看效果</p>
        </div>
      )}
    </div>
  );
}
