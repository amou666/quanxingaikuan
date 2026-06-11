import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import {
  ChevronLeft,
  ClipboardList,
  Factory,
  ImagePlus,
  Loader2,
  Search,
  Share2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  analyzeSelectionBusiness,
  analyzeSelectionCompetitor,
  createSelectionShare,
  createSampleTask,
  deleteSelectionItem,
  disableSelectionShare,
  listSelectionItems,
  updateSelectionItem,
  uploadImage,
  unwrapApiData,
  type SelectionBoardItem,
} from '../api/client';
import Pagination from '../components/common/Pagination';
import SearchInput from '../components/common/SearchInput';
import {
  CompetitorResult,
  CostRiskResult,
  DetailBlock,
  GRADE_CLASS,
  ListingResult,
  ScoreResult,
} from '../components/selection/SelectionAnalysisBlocks';
import { useToast } from '../components/common/ToastProvider';
import { useAuth } from '../contexts/AuthContext';
import { copyText } from '../utils/clipboard';
import { getFriendlyError } from '../utils/appErrors';
import { getBossVerdict, VERDICT_CLASS } from '../utils/bossVerdict';

const PAGE_SIZE = 20;

type SelectionStatus = SelectionBoardItem['status'];
type CompetitorInput = {
  imageId?: string;
  previewUrl?: string;
  fileName?: string;
  notes: string;
  uploading?: boolean;
};

const STATUS_TABS: Array<{ key: '' | SelectionStatus; label: string }> = [
  { key: '', label: '全部' },
  { key: 'candidate', label: '待判断' },
  { key: 'shortlisted', label: '已看中' },
  { key: 'sampling', label: '打样中' },
  { key: 'listing', label: '待上架' },
  { key: 'rejected', label: '已放弃' },
];

const STATUS_META: Record<SelectionStatus, { label: string; className: string }> = {
  candidate: { label: '待判断', className: 'bg-slate-100 text-slate-600' },
  shortlisted: { label: '已看中', className: 'bg-emerald-100 text-emerald-700' },
  sampling: { label: '打样中', className: 'bg-violet-100 text-violet-700' },
  listing: { label: '待上架', className: 'bg-blue-100 text-blue-700' },
  rejected: { label: '已放弃', className: 'bg-rose-100 text-rose-700' },
};

const STATUS_OPTIONS: Array<{ key: SelectionStatus; label: string; decisionTag: string }> = [
  { key: 'candidate', label: '待判断', decisionTag: '待判断' },
  { key: 'shortlisted', label: '已看中', decisionTag: '主推候选' },
  { key: 'sampling', label: '打样中', decisionTag: '进入打样' },
  { key: 'listing', label: '待上架', decisionTag: '准备上架' },
  { key: 'rejected', label: '已放弃', decisionTag: '暂不推进' },
];

function getImageUrl(item?: SelectionBoardItem | null) {
  return item?.image?.filePath ? `/uploads/${item.image.filePath}` : '';
}

function getStyleLabel(item: SelectionBoardItem) {
  return item.styleProject?.name || item.image?.originalName || '未命名款式';
}

function getLatestSampleTask(item: SelectionBoardItem) {
  return item.sampleTasks?.[0] || null;
}

function getSelectionCardMetaText(item: SelectionBoardItem) {
  const note = item.note?.trim() || '';
  return note;
}

