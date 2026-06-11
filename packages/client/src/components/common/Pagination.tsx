interface PaginationProps {
  page: number;
  totalPages: number;
  total: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  /** 标签前缀，例如 "共 X 张" */
  totalLabel?: string;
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
}: PaginationProps) {
  if (total <= pageSize) return null;
  return (
    <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm text-slate-500">
      <span>
        第 {page} / {totalPages} 页，共 {total} {totalLabel}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(Math.max(1, page - 1))}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 transition-colors hover:border-blue-200 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          上一页
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(Math.min(totalPages, page + 1))}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-medium text-slate-600 transition-colors hover:border-blue-200 hover:text-blue-600 disabled:cursor-not-allowed disabled:opacity-40"
        >
          下一页
        </button>
      </div>
    </div>
  );
}
