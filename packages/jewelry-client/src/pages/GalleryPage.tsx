import { useEffect, useMemo, useState, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Check,
  ChevronLeft,
  Clock,
  Edit3,
  FolderOpen,
  ImageIcon,
  Images,
  Loader2,
  Star,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {
  addSelectionItem,
  createTask,
  deleteImage,
  deleteStyleProject,
  getTask,
  getStyleProject,
  listImages,
  listStyleProjects,
  replaceImageFile,
  unwrapApiData,
  updateStyleProject,
} from '../api/client';
import { useActiveStyle } from '../contexts/ActiveStyleContext';
import { useToast } from '../components/common/ToastProvider';
import Pagination from '../components/common/Pagination';
import SearchInput from '../components/common/SearchInput';
import ProjectCard from '../components/gallery/ProjectCard';
import ProjectDetailDrawer, { getProjectMeta } from '../components/gallery/ProjectDetailDrawer';
import type { ProjectMeta } from '../components/gallery/types';
import ImageTile from '../components/gallery/ImageTile';
import ConfirmDialog from '../components/common/ConfirmDialog';
import ImagePreviewPortal from '../components/common/ImagePreviewPortal';
import StyleFlowProgress from '../components/common/StyleFlowProgress';
import { imageAssetUrl } from '../utils/imageUrl';
import { IMAGE_ROLE_LABELS, FEATURE_LABELS, REFERENCE_SELECTABLE_ROLES, isReferenceSelectableRole } from '@fashionai/shared/src/constants';
import type { ImageAsset, StyleProject } from '@fashionai/shared';

type ViewMode = 'projects' | 'images';
type FilterType = 'all' | (keyof typeof IMAGE_ROLE_LABELS);

const PROJECT_PAGE_SIZE = 20;
const IMAGE_PAGE_SIZE = 20;

const FILTER_TABS: { key: FilterType; label: string }[] = [
  { key: 'all', label: '全部素材' },
  { key: 'reference', label: '参考图' },
  { key: 'selected_style', label: '提取单款' },
  { key: 'model_reference', label: '模特' },
  { key: 'generated_canvas', label: '生成画布' },
  { key: 'tech_pack_sheet', label: '打样备选' },
];

const waitForTaskDone = async (taskId: string) => {
  const startedAt = Date.now();
  while (Date.now() - startedAt < 6 * 60 * 1000) {
    const res = await getTask(taskId);
    const task = unwrapApiData<any>(res);
    if (['succeeded', 'failed', 'refunded', 'cancelled'].includes(task?.status)) {
      return task;
    }
    await new Promise((resolve) => window.setTimeout(resolve, 2500));
  }
        throw new Error('变高清等待超时，请稍后在出图记录里查看结果');
};

type TimeFilter = 'all' | 'today' | 'week' | 'month';

const getSinceValue = (filterValue: TimeFilter) => {
  if (filterValue === 'all') return undefined;
  const now = new Date();
  if (filterValue === 'today') return new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  if (filterValue === 'week') return new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString();
  return new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000).toISOString();
};

