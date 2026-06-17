import { Images, Star, Trash2 } from 'lucide-react';
import type { StyleProject } from '@fashionai/shared';
import type { ProjectMeta } from './types';
import { imageAssetUrl } from '../../utils/imageUrl';

interface ProjectCardProps {
  project: StyleProject;
  meta?: ProjectMeta;
  onOpen: () => void;
  isActive: boolean;
  onSetActive: () => void;
  onDelete: (e: React.MouseEvent) => void;
}

/**
 * 项目卡：封面（优先 rootImage → reference → original → coverImage → selected_style → 兜底）、
 * 标题、款号 / 状态、季节/标签、缩略图堆、设为当前项目按钮、删除按钮。
 */
export default function ProjectCard({
  project,
  meta,
  onOpen,
  isActive,
  onSetActive,
  onDelete,
}: ProjectCardProps) {
  const thumbnails = project.images || [];

  const cover =
    project.rootImage ||
    thumbnails.find((img) => img.role === 'reference') ||
    thumbnails.find((img) => img.role === 'original') ||
    project.coverImage ||
    thumbnails.find((img) => img.role === 'selected_style') ||
    thumbnails.find((img) => img.role === 'generated_canvas') ||
    thumbnails.find((img) => img.type === 'generated') ||
    thumbnails[0];
  const previewImages = [
    ...(cover ? [cover] : []),
    ...thumbnails.filter((image) => image.id !== cover?.id),
  ];

  return (
    <div
      className={`card group overflow-hidden p-0 text-left transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-500/10 relative ${
        isActive ? 'border-blue-400 ring-2 ring-blue-200' : ''
      }`}
    >
      <button
        type="button"
        onClick={onDelete}
        className="absolute right-2 top-2 z-10 flex h-7 w-7 items-center justify-center rounded-lg bg-white/80 text-slate-400 opacity-0 shadow-sm backdrop-blur transition-all hover:bg-rose-50 hover:text-rose-600 group-hover:opacity-100"
        title="删除项目"
      >
        <Trash2 size={14} />
      </button>
      <button type="button" onClick={onOpen} className="w-full text-left">
        <div className="aspect-[3/4] bg-slate-50">
          {cover ? (
            <img
              src={imageAssetUrl(cover, 'thumb')}
              alt={project.name}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
              loading="lazy"
              decoding="async"
            />
          ) : (
            <img src="/empty-image.svg" alt="暂无图片" className="h-full w-full object-cover" loading="lazy" decoding="async" />
          )}
        </div>
        <div className="space-y-3 p-4">
          <div>
            <div className="truncate font-semibold text-slate-950">{project.name}</div>
            <div className="mt-1 text-xs text-slate-500">
              {meta?.styleNo || project.category || '未识别品类'} · {meta?.workflowStatus || new Date(project.updatedAt).toLocaleDateString()}
            </div>
          </div>
          {(meta?.season || meta?.tags?.length) && (
            <div className="flex flex-wrap gap-1">
              {meta.season && (
                <span className="rounded bg-blue-50 px-2 py-0.5 text-[10px] font-medium text-blue-600">{meta.season}</span>
              )}
              {(meta.tags || []).slice(0, 3).map((tag) => (
                <span key={tag} className="rounded bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                  {tag}
                </span>
              ))}
            </div>
          )}
          <div className="flex items-center justify-between">
            <div className="flex -space-x-2">
              {previewImages.slice(0, 4).map((image) => (
                <img
                  key={image.id}
                  src={imageAssetUrl(image, 'thumb')}
                  alt=""
                  className="h-8 w-8 rounded-xl border-2 border-white object-cover"
                  loading="lazy"
                  decoding="async"
                />
              ))}
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500">
              <Images size={13} />
              {project._count?.images ?? thumbnails.length} 张
            </span>
          </div>
        </div>
      </button>

      <div className="border-t border-slate-100 px-4 py-2.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onSetActive();
          }}
          className={`flex w-full items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium transition-colors ${
            isActive
              ? 'bg-blue-50 text-blue-600 cursor-default'
              : 'bg-slate-50 text-slate-600 hover:bg-blue-50 hover:text-blue-600'
          }`}
          disabled={isActive}
        >
          <Star size={13} className={isActive ? 'fill-blue-600 text-blue-600' : ''} />
          {isActive ? '当前在做' : '继续做这款'}
        </button>
      </div>
    </div>
  );
}
