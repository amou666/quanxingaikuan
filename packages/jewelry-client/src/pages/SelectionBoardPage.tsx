import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Factory,
  Camera,
  Loader2,
  Search,
} from 'lucide-react';
import {
  createSampleTask,
  listSelectionItems,
  updateSelectionItem,
  unwrapApiData,
  type SelectionBoardItem,
} from '../api/client';
import Pagination from '../components/common/Pagination';
import SearchInput from '../components/common/SearchInput';
import StyleFlowProgress from '../components/common/StyleFlowProgress';
import { useToast } from '../components/common/ToastProvider';
import { useActiveStyle } from '../contexts/ActiveStyleContext';
import { getFriendlyError } from '../utils/appErrors';
import { imageAssetUrl } from '../utils/imageUrl';

const PAGE_SIZE = 20;

type SelectionStatus = SelectionBoardItem['status'];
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
  return imageAssetUrl(item?.image, 'thumb');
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
  const { setActiveStyle, setCurrentReferenceImageId } = useActiveStyle();
  const [items, setItems] = useState<SelectionBoardItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<'' | SelectionStatus>('');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeAction, setActiveAction] = useState<string | null>(null);
  const [editingCardMeta, setEditingCardMeta] = useState<{ itemId: string; value: string } | null>(null);

  const totalPages = useMemo(() => Math.max(1, Math.ceil(total / PAGE_SIZE)), [total]);
  const boardStats = useMemo(() => {
    return {
      candidates: items.filter((item) => ['candidate', 'shortlisted', 'rejected'].includes(item.status)).length,
      sampling: items.filter((item) => item.status === 'sampling').length,
      listing: items.filter((item) => item.status === 'listing').length,
    };
  }, [items]);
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

  const applyUpdatedItem = useCallback(
    (updated: SelectionBoardItem) => {
      const matchesCurrentFilter = !status || updated.status === status;
      setItems((prev) =>
        matchesCurrentFilter
          ? prev.map((item) => (item.id === updated.id ? updated : item))
          : prev.filter((item) => item.id !== updated.id),
      );
      if (!matchesCurrentFilter) {
        setTotal((value) => {
          const nextTotal = Math.max(0, value - 1);
          setPage((currentPage) => Math.min(currentPage, Math.max(1, Math.ceil(nextTotal / PAGE_SIZE))));
          return nextTotal;
        });
      }
    },
    [status],
  );

  const handleStatus = async (item: SelectionBoardItem, nextStatus: SelectionStatus) => {
    const option = STATUS_OPTIONS.find((entry) => entry.key === nextStatus);
    const previousItems = items;
    const previousTotal = total;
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

  const handleSample = async (item: SelectionBoardItem) => {
    const previousItems = items;
    const previousTotal = total;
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
      toast.error(getFriendlyError(err?.message, '加入打样失败'));
    } finally {
      setActiveAction(null);
    }
  };

  const handleTryOn = async (item: SelectionBoardItem) => {
    if (!item.imageId) {
      toast.warn('这条选款没有可用图片');
      return;
    }
    setActiveAction(`${item.id}:photoshoot`);
    try {
      if (item.styleProjectId) {
        await setActiveStyle(item.styleProjectId);
      }
      setCurrentReferenceImageId(item.imageId);
      navigate('/generate/jewelry_photoshoot', {
        state: { preselectImageId: item.imageId },
      });
    } finally {
      setActiveAction(null);
    }
  };

  const isItemAction = (item: SelectionBoardItem, action: string) => activeAction === `${item.id}:${action}`;
  const isStatusLoading = (item: SelectionBoardItem) => activeAction?.startsWith(`${item.id}:status`);

  return (
    <div className="mx-auto max-w-7xl space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">选款打样</h1>
          <p className="mt-1 text-sm text-slate-500">
            看中的款直接加入打样备选，需要上架图时再做首饰展示图。
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-white/70 bg-white/70 px-4 py-2 shadow-sm">
            <div className="text-xs text-slate-500">候选款</div>
            <div className="text-lg font-bold text-slate-950">{boardStats.candidates}</div>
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

      <StyleFlowProgress current="selection" compact />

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
        <div className="card flex items-center justify-center px-5 py-16 text-slate-500">
          <Loader2 size={24} className="mr-2 animate-spin text-blue-500" />
          正在加载选款...
        </div>
      ) : items.length === 0 ? (
        <div className="card flex flex-col items-center justify-center px-5 py-16 text-center">
          <Search size={36} className="mb-3 text-slate-300" />
          <div className="font-semibold text-slate-800">还没有候选款</div>
          <div className="mt-1 text-sm text-slate-500">
            还没有挑中的单款。先去首页生成 4 个方案，挑 1 个后会自动到这里。
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((item) => {
              const imageUrl = getImageUrl(item);
              const meta = STATUS_META[item.status] || STATUS_META.candidate;
              const sampleTask = getLatestSampleTask(item);

              return (
                <article key={item.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm [content-visibility:auto] [contain-intrinsic-size:280px_470px]">
                  <div className="group block w-full bg-slate-100 text-left">
                    <div className="relative aspect-[4/5]">
                      {imageUrl ? (
                        <img src={imageUrl} alt="选款图片" className="h-full w-full object-cover" loading="lazy" decoding="async" />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-sm text-slate-400">暂无图片</div>
                      )}
                      <div className="absolute left-3 top-3 flex flex-wrap gap-2">
                        <span className={`rounded-full px-2.5 py-1 text-xs font-medium shadow-sm ${meta.className}`}>
                          {meta.label}
                        </span>
                        {sampleTask && <span className="rounded-full bg-violet-600 px-2.5 py-1 text-xs font-bold text-white shadow-sm">已建打样包</span>}
                      </div>
                    </div>
                  </div>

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
                      {['sampling', 'listing'].includes(item.status) ? (
                        <button
                          type="button"
                          onClick={() => navigate(`/selection-board/${item.id}/sample-pack`)}
                          className="h-9 flex-1 rounded-lg bg-blue-600 px-3 text-xs font-medium leading-tight text-white hover:bg-blue-700"
                        >
                          打样备选
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleSample(item)}
                          disabled={isItemAction(item, 'sample')}
                          className="h-9 flex-1 rounded-lg bg-blue-600 px-3 text-xs font-medium leading-tight text-white hover:bg-blue-700 disabled:opacity-60"
                        >
                          {isItemAction(item, 'sample') ? <Loader2 size={15} className="mx-auto animate-spin" /> : '进入打样'}
                        </button>
                      )}
                      {item.status === 'listing' && (
                        <button
                          type="button"
                          onClick={() => handleTryOn(item)}
                          disabled={isItemAction(item, 'photoshoot')}
                          className="h-9 flex-1 rounded-lg border border-blue-200 bg-blue-50 px-2 text-xs font-medium leading-tight text-blue-700 hover:bg-blue-600 hover:text-white disabled:opacity-60"
                        >
                          {isItemAction(item, 'photoshoot') ? <Loader2 size={15} className="mx-auto animate-spin" /> : '做展示图'}
                        </button>
                      )}
                    </div>

                    <div className="text-xs text-slate-400">{sampleTask ? '打样备选已创建，可继续补资料或导出。' : '老板看中了就直接进打样备选。'}</div>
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

    </div>
  );
}