export default function GalleryPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { activeStyleId, setActiveStyle, setProjectReferenceImage } = useActiveStyle();
  const toast = useToast();
  const [mode, setMode] = useState<ViewMode>('projects');

  // ---- 项目相关状态 ----
  const [projects, setProjects] = useState<StyleProject[]>([]);
  const [projectsLoading, setProjectsLoading] = useState(true);
  const [projectsTotal, setProjectsTotal] = useState(0);
  const [projectPage, setProjectPage] = useState(1);
  // 搜索关键字用 1 个 state 即可；分页在搜索/筛选变化时归 1
  const [projectQuery, setProjectQuery] = useState('');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');

  // ---- 图片相关状态 ----
  const [images, setImages] = useState<ImageAsset[]>([]);
  const [imagesLoading, setImagesLoading] = useState(false);
  const [filter, setFilter] = useState<FilterType>('all');
  const [imagesTotal, setImagesTotal] = useState(0);
  const [imagePage, setImagePage] = useState(1);
  const [imageQuery, setImageQuery] = useState('');

  // ---- 项目详情（drawer）状态 ----
  const [selectedProject, setSelectedProject] = useState<StyleProject | null>(null);
  const [projectLoading, setProjectLoading] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [projectName, setProjectName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [editingMeta, setEditingMeta] = useState<ProjectMeta>({});
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [deleteImageTarget, setDeleteImageTarget] = useState<string | null>(null);
  const [deleteProjectTarget, setDeleteProjectTarget] = useState<string | null>(null);
  const [addingSelectionImageId, setAddingSelectionImageId] = useState<string | null>(null);
  const [upscalingImageId, setUpscalingImageId] = useState<string | null>(null);
  const [drawerRefreshToken, setDrawerRefreshToken] = useState(0);

  // ---- 图片放大预览 ----
  const [selectedImage, setSelectedImage] = useState<ImageAsset | null>(null);

  // ---- 加载项目列表 ----
  const loadProjects = useCallback(async () => {
    setProjectsLoading(true);
    try {
      const res = await listStyleProjects({
        page: projectPage,
        pageSize: PROJECT_PAGE_SIZE,
        q: projectQuery.trim() || undefined,
        since: getSinceValue(timeFilter),
      });
      const data = unwrapApiData<{ items: StyleProject[]; total: number }>(res);
      setProjects(data?.items || []);
      setProjectsTotal(data?.total || 0);
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status;
      if (status && status !== 401) {
        toast.error(`加载项目失败：${err?.message || '请稍后重试'}`);
      }
    } finally {
      setProjectsLoading(false);
    }
  }, [projectPage, projectQuery, timeFilter, toast]);

  // ---- 加载图片列表 ----
  const loadImages = useCallback(async () => {
    setImagesLoading(true);
    try {
      const role = filter === 'all' ? undefined : filter;
      const res = await listImages({
        page: imagePage,
        pageSize: IMAGE_PAGE_SIZE,
        role,
        q: imageQuery.trim() || undefined,
        since: getSinceValue(timeFilter),
      });
      const data = unwrapApiData<{ items: ImageAsset[]; total: number }>(res);
      setImages(data?.items || []);
      setImagesTotal(data?.total || 0);
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status;
      if (status && status !== 401) {
        toast.error(`加载图片失败：${err?.message || '请稍后重试'}`);
      }
    } finally {
      setImagesLoading(false);
    }
  }, [filter, imagePage, imageQuery, timeFilter, toast]);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  useEffect(() => {
    if (mode === 'images') loadImages();
  }, [loadImages, mode]);

  // ---- 打开项目 ----
  const openProject = useCallback(
    async (projectId: string) => {
      setProjectLoading(true);
      try {
        const res = await getStyleProject(projectId);
        const project = unwrapApiData<StyleProject>(res);
        if (!project) {
          toast.warn('项目不存在或已删除');
          return;
        }
        setSelectedProject(project);
        setProjectName(project.name || '');
        setEditingMeta(getProjectMeta(project));
        setEditingName(false);
      } catch (err: any) {
        const status = err?.statusCode ?? err?.status;
        if (status && status !== 401) {
          toast.error(`加载项目详情失败：${err?.message || '请稍后重试'}`);
        }
      } finally {
        setProjectLoading(false);
      }
    },
    [toast],
  );

  useEffect(() => {
    const state = location.state as { openProjectId?: string } | null;
    if (!state?.openProjectId) return;
    setMode('projects');
    openProject(state.openProjectId);
    navigate('/gallery', { replace: true, state: null });
  }, [location.state, navigate, openProject]);

  // ---- 编辑项目名 ----
  const saveProjectName = useCallback(async () => {
    if (!selectedProject || !projectName.trim()) return;
    setSavingName(true);
    try {
      const res = await updateStyleProject(selectedProject.id, { name: projectName.trim() });
      const updated = unwrapApiData<StyleProject>(res);
      if (!updated) {
        toast.warn('项目已不存在');
        return;
      }
      setSelectedProject({ ...selectedProject, name: updated.name });
      setProjects((items) =>
        items.map((item) => (item.id === selectedProject.id ? { ...item, name: updated.name } : item)),
      );
      setEditingName(false);
      toast.success('项目名已更新');
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status;
      if (status && status !== 401) {
        toast.error(`保存失败：${err?.message || '请稍后重试'}`);
      }
    } finally {
      setSavingName(false);
    }
  }, [projectName, selectedProject, toast]);

  // ---- 款式档案编辑 ----
  const updateEditingMeta = useCallback((patch: ProjectMeta) => {
    setEditingMeta((current) => ({ ...current, ...patch }));
  }, []);

  const toggleEditingTag = useCallback((tag: string) => {
    setEditingMeta((current) => {
      const tags = current.tags || [];
      const next = tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag];
      return { ...current, tags: next };
    });
  }, []);

  const saveProjectMeta = useCallback(async () => {
    if (!selectedProject) return;
    try {
      const normalizedTags = Array.from(
        new Set(
          (editingMeta.tags || [])
            .filter((tag) => typeof tag === 'string' && tag.trim())
            .map((tag) => tag.trim().slice(0, 20)),
        ),
      ).slice(0, 20);
      const res = await updateStyleProject(selectedProject.id, {
        styleNo: editingMeta.styleNo?.trim() || '',
        season: editingMeta.season || '',
        workflowStatus: editingMeta.workflowStatus || '',
        tags: normalizedTags,
      });
      const updated = unwrapApiData<StyleProject>(res);
      if (!updated) {
        toast.warn('项目已不存在');
        return;
      }
      setSelectedProject((current) => (current ? { ...current, ...updated } : current));
      setProjects((items) => items.map((item) => (item.id === selectedProject.id ? { ...item, ...updated } : item)));
      setEditingMeta(getProjectMeta(updated));
      setErrorMsg('款式信息已保存');
      setTimeout(() => setErrorMsg(null), 1800);
      toast.success('款式信息已保存');
    } catch (err: any) {
      setErrorMsg('款式信息保存失败');
      setTimeout(() => setErrorMsg(null), 2200);
      toast.error(`款式信息保存失败：${err?.message || '请稍后重试'}`);
    }
  }, [editingMeta, selectedProject, toast]);

  // ---- 删除图片 ----
  const handleDeleteImage = useCallback((imageId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    setDeleteImageTarget(imageId);
  }, []);

  const confirmDeleteImage = useCallback(async () => {
    const imageId = deleteImageTarget;
    setDeleteImageTarget(null);
    if (!imageId || !selectedProject) return;
    try {
      await deleteImage(imageId);
      // 更新 selectedProject 的 images 列表
      const remainingImages = (selectedProject.images || []).filter((img) => img.id !== imageId);
      const prevCount = selectedProject._count?.images ?? selectedProject.images?.length ?? 0;
      const nextImageCount = Math.max(0, prevCount - 1);
      setSelectedProject({
        ...selectedProject,
        images: remainingImages,
        _count: { ...(selectedProject._count ?? { images: 0, tasks: 0 }), images: nextImageCount },
      });
      setSelectedImage((current) => (current?.id === imageId ? null : current));
      setDrawerRefreshToken((value) => value + 1);
      toast.success('图片已删除');
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status;
      if (status && status !== 401) {
        toast.error(`删除图片失败：${err?.message || '请稍后重试'}`);
      }
    }
  }, [deleteImageTarget, selectedProject, toast]);

  // ---- 删除项目 ----
  const handleDeleteProject = useCallback((projectId: string, event: React.MouseEvent) => {
    event.stopPropagation();
    setDeleteProjectTarget(projectId);
  }, []);

  const confirmDeleteProject = useCallback(async () => {
    const projectId = deleteProjectTarget;
    setDeleteProjectTarget(null);
    if (!projectId) return;
    try {
      await deleteStyleProject(projectId);
      setProjects((items) => items.filter((p) => p.id !== projectId));
      setProjectsTotal((total) => Math.max(0, total - 1));
      if (selectedProject?.id === projectId) {
        setSelectedProject(null);
      }
      toast.success('项目已删除');
    } catch (err: any) {
      const status = err?.statusCode ?? err?.status;
      if (status && status !== 401) {
        toast.error(`删除项目失败：${err?.message || '请稍后重试'}`);
      }
    }
  }, [deleteProjectTarget, selectedProject, toast]);

  // ---- 设为当前参考图 ----
  const setAsCurrentImage = useCallback(
    async (image: ImageAsset) => {
      if (!isReferenceSelectableRole(image.role)) {
        toast.warn('这张图不能作为主参考图，请选择原图或提取单款');
        return;
      }
      const targetProjectId = selectedProject?.id || image.styleProjectId;
      if (!targetProjectId) {
        toast.warn('图片没有归属款式，不能设为当前参考图');
        return;
      }
      try {
        await setProjectReferenceImage(targetProjectId, image.id);
        if (targetProjectId !== activeStyleId) {
          await setActiveStyle(targetProjectId);
        }
        setSelectedProject(null);
        toast.success('已设为当前参考图');
        navigate('/', { replace: true });
      } catch (err: any) {
        const status = err?.statusCode ?? err?.status;
        if (status && status !== 401) {
          toast.error(`设为当前参考图失败：${err?.message || '请稍后重试'}`);
        }
      }
    },
    [activeStyleId, navigate, selectedProject, setActiveStyle, setProjectReferenceImage, toast],
  );

  const addImageToSelectionBoard = useCallback(
    async (image: ImageAsset) => {
      setAddingSelectionImageId(image.id);
      try {
        await addSelectionItem({
          imageId: image.id,
          styleProjectId: selectedProject?.id || image.styleProjectId || undefined,
          note: `${IMAGE_ROLE_LABELS[image.role || ''] || image.category || '提取单款'} 单款`,
        });
        toast.success('已加入选款打样');
      } catch (err: any) {
        toast.error(`加入选款失败：${err?.message || '请稍后重试'}`);
      } finally {
        setAddingSelectionImageId(null);
      }
    },
    [selectedProject, toast],
  );

  const upscaleSelectedStyleImage = useCallback(
    async (image: ImageAsset) => {
      setUpscalingImageId(image.id);
      try {
        const res = await createTask({
          feature: 'image_hd',
          category: image.category && image.category !== '2x_hd' ? image.category : 'auto',
          requirements: '对提取单款图做 2X AI 高清重绘；保持首饰主体、佩戴姿势、背景和构图不变，只增强金属质感、宝石火彩、纹理细节和边缘清晰度。',
          generationOptions: {
            mode: 'image_hd',
            userRequirements: '保持原图内容不变，只做 2X 高清增强。',
          },
          referenceImageId: image.id,
          styleProjectId: selectedProject?.id || image.styleProjectId || undefined,
        });
        const task = unwrapApiData<any>(res);
        if (!task?.id) throw new Error('变高清任务创建失败');
        toast.info('已开始 AI 变高清，完成后会替换这张单款图');
        const finished = await waitForTaskDone(task.id);
        if (finished?.status !== 'succeeded' || !finished?.resultImage?.id) {
          throw new Error(finished?.errorMessage || '变高清失败');
        }
        const replaceRes = await replaceImageFile(image.id, finished.resultImage.id);
        const updated = unwrapApiData<ImageAsset>(replaceRes);
        setSelectedProject((project) => {
          if (!project) return project;
          return {
            ...project,
            images: (project.images || []).map((item) => (item.id === image.id ? { ...item, ...updated } : item)),
          };
        });
        setImages((items) => items.map((item) => (item.id === image.id ? { ...item, ...updated } : item)));
        setSelectedImage((current) => (current?.id === image.id ? { ...current, ...updated } : current));
        setDrawerRefreshToken((value) => value + 1);
        toast.success('这张提取单款已变高清并替换原图');
      } catch (err: any) {
        toast.error(`变高清失败：${err?.message || '请稍后重试'}`);
      } finally {
        setUpscalingImageId(null);
      }
    },
    [selectedProject, toast],
  );

  const enterWorkbench = useCallback(
    (taskId: string) => {
      setSelectedProject(null);
      navigate(`/workbench/${taskId}`);
    },
    [navigate],
  );


  // 分页参数
  const projectTotalPages = Math.max(1, Math.ceil(projectsTotal / PROJECT_PAGE_SIZE));
  const imageTotalPages = Math.max(1, Math.ceil(imagesTotal / IMAGE_PAGE_SIZE));

  useEffect(() => {
    if (projectPage > projectTotalPages) {
      setProjectPage(projectTotalPages);
    }
  }, [projectPage, projectTotalPages]);

  useEffect(() => {
    if (imagePage > imageTotalPages) {
      setImagePage(imageTotalPages);
    }
  }, [imagePage, imageTotalPages]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* ============ 顶部标题 + 视图切换 ============ */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-950">我的款</h1>
          <p className="mt-1 text-sm text-slate-500">从母款图、单款图到选款打样，沉淀每个款的完整过程。</p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-white/70 p-1 shadow-sm ring-1 ring-slate-200/70">
          {([
            { key: 'projects' as const, label: '款式卡片' },
            { key: 'images' as const, label: '素材池' },
          ]).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setMode(opt.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                mode === opt.key
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-blue-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <StyleFlowProgress current="reference" compact />

      {/* ============ 筛选区：搜索 + 时间 + 总数 ============ */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200/60 bg-white/65 p-3 shadow-sm backdrop-blur">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <SearchInput
            value={mode === 'projects' ? projectQuery : imageQuery}
            onChange={(value) => {
              if (mode === 'projects') {
                setProjectQuery(value);
                setProjectPage(1);
              } else {
                setImageQuery(value);
                setImagePage(1);
              }
            }}
            placeholder={mode === 'projects' ? '搜索项目名称...' : '搜索图片名称...'}
          />
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-white/70 p-1 shadow-sm ring-1 ring-slate-200/70">
          {([
            { key: 'all' as const, label: '全部时间' },
            { key: 'today' as const, label: '今天' },
            { key: 'week' as const, label: '近7天' },
            { key: 'month' as const, label: '近30天' },
          ]).map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => {
                setTimeFilter(opt.key);
                setProjectPage(1);
                setImagePage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                timeFilter === opt.key
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-500 hover:text-blue-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <div className="text-sm text-slate-500 whitespace-nowrap">
          {mode === 'projects' ? `共 ${projectsTotal} 个款式` : `共 ${imagesTotal} 张素材`}
        </div>
      </div>

      {/* ============ 款式卡片视图 ============ */}
      {mode === 'projects' && (
        <section className="space-y-4">
          {projectsLoading ? (
            <div className="card flex items-center justify-center px-5 py-16 text-slate-500">
              <Loader2 size={24} className="mr-2 animate-spin text-blue-500" />
              正在加载款式...
            </div>
          ) : projects.length === 0 ? (
            <div className="card px-5 py-16 text-center">
              <FolderOpen size={48} className="mx-auto mb-4 text-slate-300" />
              <p className="text-slate-500">
                {projectQuery.trim() || timeFilter !== 'all'
                  ? '没有匹配的款式。'
                  : '还没有款式。先生成或上传母款图，系统会把图片、任务和打样备选沉淀到同一个款式里。'}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {projects.map((project) => (
                  <div key={project.id}>
                    <ProjectCard
                      project={project}
                      meta={getProjectMeta(project)}
                      onOpen={() => openProject(project.id)}
                      isActive={activeStyleId === project.id}
                      onSetActive={() => setActiveStyle(project.id)}
                      onDelete={(e) => handleDeleteProject(project.id, e)}
                    />
                  </div>
                ))}
              </div>
              <Pagination
                page={projectPage}
                totalPages={projectTotalPages}
                total={projectsTotal}
                pageSize={PROJECT_PAGE_SIZE}
                onPageChange={setProjectPage}
                totalLabel="个款式"
              />
            </>
          )}
        </section>
      )}

      {/* ============ 全部素材视图 ============ */}
      {mode === 'images' && (
        <section className="space-y-4">
          <div className="flex items-center gap-2 flex-wrap">
            {FILTER_TABS.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setFilter(tab.key);
                  setImagePage(1);
                }}
                className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
                  filter === tab.key
                    ? 'bg-blue-600 text-white'
                    : 'border border-slate-200 bg-white/70 text-slate-600 hover:border-blue-200 hover:text-blue-700'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {imagesLoading ? (
            <div className="card px-5 py-16 text-center">
              <Loader2 size={32} className="mx-auto mb-4 animate-spin text-blue-500" />
              <p className="text-slate-500">正在加载素材...</p>
            </div>
          ) : images.length === 0 ? (
            <div className="card px-5 py-16 text-center">
              <ImageIcon size={48} className="mx-auto mb-4 text-slate-300" />
              <p className="text-slate-500">
                {imageQuery.trim() || timeFilter !== 'all' || filter !== 'all' ? '没有匹配的素材。' : '暂无素材。'}
              </p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
                {images.map((image) => (
                  <ImageTile key={image.id} image={image} onOpen={() => setSelectedImage(image)} />
                ))}
              </div>
              <Pagination
                page={imagePage}
                totalPages={imageTotalPages}
                total={imagesTotal}
                pageSize={IMAGE_PAGE_SIZE}
                onPageChange={setImagePage}
                totalLabel="张"
              />
            </>
          )}
        </section>
      )}

      {/* ============ 项目详情 Drawer ============ */}
      <ProjectDetailDrawer
        open={selectedProject !== null}
        project={selectedProject}
        editingName={editingName}
        projectName={projectName}
        savingName={savingName}
        editingMeta={editingMeta}
        onClose={() => setSelectedProject(null)}
        onEditNameStart={() => setEditingName(true)}
        onProjectNameChange={setProjectName}
        onSaveProjectName={saveProjectName}
        onUpdateEditingMeta={updateEditingMeta}
        onToggleEditingTag={toggleEditingTag}
        onSaveProjectMeta={saveProjectMeta}
        onOpenImage={setSelectedImage}
        onDeleteImage={handleDeleteImage}
        onSetAsCurrentImage={setAsCurrentImage}
        onAddToSelectionBoard={addImageToSelectionBoard}
        onUpscaleImage={upscaleSelectedStyleImage}
        addingSelectionImageId={addingSelectionImageId}
        upscalingImageId={upscalingImageId}
        refreshToken={drawerRefreshToken}
        onEnterWorkbench={enterWorkbench}
      />

      {/* ============ 加载遮罩 ============ */}
      {projectLoading &&
        createPortal(
          <div className="fixed inset-0 z-[9999] flex items-center justify-center animate-overlay-in">
            <div className="card flex items-center gap-3 p-5 animate-modal-in">
              <Loader2 size={22} className="animate-spin text-blue-500" />
              <span className="text-sm text-slate-600">正在打开项目...</span>
            </div>
          </div>,
          document.body,
        )}

      {/* ============ 图片放大预览 ============ */}
      <ImagePreviewPortal
        open={!!selectedImage}
        src={selectedImage ? imageAssetUrl(selectedImage, 'preview') : ''}
        originalSrc={selectedImage ? imageAssetUrl(selectedImage, 'original') : ''}
        downloadSrc={selectedImage ? imageAssetUrl(selectedImage, 'original') : ''}
        downloadName={selectedImage?.originalName || undefined}
        alt={selectedImage?.originalName || '图片'}
        onClose={() => setSelectedImage(null)}
      />

      {/* ============ 错误提示（底部居中 banner，1.8s 自动消失） ============ */}
      {errorMsg && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-xl bg-red-500 px-4 py-2.5 text-sm text-white shadow-lg">
          {errorMsg}
        </div>
      )}

      {/* ============ 确认弹窗 ============ */}
      <ConfirmDialog
        open={deleteImageTarget !== null}
        title="删除图片"
        message="确定要删除这张图片吗？此操作不可恢复。"
        confirmLabel="删除"
        cancelLabel="取消"
        onConfirm={confirmDeleteImage}
        onCancel={() => setDeleteImageTarget(null)}
      />
      <ConfirmDialog
        open={deleteProjectTarget !== null}
        title="删除项目"
        message="确定要删除整个项目吗？项目内所有图片和生成记录将被永久删除，此操作不可恢复。"
        confirmLabel="删除项目"
        cancelLabel="取消"
        onConfirm={confirmDeleteProject}
        onCancel={() => setDeleteProjectTarget(null)}
      />
    </div>
  );
}