export default function SelectionBoardPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { refreshUser } = useAuth();
  const competitorFileRef = useRef<HTMLInputElement | null>(null);
  const drawerScrollRef = useRef<HTMLDivElement | null>(null);
  const [items, setItems] = useState<SelectionBoardItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'' | SelectionStatus>('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [editingCardMeta, setEditingCardMeta] = useState<{ itemId: string; value: string } | null>(null);
  const [competitorInputs, setCompetitorInputs] = useState<Record<string, CompetitorInput>>({});

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / PAGE_SIZE)), [total]);
  const boardStats = useMemo(() => {
    const verdicts = items.map(getBossVerdict);
    return {
      needAnalyze: verdicts.filter((item) => item.key === 'need_analyze').length,
      recommended: verdicts.filter((item) => item.key === 'recommended').length,
      sampling: items.filter((item) => item.status === 'sampling').length,
      listing: items.filter((item) => item.status === 'listing').length,
    };
  }, [items]);
  const activeItem = useMemo(
    () => items.find((item) => item.id === activeItemId) || null,
    [activeItemId, items],
  );

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await listSelectionItems({
        page,
        pageSize: PAGE_SIZE,
        status: status || undefined,
        q: query.trim() || undefined,
      });
      const data = unwrapApiData<{ items: SelectionBoardItem[]; total: number }>(res);
      const nextItems = data?.items || [];
      setItems(nextItems);
      setTotal(data?.total || 0);
    } catch (err: any) {
      toast.error(getFriendlyError(err?.message, '选款看板加载失败'));
    } finally {
      setLoading(false);
    }
  }, [page, query, status, toast]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  useEffect(() => {
    if (activeItemId && !loading && !items.some((item) => item.id === activeItemId)) {
      setActiveItemId(null);
    }
  }, [activeItemId, items, loading]);

  useEffect(() => {
    drawerScrollRef.current?.scrollTo({ top: 0 });
  }, [activeItemId]);

  const applyUpdatedItem = useCallback(
    (updated: SelectionBoardItem) => {
      const matchesCurrentFilter = !status || updated.status === status;
      setItems((prev) =>
        matchesCurrentFilter
          ? prev.map((item) => (item.id === updated.id ? updated : item))
          : prev.filter((item) => item.id !== updated.id),
      );
      if (!matchesCurrentFilter) {
        setTotal((value) => Math.max(0, value - 1));
        setActiveItemId((current) => (current === updated.id ? null : current));
      }
    },
    [status],
  );

  const runItemAction = async (itemId: string, action: string, runner: () => Promise<any>, success: string) => {
    setActiveAction(`${itemId}:${action}`);
    try {
      const res = await runner();
      const updated = unwrapApiData<SelectionBoardItem>(res);
      if (updated?.id) {
        applyUpdatedItem(updated);
      }
      refreshUser().catch(() => toast.warn('积分同步失败，请稍后刷新'));
      toast.success(success);
    } catch (err: any) {
      toast.error(getFriendlyError(err?.message, '操作失败'));
    } finally {
      setActiveAction(null);
    }
  };

  const handleStatus = async (item: SelectionBoardItem, nextStatus: SelectionStatus) => {
    const option = STATUS_OPTIONS.find((entry) => entry.key === nextStatus);
    const previousItems = items;
    const previousTotal = total;
    const previousActiveItemId = activeItemId;
    setActiveAction(`${item.id}:status:${nextStatus}`);
    setItems((prev) =>
      prev.map((current) =>
        current.id === item.id ? { ...current, status: nextStatus, decisionTag: option?.decisionTag || current.decisionTag } : current,
      ),
    );
    try {
      if (nextStatus === 'sampling') {
        await createSampleTask(item.id, { status: 'todo' });
      }
      const res = await updateSelectionItem(item.id, {
        status: nextStatus,
        decisionTag: option?.decisionTag,
      });
      const updated = unwrapApiData<SelectionBoardItem>(res);
      if (updated?.id) {
        applyUpdatedItem(updated);
      } else {
        await loadItems();
      }
      toast.success(`状态已更新为${option?.label || nextStatus}`);
    } catch (err: any) {
      setItems(previousItems);
      setTotal(previousTotal);
      setActiveItemId(previousActiveItemId);
      toast.error(getFriendlyError(err?.message, '状态更新失败'));
    } finally {
      setActiveAction(null);
    }
  };

  const startEditingCardMeta = (item: SelectionBoardItem) => {
    setEditingCardMeta({
      itemId: item.id,
      value: getSelectionCardMetaText(item),
    });
  };

  const saveEditingCardMeta = async (item: SelectionBoardItem) => {
    if (!editingCardMeta || editingCardMeta.itemId !== item.id) return;
    const nextNote = editingCardMeta.value.trim();
    const previousItems = items;
    setEditingCardMeta(null);
    setItems((prev) => prev.map((current) => (current.id === item.id ? { ...current, note: nextNote || null } : current)));
    try {
      const res = await updateSelectionItem(item.id, { note: nextNote });
      const updated = unwrapApiData<SelectionBoardItem>(res);
      if (updated?.id) {
        applyUpdatedItem(updated);
      }
      toast.success('选款备注已更新');
    } catch (err: any) {
      setItems(previousItems);
      toast.error(getFriendlyError(err?.message, '选款备注保存失败'));
    }
  };

  const handleCompetitorUpload = async (item: SelectionBoardItem, file: File) => {
    const previewUrl = URL.createObjectURL(file);
    setCompetitorInputs((prev) => ({
      ...prev,
      [item.id]: {
        ...(prev[item.id] || { notes: '' }),
        previewUrl,
        fileName: file.name,
        uploading: true,
      },
    }));
    try {
      const res = await uploadImage(file, {
        role: 'competitor_reference',
        styleProjectId: item.styleProjectId || undefined,
      });
      const image = unwrapApiData<{ id: string; filePath?: string }>(res);
      if (!image?.id) throw new Error('竞品图片上传失败');
      setCompetitorInputs((prev) => ({
        ...prev,
        [item.id]: {
          ...(prev[item.id] || { notes: '' }),
          imageId: image.id,
          previewUrl: image.filePath ? `/uploads/${image.filePath}` : previewUrl,
          fileName: file.name,
          uploading: false,
        },
      }));
      toast.success('竞品图片已上传');
    } catch (err: any) {
      setCompetitorInputs((prev) => ({
        ...prev,
        [item.id]: {
          ...(prev[item.id] || { notes: '' }),
          imageId: undefined,
          uploading: false,
        },
      }));
      toast.error(getFriendlyError(err?.message, '竞品图片上传失败'));
    }
  };

  const handleCompetitor = async (item: SelectionBoardItem) => {
    const input = competitorInputs[item.id];
    if (!input?.imageId) {
      toast.warn('请先上传竞品图片');
      return;
    }
    setActiveAction(`${item.id}:competitor`);
    try {
      await analyzeSelectionCompetitor(item.id, {
        competitorImageId: input.imageId,
        competitorNotes: input.notes?.trim() || undefined,
      });
      await loadItems();
      toast.success('竞品对比分析已生成');
    } catch (err: any) {
      toast.error(getFriendlyError(err?.message, '竞品分析失败'));
    } finally {
      setActiveAction(null);
    }
  };

  const handleSample = async (item: SelectionBoardItem) => {
    const previousItems = items;
    const previousTotal = total;
    const previousActiveItemId = activeItemId;
    setActiveAction(`${item.id}:sample`);
    try {
      await createSampleTask(item.id, { status: 'todo' });
      const res = await updateSelectionItem(item.id, { status: 'sampling', decisionTag: '进入打样' });
      const updated = unwrapApiData<SelectionBoardItem>(res);
      if (updated?.id) {
        applyUpdatedItem(updated);
      } else {
        await loadItems();
      }
      toast.success('已加入打样任务');
    } catch (err: any) {
      setItems(previousItems);
      setTotal(previousTotal);
      setActiveItemId(previousActiveItemId);
      toast.error(getFriendlyError(err?.message, '加入打样失败'));
    } finally {
      setActiveAction(null);
    }
  };

  const handleDelete = async (item: SelectionBoardItem) => {
    if (!confirm('确定从选款看板移除这个款吗？')) return;
    setActiveAction(`${item.id}:delete`);
    try {
      await deleteSelectionItem(item.id);
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      setTotal((value) => Math.max(0, value - 1));
      if (activeItemId === item.id) setActiveItemId(null);
      toast.success('已移出选款看板');
    } catch (err: any) {
      toast.error(getFriendlyError(err?.message, '删除失败'));
    } finally {
      setActiveAction(null);
    }
  };

  const handleShare = async (item: SelectionBoardItem) => {
    if (!item.scoreResult || !item.costRiskResult || !item.listingContent) {
      toast.warn('先点一键判断后再分享');
      return;
    }
    setActiveAction(`${item.id}:share`);
    try {
      const res = await createSelectionShare(item.id);
      const updated = unwrapApiData<SelectionBoardItem>(res);
      if (!updated?.shareToken) throw new Error('分享链接生成失败');
      applyUpdatedItem(updated);
      const url = `${window.location.origin}/selection-share/${updated.shareToken}`;
      const copied = await copyText(url);
      if (copied) {
        toast.success('分享链接已复制');
      } else {
        toast.info(`分享链接已生成，请手动复制：${url}`);
      }
    } catch (err: any) {
      toast.error(getFriendlyError(err?.message, '分享失败，请稍后重试'));
    } finally {
      setActiveAction(null);
    }
  };

  const handleDisableShare = async (item: SelectionBoardItem) => {
    if (!item.shareEnabled) return;
    setActiveAction(`${item.id}:disableShare`);
    try {
      const res = await disableSelectionShare(item.id);
      const updated = unwrapApiData<SelectionBoardItem>(res);
      if (updated?.id) applyUpdatedItem(updated);
      toast.success('分享已关闭');
    } catch (err: any) {
      toast.error(getFriendlyError(err?.message, '关闭分享失败'));
    } finally {
      setActiveAction(null);
    }
  };

  const isItemAction = (item: SelectionBoardItem, action: string) => activeAction === `${item.id}:${action}`;
  const isStatusLoading = (item: SelectionBoardItem) => activeAction?.startsWith(`${item.id}:status`);
  const activeVerdict = activeItem ? getBossVerdict(activeItem) : null;

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">选款看板</h1>
          <p className="mt-1 text-sm text-slate-500">
            把看中的款放这里，判断能不能做、要不要打样。
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="rounded-xl border border-white/70 bg-white/70 px-4 py-2 shadow-sm">
            <div className="text-xs text-slate-500">待判断</div>
            <div className="text-lg font-bold text-slate-950">{boardStats.needAnalyze}</div>
          </div>
          <div className="rounded-xl border border-white/70 bg-white/70 px-4 py-2 shadow-sm">
            <div className="text-xs text-slate-500">建议打样</div>
            <div className="text-lg font-bold text-emerald-700">{boardStats.recommended}</div>
          </div>
          <div className="rounded-xl border border-white/70 bg-white/70 px-4 py-2 shadow-sm">
            <div className="text-xs text-slate-500">打样中</div>
            <div className="text-lg font-bold text-violet-700">{boardStats.sampling}</div>
          </div>
          <div className="rounded-xl border border-white/70 bg-white/70 px-4 py-2 shadow-sm">
            <div className="text-xs text-slate-500">待上架</div>
            <div className="text-lg font-bold text-blue-700">{boardStats.listing}</div>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/60 bg-white/65 p-3 shadow-sm backdrop-blur">
        <div className="relative min-w-[220px] max-w-md flex-1">
          <SearchInput
            value={query}
            onChange={(value) => {
              setQuery(value);
              setPage(1);
            }}
            placeholder="搜索款式备注、项目名"
          />
        </div>
        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-white/70 p-1 shadow-sm ring-1 ring-slate-200/70">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.key || 'all'}
              type="button"
              onClick={() => {
                setStatus(tab.key);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                status === tab.key ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 hover:bg-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="card flex items-center justify-center py-16 text-slate-500">
          <Loader2 size={24} className="mr-2 animate-spin text-blue-500" />
          正在加载选款...
        </div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center justify-center py-16 text-center">
          <Search size={36} className="mb-3 text-slate-300" />
          <div className="font-semibold text-slate-800">还没有选款</div>
          <div className="mt-1 text-sm text-slate-500">
            先去生成或上传款式，看中的款会沉淀到这里。
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => {
              const imageUrl = getImageUrl(item);
              const meta = STATUS_META[item.status] || STATUS_META.candidate;
              const grade = item.scoreResult?.grade;
              const score = item.scoreResult?.totalScore;
              const latestCompetitor = item.competitorAnalyses?.[0]?.result;
              const verdict = getBossVerdict(item);
              const analyzedCount = [
                item.scoreResult,
                item.costRiskResult,
                item.listingContent,
                latestCompetitor,
              ].filter(Boolean).length;

              return (
                <article key={item.id} className="overflow-hidden rounded-2xl border border-white/70 bg-white/80 shadow-sm backdrop-blur">
                  <button
                    type="button"
                    onClick={() => setActiveItemId(item.id)}
                    className="group block w-full bg-slate-100 text-left"
                  >
                    <div className="relative aspect-[4/5]">
                      {imageUrl ? (
                        <img src={imageUrl} alt="选款图片" className="h-full w-full object-contain transition-transform group-hover:scale-[1.02]" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm text-slate-400">暂无图片</div>
                      )}
                      <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium shadow-sm ${meta.className}`}>
                          {meta.label}
                        </span>
                        {grade && (
                          <span className={`rounded-full px-2.5 py-1 text-xs font-bold shadow-sm ${GRADE_CLASS[grade] || 'bg-slate-100 text-slate-600'}`}>
                            {grade} {score ?? '-'}分
                          </span>
                        )}
                        <span className={`rounded-full px-2.5 py-1 text-xs font-bold shadow-sm ${VERDICT_CLASS[verdict.tone]}`}>
                          {verdict.label}
                        </span>
                      </div>
                    </div>
                  </button>

                  <div className="space-y-3 p-3">
                    <div>
                      <div className="truncate text-sm font-semibold text-slate-950">
                        {item.styleProject?.name || item.image?.originalName || '未命名款式'}
                      </div>
                      <div className="mt-1 flex min-h-[22px] items-center gap-1 text-xs text-slate-500">
                        <span className="shrink-0">款号</span>
                        {editingCardMeta?.itemId === item.id ? (
                          <input
                            className="h-6 min-w-0 flex-1 rounded border border-blue-200 bg-white px-2 text-xs text-slate-700 outline-none ring-2 ring-blue-100"
                            value={editingCardMeta.value}
                            autoFocus
                            onChange={(event) =>
                              setEditingCardMeta((current) =>
                                current?.itemId === item.id ? { ...current, value: event.target.value } : current,
                              )
                            }
                            onBlur={(event) => {
                              if (event.currentTarget.dataset.cancel === '1') return;
                              saveEditingCardMeta(item);
                            }}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter') {
                                event.currentTarget.blur();
                              }
                              if (event.key === 'Escape') {
                                event.currentTarget.dataset.cancel = '1';
                                setEditingCardMeta(null);
                                event.currentTarget.blur();
                              }
                            }}
                          />
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditingCardMeta(item)}
                            className="min-w-0 truncate rounded px-1 py-0.5 text-left text-slate-500 hover:bg-blue-50 hover:text-blue-700"
                            title="点击编辑选款备注"
                          >
                            {getSelectionCardMetaText(item) || '点击编辑备注'}
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1">
                      <span className={`rounded-full px-2 py-0.5 text-xs ${item.scoreResult ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-400'}`}>
                        判断{item.scoreResult ? '✓' : ''}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-xs ${item.costRiskResult ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-400'}`}>
                        风险{item.costRiskResult ? '✓' : ''}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-xs ${item.listingContent ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-400'}`}>
                        上架{item.listingContent ? '✓' : ''}
                      </span>
                      <span className={`rounded-full px-2 py-0.5 text-xs ${latestCompetitor ? 'bg-cyan-50 text-cyan-700' : 'bg-slate-100 text-slate-400'}`}>
                        竞品{latestCompetitor ? '✓' : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={item.status}
                        disabled={isStatusLoading(item)}
                        onChange={(event) => handleStatus(item, event.target.value as SelectionStatus)}
                        className="h-9 w-28 shrink-0 rounded-lg border border-slate-200 bg-white px-2 text-sm text-slate-700"
                      >
                        {STATUS_OPTIONS.map((option) => (
                          <option key={option.key} value={option.key}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setActiveItemId(item.id)}
                        className="h-9 flex-1 rounded-lg bg-blue-600 px-3 text-sm font-medium text-white hover:bg-blue-700"
                      >
                        判断
                      </button>
                      {['sampling', 'listing'].includes(item.status) && (
                        <button
                          type="button"
                          onClick={() => navigate(`/selection-board/${item.id}/sample-pack`)}
                          className="h-9 flex-1 rounded-lg border border-violet-200 bg-violet-50 px-2 text-sm font-medium text-violet-700 hover:bg-violet-600 hover:text-white"
                        >
                          打样包
                        </button>
                      )}
                    </div>

                    <div className="text-xs text-slate-400">{analyzedCount > 0 ? `已完成 ${analyzedCount} 项判断` : '点击图片点一键判断'}</div>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            page={page}
            totalPages={totalPages}
            total={total}
            pageSize={PAGE_SIZE}
            onPageChange={setPage}
            totalLabel="个选款"
          />
        </>
      )}

      {activeItem &&
        createPortal(
          <div className="fixed inset-0 z-[9999] animate-overlay-in" onClick={() => setActiveItemId(null)}>
            <aside
              className="animate-slide-in-right ml-auto flex h-full w-full max-w-3xl flex-col bg-white shadow-2xl"
              onClick={(event) => event.stopPropagation()}
            >
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  {activeItem.shareEnabled && (
                    <button
                      type="button"
                      onClick={() => handleDisableShare(activeItem)}
                      disabled={isItemAction(activeItem, 'disableShare')}
                      className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-white px-3 text-sm font-medium text-slate-600 shadow hover:text-rose-600 disabled:opacity-60"
                      title="关闭公开分享"
                    >
                      {isItemAction(activeItem, 'disableShare') ? <Loader2 size={15} className="animate-spin" /> : <X size={15} />}
                      关闭
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setActiveItemId(null)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-white hover:text-blue-700"
                    aria-label="关闭选款详情"
                  >
                    <ChevronLeft size={20} />
                  </button>
                  <div className="min-w-0">
                    <div className="truncate text-lg font-semibold text-slate-950">
                      {activeItem.styleProject?.name || activeItem.image?.originalName || '未命名款式'}
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {STATUS_META[activeItem.status]?.label || activeItem.status}
                      {activeItem.decisionTag ? ` · ${activeItem.decisionTag}` : ''}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleShare(activeItem)}
                    disabled={isItemAction(activeItem, 'share')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3 text-sm font-medium text-white shadow hover:bg-blue-700 disabled:opacity-60"
                    title="复制公开详情链接"
                  >
                    {isItemAction(activeItem, 'share') ? <Loader2 size={15} className="animate-spin" /> : <Share2 size={15} />}
                    分享
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(activeItem)}
                    disabled={isItemAction(activeItem, 'delete')}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-rose-100 bg-rose-50 px-3 text-sm font-medium text-rose-600 hover:bg-rose-100 disabled:opacity-60"
                    title="移出选款看板"
                  >
                    {isItemAction(activeItem, 'delete') ? <Loader2 size={15} className="animate-spin" /> : <Trash2 size={15} />}
                    移出
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveItemId(null)}
                    className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-500 shadow hover:text-blue-700"
                    aria-label="关闭"
                  >
                    <X size={19} />
                  </button>
                </div>
              </div>

              <div key={activeItem.id} ref={drawerScrollRef} className="min-h-0 flex-1 overflow-y-auto p-4">
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                  <div className="h-[220px] bg-slate-100 sm:h-[260px]">
                    {getImageUrl(activeItem) ? (
                      <img src={getImageUrl(activeItem)} alt="选款详情图" className="h-full w-full object-contain" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-slate-400">暂无图片</div>
                    )}
                  </div>
                  <div className="space-y-3 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-sm font-medium ${STATUS_META[activeItem.status]?.className || STATUS_META.candidate.className}`}>
                        {STATUS_META[activeItem.status]?.label || activeItem.status}
                      </span>
                      {activeItem.scoreResult?.grade && (
                        <span className={`rounded-full px-3 py-1 text-sm font-bold ${GRADE_CLASS[activeItem.scoreResult.grade] || 'bg-slate-100 text-slate-600'}`}>
                          {activeItem.scoreResult.grade} {activeItem.scoreResult.totalScore ?? '-'}分
                        </span>
                      )}
                    </div>
                    <select
                      value={activeItem.status}
                      disabled={isStatusLoading(activeItem)}
                      onChange={(event) => handleStatus(activeItem, event.target.value as SelectionStatus)}
                      className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700"
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.key} value={option.key}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                    {activeItem.note && <p className="text-sm leading-relaxed text-slate-600">{activeItem.note}</p>}
                  </div>
                </div>

              <div className="mt-4 flex flex-col gap-4">
              {activeVerdict && (
                <DetailBlock title="老板建议">
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-3 py-1 text-sm font-bold ${VERDICT_CLASS[activeVerdict.tone]}`}>
                        {activeVerdict.label}
                      </span>
                      {activeItem.scoreResult?.totalScore != null && (
                        <span className="rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-700">
                          {activeItem.scoreResult.totalScore} 分
                        </span>
                      )}
                    </div>
                    <p className="text-sm leading-relaxed text-slate-600">{activeVerdict.reason}</p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {activeVerdict.key === 'need_analyze' && (
                        <button
                          type="button"
                          className="btn btn-primary h-10 px-3 text-sm"
                          disabled={isItemAction(activeItem, 'business')}
                          onClick={() =>
                            runItemAction(
                              activeItem.id,
                              'business',
                              () => analyzeSelectionBusiness(activeItem.id, { channel: '直播/电商', platform: '抖音/淘宝' }),
                              '判断已生成',
                            )
                          }
                        >
                          {isItemAction(activeItem, 'business') ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                          一键判断
                        </button>
                      )}
                      {activeVerdict.key === 'recommended' && (
                        <button
                          type="button"
                          className="btn btn-primary h-10 px-3 text-sm"
                          disabled={isItemAction(activeItem, 'sample')}
                          onClick={() => handleSample(activeItem)}
                        >
                          {isItemAction(activeItem, 'sample') ? <Loader2 size={16} className="animate-spin" /> : <Factory size={16} />}
                          加入打样
                        </button>
                      )}
                      {activeVerdict.key === 'caution' && (
                        <button type="button" className="btn h-10 px-3 text-sm" onClick={() => drawerScrollRef.current?.scrollTo({ top: 9999, behavior: 'smooth' })}>
                          查看风险后打样
                        </button>
                      )}
                      {activeVerdict.key === 'not_recommended' && (
                        <button type="button" className="btn h-10 px-3 text-sm" onClick={() => handleStatus(activeItem, 'rejected')}>
                          暂不做
                        </button>
                      )}
                      {activeVerdict.key === 'sampling' && (
                        <button
                          type="button"
                          className="btn btn-primary h-10 px-3 text-sm"
                          onClick={() => {
                            setActiveItemId(null);
                            navigate(`/selection-board/${activeItem.id}/sample-pack`);
                          }}
                        >
                          <Factory size={16} />
                          制作打样包
                        </button>
                      )}
                      {activeVerdict.key === 'listing' && (
                        <button type="button" className="btn btn-primary h-10 px-3 text-sm" onClick={() => drawerScrollRef.current?.scrollTo({ top: 9999, behavior: 'smooth' })}>
                          查看上架文案
                        </button>
                      )}
                    </div>
                  </div>
                </DetailBlock>
              )}

              <DetailBlock title="选款决策">
                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="button"
                    className="btn btn-primary h-10 px-3 text-sm"
                    disabled={isItemAction(activeItem, 'business')}
                    onClick={() =>
                      runItemAction(
                        activeItem.id,
                        'business',
                        () => analyzeSelectionBusiness(activeItem.id, { channel: '直播/电商', platform: '抖音/淘宝' }),
                        '判断已生成',
                      )
                    }
                  >
                    {isItemAction(activeItem, 'business') ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                    一键判断
                  </button>
                </div>
              </DetailBlock>

              {['sampling', 'listing'].includes(activeItem.status) && (
                <DetailBlock title="打样落地" className="order-[30]">
                  <button
                    type="button"
                    className="btn btn-primary h-10 w-full px-3 text-sm"
                    onClick={() => {
                      setActiveItemId(null);
                      navigate(`/selection-board/${activeItem.id}/sample-pack`);
                    }}
                  >
                    <Factory size={16} />
                    制作打样包
                  </button>
                  <p className="mt-2 text-xs leading-relaxed text-slate-500">
                    生产工艺单、款式图/CAD图、Tech Pack 资料和 PDF 导出已移到独立打样包页面。
                  </p>
                </DetailBlock>
              )}

              <DetailBlock title="对比竞品">
                {(() => {
                  const competitorInput = competitorInputs[activeItem.id] || { notes: '' };
                  return (
                    <div className="space-y-3">
                      <input
                        ref={competitorFileRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(event) => {
                          const file = event.currentTarget.files?.[0];
                          if (file) handleCompetitorUpload(activeItem, file);
                          event.currentTarget.value = '';
                        }}
                      />
                      <button
                        type="button"
                        className="flex w-full items-center gap-3 rounded-xl border border-dashed border-blue-200 bg-blue-50/70 p-3 text-left text-sm text-blue-700 hover:bg-blue-50"
                        onClick={() => competitorFileRef.current?.click()}
                        disabled={Boolean(competitorInput.uploading)}
                      >
                        {competitorInput.uploading ? <Loader2 size={18} className="animate-spin" /> : <ImagePlus size={18} />}
                        <span className="min-w-0 flex-1 truncate">
                          {competitorInput.fileName || (competitorInput.imageId ? '已上传竞品图片' : '上传竞品图片')}
                        </span>
                      </button>
                      {competitorInput.previewUrl && (
                        <div className="aspect-[4/3] overflow-hidden rounded-xl bg-slate-100">
                          <img src={competitorInput.previewUrl} alt="竞品图片" className="h-full w-full object-contain" />
                        </div>
                      )}
                      <textarea
                        className="input min-h-[76px] resize-y text-sm"
                        placeholder="补充竞品价格、平台、销量、你觉得它好卖的点，可不填"
                        value={competitorInput.notes || ''}
                        onChange={(event) =>
                          setCompetitorInputs((prev) => ({
                            ...prev,
                            [activeItem.id]: { ...(prev[activeItem.id] || { notes: '' }), notes: event.target.value },
                          }))
                        }
                      />
                      <button
                        type="button"
                        className="btn btn-primary h-10 w-full text-sm"
                        disabled={isItemAction(activeItem, 'competitor') || !competitorInput.imageId || competitorInput.uploading}
                        onClick={() => handleCompetitor(activeItem)}
                      >
                        {isItemAction(activeItem, 'competitor') ? <Loader2 size={16} className="animate-spin" /> : <ClipboardList size={16} />}
                        开始对比
                      </button>
                    </div>
                  );
                })()}
              </DetailBlock>

              <DetailBlock title="好卖判断">
                <ScoreResult result={activeItem.scoreResult} />
              </DetailBlock>

              <DetailBlock title="成本风险">
                <CostRiskResult result={activeItem.costRiskResult} />
              </DetailBlock>

              <DetailBlock title="上架文案">
                <ListingResult result={activeItem.listingContent} />
              </DetailBlock>

              <DetailBlock title="竞品对比结果">
                <CompetitorResult result={activeItem.competitorAnalyses?.[0]?.result} />
              </DetailBlock>

              {!['sampling', 'listing'].includes(activeItem.status) && (
                <DetailBlock title="打样落地" className="order-[30]">
                  <button
                    type="button"
                    className="btn btn-primary h-10 w-full px-3 text-sm"
                    disabled={isItemAction(activeItem, 'sample')}
                    onClick={() => handleSample(activeItem)}
                  >
                    {isItemAction(activeItem, 'sample') ? <Loader2 size={16} className="animate-spin" /> : <Factory size={16} />}
                    加入打样
                  </button>
                </DetailBlock>
              )}
            </div>
            </div>

          </aside>
        </div>,
        document.body,
      )}
    </div>
  );
}
