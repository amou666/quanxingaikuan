import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ClipboardList, Clock, Edit3, Loader2, Star, Trash2, Wrench, X } from 'lucide-react';
import type { ImageAsset, StyleProject } from '@fashionai/shared';
import { FEATURE_LABELS, IMAGE_ROLE_LABELS, REFERENCE_SELECTABLE_ROLES } from '@fashionai/shared/src/constants';
import {
  RECOLOR_RETAIN_TEXT,
  formatTargetColors,
  getRecolorTargetColors,
  getTaskGenerationOptions,
  getTaskOriginalColor,
} from '../../utils/generationRecord';
import type { ProjectMeta } from './types';
import ImageTile from './ImageTile';

export const PROJECT_SEASONS = ['春夏', '秋冬', '四季'];
export const PROJECT_STATUSES = ['待选款', '推荐打样', '已打样', '已上架', '已淘汰'];
export const PROJECT_TAGS = ['爆款', '直播', '走量', '通勤', '高级感', '童装', '高利润'];
const TASK_PAGE_SIZE = 20;

export function getProjectMeta(project?: StyleProject | null): ProjectMeta {
  if (!project) return {};
  const tags = Array.isArray(project.tags) ? project.tags : [];
  return {
    styleNo: project.styleNo || undefined,
    season: project.season || undefined,
    workflowStatus: project.workflowStatus || undefined,
    tags,
  };
}

interface ProjectDetailDrawerProps {
  open: boolean;
  project: StyleProject | null;
  editingName: boolean;
  projectName: string;
  savingName: boolean;
  editingMeta: ProjectMeta;
  onClose: () => void;
  onEditNameStart: () => void;
  onProjectNameChange: (value: string) => void;
  onSaveProjectName: () => void;
  onUpdateEditingMeta: (patch: ProjectMeta) => void;
  onToggleEditingTag: (tag: string) => void;
  onSaveProjectMeta: () => void;
  onOpenImage: (image: ImageAsset) => void;
  onDeleteImage: (imageId: string, event: React.MouseEvent) => void;
  onSetAsCurrentImage: (image: ImageAsset) => void;
  onAddToSelectionBoard: (image: ImageAsset) => void;
  addingSelectionImageId?: string | null;
  onEnterWorkbench: (taskId: string) => void;
}

/**
 * 项目详情侧滑面板（GalleryPage 项目视图点开项目后）。
 * 左：项目图片分组（按角色）；右：款式档案 + 元信息 + 生成记录。
 */
