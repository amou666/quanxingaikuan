import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  CheckCircle,
  ChevronLeft,
  Download,
  FileText,
  Loader2,
  Plus,
  Ruler,
  Sparkles,
  Trash2,
  ZoomIn,
} from 'lucide-react';
import {
  analyzeFactoryParams,
  createSampleTask,
  createTask,
  getSelectionItem,
  getTask,
  updateSampleTask,
  updateSelectionItem,
  uploadImage,
  unwrapApiData,
  type SelectionBoardItem,
} from '../api/client';
import ImagePreviewPortal from '../components/common/ImagePreviewPortal';
import { useToast } from '../components/common/ToastProvider';
import { useAuth } from '../contexts/AuthContext';
import { usePolling } from '../hooks/usePolling';
import {
  buildTechPackCoverCanvas,
  buildTechPackSheetImage,
  buildTechPackTextCanvases,
  downloadCanvasesAsPdf,
  formatValue,
  getSizeMeasurements,
  getSizeSpec,
  getTechPackTextSections,
  imageSrcToCanvas,
} from '../features/techPack/techPackExport';

const AUDIENCE_OPTIONS = ['男装', '女装', '男童', '女童', '中性', '不确定'];
const TASK_DONE_STATUSES = ['succeeded', 'failed', 'refunded'];

type TechPackInput = {
  audience: string;
  sampleSize: string;
  sizeRange: string;
};

type TechPackState = {
  styleViewTask: any | null;
  cadViewTask: any | null;
  creatingViews: boolean;
  dataLoading: boolean;
  params: any | null;
  sheetPreview: string;
  viewError: string;
  dataError: string;
};

type ProductionSheetDraft = {
  styleNo: string;
  productName: string;
  orderDate: string;
  dueDate: string;
  sampleSize: string;
  sizeRange: string;
  designer: string;
  merchandiser: string;
  designDescription: string;
  processText: string;
  bomText: string;
  sizeTable: SizeTableDraft;
};

type SizeTableDraft = {
  unit: string;
  sizes: string[];
  rows: Array<{
    name: string;
    values: Record<string, string>;
  }>;
};

const DEFAULT_INPUT: TechPackInput = {
  audience: '',
  sampleSize: '',
  sizeRange: '',
};

const DEFAULT_PRODUCTION_SHEET: ProductionSheetDraft = {
  styleNo: '',
  productName: '',
  orderDate: '',
  dueDate: '',
  sampleSize: '',
  sizeRange: '',
  designer: '',
  merchandiser: '',
  designDescription: '',
  processText: '',
  bomText: '',
  sizeTable: {
    unit: 'cm',
    sizes: ['XS', 'S', 'M', 'L', 'XL'],
    rows: [
      { name: '胸围', values: {} },
      { name: '衣长', values: {} },
      { name: '肩宽', values: {} },
      { name: '袖长', values: {} },
      { name: '下摆围', values: {} },
    ],
  },
};

const DEFAULT_STATE: TechPackState = {
  styleViewTask: null,
  cadViewTask: null,
  creatingViews: false,
  dataLoading: false,
  params: null,
  sheetPreview: '',
  viewError: '',
  dataError: '',
};

function getImageUrl(item?: SelectionBoardItem | null) {
  return item?.image?.filePath ? `/uploads/${item.image.filePath}` : '';
}

function getStyleLabel(item: SelectionBoardItem) {
  return item.styleProject?.name || item.image?.originalName || '未命名款式';
}

function getLatestSampleTask(item: SelectionBoardItem) {
  return item.sampleTasks?.[0] || null;
}

function getTechPackSnapshot(item?: SelectionBoardItem | null) {
  return item ? getLatestSampleTask(item)?.packageSnapshot?.techPack || null : null;
}

function getProductionStyleNo(item: SelectionBoardItem) {
  return item.note?.trim() || undefined;
}

function toPlainText(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) {
    return value
      .map((entry, index) => {
        const text = toPlainText(entry);
        if (!text) return '';
        return /^\d+[.、]/.test(text.trim()) ? text : `${index + 1}. ${text}`;
      })
      .filter(Boolean)
      .join('\n');
  }
  if (typeof value === 'object') {
    return formatValue(value);
  }
  return String(value);
}

function normalizeSizeTable(params: any): SizeTableDraft {
  const sizeSpec = getSizeSpec(params) || {};
  const measurements = getSizeMeasurements(params);
  const sizes: string[] = Array.isArray(sizeSpec.sizeRange) && sizeSpec.sizeRange.length > 0
    ? sizeSpec.sizeRange.map((size: unknown) => String(size))
    : ['XS', 'S', 'M', 'L', 'XL'];
  const rows = measurements.length > 0
    ? measurements.slice(0, 8).map((measurement: any) => ({
        name: String(measurement.name || measurement.item || ''),
        values: sizes.reduce<Record<string, string>>((acc, size) => {
          acc[size] = String(measurement.values?.[size] ?? measurement.value ?? '');
          return acc;
        }, {}),
      }))
    : DEFAULT_PRODUCTION_SHEET.sizeTable.rows.map((row) => ({
        name: row.name,
        values: sizes.reduce<Record<string, string>>((acc, size) => {
          acc[size] = row.values[size] || '';
          return acc;
        }, {}),
      }));

  return {
    unit: String(sizeSpec.unit || 'cm'),
    sizes,
    rows,
  };
}

