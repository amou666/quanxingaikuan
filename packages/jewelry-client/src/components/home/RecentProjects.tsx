import { useState } from 'react';
import { FolderOpen } from 'lucide-react';
import type { StyleProject } from '@fashionai/shared';
import { uploadUrl } from '../../utils/imageUrl';

interface RecentProjectsProps {
  projects: StyleProject[];
  thumbnails: Record<string, string>;
  onSelect: (projectId: string) => void;
}

/**
 * 首页“继续做”网格组件。
 *
 * 设计要点：
 * - 移动端：横向滚动（mobile-scroll-hide）
 * - 桌面端：5 列 grid
 * - 缩略图加载失败时降级为 empty-image.svg
 */
export default function RecentProjects({ projects, thumbnails, onSelect }: RecentProjectsProps) {
  if (projects.length === 0) return null;

  return (
    <section className="glass-panel overflow-hidden p-6 lg:p-8">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-base font-semibold text-slate-950">继续做一款首饰</h3>
      </div>
      <div className="-mx-6 px-6 lg:mx-0 lg:px-0">
        {/* 移动端：横向滚动 */}
        <div
          className="mobile-scroll-hide flex gap-3 overflow-x-auto pb-2 snap-x lg:hidden"
          style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
        >
          {projects.slice(0, 10).map((proj) => (
            <ProjectCard
              key={proj.id}
              project={proj}
              thumbnail={thumbnails[proj.id]}
              onSelect={onSelect}
              className="shrink-0 w-[120px] snap-start"
            />
          ))}
        </div>
        {/* 桌面端：grid */}
        <div className="hidden lg:grid lg:grid-cols-5 lg:gap-3">
          {projects.slice(0, 10).map((proj) => (
            <ProjectCard
              key={proj.id}
              project={proj}
              thumbnail={thumbnails[proj.id]}
              onSelect={onSelect}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

interface ProjectCardProps {
  project: StyleProject;
  thumbnail?: string;
  onSelect: (id: string) => void;
  className?: string;
}

function ProjectCard({ project, thumbnail, onSelect, className = '' }: ProjectCardProps) {
  const [broken, setBroken] = useState(false);
  const imageSrc = thumbnail && !broken ? uploadUrl(thumbnail) : '/empty-image.svg';

  return (
    <button
      type="button"
      onClick={() => onSelect(project.id)}
      className={`group relative flex flex-col overflow-hidden rounded-xl border border-slate-200 bg-white transition-all hover:border-blue-300 hover:shadow-md hover:shadow-blue-500/5 ${className}`}
    >
      <div className="aspect-[3/4] bg-slate-100 overflow-hidden">
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={project.name}
            className="h-full w-full object-cover transition-transform group-hover:scale-105"
            loading="lazy"
            decoding="async"
            onError={(e) => {
              if (!broken) setBroken(true);
              else (e.target as HTMLImageElement).style.display = 'none';
            }}
          />
        ) : (
          <img src="/empty-image.svg" alt="暂无图片" className="h-full w-full object-cover" loading="lazy" decoding="async" />
        )}
      </div>
      <div className="px-3 py-2.5">
        <div className="truncate text-xs font-medium text-slate-700 group-hover:text-blue-700">
          {project.name}
        </div>
      </div>
    </button>
  );
}

// re-export 给上层用
export { ProjectCard };