export default function ProjectDetailDrawer({
  open,
  project,
  editingName,
  projectName,
  savingName,
  editingMeta,
  onClose,
  onEditNameStart,
  onProjectNameChange,
  onSaveProjectName,
  onUpdateEditingMeta,
  onToggleEditingTag,
  onSaveProjectMeta,
  onOpenImage,
  onDeleteImage,
  onSetAsCurrentImage,
  onAddToSelectionBoard,
  addingSelectionImageId,
  onEnterWorkbench,
}: ProjectDetailDrawerProps) {
  const [taskPage, setTaskPage] = useState(1);
  const tasks = useMemo(() => project?.tasks || [], [project?.tasks]);
  const totalTaskPages = Math.max(1, Math.ceil(tasks.length / TASK_PAGE_SIZE));
  const currentTaskPage = Math.min(taskPage, totalTaskPages);
  const pagedTasks = useMemo(
    () => tasks.slice((currentTaskPage - 1) * TASK_PAGE_SIZE, currentTaskPage * TASK_PAGE_SIZE),
    [currentTaskPage, tasks],
  );

  useEffect(() => {
    setTaskPage(1);
  }, [project?.id]);

  if (!open || !project) return null;

  // 按角色分组
  const groupedImages: Record<string, ImageAsset[]> = {};
  for (const image of project.images || []) {
    const key = image.role || (image.type === 'generated' ? 'generated_canvas' : 'reference');
    groupedImages[key] = groupedImages[key] || [];
    groupedImages[key].push(image);
  }

  return createPortal(
    <div className="fixed inset-0 z-[9999] animate-overlay-in" onClick={onClose}>
      <div
        className="animate-slide-in-right ml-auto flex h-full w-full max-w-6xl flex-col bg-white shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        {/* 顶栏 */}
        <div className="flex items-center justify-between gap-3 border-b border-white/70 bg-white/75 px-4 py-3 backdrop-blur-xl">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-white hover:text-blue-700"
              aria-label="关闭项目"
            >
              <ChevronLeft size={20} />
            </button>
            <div className="min-w-0">
              {editingName ? (
                <div className="flex items-center gap-2">
                  <input
                    className="input h-10 max-w-sm"
                    value={projectName}
                    onChange={(event) => onProjectNameChange(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') onSaveProjectName();
                    }}
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={onSaveProjectName}
                    disabled={savingName || !projectName.trim()}
                    className="btn btn-primary h-10"
                  >
                    {savingName ? <Loader2 size={16} className="animate-spin" /> : <Check size={16} />}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-lg font-semibold text-slate-950">{project.name}</h2>
                  <button
                    type="button"
                    onClick={onEditNameStart}
                    className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-white hover:text-blue-700"
                    aria-label="重命名项目"
                  >
                    <Edit3 size={15} />
                  </button>
                </div>
              )}
              <div className="text-xs text-slate-500">
                {(project.images?.length || 0)} 张图片 / {(project.tasks?.length || 0)} 个任务
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-500 shadow hover:text-blue-700"
            aria-label="关闭"
          >
            <X size={19} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-4 lg:p-6">
          <div className="grid gap-5 lg:grid-cols-[1.25fr_0.75fr]">
            {/* 左：图片分组 */}
            <div className="space-y-5">
              {Object.entries(groupedImages).map(([role, roleImages]) => (
                <section key={role} className="card">
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-semibold text-slate-950">
                      {IMAGE_ROLE_LABELS[role] || '其他图片'}
                    </h3>
                    <span className="text-xs text-slate-400">{roleImages.length} 张</span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {roleImages.map((image) => {
                      const linkedTask =
                        role === 'generated_canvas'
                          ? project.tasks?.find((t) => t.resultImageId === image.id)
                          : null;
                      return (
                        <div key={image.id} className="group relative">
                          <ImageTile image={image} onOpen={() => onOpenImage(image)} compact>
                            <div className="absolute right-1 top-1">
                              <button
                                type="button"
                                onClick={(e) => onDeleteImage(image.id, e)}
                                className="flex h-7 w-7 items-center justify-center rounded-xl bg-white/85 text-slate-500 shadow-sm backdrop-blur transition-all hover:bg-rose-50 hover:text-rose-600"
                                title="删除图片"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                            {REFERENCE_SELECTABLE_ROLES.has(role) && (
                              <div className={`mt-1.5 grid gap-1.5 ${role === 'selected_style' ? 'grid-cols-2' : 'grid-cols-1'}`}>
                                <button
                                  type="button"
                                  onClick={() => onSetAsCurrentImage(image)}
                                  className="flex min-h-8 items-center justify-center gap-1 rounded-xl border border-blue-200 bg-blue-50 px-1.5 py-1.5 text-[11px] font-medium leading-tight text-blue-600 transition-colors hover:bg-blue-600 hover:text-white"
                                >
                                  <Star size={12} />
                                  设为当前参考图
                                </button>
                                {role === 'selected_style' && (
                                  <button
                                    type="button"
                                    onClick={() => onAddToSelectionBoard(image)}
                                    disabled={addingSelectionImageId === image.id}
                                    className="flex min-h-8 items-center justify-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-1.5 py-1.5 text-[11px] font-medium leading-tight text-emerald-600 transition-colors hover:bg-emerald-600 hover:text-white disabled:opacity-60"
                                  >
                                    {addingSelectionImageId === image.id ? <Loader2 size={12} className="animate-spin" /> : <ClipboardList size={12} />}
                                    加入选款
                                  </button>
                                )}
                              </div>
                            )}
                            {role === 'generated_canvas' && linkedTask && (
                              <button
                                type="button"
                                onClick={() => onEnterWorkbench(linkedTask.id)}
                                className="mt-1.5 flex w-full items-center justify-center gap-1 rounded-xl border border-indigo-200 bg-indigo-50 px-2 py-1.5 text-xs font-medium text-indigo-600 transition-colors hover:bg-indigo-600 hover:text-white"
                              >
                                <Wrench size={12} />
                                进入工作台
                              </button>
                            )}
                          </ImageTile>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>

            {/* 右：款式档案 + 信息 + 记录 */}
            <aside className="space-y-5">
              <div className="card !p-5">
                <div className="mb-3 flex items-center justify-between gap-3">
                  <h3 className="font-semibold text-slate-950">老板款式档案</h3>
                  <button type="button" onClick={onSaveProjectMeta} className="btn btn-primary h-9 text-sm">
                    <Check size={15} /> 保存
                  </button>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">款号</label>
                    <input
                      className="input"
                      value={editingMeta.styleNo || ''}
                      onChange={(event) => onUpdateEditingMeta({ styleNo: event.target.value })}
                      placeholder="如 26X-0318"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">季节</label>
                      <select
                        className="input"
                        value={editingMeta.season || ''}
                        onChange={(event) => onUpdateEditingMeta({ season: event.target.value })}
                      >
                        <option value="">未设置</option>
                        {PROJECT_SEASONS.map((season) => (
                          <option key={season} value={season}>
                            {season}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">状态</label>
                      <select
                        className="input"
                        value={editingMeta.workflowStatus || ''}
                        onChange={(event) => onUpdateEditingMeta({ workflowStatus: event.target.value })}
                      >
                        <option value="">未设置</option>
                        {PROJECT_STATUSES.map((status) => (
                          <option key={status} value={status}>
                            {status}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-500">标签</label>
                    <div className="flex flex-wrap gap-1.5">
                      {PROJECT_TAGS.map((tag) => {
                        const selected = (editingMeta.tags || []).includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => onToggleEditingTag(tag)}
                            className={`rounded-lg border px-2 py-1 text-xs font-medium transition-colors ${
                              selected
                                ? 'border-amber-300 bg-amber-50 text-amber-700'
                                : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                            }`}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>

              <div className="card !p-5">
                <h3 className="mb-3 font-semibold text-slate-950">款式信息</h3>
                <InfoRow label="品类" value={project.category || '-'} />
                <InfoRow label="材质" value={project.material || '-'} />
                <InfoRow label="最近更新" value={new Date(project.updatedAt).toLocaleString()} />
                <InfoRow label="创建时间" value={new Date(project.createdAt).toLocaleString()} />
              </div>

              <div className="rounded-2xl border border-slate-200/60 bg-white p-5 shadow-sm">
                <h3 className="mb-3 font-semibold text-slate-950">生成记录</h3>
                {tasks.length ? (
                  <div className="space-y-2">
                    {pagedTasks.map((task) => {
                      const options = getTaskGenerationOptions(task);
                      const targetColors = getRecolorTargetColors(options);
                      const targetColorText = formatTargetColors(targetColors, task.requirements);
                      const recolorVersionCount = targetColors.length || (targetColorText ? 4 : 0);
                      const originalColor = getTaskOriginalColor(task);
                      const imagePath = task.resultImage?.filePath || task.referenceImage?.filePath || '';
                      const isRecolor = task.feature === 'recolor';

                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => onEnterWorkbench(task.id)}
                          className="flex w-full gap-3 rounded-xl border border-slate-200/70 bg-white/65 p-3 text-left text-sm transition hover:border-blue-200 hover:bg-white hover:shadow-sm"
                        >
                          <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                            {imagePath ? (
                              <img
                                src={`/uploads/${imagePath}`}
                                alt="生成结果缩略图"
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-slate-300">
                                <ClipboardList size={18} />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-3">
                              <span className="font-medium text-slate-800">
                                {FEATURE_LABELS[task.feature] || task.feature}
                              </span>
                              <span className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-slate-50 px-2 py-0.5 text-xs text-slate-500">
                                <Clock size={12} />
                                {task.status}
                              </span>
                            </div>
                            {isRecolor && (
                              <div className="mt-1 space-y-0.5 text-xs text-slate-500">
                                {originalColor && <div className="truncate">原颜色：{originalColor}</div>}
                                {targetColorText && <div className="line-clamp-2">目标颜色：{targetColorText}</div>}
                                {recolorVersionCount > 0 && <div>同画布：{recolorVersionCount} 个颜色版本</div>}
                                <div>保留：{RECOLOR_RETAIN_TEXT}</div>
                              </div>
                            )}
                            <div className="mt-1 text-xs text-slate-400">
                              {new Date(task.createdAt).toLocaleString()}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                    {tasks.length > TASK_PAGE_SIZE && (
                      <div className="flex items-center justify-between pt-2 text-xs text-slate-500">
                        <span>第 {currentTaskPage} / {totalTaskPages} 页，共 {tasks.length} 条</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setTaskPage((page) => Math.max(1, page - 1))}
                            disabled={currentTaskPage <= 1}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            上一页
                          </button>
                          <button
                            type="button"
                            onClick={() => setTaskPage((page) => Math.min(totalTaskPages, page + 1))}
                            disabled={currentTaskPage >= totalTaskPages}
                            className="rounded-lg border border-slate-200 px-2.5 py-1 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            下一页
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
                    暂无生成记录
                  </div>
                )}
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-slate-100 py-2 last:border-0">
      <span className="text-xs text-slate-500">{label}</span>
      <span className="truncate text-sm font-medium text-slate-700">{value}</span>
    </div>
  );
}
