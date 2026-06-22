import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { getTask, unwrapApiData } from '../api/client';
import { useToast } from '../components/common/ToastProvider';
import { usePolling } from '../hooks/usePolling';
import { getFriendlyError, getHttpStatus } from '../utils/appErrors';
import { canExtractSingleFromFeature } from '../utils/extractableFeature';
import { imageAssetUrl, uploadUrl } from '../utils/imageUrl';
import { FEATURE_CONFIGS } from '@fashionai/shared/src/constants';
import ImagePreviewPortal from '../components/common/ImagePreviewPortal';
import BackButton from '../components/common/BackButton';
import {
  Download,
  Clock,
  CheckCircle,
  XCircle,
  Loader2,
  Scissors,
} from 'lucide-react';

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const toast = useToast();
  const [task, setTask] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [zoomedImage, setZoomedImage] = useState<string | null>(null);

  const loadTask = async () => {
    if (!id) return;
    try {
      const res = await getTask(id);
      setTask(unwrapApiData<any>(res));
    } catch (err: any) {
      // 404 任务不存在；其他错误提示
      const status = getHttpStatus(err);
      if (status === 404) {
        toast.warn('任务不存在或已删除');
      } else if (status && status !== 401) {
        toast.error(`加载任务失败：${err?.message || '请稍后重试'}`);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const shouldPoll = task?.status === 'queued' || task?.status === 'processing';
  usePolling(loadTask, shouldPoll);

  const handleDownload = () => {
    if (!task?.resultImage) return;
    const url = uploadUrl(task.resultImage.filePath);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fashionai_${task.feature}_${Date.now()}.png`;
    a.click();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={32} className="animate-spin text-brand-500" />
      </div>
    );
  }

  if (!task) {
    return (
      <div className="text-center py-20">
        <p className="text-gray-500">未找到该任务</p>
        <button onClick={() => navigate('/')} className="btn btn-secondary mt-4">返回首页</button>
      </div>
    );
  }

  const featConfig = FEATURE_CONFIGS.find((f) => f.key === task.feature);
  const canExtractSingle = canExtractSingleFromFeature(task.feature);
  const parsedAnalysis = (() => {
    if (!task.analysisResult) return null;
    try {
      return JSON.stringify(JSON.parse(task.analysisResult), null, 2);
    } catch {
      return String(task.analysisResult);
    }
  })();

  const statusBadge: Record<string, { icon: any; color: string; bg: string; label: string }> = {
    queued: { icon: Clock, color: 'text-yellow-700', bg: 'bg-yellow-100', label: '排队中' },
    processing: { icon: Loader2, color: 'text-blue-700', bg: 'bg-blue-100', label: '生成中' },
    succeeded: { icon: CheckCircle, color: 'text-green-700', bg: 'bg-green-100', label: '已完成' },
    failed: { icon: XCircle, color: 'text-red-700', bg: 'bg-red-100', label: '失败' },
    refunded: { icon: CheckCircle, color: 'text-gray-700', bg: 'bg-gray-100', label: '已退还' },
    cancelled: { icon: XCircle, color: 'text-gray-700', bg: 'bg-gray-100', label: '已取消' },
  };
  const st = statusBadge[task.status] || statusBadge.queued;
  const StIcon = st.icon;

  return (
    <div className="min-h-screen bg-app-shell">
      <div className="mx-auto max-w-7xl space-y-4 p-4 lg:p-6">
        <BackButton title="图片详情" subtitle={`${featConfig?.label || task.feature} · 任务编号：${task.id}`} />

      {/* 任务信息 */}
      <div className="card p-5">
        <div className="flex items-center gap-3 mb-4">
          <div className={`badge ${st.bg} ${st.color} px-3 py-1`}>
            <StIcon size={14} className={`mr-1 ${task.status === 'processing' ? 'animate-spin' : ''}`} />
            {st.label}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          <div><span className="text-gray-500">品类：</span> <span className="font-medium">{task.category}</span></div>
          <div><span className="text-gray-500">积分：</span> <span className="font-medium">{task.pointsCost}</span></div>
          <div><span className="text-gray-500">模型：</span> <span className="font-medium">{task.modelUsed || '-'}</span></div>
          <div><span className="text-gray-500">创建时间：</span> <span className="font-medium">{new Date(task.createdAt).toLocaleString()}</span></div>
        </div>

        {task.requirements && (
          <div className="mt-4 p-3 bg-gray-50 rounded-lg text-sm">
            <span className="text-gray-500">改款需求：</span> {task.requirements}
          </div>
        )}

        {task.errorMessage && (
          <div className="mt-4 p-3 bg-red-50 rounded-lg text-sm text-red-700">
            {getFriendlyError(task.errorMessage, '生成失败，请稍后重试')}
          </div>
        )}
      </div>

      {/* 图片 */}
      {(task.referenceImage || task.resultImage) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {task.referenceImage && (
            <div className="card p-5">
              <h3 className="text-sm font-medium text-gray-500 mb-2">参考图</h3>
              <div
                className="aspect-[3/4] rounded-lg overflow-hidden bg-gray-100 cursor-zoom-in"
                onClick={() => setZoomedImage(imageAssetUrl(task.referenceImage, 'preview'))}
              >
                <img
                  src={imageAssetUrl(task.referenceImage, 'preview')}
                  alt="参考图"
                  className="w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          )}
          {task.resultImage && (
            <div className="card p-5">
              <h3 className="text-sm font-medium text-gray-500 mb-2">生成结果</h3>
              <div
                className="aspect-[3/4] rounded-lg overflow-hidden bg-gray-100 cursor-zoom-in"
                onClick={() => setZoomedImage(imageAssetUrl(task.resultImage, 'preview'))}
              >
                <img
                  src={imageAssetUrl(task.resultImage, 'preview')}
                  alt="生成结果"
                  className="w-full h-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* 操作按钮 — 放在AI分析上方 */}
      <div className="flex gap-3">
        {task.status === 'succeeded' && task.resultImage && (
          <>
            <button onClick={handleDownload} className="btn btn-primary">
              <Download size={16} /> 下载图片
            </button>
            {canExtractSingle && (
              <button onClick={() => navigate(`/workbench/${task.id}`)} className="btn btn-secondary">
                <Scissors size={16} /> 提取单款
              </button>
            )}
          </>
        )}
        {task.status === 'failed' && (
          <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
            生成失败，冻结积分已自动退还。
          </div>
        )}
      </div>

      {/* AI 分析 */}
      {parsedAnalysis && (
        <div className="card p-5">
          <h3 className="font-semibold text-gray-900 mb-3">AI 分析结果</h3>
          <pre className="text-sm text-gray-600 bg-gray-50 rounded-lg p-4 overflow-x-auto">
            {parsedAnalysis}
          </pre>
        </div>
      )}

      {/* 图片放大预览 */}
      <ImagePreviewPortal
        open={!!zoomedImage}
        src={zoomedImage || ''}
        alt="预览"
        onClose={() => setZoomedImage(null)}
      />
      </div>
    </div>
  );
}
