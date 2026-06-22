import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronLeft, ClipboardList, Clock, Edit3, Loader2, MoreHorizontal, Star, Trash2, Wand2, Wrench, X } from 'lucide-react';
import type { ImageAsset, StyleProject } from '@fashionai/shared';
import { FEATURE_LABELS, IMAGE_ROLE_LABELS, REFERENCE_SELECTABLE_ROLES, isTwoXImage } from '@fashionai/shared/src/constants';
import {
  RECOLOR_RETAIN_TEXT,
  formatTargetColors,
  getRecolorTargetColors,
  getTaskGenerationOptions,
  getTaskOriginalColor,
} from '../../utils/generationRecord';
import type { ProjectMeta } from './types';
import ImageTile from './ImageTile';
import Pagination from '../common/Pagination';
import { listStyleProjectImages, listTasks, unwrapApiData } from '../../api/client';
import { canExtractSingleFromFeature } from '../../utils/extractableFeature';
import { imageAssetUrl } from '../../utils/imageUrl';

export const PROJECT_SEASONS = ['日常常青', '节日送礼', '婚恋纪念', '直播上新', '批发走量'];
export const PROJECT_STATUSES = ['待选款', '推荐打样', '已打样', '已上架', '已淘汰'];
export const PROJECT_TAGS = ['爆款', '直播', '走量', '送礼', '高级感', '小红书', '高利润'];
const TASK_PAGE_SIZE = 20;
const IMAGE_PAGE_SIZE = 12;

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
  onUpscaleImage: (image: ImageAsset) => void;
  addingSelectionImageId?: string | null;
  upscalingImageId?: string | null;
  refreshToken?: number;
  onEnterWorkbench: (taskId: string) => void;
}

