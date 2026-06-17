interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  /** 标签前缀，例如 "共 X 张" */
  totalLabel?: string;
  compact?: boolean;
}

/**
 * 通用分页器：当 total > pageSize 时显示。
 * 上一页 / 下一页 + 当前页 / 总页数 + 总数。
 */
export default function Pagination({
  page,
  totalPages,
  total,
  pageSize,
  onPageChange,
  totalLabel = '条',
  compact = false,
}: PaginationProps) {
  if (total <= pageSize) return null;

  const goToPage = (nextPage: number) => {
    const normalized = Math.min(totalPages, Math.max(1, Math.round(nextPage)));
    if (normalized !== page) onPageChange(normalized);
  };

  return (
    <div className={`mt-5 flex flex-col gap-3 border-t border-slate-100 pt-4 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between ${compact ? 'mt-3 pt-3 text-xs' : ''}`}>
      <span className="text-center sm:text-left">
        第 {page} / {totalPages} 页，共 {total} {totalLabel}
      </span>
      <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-end">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => goToPage(1)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-600 transition-colors hover:border-blue-200 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          首页
        </button>
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => goToPage(page - 1)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 transition-colors hover:border-blue-200 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          上一页
        </button>
        {!compact && (
          <label className="hidden items-center gap-1 text-xs text-slate-400 md:inline-flex">
            跳到
            <input
              type="number"
              min={1}
              max={totalPages}
              value={page}
              onChange={(event) => {
                const next = Number(event.target.value);
                if (Number.isFinite(next)) goToPage(next);
              }}
              className="h-8 w-14 rounded-lg border border-slate-200 bg-white px-2 text-center text-sm font-medium text-slate-600 outline-none transition-colors focus:border-blue-300"
            />
            页
          </label>
        )}
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => goToPage(page + 1)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 transition-colors hover:border-blue-200 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          下一页
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => goToPage(totalPages)}
          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-medium text-slate-600 transition-colors hover:border-blue-200 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          末页
        </button>
      </div>
    </div>
  );
}
