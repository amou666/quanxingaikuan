import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckCircle,
  Coins,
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
  getOptions,
  getSelectionItem,
  getTask,
  updateSampleTask,
  updateSelectionItem,
  uploadImage,
  unwrapApiData,
  type OptionItem,
  type SelectionBoardItem,
} from '../api/client';
import BackButton from '../components/common/BackButton';
import StyleFlowProgress from '../components/common/StyleFlowProgress';
import ImagePreviewPortal from '../components/common/ImagePreviewPortal';
import { useToast } from '../components/common/ToastProvider';
import { useAuth } from '../contexts/AuthContext';
import { useFeaturePricing } from '../hooks/useFeaturePricing';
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
  limitSizeColumns,
} from '../features/techPack/techPackExport';

const AUDIENCE_OPTIONS = ['男装', '女装', '男童', '女童', '中性', '不确定'];
const DEFAULT_SAMPLE_SIZE_PRESETS: OptionItem[] = [
  { key: 's', label: 'S' },
  { key: 'm', label: 'M' },
  { key: 'l', label: 'L' },
  { key: 'xl', label: 'XL' },
  { key: '80', label: '80' },
  { key: '90', label: '90' },
  { key: '100', label: '100' },
];
const DEFAULT_SIZE_RANGE_PRESETS: OptionItem[] = [
  { key: 's_xl', label: 'S-XL' },
  { key: 'xs_xl', label: 'XS-XL' },
  { key: 'xl_5xl', label: 'XL-5XL' },
  { key: '80_120', label: '80-120' },
  { key: '90_120', label: '90-120' },
];
const TASK_DONE_STATUSES = ['succeeded', 'failed', 'refunded'];

type TechPackInput = {
  audience: string;
  sampleSize: string;
  sizeRange: string;
  sampleSizePresetKey?: string;
  sizeRangePresetKey?: string;
  neckLabelImageId?: string;
  neckLabelImagePath?: string;
  neckLabelOriginalName?: string;
};

