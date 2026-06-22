import { Check, FolderOpen, Loader2, X } from 'lucide-react';
import type { StyleProject } from '@fashionai/shared';
import { imageAssetUrl } from '../../utils/imageUrl';

interface ProjectPickerDialogProps {
  open: boolean;
  projects: StyleProject[];
  loading: boolean;
  activeProjectId: string | null;
  onSelect: (projectId: string) => void;
  onClose: () => void;
}

/**
 * "选择项目"弹窗：列出已有项目，点击切换活跃项目。
 * 父组件负责维护 projects/loading 状态 + 调 setActiveStyle。
 */
export default function ProjectPickerDialog({
  open,
  projects,
  loading,
  activeProjectId,
  onSelect,
  onClose,
}: ProjectPickerDialogProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-overlay-in">
      <div
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative mx-4 w-full max-w-md overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl shadow-blue-500/10 animate-modal-in">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-950">选择项目</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-4 max-h-[400px] overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 size={24} className="animate-spin text-blue-400" />
            </div>
          ) : projects.length === 0 ? (
            <div className="py-12 text-center">
              <FolderOpen size={40} className="mx-auto mb-3 text-slate-300" />
              <p className="text-slate-500">还没有项目，请先创建一个</p>
            </div>
          ) : (
            <div className="space-y-2">
              {projects.map((project) => {
                const isActive = activeProjectId === project.id;
                return (
                  <button
                    key={project.id}
                    type="button"
                    onClick={() => onSelect(project.id)}
                    disabled={isActive}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-all ${
                      isActive
                        ? 'border-blue-400 bg-blue-50 ring-2 ring-blue-200'
                        : 'border-slate-100 bg-white hover:border-blue-200 hover:shadow-md'
                    }`}
                  >
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                      {project.coverImage ? (
                        <img
                          src={imageAssetUrl(project.coverImage, 'thumb')}
                          alt={project.name}
                          className="h-full w-full object-cover"
                          loading="lazy"
                          decoding="async"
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
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold text-slate-900">
                        {project.name}
                      </div>
                      <div className="mt-0.5 text-xs text-slate-500">
                        {(project._count?.images ?? 0)} 图片 · {(project._count?.tasks ?? 0)} 任务
                      </div>
                    </div>
                    {isActive && <Check size={18} className="text-blue-600 shrink-0" />}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