function deriveProductionSheetDraft(
  item: SelectionBoardItem,
  input: TechPackInput,
  params: any,
): ProductionSheetDraft {
  const sheet = params?.sampleRequestSheet || {};
  return {
    styleNo: getProductionStyleNo(item) || sheet.styleNo || '',
    productName: sheet.productName || getStyleLabel(item),
    orderDate: '',
    dueDate: sheet.dueDate || '',
    sampleSize: sheet.sampleSize || input.sampleSize || '',
    sizeRange: typeof sheet.sizeRange === 'string' ? sheet.sizeRange : input.sizeRange || '',
    designer: sheet.designer || '',
    merchandiser: sheet.merchandiser || '',
    designDescription: sheet.designDescription || params?.factoryBrief || '',
    processText: [
      toPlainText(params?.constructionSpec || params?.craftDetails),
      toPlainText(params?.specialCrafts),
      sheet.craftRequirement || '',
    ].filter(Boolean).join('\n'),
    bomText: [
      sheet.fabricRequirement || '',
      sheet.accessoryRequirement || '',
      toPlainText(params?.bomItems),
      toPlainText(params?.bomNotes),
    ].filter(Boolean).join('\n'),
    sizeTable: normalizeSizeTable(params),
  };
}

function stripLargeSnapshotFields(patch: Record<string, any>) {
  const next = { ...patch };
  if (typeof next.sheetPreview === 'string' && next.sheetPreview.startsWith('data:')) {
    delete next.sheetPreview;
  }
  return next;
}

function formatGenerationError(message: unknown, fallback: string) {
  const text = String(message || '');
  const normalized = text.toLowerCase();
  const isProviderError =
    normalized.includes('image generation api error') ||
    normalized.includes('shell_api_error') ||
    normalized.includes('insufficient_user_quota') ||
    normalized.includes('preconsumedquota') ||
    /\b403\b/.test(normalized);

  if (isProviderError) return '生图接口出错，请联系管理员';
  return text || fallback;
}

