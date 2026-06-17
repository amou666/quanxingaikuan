import { Check, FolderOpen } from 'lucide-react';
import type { StyleProject } from '@fashionai/shared';
import { imageAssetUrl } from '../../utils/imageUrl';

interface ProjectGridProps {
  projects: StyleProject[];
  activeProjectId: string | null;
  loading: boolean;
  onOpen: (projectId: string) => void;
}

/**
 * 项目网格（GalleryPage 项目视图）。
 * 缩略图失败降级 empty-image.svg，统计信息来源于 _count。
 */
export default function ProjectGrid({ projects, activeProjectId, loading, onOpen }: ProjectGridProps) {
  if (loading) {
    return (
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="aspect-[3/4] rounded-xl border border-slate-100 bg-slate-50 animate-pulse"
          />
        ))}
      </div>
    );
  }
  if (projects.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-12 text-center">
        <FolderOpen size={36} className="mx-auto mb-3 text-slate-300" />
        <p className="text-slate-500">还没有项目，去首页创建一个吧</p>
      </div>
    );
  }
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
      {projects.map((project) => {
        const isActive = activeProjectId === project.id;
        return (
          <button
            key={project.id}
            type="button"
            onClick={() => onOpen(project.id)}
            className={`group relative flex flex-col overflow-hidden rounded-xl border bg-white text-left transition-all hover:-translate-y-0.5 hover:shadow-md ${
              isActive
                ? 'border-blue-400 ring-2 ring-blue-200'
                : 'border-slate-100 hover:border-blue-200'
            }`}
          >
            <div className="relative aspect-[3/4] bg-slate-100 overflow-hidden">
              {project.coverImage ? (
                <img
                  src={imageAssetUrl(project.coverImage, 'thumb')}
                  alt={project.name}
                  className="h-full w-full object-cover transition-transform group-hover:scale-105"
                  loading="lazy"
                  decoding="async"
                  onError={(e) => {
                    (e.target as HTMLImageElement).style.display = 'none';
                  }}
                />
              ) : (
                <img
                  src="/empty-image.svg"
                  alt="暂无图片"
                  className="h-full w-full object-cover"
                  loading="lazy"
                  decoding="async"
                />
              )}
              {isActive && (
                <div className="absolute right-2 top-2 rounded-full bg-blue-600 p-1 text-white shadow">
                  <Check size={12} />
                </div>
              )}
            </div>
            <div className="p-3">
              <div className="truncate text-sm font-semibold text-slate-900">{project.name}</div>
              <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-400">
                <span>{(project._count?.images ?? 0)} 图片</span>
                <span>{(project._count?.tasks ?? 0)} 任务</span>
              </div>
              {(() => {
                const tags = Array.isArray(project.tags) ? project.tags : typeof project.tags === 'string' ? [project.tags] : [];
                return tags.length > 0 && (
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {tags.slice(0, 3).map((tag: string) => (
                    <span
                      key={tag}
                      className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                );
              })()}
            </div>
          </button>
        );
      })}
    </div>
  );
}