/**
 * 款式详情侧滑面板（GalleryPage 款式卡片点开后）。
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
  onUpscaleImage,
  addingSelectionImageId,
  upscalingImageId,
  refreshToken = 0,
  onEnterWorkbench,
}: ProjectDetailDrawerProps) {
  const [taskPage, setTaskPage] = useState(1);
  const [imagePage, setImagePage] = useState(1);
  const [activeImageRole, setActiveImageRole] = useState<string>('all');
  const [openActionImageId, setOpenActionImageId] = useState<string | null>(null);
  const [pagedProjectImages, setPagedProjectImages] = useState<ImageAsset[]>([]);
  const [imageTotal, setImageTotal] = useState(0);
  const [roleCounts, setRoleCounts] = useState<Record<string, number>>({});
  const [imagesLoading, setImagesLoading] = useState(false);
  const [projectTasks, setProjectTasks] = useState<any[]>([]);
  const [taskTotal, setTaskTotal] = useState(0);
  const [tasksLoading, setTasksLoading] = useState(false);
  const tasks = projectTasks;
  const totalTaskPages = Math.max(1, Math.ceil(taskTotal / TASK_PAGE_SIZE));
  const currentTaskPage = Math.min(taskPage, totalTaskPages);
  const pagedTasks = tasks;

  useEffect(() => {
    setTaskPage(1);
    setImagePage(1);
    setActiveImageRole('all');
    setOpenActionImageId(null);
    setPagedProjectImages(project?.images || []);
    setImageTotal(project?._count?.images || project?.images?.length || 0);
    setRoleCounts({});
    setProjectTasks(project?.tasks || []);
    setTaskTotal(project?._count?.tasks || project?.tasks?.length || 0);
  }, [project?.id]);

  useEffect(() => {
    if (!open || !project?.id) return;
    let cancelled = false;
    setImagesLoading(true);
    listStyleProjectImages(project.id, {
      role: activeImageRole === 'all' ? undefined : activeImageRole,
      page: imagePage,
      pageSize: IMAGE_PAGE_SIZE,
    })
      .then((res) => {
        if (cancelled) return;
        const data = unwrapApiData<{ items: ImageAsset[]; total: number; page?: number; roleCounts?: Record<string, number> }>(res);
        setPagedProjectImages(data?.items || []);
        setImageTotal(data?.total || 0);
        setRoleCounts(data?.roleCounts || {});
        const totalPages = Math.max(1, Math.ceil((data?.total || 0) / IMAGE_PAGE_SIZE));
        if ((data?.page || imagePage) > totalPages) {
          setImagePage(totalPages);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setPagedProjectImages(project.images || []);
        setImageTotal(project?._count?.images || project.images?.length || 0);
        setRoleCounts({});
      })
      .finally(() => {
        if (!cancelled) setImagesLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeImageRole, imagePage, open, project?.id, refreshToken]);

  useEffect(() => {
    if (!open || !project?.id) return;
    let cancelled = false;
    setTasksLoading(true);
    listTasks({
      styleProjectId: project.id,
      page: taskPage,
      pageSize: TASK_PAGE_SIZE,
    })
      .then((res) => {
        if (cancelled) return;
        const data = unwrapApiData<{ items: any[]; total: number; page?: number }>(res);
        setProjectTasks(data?.items || []);
        setTaskTotal(data?.total || 0);
        const totalPages = Math.max(1, Math.ceil((data?.total || 0) / TASK_PAGE_SIZE));
        if ((data?.page || taskPage) > totalPages) {
          setTaskPage(totalPages);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setProjectTasks(project.tasks || []);
        setTaskTotal(project?._count?.tasks || project.tasks?.length || 0);
      })
      .finally(() => {
        if (!cancelled) setTasksLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, project?.id, taskPage]);

  if (!open || !project) return null;

  // 按角色分组
  const seedImages = [
    project.rootImage,
    project.coverImage,
    ...(project.images || []),
  ].filter(Boolean) as ImageAsset[];

  const groupedImages: Record<string, ImageAsset[]> = {};
  for (const image of seedImages) {
    const key = image.role || (image.type === 'generated' ? 'generated_canvas' : 'reference');
    groupedImages[key] = groupedImages[key] || [];
    groupedImages[key].push(image);
  }
  const roleOrder = ['selected_style', 'reference', 'generated_canvas', 'model_reference', 'tech_pack_sheet'];
  const roleTabs = Array.from(new Set([...Object.keys(roleCounts), ...Object.keys(groupedImages)]))
    .filter((role) => (roleCounts[role] ?? groupedImages[role]?.length ?? 0) > 0)
    .sort((a, b) => {
    const ai = roleOrder.indexOf(a);
    const bi = roleOrder.indexOf(b);
    if (ai !== -1 || bi !== -1) return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    return a.localeCompare(b);
  });
  const visibleImages = pagedProjectImages;
  const totalImagePages = Math.max(1, Math.ceil(imageTotal / IMAGE_PAGE_SIZE));
  const currentImagePage = Math.min(imagePage, totalImagePages);
  const pagedImages = visibleImages;
  const primaryImage =
    project.rootImage ||
    project.coverImage ||
    groupedImages.selected_style?.[0] ||
    groupedImages.reference?.[0] ||
    groupedImages.generated_canvas?.[0] ||
    project.images?.[0];
  const keyImages = [
    ...(groupedImages.selected_style || []).slice(0, 4),
    ...(groupedImages.reference || []).slice(0, 2),
    ...(groupedImages.generated_canvas || []).slice(0, 2),
  ].filter((image, index, arr) => arr.findIndex((item) => item.id === image.id) === index);

  return createPortal(
    <div className="fixed inset-0 z-[9999] bg-black/50" onClick={onClose}>
      <div
        className="ml-auto flex h-full w-full max-w-[1480px] flex-col overflow-hidden bg-white shadow-sm"
        onClick={(event) => event.stopPropagation()}
      >
        {/* 顶栏 */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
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
                {(project._count?.images || imageTotal || project.images?.length || 0)} 张图片 / {(project._count?.tasks || taskTotal || project.tasks?.length || 0)} 条出图记录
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

        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-4 lg:p-6">
          <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.25fr)_minmax(340px,0.75fr)]">
            {/* 左：主款 + 素材池 */}
            <div className="min-w-0 space-y-5">
              <section className="card p-5">
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-slate-950">当前主款</h3>
                    <p className="mt-1 text-xs text-slate-500">先看这个款最关键的图，其它图片放在下面素材池。</p>
                  </div>
                </div>
                <div className="grid min-w-0 gap-4 md:grid-cols-[minmax(180px,220px)_minmax(0,1fr)]">
                  <button
                    type="button"
                    onClick={() => primaryImage && onOpenImage(primaryImage)}
                    className="overflow-hidden rounded-2xl bg-slate-100 text-left disabled:cursor-default"
                    disabled={!primaryImage}
                  >
                    <div className="aspect-[3/4]">
                      {primaryImage ? (
                        <img
                          src={imageAssetUrl(primaryImage, 'preview')}
                          alt={primaryImage.originalName || '当前主款'}
                          className="h-full w-full object-cover"
                          loading="lazy"
                          decoding="async"
                        />
                      ) : (
                        <div className="flex h-full items-center justify-center text-sm text-slate-400">暂无主款图</div>
                      )}
                    </div>
                  </button>
                  <div className="min-w-0">
                    <div className="mb-2 text-xs font-semibold text-slate-500">关键图片</div>
                    {keyImages.length > 0 ? (
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                        {keyImages.map((image) => (
                          <button
                            key={image.id}
                            type="button"
                            onClick={() => onOpenImage(image)}
                            className="overflow-hidden rounded-xl border border-slate-100 bg-slate-50"
                          >
                            <div className="aspect-[3/4]">
                              <img
                                src={imageAssetUrl(image, 'thumb')}
                                alt={image.originalName || ''}
                                className="h-full w-full object-cover"
                                loading="lazy"
                                decoding="async"
                              />
                            </div>
                          </button>
                        ))}
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-sm text-slate-400">
                        暂无关键图片
                      </div>
                    )}
                  </div>
                </div>
              </section>

              <section className="card p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-slate-950">素材池</h3>
                    <p className="mt-1 text-xs text-slate-500">按分类分页查看，避免一次加载太多图片。</p>
                  </div>
                  <span className="text-xs text-slate-400">{imagesLoading ? '加载中...' : `${imageTotal} 张`}</span>
                </div>
                <div className="mb-3 flex max-w-full gap-1 overflow-x-auto rounded-xl bg-slate-50 p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveImageRole('all');
                      setImagePage(1);
                    }}
                    className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      activeImageRole === 'all' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    全部 {project._count?.images || imageTotal || project.images?.length || 0}
                  </button>
                  {roleTabs.map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        setActiveImageRole(role);
                        setImagePage(1);
                      }}
                      className={`shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        activeImageRole === role ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-white'
                      }`}
                    >
                      {IMAGE_ROLE_LABELS[role] || '其他图片'} {roleCounts[role] ?? groupedImages[role]?.length ?? 0}
                    </button>
                  ))}
                </div>
                {pagedImages.length > 0 ? (
                  <>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">
                      {pagedImages.map((image) => {
                        const role = image.role || (image.type === 'generated' ? 'generated_canvas' : 'reference');
                        const linkedTask =
                          role === 'generated_canvas'
                            ? projectTasks.find((t) => t.resultImageId === image.id)
                            : null;
                        return (
                          <div key={image.id} className="group relative min-w-0">
                            <ImageTile image={image} onOpen={() => onOpenImage(image)} compact downloadPosition="stacked">
                              <div className="absolute right-2 top-2 z-10">
                                <button
                                  type="button"
                                  onClick={(e) => onDeleteImage(image.id, e)}
                                  className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-slate-600 shadow-sm transition-colors hover:bg-rose-500 hover:text-white"
                                  title="删除图片"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </div>
                              {REFERENCE_SELECTABLE_ROLES.has(role) && (
                                <div className="relative mt-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setOpenActionImageId((current) => (current === image.id ? null : image.id))}
                                    className="flex h-8 w-full min-w-0 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white/80 px-2 text-xs font-medium text-slate-600 transition-colors hover:border-blue-200 hover:text-blue-700"
                                  >
                                    <MoreHorizontal size={13} />
                                    操作
                                  </button>
                                  {openActionImageId === image.id && (
                                    <div className="absolute right-0 top-9 z-30 w-40 overflow-hidden rounded-xl border border-slate-200 bg-white p-1 text-xs shadow-sm">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenActionImageId(null);
                                          onSetAsCurrentImage(image);
                                        }}
                                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-blue-600 transition-colors hover:bg-blue-50"
                                      >
                                        <Star size={13} />
                                        设为当前参考图
                                      </button>
                                      {role === 'selected_style' && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setOpenActionImageId(null);
                                            onAddToSelectionBoard(image);
                                          }}
                                          disabled={addingSelectionImageId === image.id}
                                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-emerald-600 transition-colors hover:bg-emerald-50 disabled:opacity-60"
                                        >
                                          {addingSelectionImageId === image.id ? <Loader2 size={13} className="animate-spin" /> : <ClipboardList size={13} />}
                                          加入选款
                                        </button>
                                      )}
                                      {role === 'selected_style' && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (isTwoXImage(image)) return;
                                            setOpenActionImageId(null);
                                            onUpscaleImage(image);
                                          }}
                                          disabled={upscalingImageId === image.id || isTwoXImage(image)}
                                          className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left font-medium text-amber-700 transition-colors hover:bg-amber-50 disabled:opacity-60"
                                        >
                                          {upscalingImageId === image.id ? <Loader2 size={13} className="animate-spin" /> : <Wand2 size={13} />}
                                          {isTwoXImage(image) ? '已高清' : '变高清'}
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                                      {role === 'generated_canvas' && linkedTask && canExtractSingleFromFeature(linkedTask.feature) && (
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
                    {imageTotal > IMAGE_PAGE_SIZE && (
                      <div className="mt-4">
                        <Pagination
                          page={currentImagePage}
                          totalPages={totalImagePages}
                          total={imageTotal}
                          pageSize={IMAGE_PAGE_SIZE}
                          onPageChange={setImagePage}
                          totalLabel="张图片"
                          compact
                        />
                      </div>
                    )}
                  </>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-400">
                    这个分类暂无图片
                  </div>
                )}
              </section>
            </div>

            {/* 右：款式档案 + 信息 + 记录 */}
            <aside className="min-w-0 space-y-5">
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
                  <div className="grid grid-cols-1 gap-2 2xl:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-500">销售场景</label>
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
                {tasksLoading ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-slate-100 p-6 text-sm text-slate-400">
                    <Loader2 size={16} className="animate-spin" />
                    正在加载记录...
                  </div>
                ) : tasks.length ? (
                  <div className="space-y-2">
                    {pagedTasks.map((task) => {
                      const options = getTaskGenerationOptions(task);
                      const targetColors = getRecolorTargetColors(options);
                      const targetColorText = formatTargetColors(targetColors, task.requirements);
                      const recolorVersionCount = targetColors.length || (targetColorText ? 4 : 0);
                      const originalColor = getTaskOriginalColor(task);
                      const taskImage = task.resultImage || task.referenceImage;
                      const isRecolor = task.feature === 'recolor';

                      return (
                        <button
                          key={task.id}
                          type="button"
                          onClick={() => onEnterWorkbench(task.id)}
                          className="flex w-full min-w-0 gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left text-sm transition-colors hover:border-blue-200"
                        >
                          <div className="h-20 w-16 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                            {taskImage ? (
                              <img
                                src={imageAssetUrl(taskImage, 'thumb')}
                                alt="生成结果缩略图"
                                className="h-full w-full object-cover"
                                loading="lazy"
                                decoding="async"
                              />
                            ) : (
                              <div className="flex h-full w-full items-center justify-center text-slate-300">
                                <ClipboardList size={18} />
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex min-w-0 items-center justify-between gap-3">
                              <span className="min-w-0 truncate font-medium text-slate-800">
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
                    {taskTotal > TASK_PAGE_SIZE && (
                      <Pagination
                        page={currentTaskPage}
                        totalPages={totalTaskPages}
                        total={taskTotal}
                        pageSize={TASK_PAGE_SIZE}
                        onPageChange={setTaskPage}
                        totalLabel="条记录"
                        compact
                      />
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
