import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { BookmarkPlus, Download, FileText, Loader2, Scissors, Wand2 } from 'lucide-react';
import BackButton from '../components/common/BackButton';
import ImagePreviewPortal from '../components/common/ImagePreviewPortal';
import {
  addSelectionItem,
  createSampleTask,
  createTask,
  getTask,
  replaceImageFile,
  setActiveReferenceImage,
  unwrapApiData,
  updateSelectionItem,
  uploadImage,
} from '../api/client';
import { useActiveStyle } from '../contexts/ActiveStyleContext';
import { useToast } from '../components/common/ToastProvider';
import { useWorkbenchFlow } from '../hooks/useWorkbenchFlow';
import { loadImage } from '../utils/image';
import { getFriendlyError, getHttpStatus } from '../utils/appErrors';
import { isTwoXImage } from '@fashionai/shared/src/constants';
import StyleFlowProgress from '../components/common/StyleFlowProgress';
import { canExtractSingleFromFeature } from '../utils/extractableFeature';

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

const waitForTaskDone = async (taskId: string) => {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 6 * 60 * 1000) {
    const res = await getTask(taskId);
    const task = unwrapApiData<any>(res);
    if (['succeeded', 'failed', 'refunded', 'cancelled'].includes(task?.status)) {
      return task;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 2500));
  }
  throw new Error('变高清等待超时，请稍后在最近生成查看结果');
};