export default function SamplePackPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUser } = useAuth();
  const [item, setItem] = useState<SelectionBoardItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState<TechPackInput>(DEFAULT_INPUT);
  const [productionSheet, setProductionSheet] = useState<ProductionSheetDraft>(DEFAULT_PRODUCTION_SHEET);
  const [state, setState] = useState<TechPackState>(DEFAULT_STATE);
  const [previewImage, setPreviewImage] = useState<{ src: string; alt: string } | null>(null);
  const [joiningSample, setJoiningSample] = useState(false);
  const [savingSheetPreview, setSavingSheetPreview] = useState(false);

  const imageUrl = getImageUrl(item);
  const snapshot = useMemo(() => getTechPackSnapshot(item), [item]);
  const styleViewRunning = Boolean(state.styleViewTask?.id && !TASK_DONE_STATUSES.includes(state.styleViewTask.status || ''));
  const cadViewRunning = Boolean(state.cadViewTask?.id && !TASK_DONE_STATUSES.includes(state.cadViewTask.status || ''));
  const viewGenerating = state.creatingViews || styleViewRunning || cadViewRunning;
  const styleViewDone = state.styleViewTask?.status === 'succeeded' && state.styleViewTask?.resultImage;
  const cadViewDone = state.cadViewTask?.status === 'succeeded' && state.cadViewTask?.resultImage;
  const viewDone = Boolean(styleViewDone && cadViewDone);
  const viewFailed = state.styleViewTask?.status === 'failed' || state.cadViewTask?.status === 'failed' || Boolean(state.viewError);
  const dataDone = Boolean(state.params && state.sheetPreview);
  const dataFailed = Boolean(state.dataError);
  const techPackBusy = viewGenerating || state.dataLoading;
  const canExport = Boolean(viewDone && dataDone);
  const styleViewImageUrl = state.styleViewTask?.resultImage?.filePath ? `/uploads/${state.styleViewTask.resultImage.filePath}` : '';
  const cadViewImageUrl = state.cadViewTask?.resultImage?.filePath ? `/uploads/${state.cadViewTask.resultImage.filePath}` : '';

  const loadItem = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    try {
      const res = await getSelectionItem(id);
      const nextItem = unwrapApiData<SelectionBoardItem>(res);
      setItem(nextItem);
      const nextSnapshot = getTechPackSnapshot(nextItem);
      if (nextSnapshot?.input) {
        setInput({ ...DEFAULT_INPUT, ...nextSnapshot.input });
      }
      if (nextSnapshot?.productionSheet) {
        setProductionSheet({ ...DEFAULT_PRODUCTION_SHEET, ...nextSnapshot.productionSheet });
      }
      if (nextSnapshot) {
        setState({
          ...DEFAULT_STATE,
          styleViewTask: nextSnapshot.styleViewTask || null,
          cadViewTask: nextSnapshot.cadViewTask || null,
          params: nextSnapshot.params || null,
          sheetPreview: nextSnapshot.sheetImagePath
            ? `/uploads/${nextSnapshot.sheetImagePath}`
            : nextSnapshot.sheetPreview || '',
        });
      }
    } catch (err: any) {
      toast.error(err?.message || '打样包加载失败');
    } finally {
      setLoading(false);
    }
  }, [id, toast]);

  useEffect(() => {
    loadItem();
  }, [loadItem]);

  const patchState = useCallback((patch: Partial<TechPackState>) => {
    setState((prev) => ({ ...prev, ...patch }));
  }, []);

  const ensureSampleTask = useCallback(async () => {
    if (!item) return null;
    const existing = getLatestSampleTask(item);
    if (existing?.id) return existing;
    const taskRes = await createSampleTask(item.id, { status: 'todo' });
    const sampleTask = unwrapApiData<any>(taskRes);
    const updateRes = await updateSelectionItem(item.id, { status: 'sampling', decisionTag: '进入打样' });
    const updated = unwrapApiData<SelectionBoardItem>(updateRes);
    setItem(updated?.id ? updated : { ...item, status: 'sampling', sampleTasks: [sampleTask] });
    return sampleTask;
  }, [item]);

  const persistSnapshot = useCallback(
    async (patch: Record<string, any>) => {
      if (!item) return;
      const sampleTask = await ensureSampleTask();
      if (!sampleTask?.id) return;
      const previous = getTechPackSnapshot(item) || snapshot || {};
      const techPack = {
        ...previous,
        ...stripLargeSnapshotFields(patch),
        updatedAt: new Date().toISOString(),
      };
      if (typeof techPack.sheetPreview === 'string' && techPack.sheetPreview.startsWith('data:')) {
        delete techPack.sheetPreview;
      }
      const res = await updateSampleTask(sampleTask.id, { packageSnapshot: { techPack } });
      const updatedTask = unwrapApiData<any>(res);
      setItem((current) => {
        if (!current) return current;
        const sampleTasks = current.sampleTasks?.length ? current.sampleTasks : [sampleTask];
        return {
          ...current,
          sampleTasks: sampleTasks.map((task) =>
            task.id === sampleTask.id
              ? { ...task, packageSnapshot: updatedTask?.packageSnapshot || { ...(task.packageSnapshot || {}), techPack } }
              : task,
          ),
        };
      });
    },
    [ensureSampleTask, item, snapshot],
  );

  const pollTechPackTasks = useCallback(async () => {
    const patches: Partial<TechPackState> = {};
    try {
      if (state.styleViewTask?.id && !TASK_DONE_STATUSES.includes(state.styleViewTask.status || '')) {
        const res = await getTask(state.styleViewTask.id);
        const task = unwrapApiData<any>(res);
        patches.styleViewTask = task;
        if (task.status === 'failed') {
          patches.viewError = formatGenerationError(task.errorMessage, '款式三视图生成失败');
        }
      }
      if (state.cadViewTask?.id && !TASK_DONE_STATUSES.includes(state.cadViewTask.status || '')) {
        const res = await getTask(state.cadViewTask.id);
        const task = unwrapApiData<any>(res);
        patches.cadViewTask = task;
        if (task.status === 'failed') {
          patches.viewError = formatGenerationError(task.errorMessage, 'CAD 技术图生成失败');
        }
      }
      if (Object.keys(patches).length > 0) {
        patchState(patches);
        persistSnapshot(patches).catch(() => undefined);
      }
      const nextStyleTask = patches.styleViewTask || state.styleViewTask;
      const nextCadTask = patches.cadViewTask || state.cadViewTask;
      if (
        (nextStyleTask?.status && TASK_DONE_STATUSES.includes(nextStyleTask.status)) &&
        (nextCadTask?.status && TASK_DONE_STATUSES.includes(nextCadTask.status))
      ) {
        refreshUser().catch(() => undefined);
      }
    } catch {
      // 轮询失败保持静默，下次继续
    }
  }, [patchState, persistSnapshot, refreshUser, state.cadViewTask, state.styleViewTask]);

  usePolling(pollTechPackTasks, styleViewRunning || cadViewRunning);

  const validateInput = () => {
    if (!input.audience) {
      toast.warn('请先选择适用人群');
      return false;
    }
    if (!input.sampleSize.trim()) {
      toast.warn('请先填写样衣尺码');
      return false;
    }
    return true;
  };

  const handleJoinSample = async () => {
    setJoiningSample(true);
    try {
      await ensureSampleTask();
      toast.success('已进入打样阶段');
      await loadItem();
    } catch (err: any) {
      toast.error(err?.message || '加入打样失败');
    } finally {
      setJoiningSample(false);
    }
  };

  const createTechPackViews = async () => {
    if (!item) return null;
    patchState({ creatingViews: true, viewError: '' });
    try {
      await ensureSampleTask();
      const [styleRes, cadRes] = await Promise.all([
        createTask({
          feature: 'three_view',
          category: item.image?.category || 'top',
          referenceImageId: item.imageId,
          styleProjectId: item.styleProjectId || undefined,
          requirements: '只生成一张彩色服装三视图款式效果图。画面包含同一款服装的正面、侧面、背面三视图，三列均匀排布，白色或极浅背景。重点表现真实穿着效果、廓形、颜色、面料质感、图案位置、辅料、口袋、门襟、下摆、袖口和关键设计细节。不要生成 CAD 图，不要黑白线稿，不要在图片内写文字、标签、数字或说明。',
        }),
        createTask({
          feature: 'three_view',
          category: item.image?.category || 'top',
          referenceImageId: item.imageId,
          styleProjectId: item.styleProjectId || undefined,
          requirements: '只生成一张专业黑白 CAD 服装技术平面图。画面包含同一款服装的正面、侧面、背面三视图，三列均匀排布，白底黑线。必须像工厂打样用的 professional technical flat：无人体、无阴影、无颜色、无透视，线条清晰统一，准确表达结构线、省道、褶裥、拼接线、口袋位置、门襟/拉链/纽扣、下摆、袖口、腰头、明线和所有可见工艺细节。不要生成彩色效果图，不要在图片内写文字、标签、数字或说明。',
        }),
      ]);
      const styleTask = unwrapApiData<any>(styleRes);
      const cadTask = unwrapApiData<any>(cadRes);
      patchState({ styleViewTask: styleTask, cadViewTask: cadTask, creatingViews: false, viewError: '' });
      await persistSnapshot({ input, styleViewTask: styleTask, cadViewTask: cadTask });
      toast.info('三视图和 CAD 技术图任务已创建，正在分别生成...');
      refreshUser().catch(() => undefined);
      return { styleTask, cadTask };
    } catch (err: any) {
      const message = formatGenerationError(err?.message, '创建打样图片任务失败');
      patchState({ creatingViews: false, viewError: message });
      toast.error(message);
      return null;
    }
  };

  const createTechPackData = async () => {
    if (!item || !imageUrl || !validateInput()) return null;
    patchState({ dataLoading: true, dataError: '', sheetPreview: '' });
    try {
      await ensureSampleTask();
      const res = await analyzeFactoryParams(item.imageId, {
        audience: input.audience,
        sampleSize: input.sampleSize.trim(),
        sizeRange: input.sizeRange.trim(),
        category: item.image?.category || undefined,
      });
      const params = unwrapApiData<any>(res);
      const nextDraft = deriveProductionSheetDraft(item, input, params);
      setProductionSheet(nextDraft);
      const sheetPreview = await buildTechPackSheetImage({
        imageSrc: imageUrl,
        styleLabel: getStyleLabel(item),
        styleNo: getProductionStyleNo(item),
        productionSheet: nextDraft,
        audience: input.audience,
        sampleSize: input.sampleSize.trim(),
        sizeRange: input.sizeRange.trim(),
        params,
      });
      patchState({ dataLoading: false, params, sheetPreview, dataError: '' });

      let uploadedSheet: any = null;
      try {
        const blob = await (await fetch(sheetPreview)).blob();
        const file = new File([blob], `sample_request_sheet_${Date.now()}.png`, { type: 'image/png' });
        const uploadRes = await uploadImage(file, {
          styleProjectId: item.styleProjectId || undefined,
          role: 'sample_request_sheet',
        });
        uploadedSheet = unwrapApiData<any>(uploadRes);
      } catch (uploadErr) {
        console.warn('打样单上传失败（不影响 PDF 导出）:', uploadErr);
      }

      await persistSnapshot({
        input: {
          audience: input.audience,
          sampleSize: input.sampleSize.trim(),
          sizeRange: input.sizeRange.trim(),
        },
        params,
        productionSheet: nextDraft,
        sheetImageId: uploadedSheet?.id || null,
        sheetImagePath: uploadedSheet?.filePath || null,
      });
      refreshUser().catch(() => undefined);
      return params;
    } catch (err: any) {
      const message = err?.message || '打样资料生成失败';
      patchState({ dataLoading: false, dataError: message });
      toast.error(message);
      return null;
    }
  };

  const rebuildProductionSheetPreview = async () => {
    if (!item || !imageUrl || !state.params) {
      toast.warn('请先生成打样资料初稿');
      return;
    }
    setSavingSheetPreview(true);
    try {
      const sheetPreview = await buildTechPackSheetImage({
        imageSrc: imageUrl,
        styleLabel: getStyleLabel(item),
        styleNo: getProductionStyleNo(item),
        productionSheet,
        audience: input.audience,
        sampleSize: input.sampleSize.trim(),
        sizeRange: input.sizeRange.trim(),
        params: state.params,
      });
      patchState({ sheetPreview });
      let uploadedSheet: any = null;
      try {
        const blob = await (await fetch(sheetPreview)).blob();
        const file = new File([blob], `sample_request_sheet_${Date.now()}.png`, { type: 'image/png' });
        const uploadRes = await uploadImage(file, {
          styleProjectId: item.styleProjectId || undefined,
          role: 'sample_request_sheet',
        });
        uploadedSheet = unwrapApiData<any>(uploadRes);
      } catch (uploadErr) {
        console.warn('生产工艺单预览上传失败（不影响 PDF 导出）:', uploadErr);
      }
      await persistSnapshot({
        input,
        params: state.params,
        productionSheet,
        sheetImageId: uploadedSheet?.id || snapshot?.sheetImageId || null,
        sheetImagePath: uploadedSheet?.filePath || snapshot?.sheetImagePath || null,
      });
      toast.success('生产工艺单预览已更新');
    } catch (err: any) {
      toast.error(err?.message || '更新生产工艺单失败');
    } finally {
      setSavingSheetPreview(false);
    }
  };

  const handleGenerateFullTechPack = async () => {
    if (!item || !validateInput()) return;
    const currentDataDone = Boolean(state.params && state.sheetPreview);
    if (!viewDone && !viewGenerating) {
      await createTechPackViews();
    }
    if (!currentDataDone && !state.dataLoading) {
      await createTechPackData();
    }
  };

  const handleDownloadPdf = async () => {
    if (!item || !imageUrl || !styleViewImageUrl || !cadViewImageUrl || !state.params) {
      toast.warn('打样资料还没有生成完整');
      return;
    }
    try {
      const latestSheetPreview = await buildTechPackSheetImage({
        imageSrc: imageUrl,
        styleLabel: getStyleLabel(item),
        styleNo: getProductionStyleNo(item),
        productionSheet,
        audience: input.audience,
        sampleSize: input.sampleSize.trim(),
        sizeRange: input.sizeRange.trim(),
        params: state.params,
      });
      patchState({ sheetPreview: latestSheetPreview });
      await persistSnapshot({
        input,
        params: state.params,
        productionSheet,
      });
      const cover = await buildTechPackCoverCanvas({
        styleLabel: getStyleLabel(item),
        sourceImageSrc: imageUrl,
        styleViewSrc: styleViewImageUrl,
        cadViewSrc: cadViewImageUrl,
        sampleSheetSrc: latestSheetPreview,
        audience: input.audience,
        sampleSize: input.sampleSize,
        sizeRange: input.sizeRange,
        params: state.params,
      });
      const textPages = buildTechPackTextCanvases({
        styleLabel: getStyleLabel(item),
        audience: input.audience,
        sampleSize: input.sampleSize,
        sizeRange: input.sizeRange,
        params: state.params,
      });
      downloadCanvasesAsPdf(
        [
          cover,
          await imageSrcToCanvas(styleViewImageUrl),
          await imageSrcToCanvas(cadViewImageUrl),
          await imageSrcToCanvas(latestSheetPreview),
          ...textPages,
        ],
        `tech_pack_${Date.now()}.pdf`,
      );
    } catch (err: any) {
      toast.error(err?.message || '导出打样资料 PDF 失败');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center text-slate-500">
        <Loader2 size={28} className="animate-spin text-blue-600" />
      </div>
    );
  }

  if (!item) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <button type="button" onClick={() => navigate('/selection-board')} className="btn h-10 text-sm">
          <ChevronLeft size={16} /> 返回选款看板
        </button>
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          未找到这个选款。
        </div>
      </div>
    );
  }

  const sampleReady = ['sampling', 'listing'].includes(item.status);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" onClick={() => navigate('/selection-board')} className="btn h-10 shrink-0 text-sm">
            <ChevronLeft size={16} /> 返回选款看板
          </button>
          <div className="min-w-0">
            <h1 className="text-xl font-semibold leading-tight text-slate-950">打样包</h1>
            <div className="truncate text-xs text-slate-500">{getStyleLabel(item)}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {canExport && (
            <button type="button" onClick={handleDownloadPdf} className="btn btn-primary h-10 text-sm">
              <Download size={16} /> 导出 PDF
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[360px_1fr]">
        <aside className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <div className="aspect-[3/4] bg-slate-100">
              {imageUrl ? (
                <img src={imageUrl} alt="选款单款" className="h-full w-full object-contain" />
              ) : (
                <div className="flex h-full items-center justify-center text-slate-400">暂无图片</div>
              )}
            </div>
            <div className="space-y-2 p-4">
              <div className="text-lg font-semibold text-slate-950">{getStyleLabel(item)}</div>
              <div className="text-sm text-slate-500">款号 {item.note?.trim() || '待填写'}</div>
              <div className="text-sm text-slate-500">状态 {sampleReady ? '打样中' : '未进入打样'}</div>
              {!sampleReady && (
                <button type="button" onClick={handleJoinSample} disabled={joiningSample} className="btn btn-primary h-10 w-full text-sm">
                  {joiningSample ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  加入打样并制作打样包
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
              <Ruler size={16} className="text-blue-600" />
              基础信息
            </div>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">适用人群 *</label>
                <div className="grid grid-cols-3 gap-2">
                  {AUDIENCE_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setInput((prev) => ({ ...prev, audience: option }))}
                      className={`rounded-lg border px-2 py-1.5 text-sm transition-colors ${
                        input.audience === option
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">样衣尺码 *</label>
                <input
                  className="input text-sm"
                  value={input.sampleSize}
                  onChange={(event) => setInput((prev) => ({ ...prev, sampleSize: event.target.value }))}
                  placeholder="如 M、L、110、120"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">目标尺码段/身高段</label>
                <input
                  className="input text-sm"
                  value={input.sizeRange}
                  onChange={(event) => setInput((prev) => ({ ...prev, sizeRange: event.target.value }))}
                  placeholder="如 S-XL、90-160"
                />
              </div>
              <div className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-700">
                AI 先生成初稿，最终尺寸、工艺和物料需要人工确认后再给工厂。
              </div>
              <button
                type="button"
                onClick={handleGenerateFullTechPack}
                disabled={techPackBusy || canExport}
                className="btn btn-primary h-10 w-full text-sm"
              >
                {techPackBusy ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                {canExport ? '完整资料已生成' : techPackBusy ? '完整资料生成中...' : '生成完整资料'}
              </button>
            </div>
          </div>
        </aside>

        <main className="space-y-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="mb-3 text-base font-semibold text-slate-950">生成进度</div>
            <div className="grid gap-3 md:grid-cols-3">
              <ProgressCard
                title="款式三视图"
                loading={state.creatingViews || styleViewRunning}
                done={Boolean(styleViewDone)}
                failed={state.styleViewTask?.status === 'failed'}
                error={
                  state.styleViewTask?.status === 'failed'
                    ? formatGenerationError(state.styleViewTask?.errorMessage || state.viewError, '款式三视图生成失败')
                    : ''
                }
                onRetry={createTechPackViews}
              />
              <ProgressCard
                title="CAD参考图"
                loading={state.creatingViews || cadViewRunning}
                done={Boolean(cadViewDone)}
                failed={state.cadViewTask?.status === 'failed'}
                error={
                  state.cadViewTask?.status === 'failed'
                    ? formatGenerationError(state.cadViewTask?.errorMessage || state.viewError, 'CAD 技术图生成失败')
                    : ''
                }
                onRetry={createTechPackViews}
              />
              <ProgressCard
                title="工艺单 / 资料"
                loading={state.dataLoading}
                done={dataDone}
                failed={dataFailed}
                error={state.dataError}
                onRetry={createTechPackData}
              />
            </div>
            {viewDone && (
              <div className="mt-3 flex justify-end">
                <button
                  type="button"
                  onClick={createTechPackViews}
                  disabled={viewGenerating}
                  className="btn h-9 text-sm"
                >
                  {viewGenerating ? <Loader2 size={15} className="animate-spin" /> : <Sparkles size={15} />}
                  重新生成款式/CAD参考图
                </button>
              </div>
            )}
          </section>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,0.86fr)_minmax(560px,1.14fr)] xl:items-start">
            <div className="space-y-4">
              {(styleViewImageUrl || cadViewImageUrl) && (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-1">
                  {styleViewImageUrl && (
                    <PreviewCard
                      title="款式三视图"
                      src={styleViewImageUrl}
                      alt="款式三视图"
                      maxHeight="max-h-[360px]"
                      onPreview={() => setPreviewImage({ src: styleViewImageUrl, alt: '款式三视图' })}
                    />
                  )}
                  {cadViewImageUrl && (
                    <PreviewCard
                      title="CAD参考图"
                      src={cadViewImageUrl}
                      alt="CAD参考图"
                      maxHeight="max-h-[360px]"
                      onPreview={() => setPreviewImage({ src: cadViewImageUrl, alt: 'CAD参考图' })}
                    />
                  )}
                </div>
              )}

              {state.params && (
                <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="flex items-center gap-2 border-b border-slate-100 px-4 py-3 text-base font-semibold text-slate-950">
                    <FileText size={17} className="text-blue-600" />
                    详细资料
                  </div>
                  <div className="max-h-[520px] overflow-auto p-4">
                    <div className="grid gap-3">
                      {getTechPackTextSections(state.params, {
                        sampleSize: input.sampleSize,
                        sizeRange: input.sizeRange,
                      }).map(([title, body]) => (
                        <div key={title} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                          <div className="mb-1 text-sm font-semibold text-slate-800">{title}</div>
                          <div className="whitespace-pre-line text-sm leading-relaxed text-slate-600">{body}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}
            </div>

            {state.params ? (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white xl:sticky xl:top-4">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                  <div>
                    <div className="text-base font-semibold text-slate-950">生产工艺单表格</div>
                    <div className="mt-1 text-xs text-slate-500">表格内容可以直接编辑，导出 PDF 会使用这里的最新内容。</div>
                    <div className="mt-1 text-xs text-amber-600">AI 初稿，仅供打样沟通，最终纸样、尺寸和工艺需由版师/工厂确认。</div>
                  </div>
                  <button
                    type="button"
                    onClick={rebuildProductionSheetPreview}
                    disabled={savingSheetPreview}
                    className="btn btn-primary h-10 shrink-0 text-sm"
                  >
                    {savingSheetPreview ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    保存表格
                  </button>
                </div>
                <div className="max-h-[min(78vh,900px)] overflow-auto bg-slate-100/70 p-3">
                  <ProductionSheetTable
                    imageUrl={imageUrl}
                    params={state.params}
                    draft={productionSheet}
                    onChange={(patch) => setProductionSheet((prev) => ({ ...prev, ...patch }))}
                  />
                </div>
              </section>
            ) : (
              <section className="rounded-2xl border border-dashed border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                生成完整资料后，生产工艺单会在这里以固定纸张面板显示。
              </section>
            )}
          </div>
        </main>
      </div>

      <ImagePreviewPortal
        open={!!previewImage}
        src={previewImage?.src || ''}
        alt={previewImage?.alt || '图片预览'}
        onClose={() => setPreviewImage(null)}
      />
    </div>
  );
}

function ProgressCard({
  title,
  loading,
  done,
  failed,
  error,
  onRetry,
}: {
  title: string;
  loading: boolean;
  done: boolean;
  failed: boolean;
  error?: string;
  onRetry: () => void;
}) {
  return (
    <div className="min-w-0 rounded-xl border border-slate-100 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-3 text-sm">
        <div className="flex min-w-0 items-center gap-2 font-medium text-slate-800">
          {loading ? (
            <Loader2 size={15} className="shrink-0 animate-spin text-blue-600" />
          ) : done ? (
            <CheckCircle size={15} className="shrink-0 text-emerald-600" />
          ) : (
            <FileText size={15} className={`shrink-0 ${failed ? 'text-rose-500' : 'text-slate-400'}`} />
          )}
          <span className="truncate">{title}</span>
        </div>
        <span className={`shrink-0 text-xs font-medium ${loading ? 'text-blue-600' : done ? 'text-emerald-600' : failed ? 'text-rose-500' : 'text-slate-400'}`}>
          {loading ? '生成中' : done ? '已完成' : failed ? '失败' : '待生成'}
        </span>
      </div>
      {error && !loading && !done && (
        <div className="mt-2 flex items-start justify-between gap-2 text-xs text-rose-500">
          <span className="min-w-0 leading-relaxed">{formatGenerationError(error, '生成失败')}</span>
          <button type="button" onClick={onRetry} className="shrink-0 font-medium text-rose-600 hover:underline">
            失败重试
          </button>
        </div>
      )}
    </div>
  );
}

function PreviewCard({
  title,
  src,
  alt,
  maxHeight,
  onPreview,
}: {
  title: string;
  src: string;
  alt: string;
  maxHeight: string;
  onPreview: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-3 text-sm font-medium text-slate-700">{title}</div>
      <button
        type="button"
        onClick={onPreview}
        className={`group relative flex aspect-video w-full items-center justify-center bg-slate-50 ${maxHeight}`}
        title="点击放大查看"
      >
        <img src={src} alt={alt} className="h-full w-full object-contain" />
        <span className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
          <ZoomIn size={14} /> 放大
        </span>
      </button>
    </div>
  );
}

function ProductionSheetTable({
  imageUrl,
  params,
  draft,
  onChange,
}: {
  imageUrl: string;
  params: any;
  draft: ProductionSheetDraft;
  onChange: (patch: Partial<ProductionSheetDraft>) => void;
}) {
  const sizeSpec = getSizeSpec(params) || {};
  const sizeTable = draft.sizeTable || normalizeSizeTable(params);
  const sizeRange = sizeTable.sizes?.length ? sizeTable.sizes : ['XS', 'S', 'M', 'L', 'XL'];

  const updateSizeTable = (next: Partial<SizeTableDraft>) => {
    onChange({ sizeTable: { ...sizeTable, ...next } });
  };

  const updateSizeLabel = (index: number, value: string) => {
    const oldSize = sizeRange[index];
    const nextSizes = sizeRange.map((size, idx) => (idx === index ? value : size));
    const nextRows = sizeTable.rows.map((row) => {
      const nextValues = { ...row.values };
      if (value !== oldSize) {
        nextValues[value] = nextValues[oldSize] || '';
        delete nextValues[oldSize];
      }
      return { ...row, values: nextValues };
    });
    updateSizeTable({ sizes: nextSizes, rows: nextRows });
  };

  const updateSizeCell = (rowIndex: number, size: string, value: string) => {
    updateSizeTable({
      rows: sizeTable.rows.map((row, idx) =>
        idx === rowIndex ? { ...row, values: { ...row.values, [size]: value } } : row,
      ),
    });
  };

  const updateSizeRowName = (rowIndex: number, value: string) => {
    updateSizeTable({
      rows: sizeTable.rows.map((row, idx) => (idx === rowIndex ? { ...row, name: value } : row)),
    });
  };

  const addSizeRow = () => {
    updateSizeTable({
      rows: [
        ...sizeTable.rows,
        {
          name: '',
          values: sizeRange.reduce<Record<string, string>>((acc, size) => {
            acc[size] = '';
            return acc;
          }, {}),
        },
      ],
    });
  };

  const removeSizeRow = (rowIndex: number) => {
    updateSizeTable({ rows: sizeTable.rows.filter((_, idx) => idx !== rowIndex) });
  };

  return (
    <div className="mx-auto overflow-x-auto rounded-xl border border-slate-300 bg-white shadow-sm">
      <div className="min-w-[1040px] p-4">
        <div className="mb-2 text-lg font-semibold text-slate-950">生产工艺单 / 服装设计打样单</div>
        <div className="grid min-h-[1420px] grid-cols-[41%_59%] gap-4">
          <div className="space-y-0">
            <table className="w-full border-collapse text-sm">
              <tbody>
                <InfoRow
                  leftLabel="款号"
                  leftValue={draft.styleNo}
                  onLeftChange={(value) => onChange({ styleNo: value })}
                  rightLabel="名称"
                  rightValue={draft.productName}
                  onRightChange={(value) => onChange({ productName: value })}
                />
                <InfoRow
                  leftLabel="下单日期"
                  leftValue={draft.orderDate}
                  onLeftChange={(value) => onChange({ orderDate: value })}
                  rightLabel="完成日期"
                  rightValue={draft.dueDate}
                  onRightChange={(value) => onChange({ dueDate: value })}
                />
                <InfoRow
                  leftLabel="样衣尺码"
                  leftValue={draft.sampleSize}
                  onLeftChange={(value) => onChange({ sampleSize: value })}
                  rightLabel="尺码段"
                  rightValue={draft.sizeRange}
                  onRightChange={(value) => onChange({ sizeRange: value })}
                />
                <InfoRow
                  leftLabel="设计师"
                  leftValue={draft.designer}
                  onLeftChange={(value) => onChange({ designer: value })}
                  rightLabel="跟单"
                  rightValue={draft.merchandiser}
                  onRightChange={(value) => onChange({ merchandiser: value })}
                />
              </tbody>
            </table>

            <SheetBlockTitle>款式说明</SheetBlockTitle>
            <textarea
              className="min-h-[150px] w-full resize-y border-x border-b border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed outline-none focus:bg-blue-50/30"
              value={draft.designDescription}
              onChange={(event) => onChange({ designDescription: event.target.value })}
            />

            <SheetBlockTitle>款式图</SheetBlockTitle>
            <div className="flex h-[720px] items-center justify-center border-x border-b border-slate-300 bg-slate-50">
              {imageUrl ? (
                <img src={imageUrl} alt="款式图" className="max-h-full max-w-full object-contain" />
              ) : (
                <span className="text-sm text-slate-400">暂无图片</span>
              )}
            </div>
          </div>

          <div>
            <SheetBlockTitle>
              <div className="flex items-center justify-between gap-3">
                <span>号型表</span>
                <label className="flex items-center gap-2 text-xs font-medium text-slate-500">
                  单位
                  <input
                    className="h-7 w-16 rounded border border-slate-300 bg-white px-2 text-center text-xs outline-none focus:border-blue-400"
                    value={sizeTable.unit || sizeSpec.unit || 'cm'}
                    onChange={(event) => updateSizeTable({ unit: event.target.value })}
                  />
                </label>
              </div>
            </SheetBlockTitle>
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="w-28 border border-slate-300 bg-slate-50 px-2 py-2 text-left font-medium text-slate-700">部位</th>
                  {sizeRange.map((size: string, index: number) => (
                    <th key={`${size}-${index}`} className="border border-slate-300 bg-slate-50 p-1 text-center font-medium text-slate-700">
                      <input
                        className="h-8 w-full rounded border border-transparent bg-white/70 px-2 text-center text-sm outline-none focus:border-blue-400 focus:bg-white"
                        value={size}
                        onChange={(event) => updateSizeLabel(index, event.target.value)}
                      />
                    </th>
                  ))}
                  <th className="w-12 border border-slate-300 bg-slate-50 px-1 py-2 text-center font-medium text-slate-700"></th>
                </tr>
              </thead>
              <tbody>
                {sizeTable.rows.length > 0 ? (
                  sizeTable.rows.map((measurement, index: number) => (
                    <tr key={`size-row-${index}`}>
                      <td className="border border-slate-300 p-1 text-slate-700">
                        <input
                          className="h-9 w-full bg-transparent px-2 text-sm outline-none focus:bg-blue-50/40"
                          value={measurement.name}
                          onChange={(event) => updateSizeRowName(index, event.target.value)}
                          placeholder="部位"
                        />
                      </td>
                      {sizeRange.map((size: string) => (
                        <td key={size} className="border border-slate-300 p-1 text-center text-slate-600">
                          <input
                            className="h-9 w-full bg-transparent px-2 text-center text-sm outline-none focus:bg-blue-50/40"
                            value={measurement.values?.[size] ?? ''}
                            onChange={(event) => updateSizeCell(index, size, event.target.value)}
                            placeholder="-"
                          />
                        </td>
                      ))}
                      <td className="border border-slate-300 p-1 text-center">
                        <button
                          type="button"
                          onClick={() => removeSizeRow(index)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                          title="删除部位"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={sizeRange.length + 2} className="border border-slate-300 px-3 py-5 text-center text-slate-400">
                      AI 暂未给出完整尺寸表，可在详细资料中补充。
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <button
              type="button"
              onClick={addSizeRow}
              className="mt-2 inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <Plus size={15} /> 添加部位
            </button>

            <SheetBlockTitle>完整工艺说明</SheetBlockTitle>
            <textarea
              className="min-h-[520px] w-full resize-y border-x border-b border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed outline-none focus:bg-blue-50/30"
              value={draft.processText}
              onChange={(event) => onChange({ processText: event.target.value })}
              placeholder="按 1. 2. 3. 分条写车缝、明线、包边、锁边、整烫、验货点..."
            />

            <SheetBlockTitle>完整包装/辅料要求</SheetBlockTitle>
            <textarea
              className="min-h-[300px] w-full resize-y border-x border-b border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed outline-none focus:bg-blue-50/30"
              value={draft.bomText}
              onChange={(event) => onChange({ bomText: event.target.value })}
              placeholder="按 1. 2. 3. 分条写面料、辅料、吊牌、水洗标、包装袋、规格、数量..."
            />
          </div>
        </div>
      </div>
    </div>
  );
}

function InfoRow({
  leftLabel,
  leftValue,
  onLeftChange,
  rightLabel,
  rightValue,
  onRightChange,
}: {
  leftLabel: string;
  leftValue: string;
  onLeftChange: (value: string) => void;
  rightLabel: string;
  rightValue: string;
  onRightChange: (value: string) => void;
}) {
  return (
    <tr>
      <th className="w-20 border border-slate-300 bg-slate-50 px-2 py-2 text-left font-medium text-slate-700">{leftLabel}</th>
      <td className="border border-slate-300 p-0">
        <input
          className="h-9 w-full bg-transparent px-2 text-sm outline-none focus:bg-blue-50/40"
          value={leftValue}
          onChange={(event) => onLeftChange(event.target.value)}
        />
      </td>
      <th className="w-20 border border-slate-300 bg-slate-50 px-2 py-2 text-left font-medium text-slate-700">{rightLabel}</th>
      <td className="border border-slate-300 p-0">
        <input
          className="h-9 w-full bg-transparent px-2 text-sm outline-none focus:bg-blue-50/40"
          value={rightValue}
          onChange={(event) => onRightChange(event.target.value)}
        />
      </td>
    </tr>
  );
}

function SheetBlockTitle({ children }: { children: ReactNode }) {
  return (
    <div className="border-x border-t border-slate-300 bg-slate-50 px-3 py-2 text-sm font-semibold text-slate-800">
      {children}
    </div>
  );
}
