import { ImageIcon, Loader2, X } from 'lucide-react';
import type { ImageAsset } from '@fashionai/shared';
import { IMAGE_ROLE_LABELS } from '@fashionai/shared/src/constants';

export const GALLERY_FILTERS = [
  { key: 'all', label: '全部可参考' },
  { key: 'reference', label: '参考图' },
  { key: 'selected_style', label: '提取单款' },
] as const;

export type GalleryFilterKey = (typeof GALLERY_FILTERS)[number]['key'];

interface GalleryPickerDialogProps {
  open: boolean;
  filter: GalleryFilterKey;
  images: ImageAsset[];
  loading: boolean;
  total: number;
  page: number;
  pageSize: number;
  onFilterChange: (filter: GalleryFilterKey) => void;
  onPageChange: (page: number) => void;
  onSelect: (image: ImageAsset) => void;
  onClose: () => void;
}

/**
 * "从我的图片中选择" 弹窗。
 * 父组件管理：images 列表、loading、filter、page、total、pageSize。
 * 数据获取 + 移动到当前项目 + 写 currentReferenceImageId 都由父组件负责。
 */
export default function GalleryPickerDialog({
  open,
  filter,
  images,
  loading,
  total,
  page,
  pageSize,
  onFilterChange,
  onPageChange,
  onSelect,
  onClose,
}: GalleryPickerDialogProps) {
  if (!open) return null;

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-overlay-in">
      <div className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative mx-4 flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/60 bg-white/95 shadow-2xl shadow-blue-950/20 backdrop-blur-xl animate-modal-in">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-950">从我的图片中选择</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>

        <div className="flex shrink-0 flex-wrap gap-2 border-b border-slate-50 px-6 py-3">
          {GALLERY_FILTERS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => onFilterChange(tab.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                filter === tab.key
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 size={28} className="animate-spin text-blue-400" />
            </div>
          ) : images.length === 0 ? (
            <div className="py-16 text-center">
              <ImageIcon size={40} className="mx-auto mb-3 text-slate-300" />
              <p className="text-slate-500">
                还没有上传过
                {filter === 'reference'
                  ? '参考图'
                  : filter === 'selected_style'
                    ? '提取单款图'
                    : '图片'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {images.map((image) => {
                const projectName = image.styleProject?.name || null;
                return (
                  <button
                    key={image.id}
                    type="button"
                    onClick={() => onSelect(image)}
                    className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-white/70 bg-slate-50/60 transition-all hover:border-blue-300 hover:shadow-md hover:shadow-blue-500/10 backdrop-blur-sm"
                  >
                    <img
                      src={`/uploads/${image.filePath}`}
                      alt={image.originalName || 'image'}
                      className="h-full w-full object-cover transition-transform group-hover:scale-105"
                    />
                    {projectName && (
                      <div className="absolute left-1.5 top-1.5 rounded-md bg-slate-900/70 px-2 py-0.5 text-[10px] text-white/90 backdrop-blur-sm">
                        {projectName}
                      </div>
                    )}
                    {image.role && (
                      <div className="absolute right-1.5 top-1.5 rounded-md bg-blue-600/85 px-1.5 py-0.5 text-[10px] text-white backdrop-blur-sm">
                        {IMAGE_ROLE_LABELS[image.role] || image.role}
                      </div>
                    )}
                    <div className="absolute inset-0 flex items-center justify-center bg-blue-600/0 transition-colors group-hover:bg-blue-600/10">
                      <div className="rounded-xl bg-blue-600 px-2 py-1 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                        选择
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          {!loading && total > pageSize && (
            <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm text-slate-500">
              <span>
                第 {page} / {totalPages} 页，共 {total} 张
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
          )}
        </div>
      </div>
    </div>
  );
}