type TechPackState = {
  styleViewTask: any | null;
  cadViewTask: any | null;
  creatingViews: boolean;
  creatingStyleView: boolean;
  creatingCadView: boolean;
  pendingCadAfterStyle: boolean;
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

type TechPackDetailSectionDraft = {
  title: string;
  body: string;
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
  creatingStyleView: false,
  creatingCadView: false,
  pendingCadAfterStyle: false,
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
  const sizes: string[] = limitSizeColumns(
    Array.isArray(sizeSpec.sizeRange) && sizeSpec.sizeRange.length > 0
      ? sizeSpec.sizeRange
      : ['XS', 'S', 'M', 'L', 'XL'],
  );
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

function normalizeDetailSections(sections: TechPackDetailSectionDraft[]): TechPackDetailSectionDraft[] {
  return sections
    .map((section) => ({
      title: section.title.trim(),
      body: section.body.trim(),
    }))
    .filter((section) => section.title && section.body);
}

function deriveDetailSections(params: any, input: Pick<TechPackInput, 'sampleSize' | 'sizeRange'>): TechPackDetailSectionDraft[] {
  if (!params) return [];
  return getTechPackTextSections(params, {
    sampleSize: input.sampleSize,
    sizeRange: input.sizeRange,
  }).map(([title, body]) => ({ title, body }));
}

function attachManualDetailSections(params: any, sections: TechPackDetailSectionDraft[]) {
  return {
    ...(params || {}),
    manualDetailSections: normalizeDetailSections(sections),
  };
}

function stripLargeSnapshotFields(patch: Record<string, any>) {
  const next = { ...patch };
  if (typeof next.sheetPreview === 'string' && next.sheetPreview.startsWith('data:')) {
    delete next.sheetPreview;
  }
  return next;
}

function normalizeEnabledOptions(options: OptionItem[], fallback: OptionItem[]) {
  const enabled = options
    .filter((option) => option && option.key !== undefined && option.label && option.isEnabled !== false)
    .sort((a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0))
    .map((option) => ({
      ...option,
      key: String(option.key),
      label: String(option.label),
    }));
  return enabled.length > 0 ? enabled : fallback;
}

function getAudienceGenderGroup(audience?: string) {
  const normalized = (audience || '').trim();
  const map: Record<string, string> = {
    男装: 'men',
    女装: 'women',
    男童: 'boys',
    女童: 'girls',
    童装: 'kids',
    中性: 'unisex',
  };
  return map[normalized] || undefined;
}

function getThreeViewAudienceRequirement(audience?: string) {
  const normalized = (audience || '').trim();
  if (!normalized || normalized === '不确定') return '';
  return `用户已选择适用人群：${normalized}。必须按${normalized}的版型比例和设计语言生成，不要改成其他性别或年龄段。`;
}

function getNeckLabelImageUrl(input: TechPackInput) {
  return input.neckLabelImagePath ? `/uploads/${input.neckLabelImagePath}` : '';
}

function getNeckLabelRequirement(input: TechPackInput) {
  if (!input.neckLabelImageId) return '';
  return '用户上传了领标参考图，第二张参考图就是领标图案。必须把该领标作为小型缝制领标放在服装对应的后领/内后领口位置，尺寸真实克制，随衣服透视和褶皱自然贴合。不要把领标放大成胸前图案、吊牌、水印、角标或页面文字；没有可见后领位置时，仅在最合理的内领标位置表现。';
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
  const toast = useToast();
  const { user, refreshUser } = useAuth();
  const { map: featurePricingMap } = useFeaturePricing();
  const [item, setItem] = useState<SelectionBoardItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [input, setInput] = useState<TechPackInput>(DEFAULT_INPUT);
  const [inputDirty, setInputDirty] = useState(false);
  const [sampleSizePresets, setSampleSizePresets] = useState<OptionItem[]>(DEFAULT_SAMPLE_SIZE_PRESETS);
  const [sizeRangePresets, setSizeRangePresets] = useState<OptionItem[]>(DEFAULT_SIZE_RANGE_PRESETS);
  const [productionSheet, setProductionSheet] = useState<ProductionSheetDraft>(DEFAULT_PRODUCTION_SHEET);
  const [detailSections, setDetailSections] = useState<TechPackDetailSectionDraft[]>([]);
  const [state, setState] = useState<TechPackState>(DEFAULT_STATE);
  const [previewImage, setPreviewImage] = useState<{ src: string; alt: string } | null>(null);
  const [joiningSample, setJoiningSample] = useState(false);
  const [savingSheetPreview, setSavingSheetPreview] = useState(false);
  const [savingDetailSections, setSavingDetailSections] = useState(false);
  const [neckLabelUploading, setNeckLabelUploading] = useState(false);
  const inputPersistTimerRef = useRef<number | null>(null);
  const inputPersistSeqRef = useRef(0);
  const cadAutoCreatingRef = useRef(false);

  const imageUrl = getImageUrl(item);
  const snapshot = useMemo(() => getTechPackSnapshot(item), [item]);
  const styleViewRunning = Boolean(
    state.creatingStyleView || (state.styleViewTask?.id && !TASK_DONE_STATUSES.includes(state.styleViewTask.status || '')),
  );
  const cadViewRunning = Boolean(
    state.creatingCadView || (state.cadViewTask?.id && !TASK_DONE_STATUSES.includes(state.cadViewTask.status || '')),
  );
  const viewGenerating = state.creatingViews || styleViewRunning || cadViewRunning || state.pendingCadAfterStyle;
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
  const neckLabelImageUrl = getNeckLabelImageUrl(input);
  const sampleStyleViewCost = featurePricingMap.sample_style_view?.pointsCost ?? 10;
  const sampleLineViewCost = featurePricingMap.sample_line_view?.pointsCost ?? 10;
  const sampleFactoryDataCost = featurePricingMap.sample_factory_data?.pointsCost ?? 5;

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
      } else {
        setInput(DEFAULT_INPUT);
      }
      setInputDirty(false);
      if (nextSnapshot?.productionSheet) {
        setProductionSheet({ ...DEFAULT_PRODUCTION_SHEET, ...nextSnapshot.productionSheet });
      }
      setDetailSections(nextSnapshot?.params ? deriveDetailSections(nextSnapshot.params, nextSnapshot.input || DEFAULT_INPUT) : []);
      if (nextSnapshot) {
        setState({
          ...DEFAULT_STATE,
          styleViewTask: nextSnapshot.styleViewTask || null,
          cadViewTask: nextSnapshot.cadViewTask || null,
          pendingCadAfterStyle: Boolean(nextSnapshot.pendingCadAfterStyle),
          params: nextSnapshot.params || null,
          sheetPreview: nextSnapshot.sheetImagePath
            ? `/uploads/${nextSnapshot.sheetImagePath}`
            : nextSnapshot.sheetPreview || '',
        });
      } else {
        setState(DEFAULT_STATE);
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

  useEffect(() => {
    let cancelled = false;
    const loadPresets = async () => {
      try {
        const [sampleSizeRes, sizeRangeRes] = await Promise.all([
          getOptions('sample_size_preset'),
          getOptions('sample_size_range_preset'),
        ]);
        if (cancelled) return;
        setSampleSizePresets(normalizeEnabledOptions(unwrapApiData<OptionItem[]>(sampleSizeRes) || [], DEFAULT_SAMPLE_SIZE_PRESETS));
        setSizeRangePresets(normalizeEnabledOptions(unwrapApiData<OptionItem[]>(sizeRangeRes) || [], DEFAULT_SIZE_RANGE_PRESETS));
      } catch {
        if (cancelled) return;
        setSampleSizePresets(DEFAULT_SAMPLE_SIZE_PRESETS);
        setSizeRangePresets(DEFAULT_SIZE_RANGE_PRESETS);
      }
    };
    loadPresets();
    return () => {
      cancelled = true;
    };
  }, []);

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

  useEffect(() => {
    if (!inputDirty || loading || !item) return undefined;
    if (inputPersistTimerRef.current) {
      window.clearTimeout(inputPersistTimerRef.current);
    }
    const persistSeq = inputPersistSeqRef.current + 1;
    inputPersistSeqRef.current = persistSeq;
    inputPersistTimerRef.current = window.setTimeout(() => {
      persistSnapshot({ input }).finally(() => {
        if (inputPersistSeqRef.current === persistSeq) {
          setInputDirty(false);
        }
      });
    }, 500);
    return () => {
      if (inputPersistTimerRef.current) {
        window.clearTimeout(inputPersistTimerRef.current);
      }
    };
  }, [input, inputDirty, item, loading, persistSnapshot]);

  useEffect(() => {
    return () => {
      if (inputPersistTimerRef.current) {
        window.clearTimeout(inputPersistTimerRef.current);
      }
    };
  }, []);

  const updateInput = useCallback((next: TechPackInput) => {
    setInput(next);
    setInputDirty(true);
  }, []);

  const updateDetailSection = useCallback((index: number, patch: Partial<TechPackDetailSectionDraft>) => {
    setDetailSections((prev) => prev.map((section, idx) => (idx === index ? { ...section, ...patch } : section)));
  }, []);

  const saveDetailSections = useCallback(async () => {
    if (!state.params) {
      toast.warn('请先生成详细资料初稿');
      return;
    }
    const normalized = normalizeDetailSections(detailSections);
    if (normalized.length === 0) {
      toast.warn('详细资料不能为空');
      return;
    }
    setSavingDetailSections(true);
    try {
      const nextParams = attachManualDetailSections(state.params, normalized);
      setDetailSections(normalized);
      patchState({ params: nextParams });
      await persistSnapshot({
        input,
        params: nextParams,
        productionSheet,
        sheetImageId: snapshot?.sheetImageId || null,
        sheetImagePath: snapshot?.sheetImagePath || null,
      });
      toast.success('详细资料已保存');
    } catch (err: any) {
      toast.error(err?.message || '详细资料保存失败');
    } finally {
      setSavingDetailSections(false);
    }
  }, [detailSections, input, persistSnapshot, productionSheet, patchState, snapshot, state.params, toast]);

  const selectSampleSizePreset = useCallback((option: OptionItem) => {
    updateInput({
      ...input,
      sampleSize: option.label,
      sampleSizePresetKey: option.key,
    });
  }, [input, updateInput]);

  const selectSizeRangePreset = useCallback((option: OptionItem) => {
    updateInput({
      ...input,
      sizeRange: option.label,
      sizeRangePresetKey: option.key,
    });
  }, [input, updateInput]);

  const handleNeckLabelUpload = useCallback(async (file?: File | null) => {
    if (!file || !item) return;
    if (!file.type.startsWith('image/')) {
      toast.warn('请上传图片格式的领标文件');
      return;
    }
    setNeckLabelUploading(true);
    try {
      const res = await uploadImage(file, {
        styleProjectId: item.styleProjectId || undefined,
        role: 'neck_label',
      });
      const image = unwrapApiData<any>(res);
      if (!image?.id || !image?.filePath) {
        throw new Error('领标上传失败');
      }
      updateInput({
        ...input,
        neckLabelImageId: image.id,
        neckLabelImagePath: image.filePath,
        neckLabelOriginalName: image.originalName || file.name,
      });
      toast.success('领标已上传');
    } catch (err: any) {
      toast.error(err?.message || '领标上传失败');
    } finally {
      setNeckLabelUploading(false);
    }
  }, [input, item, toast, updateInput]);

  const removeNeckLabel = useCallback(() => {
    updateInput({
      ...input,
      neckLabelImageId: '',
      neckLabelImagePath: '',
      neckLabelOriginalName: '',
    });
  }, [input, updateInput]);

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
          patches.viewError = formatGenerationError(task.errorMessage, '线稿三视图生成失败');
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

  const getTechPackViewPayload = (kind: 'style' | 'cad') => {
    if (!item) return null;
    const genderGroup = getAudienceGenderGroup(input.audience);
    const audienceRequirement = getThreeViewAudienceRequirement(input.audience);
    const neckLabelRequirement = getNeckLabelRequirement(input);
    const neckLabelImageId = input.neckLabelImageId || undefined;
    const styleReferenceImageId = state.styleViewTask?.resultImage?.id;
    const referenceImageId = kind === 'cad'
      ? styleReferenceImageId
      : item.imageId;
    if (!referenceImageId) return null;
    return {
      feature: kind === 'style' ? 'sample_style_view' : 'sample_line_view',
      category: item.image?.category || 'top',
      referenceImageId,
      secondaryImageId: neckLabelImageId,
      styleProjectId: item.styleProjectId || undefined,
      genderGroup,
      requirements: [
        audienceRequirement,
        neckLabelRequirement,
        kind === 'style'
          ? '只生成一张彩色服装三视图款式效果图。画面包含同一款服装本体的正面、侧面、背面三视图，三列均匀排布，白色或极浅背景。采用隐形模特/空气撑衣效果：让服装轻微膨胀并呈现自然立体体积，能看出肩部、腰部、袖管、下摆和面料垂坠的空间结构，但支撑体必须完全不可见。重点表现服装本体的廓形、颜色、面料质感、图案位置、辅料、口袋、门襟、下摆、袖口和关键设计细节。不要真人模特、不要可见人体上身、不要可见假人、不要头脸、不要脖子、不要手臂、不要皮肤、不要半身照、不要生活穿搭姿势。不要生成 CAD 图，不要黑白线稿，不要在图片内写文字、标签、数字或说明。'
          : '以已生成的彩色款式三视图作为唯一服装结构参考，生成与款式三视图严格对应的一张专业黑白 CAD 服装技术平面图。画面包含同一款服装本体的正面、侧面、背面三视图，三列均匀排布，白底黑线。正面、侧面、背面的廓形比例、领口、袖窿、腰线、裙摆/下摆弧度、开口、褶量、图案/花纹位置和关键细节必须与彩色款式三视图一致，方便逐项对比细节。必须像工厂打样用的 professional technical flat：无人体、无模特、无阴影、无颜色、无透视，线条清晰统一，准确表达结构线、省道、褶裥、拼接线、口袋位置、门襟/拉链/纽扣、下摆、袖口、腰头、明线和所有可见工艺细节。不要生成彩色效果图，不要在图片内写文字、标签、数字或说明。',
      ].filter(Boolean).join('\n'),
    };
  };

  const createTechPackView = async (kind: 'style' | 'cad') => {
    if (!item) return null;
    if (kind === 'cad' && !state.styleViewTask?.resultImage?.id) {
      toast.warn('请先生成款式三视图，线稿三视图会参考款式三视图生成');
      return null;
    }
    const creatingKey = kind === 'style' ? 'creatingStyleView' : 'creatingCadView';
    const taskKey = kind === 'style' ? 'styleViewTask' : 'cadViewTask';
    patchState({ [creatingKey]: true, viewError: '' } as Partial<TechPackState>);
    try {
      await ensureSampleTask();
      const payload = getTechPackViewPayload(kind);
      if (!payload) {
        patchState({ [creatingKey]: false } as Partial<TechPackState>);
        return null;
      }
      const res = await createTask(payload);
      const task = unwrapApiData<any>(res);
      const pendingPatch = kind === 'cad' ? { pendingCadAfterStyle: false } : {};
      patchState({ [taskKey]: task, [creatingKey]: false, viewError: '', ...pendingPatch } as Partial<TechPackState>);
      await persistSnapshot({ input, [taskKey]: task, ...pendingPatch });
      toast.info(`${kind === 'style' ? '款式三视图' : '线稿三视图'}任务已创建，正在生成...`);
      refreshUser().catch(() => undefined);
      return task;
    } catch (err: any) {
      const message = formatGenerationError(err?.message, `创建${kind === 'style' ? '款式三视图' : '线稿三视图'}任务失败`);
      patchState({
        [creatingKey]: false,
        viewError: message,
        ...(kind === 'cad' ? { pendingCadAfterStyle: false } : {}),
      } as Partial<TechPackState>);
      toast.error(message);
      return null;
    }
  };

  useEffect(() => {
    if (!state.pendingCadAfterStyle || !state.styleViewTask?.resultImage?.id || cadViewRunning || cadAutoCreatingRef.current) {
      return;
    }
    cadAutoCreatingRef.current = true;
    createTechPackView('cad').finally(() => {
      cadAutoCreatingRef.current = false;
    });
  }, [state.pendingCadAfterStyle, state.styleViewTask?.resultImage?.id, cadViewRunning]);

  const createTechPackViews = async () => {
    if (!item) return null;
    patchState({
      creatingViews: true,
      creatingStyleView: true,
      creatingCadView: false,
      pendingCadAfterStyle: true,
      cadViewTask: null,
      viewError: '',
    });
    try {
      await ensureSampleTask();
      const stylePayload = getTechPackViewPayload('style');
      if (!stylePayload) {
        patchState({ creatingViews: false, creatingStyleView: false, pendingCadAfterStyle: false });
        return null;
      }
      const styleRes = await createTask(stylePayload);
      const styleTask = unwrapApiData<any>(styleRes);
      patchState({
        styleViewTask: styleTask,
        cadViewTask: null,
        creatingViews: false,
        creatingStyleView: false,
        creatingCadView: false,
        pendingCadAfterStyle: true,
        viewError: '',
      });
      await persistSnapshot({
        input,
        styleViewTask: styleTask,
        cadViewTask: null,
        pendingCadAfterStyle: true,
      });
      toast.info('款式三视图任务已创建，完成后会自动生成线稿三视图...');
      refreshUser().catch(() => undefined);
      return { styleTask, cadTask: null };
    } catch (err: any) {
      const message = formatGenerationError(err?.message, '创建打样图片任务失败');
      patchState({
        creatingViews: false,
        creatingStyleView: false,
        creatingCadView: false,
        pendingCadAfterStyle: false,
        viewError: message,
      });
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
      const nextDetailSections = deriveDetailSections(params, input);
      setProductionSheet(nextDraft);
      setDetailSections(nextDetailSections);
      await persistSnapshot({
        input: {
          audience: input.audience,
          sampleSize: input.sampleSize.trim(),
          sizeRange: input.sizeRange.trim(),
        },
        params: attachManualDetailSections(params, nextDetailSections),
        productionSheet: nextDraft,
        sheetImageId: snapshot?.sheetImageId || null,
        sheetImagePath: snapshot?.sheetImagePath || null,
      });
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
      patchState({ dataLoading: false, params: attachManualDetailSections(params, nextDetailSections), sheetPreview, dataError: '' });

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
        params: attachManualDetailSections(params, nextDetailSections),
        productionSheet: nextDraft,
        sheetImageId: uploadedSheet?.id || null,
        sheetImagePath: uploadedSheet?.filePath || null,
      });
      refreshUser().catch(() => undefined);
      return attachManualDetailSections(params, nextDetailSections);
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
    const requiredPoints =
      (!styleViewDone ? sampleStyleViewCost : 0) +
      (!cadViewDone ? sampleLineViewCost : 0) +
      (!currentDataDone ? sampleFactoryDataCost : 0);
    if ((user?.pointsBalance ?? 0) < requiredPoints) {
      toast.warn(`积分不足，生成剩余打样资料需要 ${requiredPoints} 积分，当前 ${user?.pointsBalance ?? 0}`);
      return;
    }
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
    const exportParams = attachManualDetailSections(state.params, detailSections);
    try {
      const latestSheetPreview = await buildTechPackSheetImage({
        imageSrc: imageUrl,
        styleLabel: getStyleLabel(item),
        styleNo: getProductionStyleNo(item),
        productionSheet,
        audience: input.audience,
        sampleSize: input.sampleSize.trim(),
        sizeRange: input.sizeRange.trim(),
        params: exportParams,
      });
      patchState({ sheetPreview: latestSheetPreview });
      await persistSnapshot({
        input,
        params: exportParams,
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
        params: exportParams,
      });
      const textPages = buildTechPackTextCanvases({
        styleLabel: getStyleLabel(item),
        audience: input.audience,
        sampleSize: input.sampleSize,
        sizeRange: input.sizeRange,
        params: exportParams,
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
        <BackButton to="/selection-board" />
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-8 text-center text-slate-500">
          未找到这个选款。
        </div>
      </div>
    );
  }

  const sampleReady = ['sampling', 'listing'].includes(item.status);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <BackButton
        to="/selection-board"
        title="打样资料包"
        subtitle={`${getStyleLabel(item)} · ${sampleReady ? '打样资料' : '未进入打样'}`}
        rightSlot={
          <div className="flex flex-wrap items-center justify-end gap-2">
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
                <span className="hidden text-xs font-medium text-slate-500 md:inline">冻结 {user.frozenPoints}</span>
              )}
            </div>
            {canExport && (
              <button type="button" onClick={handleDownloadPdf} className="btn btn-primary h-9 text-sm sm:h-10">
                <Download size={16} /> 导出给工厂
              </button>
            )}
          </div>
        }
      />

      <StyleFlowProgress current="sample" compact />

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
              <div className="text-sm text-slate-500">当前阶段：{sampleReady ? '打样资料' : '未进入打样'}</div>
              {!sampleReady && (
                <button type="button" onClick={handleJoinSample} disabled={joiningSample} className="btn btn-primary h-10 w-full text-sm">
                  {joiningSample ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                  进入打样并制作资料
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
                      onClick={() => updateInput({ ...input, audience: option })}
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
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {sampleSizePresets.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => selectSampleSizePreset(option)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        input.sampleSizePresetKey === option.key
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50/60'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <input
                  className="input text-sm"
                  value={input.sampleSize}
                  onChange={(event) => updateInput({
                    ...input,
                    sampleSize: event.target.value,
                    sampleSizePresetKey: '',
                  })}
                  placeholder="如 M、L、110、120"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">目标尺码段/身高段</label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {sizeRangePresets.map((option) => (
                    <button
                      key={option.key}
                      type="button"
                      onClick={() => selectSizeRangePreset(option)}
                      className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
                        input.sizeRangePresetKey === option.key
                          ? 'border-blue-500 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50/60'
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
                <input
                  className="input text-sm"
                  value={input.sizeRange}
                  onChange={(event) => updateInput({
                    ...input,
                    sizeRange: event.target.value,
                    sizeRangePresetKey: '',
                  })}
                  placeholder="如 S-XL、90-160"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-500">领标（可选）</label>
                {neckLabelImageUrl ? (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-2">
                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setPreviewImage({ src: neckLabelImageUrl, alt: '领标' })}
                        className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-white bg-white"
                        title="查看领标"
                      >
                        <img src={neckLabelImageUrl} alt="领标" className="h-full w-full object-contain" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-xs font-medium text-slate-700">
                          {input.neckLabelOriginalName || '已上传领标'}
                        </div>
                        <div className="mt-0.5 text-xs text-slate-500">生成时会放在后领/内领标位置</div>
                      </div>
                      <button
                        type="button"
                        onClick={removeNeckLabel}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-white hover:text-rose-500"
                        title="移除领标"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-sm font-medium text-slate-600 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700">
                    {neckLabelUploading ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
                    上传领标
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={neckLabelUploading}
                      onChange={(event) => {
                        const file = event.target.files?.[0];
                        event.target.value = '';
                        handleNeckLabelUpload(file);
                      }}
                    />
                  </label>
                )}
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
                {canExport ? '打样资料已完成' : techPackBusy ? '打样资料生成中...' : '生成打样资料包'}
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
                loading={styleViewRunning}
                done={Boolean(styleViewDone)}
                failed={state.styleViewTask?.status === 'failed'}
                error={
                  state.styleViewTask?.status === 'failed'
                    ? formatGenerationError(state.styleViewTask?.errorMessage || state.viewError, '款式三视图生成失败')
                    : ''
                }
                onRetry={() => createTechPackView('style')}
              />
              <ProgressCard
                title="线稿三视图"
                loading={cadViewRunning || state.pendingCadAfterStyle}
                done={Boolean(cadViewDone)}
                failed={state.cadViewTask?.status === 'failed'}
                error={
                  state.cadViewTask?.status === 'failed'
                    ? formatGenerationError(state.cadViewTask?.errorMessage || state.viewError, '线稿三视图生成失败')
                    : ''
                }
                onRetry={() => createTechPackView('cad')}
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
          </section>

          <div className="space-y-4">
            {styleViewImageUrl && (
              <PreviewCard
                title="款式三视图"
                src={styleViewImageUrl}
                alt="款式三视图"
                onPreview={() => setPreviewImage({ src: styleViewImageUrl, alt: '款式三视图' })}
              />
            )}

            {cadViewImageUrl && (
              <PreviewCard
                title="线稿三视图"
                src={cadViewImageUrl}
                alt="线稿三视图"
                onPreview={() => setPreviewImage({ src: cadViewImageUrl, alt: '线稿三视图' })}
              />
            )}

            {state.params ? (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                  <div>
                    <div className="text-base font-semibold text-slate-950">生产工艺单表格</div>
                    <div className="mt-1 text-xs text-slate-500">表格内容可以直接编辑，导出给工厂会使用这里的最新内容。</div>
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
                <div className="overflow-auto bg-slate-100/70 p-4">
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
                生成打样资料包后，生产工艺单会在这里以固定纸张面板显示。
              </section>
            )}

            {state.params && (
              <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2 text-base font-semibold text-slate-950">
                    <FileText size={17} className="shrink-0 text-blue-600" />
                    <span>详细资料</span>
                  </div>
                  <button
                    type="button"
                    onClick={saveDetailSections}
                    disabled={savingDetailSections}
                    className="btn btn-secondary h-9 shrink-0 text-xs"
                  >
                    {savingDetailSections ? <Loader2 size={14} className="animate-spin" /> : <FileText size={14} />}
                    保存详细资料
                  </button>
                </div>
                <div className="p-4">
                  <div className="grid gap-4 lg:grid-cols-2">
                    {detailSections.map((section, index) => (
                      <div key={`${section.title}-${index}`} className="rounded-xl border border-slate-100 bg-slate-50 p-3">
                        <input
                          className="mb-2 h-8 w-full rounded-lg border border-transparent bg-white/60 px-2 text-sm font-semibold text-slate-800 outline-none transition focus:border-blue-200 focus:bg-white"
                          value={section.title}
                          onChange={(event) => updateDetailSection(index, { title: event.target.value })}
                        />
                        <textarea
                          className="min-h-[180px] w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-relaxed text-slate-700 outline-none transition focus:border-blue-300 focus:ring-2 focus:ring-blue-100"
                          value={section.body}
                          onChange={(event) => updateDetailSection(index, { body: event.target.value })}
                        />
                      </div>
                    ))}
                    {detailSections.length === 0 && (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-400">
                        暂无详细资料，请先生成打样资料初稿。
                      </div>
                    )}
                  </div>
                </div>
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
      {!loading && done && (
        <div className="mt-2 flex justify-end">
          <button type="button" onClick={onRetry} className="text-xs font-medium text-blue-600 hover:underline">
            重新生成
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
  onPreview,
}: {
  title: string;
  src: string;
  alt: string;
  onPreview: () => void;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <div className="border-b border-slate-100 px-4 py-3 text-sm font-medium text-slate-700">{title}</div>
      <button
        type="button"
        onClick={onPreview}
        className="group relative flex aspect-video max-h-[720px] w-full items-center justify-center bg-slate-50"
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
  const sizeRange = limitSizeColumns(sizeTable.sizes?.length ? sizeTable.sizes : ['XS', 'S', 'M', 'L', 'XL']);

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
              className="min-h-[220px] w-full resize-y border-x border-b border-slate-300 bg-white px-3 py-2 text-sm leading-relaxed outline-none focus:bg-blue-50/30"
              value={draft.designDescription}
              onChange={(event) => onChange({ designDescription: event.target.value })}
            />

            <SheetBlockTitle>款式图</SheetBlockTitle>
            <div className="flex h-[620px] items-center justify-center border-x border-b border-slate-300 bg-slate-50">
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
