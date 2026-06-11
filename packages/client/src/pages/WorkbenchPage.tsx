import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BookmarkPlus, Download, Loader2, Scissors, Wand2 } from 'lucide-react';
import BackButton from '../components/common/BackButton';
import { addSelectionItem, getTask, unwrapApiData, uploadImage } from '../api/client';
import { useActiveStyle } from '../contexts/ActiveStyleContext';
import { useToast } from '../components/common/ToastProvider';
import { useWorkbenchFlow } from '../hooks/useWorkbenchFlow';
import { loadImage } from '../utils/image';

type QuadIndex = 0 | 1 | 2 | 3;

const QUADS: Array<{ index: QuadIndex; label: string; grid: string }> = [
  { index: 0, label: '款式 1', grid: '左上' },
  { index: 1, label: '款式 2', grid: '右上' },
  { index: 2, label: '款式 3', grid: '左下' },
  { index: 3, label: '款式 4', grid: '右下' },
];

const STEP_LABELS = ['选款', '提取'] as const;

const cropQuadrant = async (src: string, quad: QuadIndex) => {
  const img = await loadImage(src);
  const halfW = img.naturalWidth / 2;
  const halfH = img.naturalHeight / 2;
  const sx = quad % 2 === 0 ? 0 : halfW;
  const sy = quad < 2 ? 0 : halfH;

  const canvas = document.createElement('canvas');
  canvas.width = halfW;
  canvas.height = halfH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('无法创建裁切画布');
  ctx.drawImage(img, sx, sy, halfW, halfH, 0, 0, halfW, halfH);

  return new Promise<{ file: File; preview: string }>((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('裁切图片失败'));
        return;
      }
      const file = new File([blob], `selected-style-${Date.now()}.png`, { type: 'image/png' });
      resolve({ file, preview: canvas.toDataURL('image/png') });
    }, 'image/png');
  });
};