export default function WorkbenchPage() {
  const { taskId } = useParams<{ taskId: string }>();
  const navigate = useNavigate();
  const { activeStyleId, setActiveStyle, setCurrentReferenceImageId } = useActiveStyle();
  const toast = useToast();

  const [task, setTask] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [extracting, setExtracting] = useState(false);
  const [extractedPreview, setExtractedPreview] = useState('');
  const [extractedImage, setExtractedImage] = useState<any>(null);
  const [addingToSelection, setAddingToSelection] = useState(false);
  const [addedToSelection, setAddedToSelection] = useState(false);
  const [selectionItem, setSelectionItem] = useState<any>(null);
  const [enteringSample, setEnteringSample] = useState(false);
  const [sampleReady, setSampleReady] = useState(false);
  const [upscaling, setUpscaling] = useState(false);
  const [previewImage, setPreviewImage] = useState('');

  const flow = useWorkbenchFlow({
    projectId: null,
    initialSnapshot: { state: 'selected', selectedQuad: 0 },
  });
  const selectedQuad = flow.snapshot.selectedQuad as QuadIndex;
  const selectedQuadLabel = QUADS.find((item) => item.index === selectedQuad)?.label || '款式';
  const resultUrl = task?.resultImage?.filePath ? `/uploads/${task.resultImage.filePath}` : '';
  const flowCurrent = sampleReady ? 'sample' : selectionItem ? 'selection' : extractedPreview ? 'extract' : 'extract';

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
      const status = getHttpStatus(err);
      if (status === 401) {
        setError('登录状态已失效，请重新登录后再打开任务');
      } else if (status === 404) {
        setError('任务不存在或已删除');
        toast.warn('任务不存在或已删除');
      } else {
        const message = getFriendlyError(err?.message, '加载任务失败，请稍后重试');
        setError(message);
        toast.error(message);
      }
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
    setAddedToSelection(false);
    setSelectionItem(null);
    setSampleReady(false);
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
        sourceTaskId: task?.id || taskId,
      });
      const image = unwrapApiData<any>(res);
      if (!image?.id) {
        throw new Error('提取图片保存失败');
      }
      if (image.styleProjectId) {
        await setActiveReferenceImage(image.styleProjectId, image.id);
        await setActiveStyle(image.styleProjectId);
        setCurrentReferenceImageId(image.id);
      }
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
          preselectImage: image,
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
      const res = await addSelectionItem({
        imageId: image.id,
        sourceTaskId: task?.id || taskId,
        styleProjectId: activeStyleId || task?.styleProjectId || image.styleProjectId || undefined,
        note: `${selectedQuadLabel} 单款`,
      });
      const item = unwrapApiData<any>(res);
      if (item?.id) {
        setSelectionItem(item);
      }
      toast.success('已加入选款，下一步进入打样资料');
      setAddedToSelection(true);
    } catch (err: any) {
      setError(err?.message || '加入选款失败');
      toast.error(`加入选款失败：${err?.message || '请稍后重试'}。单款已保存，可稍后重试加入。`);
    } finally {
      setAddingToSelection(false);
    }
  };

  const handleEnterSamplePack = async () => {
    const itemId = selectionItem?.id;
    if (!itemId) {
      toast.warn('请先加入选款');
      return;
    }
    if (sampleReady) {
      navigate(`/selection-board/${itemId}/sample-pack`);
      return;
    }
    setError('');
    setEnteringSample(true);
    try {
      await createSampleTask(itemId, { status: 'todo' });
      const res = await updateSelectionItem(itemId, { status: 'sampling', decisionTag: '进入打样' });
      const updated = unwrapApiData<any>(res);
      if (updated?.id) setSelectionItem(updated);
      setSampleReady(true);
      toast.success('已进入打样资料包');
      navigate(`/selection-board/${itemId}/sample-pack`);
    } catch (err: any) {
      setError(err?.message || '进入打样失败');
      toast.error(getFriendlyError(err?.message, '进入打样失败'));
    } finally {
      setEnteringSample(false);
    }
  };

  const handleUpscaleExtracted = async () => {
    setError('');
    setUpscaling(true);
    try {
      const image = await ensureExtractedImage();
      if (isTwoXImage(image)) {
        toast.info('这张图已经是 2X 高清版');
        return;
      }
      const res = await createTask({
        feature: 'image_hd',
        category: task?.category || 'auto',
        material: task?.material || undefined,
        requirements: '对提取单款图做 2X AI 高清重绘；保持服装、人物、姿势、背景和构图不变，只增强清晰度、面料纹理、五官皮肤细节、缝线和褶皱。',
        generationOptions: {
          mode: 'image_hd',
          userRequirements: '保持原图内容不变，只做 2X 高清增强。',
        },
        referenceImageId: image.id,
        styleProjectId: activeStyleId || task?.styleProjectId || image.styleProjectId || undefined,
        genderGroup: task?.genderGroup || undefined,
      });
      const hdTask = unwrapApiData<any>(res);
      if (!hdTask?.id) throw new Error('变高清任务创建失败');
      toast.info('已开始 AI 变高清，完成后会替换当前单款图');
      const finished = await waitForTaskDone(hdTask.id);
      if (finished?.status !== 'succeeded' || !finished?.resultImage?.id) {
        throw new Error(finished?.errorMessage || '变高清失败');
      }
      const replaceRes = await replaceImageFile(image.id, finished.resultImage.id);
      const updated = unwrapApiData<any>(replaceRes);
      setExtractedImage(updated);
      setExtractedPreview(`/uploads/${updated.filePath}`);
      if (updated.styleProjectId) {
        await setActiveReferenceImage(updated.styleProjectId, updated.id);
        setCurrentReferenceImageId(updated.id);
      }
      toast.success('当前单款已变高清并替换原图');
    } catch (err: any) {
      setError(err?.message || '变高清失败');
      toast.error(`变高清失败：${err?.message || '请稍后重试'}`);
    } finally {
      setUpscaling(false);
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

  if (!canExtractSingleFromFeature(task.feature)) {
    return (
      <div className="flex h-screen items-center justify-center bg-app-shell">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <p className="text-base font-semibold text-slate-900">当前结果不支持提取单款</p>
          <p className="mt-2 text-sm text-slate-500">
            只有 2x2 款式候选图可以四等分裁切；模特图、上身图、三视图和高清图会保留原图查看。
          </p>
          <button onClick={() => navigate(-1)} className="btn btn-secondary mt-4">返回</button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh overflow-hidden bg-app-shell">
      <div className="mx-auto flex h-full max-w-6xl flex-col gap-3 p-4 lg:p-5">
        <BackButton title="挑 1 个单款进打样" subtitle="选中一款，提取成单款，再加入选款打样。" />
        <StyleFlowProgress current={flowCurrent} compact />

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

        <div className="min-h-0 flex-1 overflow-y-auto pr-1 lg:pr-0">
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <div className="card min-h-0">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-semibold text-gray-900">选中要落地的款</h2>
              <div className="text-xs text-gray-400">当前：{selectedQuadLabel}</div>
            </div>
            <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-gray-100">
              <img src={resultUrl} alt="生成结果" className="h-full w-full object-contain" decoding="async" />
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

          <div className="card min-h-0">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="font-semibold text-gray-900">提取单款</h2>
              <button
                onClick={handleExtract}
                disabled={extracting || !flow.can.extract}
                className="btn btn-primary"
              >
                {extracting ? <Loader2 size={16} className="animate-spin" /> : <Scissors size={16} />}
                {extractedPreview ? '重新提取' : '提取这款'}
              </button>
            </div>
            {extractedPreview ? (
              <div className="min-h-0 space-y-3">
                <button
                  type="button"
                  onClick={() => setPreviewImage(extractedPreview)}
                  className="relative min-h-0 w-full cursor-zoom-in overflow-hidden rounded-lg bg-gray-100"
                  title="放大查看提取单款"
                >
                  {isTwoXImage(extractedImage) && (
                    <span className="absolute left-2 top-2 z-10 rounded-md bg-blue-600 px-2 py-1 text-xs font-bold text-white shadow-sm">
                      2X
                    </span>
                  )}
                  <img src={extractedPreview} alt="提取单款" className="max-h-[520px] w-full object-contain" />
                </button>
                <div className="flex flex-col gap-3">
                  <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-3">
                    <div className="text-sm font-semibold text-emerald-800">
                      {sampleReady
                        ? '这款已进入打样资料包'
                        : selectionItem
                          ? '已加入选款打样，可以进入资料包。'
                          : '已提取为单款，下一步加入选款打样。'}
                    </div>
                    <div className="mt-2 grid gap-2 text-xs sm:grid-cols-3">
                      <div className="rounded-lg bg-white px-2.5 py-2 text-emerald-700">1. 提取单款</div>
                      <div className={`rounded-lg px-2.5 py-2 ${selectionItem ? 'bg-white text-emerald-700' : 'bg-white/60 text-slate-500'}`}>
                        2. 加入选款
                      </div>
                      <div className={`rounded-lg px-2.5 py-2 ${sampleReady ? 'bg-white text-emerald-700' : 'bg-white/60 text-slate-500'}`}>
                        3. 打样资料
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
                    <button
                      type="button"
                      onClick={
                        sampleReady
                          ? handleEnterSamplePack
                          : selectionItem
                            ? handleEnterSamplePack
                            : handleAddToSelection
                      }
                      disabled={addingToSelection || enteringSample || (!selectionItem && !extractedImage?.id && extracting)}
                      className="btn btn-primary sm:flex-[1.2]"
                    >
                      {addingToSelection || enteringSample ? (
                        <Loader2 size={16} className="animate-spin" />
                      ) : sampleReady ? (
                        <FileText size={16} />
                      ) : selectionItem ? (
                        <FileText size={16} />
                      ) : (
                        <BookmarkPlus size={16} />
                      )}
                      {sampleReady ? '打开打样资料包' : selectionItem ? '进入打样资料包' : '加入选款打样'}
                    </button>
                    {selectionItem && (
                      <button
                        type="button"
                        onClick={() => navigate('/selection-board')}
                        className="btn btn-secondary"
                      >
                        回到选款打样
                    </button>
                    )}
                    <button
                      type="button"
                      onClick={handleContinueEdit}
                      disabled={!extractedImage?.id && extracting}
                      className="btn btn-secondary"
                    >
                      <Wand2 size={16} /> 继续改款
                    </button>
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
                    onClick={handleUpscaleExtracted}
                    disabled={upscaling || !extractedImage?.id || isTwoXImage(extractedImage)}
                    className="btn btn-secondary"
                  >
                    {upscaling ? <Loader2 size={16} className="animate-spin" /> : <Wand2 size={16} />}
                    {isTwoXImage(extractedImage) ? '已高清' : '变高清'}
                  </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex min-h-[420px] items-center justify-center rounded-lg border border-dashed border-gray-200 bg-gray-50 p-8 text-center text-sm text-gray-400">
                选中左侧其中一款后，点“提取这款”。
              </div>
            )}
          </div>
          </div>
        </div>
      </div>
      <ImagePreviewPortal
        open={!!previewImage}
        src={previewImage}
        alt="提取单款"
        onClose={() => setPreviewImage('')}
      />
    </div>
  );
}