export default function WorkbenchPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const { activeStyleId, setActiveStyle } = useActiveStyle();
  const toast = useToast();

  const [task, setTask] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractedPreview, setExtractedPreview] = useState('');
  const [extractedImage, setExtractedImage] = useState<any>(null);
  const [addingToSelection, setAddingToSelection] = useState(false);
  const [addedToSelection, setAddedToSelection] = useState(false);

  const flow = useWorkbenchFlow({
    projectId: null,
    initialSnapshot: { state: 'selected', selectedQuad: 0 },
  });
  const selectedQuad = flow.snapshot.selectedQuad as QuadIndex;
  const selectedQuadLabel = QUADS.find((item) => item.index === selectedQuad)?.label || '款式';
  const resultUrl = task?.resultImage?.filePath ? `/uploads/${task.resultImage.filePath}` : '';

  const loadTask = async () => {
    if (!taskId) return;
    try {
      const res = await getTask(taskId);
      const loadedTask = unwrapApiData<any>(res);
      setTask(loadedTask);
      if (loadedTask?.styleProjectId) {
        await setActiveStyle(loadedTask.styleProjectId);
      }
    } catch (err: any) {
      setError(err?.message || '加载任务失败');
      toast.error('加载任务失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTask();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId]);

  const resetExtractedStyle = () => {
    setExtractedImage(null);
    setExtractedPreview('');
  };

  const handleSelectQuad = (quadIndex: QuadIndex) => {
    flow.selectQuad(quadIndex);
    resetExtractedStyle();
  };

  const ensureExtractedImage = async () => {
    if (extractedImage) return extractedImage;
    if (!resultUrl) throw new Error('没有可裁切的生成结果');

    setExtracting(true);
    try {
      const cropped = await cropQuadrant(resultUrl, selectedQuad);
      setExtractedPreview(cropped.preview);
      const res = await uploadImage(cropped.file, {
        styleProjectId: activeStyleId || task?.styleProjectId || undefined,
        role: 'selected_style',
        createProject: !activeStyleId && !task?.styleProjectId,
      });
      const image = unwrapApiData<any>(res);
      setExtractedImage(image);
      flow.markExtracted(image.id);
      return image;
    } finally {
      setExtracting(false);
    }
  };

  const handleExtract = async () => {
    setError('');
    resetExtractedStyle();
    try {
      await ensureExtractedImage();
    } catch (err: any) {
      setError(err?.message || '提取款式失败');
      toast.error('提取款式失败');
    }
  };

  const handleDownload = (filePath?: string) => {
    if (!filePath) return;
    const a = document.createElement('a');
    a.href = `/uploads/${filePath}`;
    a.download = `fashionai_workbench_${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const handleContinueEdit = async () => {
    setError('');
    try {
      const image = await ensureExtractedImage();
      navigate('/generate/reshape', {
        state: {
          preselectImageId: image.id,
        },
      });
    } catch (err: any) {
      setError(err?.message || '继续改款失败');
      toast.error(`继续改款失败：${err?.message || '请稍后重试'}`);
    }
  };

  const handleAddToSelection = async () => {
    setError('');
    setAddingToSelection(true);
    try {
      const image = await ensureExtractedImage();
      await addSelectionItem({
        imageId: image.id,
        sourceTaskId: task?.id || taskId,
        styleProjectId: activeStyleId || task?.styleProjectId || image.styleProjectId || undefined,
        note: `${selectedQuadLabel} 单款`,
      });
      toast.success('已加入选款看板');
      setAddedToSelection(true);
    } catch (err: any) {
      setError(err?.message || '加入选款失败');
      toast.error(`加入选款失败：${err?.message || '请稍后重试'}`);
    } finally {
      setAddingToSelection(false);
    }
  };

  const stepDoneFlags: boolean[] = [true, !!extractedImage];

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-app-shell">
        <Loader2 size={32} className="animate-spin text-brand-500" />
      </div>
    );
  }

  if (!task?.resultImage) {
    return (
      <div className="flex h-screen items-center justify-center bg-app-shell">
        <div className="max-w-md text-center">
          <p className="text-gray-500">这个任务还没有生成结果，暂时不能进入工作台。</p>
          <button onClick={() => navigate(-1)} className="btn btn-secondary mt-4">返回</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-app-shell">
      <div className="mx-auto max-w-6xl space-y-4 p-4 lg:p-6">
        <BackButton title="挑一款留下来" subtitle="先选中要落地的款，提取单款后加入选款看板判断。" />

        <div className="grid grid-cols-2 gap-2 lg:hidden">
          {STEP_LABELS.map((label, index) => (
            <div
              key={label}
              className={`rounded-xl border px-2 py-2 text-center text-xs font-medium ${
                stepDoneFlags[index]
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : 'border-amber-200 bg-amber-50 text-amber-700'
              }`}
            >
              <div className="mx-auto mb-1 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[10px] shadow-sm">
                {index + 1}
              </div>
              {label}
            </div>
          ))}
        </div>

        {error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-600">{error}</div>}

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">选中要落地的款</h2>
              <div className="text-xs text-gray-400">当前：{selectedQuadLabel}</div>
            </div>
            <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-gray-100">
              <img src={resultUrl} alt="生成结果" className="h-full w-full object-contain" />
              <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
                {QUADS.map((item) => (
                  <button
                    key={item.index}
                    type="button"
                    onClick={() => handleSelectQuad(item.index)}
                    className={`relative border-2 transition-colors ${
                      selectedQuad === item.index
                        ? 'border-brand-500 bg-brand-500/10'
                        : 'border-white/40 hover:bg-white/10'
                    }`}
                  >
                    <span className={`absolute left-2 top-2 rounded px-2 py-1 text-xs font-medium ${
                      selectedQuad === item.index ? 'bg-brand-600 text-white' : 'bg-black/45 text-white'
                    }`}>
                      {item.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {QUADS.map((item) => (
                <button
                  key={item.index}
                  type="button"
                  onClick={() => handleSelectQuad(item.index)}
                  className={`rounded-lg border px-3 py-2 text-sm ${
                    selectedQuad === item.index
                      ? 'border-brand-500 bg-brand-50 text-brand-700'
                      : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                  }`}
                >
                  {item.grid}
                </button>
              ))}
            </div>
          </div>

          <div className="card">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-semibold text-gray-900">提取单款</h2>
              <button
                onClick={handleExtract}
                disabled={extracting || !flow.can.extract}
                className="btn btn-secondary"
              >
                {extracting ? <Loader2 size={16} className="animate-spin" /> : <Scissors size={16} />}
                提取当前款
              </button>
            </div>
            {extractedPreview ? (
              <div className="space-y-3">
                <div className="overflow-hidden rounded-lg bg-gray-100">
                  <img src={extractedPreview} alt="提取单款" className="max-h-[520px] w-full object-contain" />
                </div>
                <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                  <div className="mr-auto text-xs text-green-600">已保存到我的图片</div>
                  <button
                    type="button"
                    onClick={() => handleDownload(extractedImage?.filePath)}
                    disabled={!extractedImage?.filePath}
                    className="btn btn-secondary"
                  >
                    <Download size={16} /> 下载当前款
                  </button>
                  <button
                    type="button"
                    onClick={handleAddToSelection}
                    disabled={addingToSelection || (!extractedImage?.id && extracting)}
                    className="btn btn-secondary"
                  >
                    {addingToSelection ? <Loader2 size={16} className="animate-spin" /> : <BookmarkPlus size={16} />}
                    加入选款
                  </button>
                  {addedToSelection && (
                    <button
                      type="button"
                      onClick={() => navigate('/selection-board')}
                      className="btn btn-primary"
                    >
                      去看板判断
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleContinueEdit}
                    disabled={!extractedImage?.id && extracting}
                    className="btn btn-primary"
                  >
                    <Wand2 size={16} /> 继续改这款
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[420px] items-center justify-center rounded-lg border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-sm text-gray-400">
                先选中要落地的款，再点“提取当前款”。提取后才能加入选款看板。
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
