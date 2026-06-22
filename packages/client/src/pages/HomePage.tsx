import { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useActiveStyle } from '../contexts/ActiveStyleContext';
import {
  listTasks,
  uploadImage,
  listImages,
  listStyleProjects,
  createStyleProject,
  copyImageToProject,
  unwrapApiData,
} from '../api/client';
import { useToast } from '../components/common/ToastProvider';
import { usePolling } from '../hooks/usePolling';
import { useFeaturePricing } from '../hooks/useFeaturePricing';
import { FEATURE_CONFIGS, isReferenceSelectableRole } from '@fashionai/shared/src/constants';
import type { GenerationTask, ImageAsset, StyleProject } from '@fashionai/shared';
import {
  ArrowRight,
  Blend,
  CheckCircle,
  ChevronDown,
  ClipboardList,
  Clock,
  Coins,
  FolderOpen,
  Images,
  Layers3,
  Loader2,
  Palette,
  Plus,
  Shirt,
  Sparkles,
  SwatchBook,
  Camera,
  UserRound,
  Upload,
  X,
} from 'lucide-react';
import MetricCard from '../components/home/MetricCard';
import RecentProjects from '../components/home/RecentProjects';
import RecentTasks from '../components/home/RecentTasks';
import ProjectPickerDialog from '../components/home/ProjectPickerDialog';
import CreateProjectDialog from '../components/home/CreateProjectDialog';
import GalleryPickerDialog, {
  type GalleryFilterKey,
} from '../components/home/GalleryPickerDialog';
import StyleFlowProgress from '../components/common/StyleFlowProgress';
import { GENERATION_FEATURE_GROUPS } from '../features/generation/featureGroups';
import { getHttpStatus } from '../utils/appErrors';
import { imageAssetUrl, uploadUrl } from '../utils/imageUrl';

const iconMap: Record<string, any> = {
  Palette,
  Shirt,
  Sparkles,
  SwatchBook,
  Blend,
  Layers3,
  Camera,
  UserRound,
};

const GALLERY_PAGE_SIZE = 20;
const HOME_PROJECT_IMAGE_LIMIT = 10;

export default function HomePage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const { map: featurePricingMap } = useFeaturePricing();
  const {
    activeStyleProject,
    activeStyleId,
    setActiveStyle,
    clearActiveStyle,
    isReady,
    setCurrentReferenceImageId,
  } = useActiveStyle();
  const [tasks, setTasks] = useState<GenerationTask[]>([]);

  // ---- 项目相关状态 ----
  const [showProjectPicker, setShowProjectPicker] = useState(false);
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [creatingProject, setCreatingProject] = useState(false);
  const [projectList, setProjectList] = useState<StyleProject[]>([]);
  const [loadingProjects, setLoadingProjects] = useState(false);

  // ---- 图片相关状态 ----
  const [selectedImage, setSelectedImage] = useState<ImageAsset | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [projectImagesLoaded, setProjectImagesLoaded] = useState(false);
  const [projectImages, setProjectImages] = useState<ImageAsset[]>([]);
  const [showGallery, setShowGallery] = useState(false);
  const [galleryImages, setGalleryImages] = useState<ImageAsset[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(false);
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilterKey>('all');
  const [galleryPage, setGalleryPage] = useState(1);
  const [galleryTotal, setGalleryTotal] = useState(0);
  const [projectThumbnails, setProjectThumbnails] = useState<Record<string, string>>({});
  const fileRef = useRef<HTMLInputElement>(null);

  // 把 activeStyleProject 引用 ref 化：避免 loadProjectImages 因 activeStyleProject 变化而重建，
  // 进一步避免 useEffect [activeStyleId, loadProjectImages] 形成死循环
  // （setCurrentReferenceImageId 改变 Context value → activeStyleProject 引用变 → callback 重建 → effect 重跑 → 又 setState）
  const activeStyleProjectRef = useRef(activeStyleProject);
  useEffect(() => {
    activeStyleProjectRef.current = activeStyleProject;
  }, [activeStyleProject]);

  // ---- 加载已有项目列表 ----
  const loadProjectList = useCallback(async () => {
    setLoadingProjects(true);
    try {
      const projRes = await listStyleProjects({ page: 1, pageSize: 20 });
      const projData = unwrapApiData<{ items: StyleProject[]; total: number }>(projRes);

      const thumb: Record<string, string> = {};
      (projData?.items || []).forEach((project: StyleProject) => {
        if (project.coverImage?.filePath) {
          thumb[project.id] = project.coverImage.filePath;
        }
      });
      setProjectThumbnails(thumb);
      setProjectList(projData?.items || []);
    } catch (err: any) {
      const status = getHttpStatus(err);
      if (status && status !== 401) {
        toast.error(`加载项目列表失败：${err?.message || '请稍后重试'}`);
      }
    } finally {
      setLoadingProjects(false);
    }
  }, [toast]);

  // ---- 创建新项目 ----
  const handleCreateProject = async () => {
    const name = newProjectName.trim();
    if (!name) return;
    setCreatingProject(true);
    try {
      const res = await createStyleProject(name);
      const project = unwrapApiData<StyleProject>(res);
      await setActiveStyle(project.id);
      setShowCreateProject(false);
      setNewProjectName('');
      await loadProjectList();
      toast.success('项目已创建');
    } catch (err: any) {
      const status = getHttpStatus(err);
      if (status && status !== 401) {
        toast.error(`创建项目失败：${err?.message || '请稍后重试'}`);
      }
    } finally {
      setCreatingProject(false);
    }
  };

  // ---- 选择已有项目 ----
  const handleSelectProject = async (projectId: string) => {
    await setActiveStyle(projectId);
    setShowProjectPicker(false);
  };

  // ---- 当活跃项目变化时，加载项目内的参考图 ----
  // 镜像 activeStyleId / activeStyleProject 到 ref：loadProjectImages 内部用 ref 读最新值，
  // 避免 useCallback deps 把它们包进来引发 setState → context value 变化 → callback 重建 → effect 重跑 的循环
  const activeStyleIdRef = useRef<string | null>(activeStyleId);
  useEffect(() => { activeStyleIdRef.current = activeStyleId; }, [activeStyleId]);

  // 取消令牌：每次切项目时 bump，让上一次未完成的 fetch 响应作废
  const loadTokenRef = useRef(0);

  const loadProjectImages = useCallback(async () => {
    // 闭包内读 ref（永远是最新值，且不进 deps）
    const projectId = activeStyleIdRef.current;
    const myToken = ++loadTokenRef.current;
    if (!projectId) {
      setProjectImagesLoaded(true);
      return;
    }
    try {
      const [recentRes, referenceRes] = await Promise.all([
        listImages({ styleProjectId: projectId, pageSize: HOME_PROJECT_IMAGE_LIMIT }),
        listImages({ styleProjectId: projectId, role: 'reference,selected_style', pageSize: HOME_PROJECT_IMAGE_LIMIT }),
      ]);
      // 期间被新一次 load 打断 → 丢弃过期响应
      if (myToken !== loadTokenRef.current) return;

      const recentData = unwrapApiData<{ items: ImageAsset[] }>(recentRes);
      const referenceData = unwrapApiData<{ items: ImageAsset[] }>(referenceRes);
      const recentImages: ImageAsset[] = recentData?.items || [];
      const referenceImages: ImageAsset[] = referenceData?.items || [];
      const images = [...referenceImages, ...recentImages].filter(
        (image, index, list) => list.findIndex((item) => item.id === image.id) === index,
      );
      setProjectImages(images);

      // 远端 activeReferenceImageId 优先（跨设备恢复）
      // 读 ref 避免把 activeStyleProject 加进 deps，引发 setState → effect 循环
      const remoteRefId = activeStyleProjectRef.current?.activeReferenceImageId ?? null;
      const remoteRef = remoteRefId
        ? images.find((img) => img.id === remoteRefId && isReferenceSelectableRole(img.role)) || null
        : null;

      // 兜底：找一张可作为主参考图的图
      const fallbackRef = referenceImages.find((img) =>
        isReferenceSelectableRole(img.role),
      ) || images.find((img) => isReferenceSelectableRole(img.role));

      const ref = remoteRef || fallbackRef;
      if (ref) {
        setSelectedImage(ref);
        setCurrentReferenceImageId(ref.id);
        setPreviewUrl(uploadUrl(ref.filePath));
      }
    } catch (err: any) {
      if (myToken !== loadTokenRef.current) return;
      const status = getHttpStatus(err);
      if (status && status !== 401) {
        toast.error(`加载项目图片失败：${err?.message || '请稍后重试'}`);
      }
    } finally {
      // 仅靠 token 判定最新一次；React 18+ 卸载后 setState 是静默 no-op，不需要 mountedRef
      if (myToken === loadTokenRef.current) {
        setProjectImagesLoaded(true);
      }
    }
  }, [setCurrentReferenceImageId, toast]);

  useEffect(() => {
    if (activeStyleId) {
      // 主动 bump：让上一次未完成的 load 响应作废
      loadTokenRef.current++;
      setProjectImagesLoaded(false);
      // 不要在这里 setCurrentReferenceImageId(null)：切项目时 Context 会自己 flush 旧值 + 写新值。
      // 我们只清本地预览态，等 loadProjectImages 完成后由远端 activeReferenceImageId 决定最终选中。
      setSelectedImage(null);
      setPreviewUrl(null);
      setProjectImages([]);
      loadProjectImages();
    } else {
      loadTokenRef.current++;
      setProjectImagesLoaded(true);
      setSelectedImage(null);
      setCurrentReferenceImageId(null);
      setPreviewUrl(null);
      setProjectImages([]);
    }
  }, [activeStyleId, loadProjectImages]);

  // ---- 加载任务 ----
  const loadTasks = async () => {
    try {
      const res = await listTasks({ page: 1, pageSize: 10 });
      const data = unwrapApiData<{ items?: GenerationTask[] }>(res);
      setTasks(data?.items || []);
    } catch (err: any) {
      const status = getHttpStatus(err);
      if (status && status !== 401) {
        toast.error(`加载出图记录失败：${err?.message || '请稍后重试'}`);
      }
    }
  };

  useEffect(() => {
    loadTasks();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 无项目时自动加载项目列表（用于显示最近项目）
  useEffect(() => {
    if (!activeStyleId) {
      loadProjectList();
    }
  }, [activeStyleId, loadProjectList]);

  const hasRunning = tasks.some((task) => task.status === 'queued' || task.status === 'processing');
  usePolling(loadTasks, hasRunning);

  const finishedCount = useMemo(
    () => tasks.filter((task) => task.status === 'succeeded').length,
    [tasks],
  );

  const flowStep = activeStyleProject ? (selectedImage ? 'generate' : 'reference') : 'reference';

  // ---- 上传图片到当前项目 ----
  const handleFileSelect = async (file: File) => {
    if (!activeStyleId) return;
    setUploadError('');
    setPreviewUrl(URL.createObjectURL(file));
    setUploading(true);

    try {
      const res = await uploadImage(file, {
        styleProjectId: activeStyleId,
        role: 'reference',
      });
      const img = unwrapApiData<ImageAsset>(res);
      setSelectedImage(img);
      setCurrentReferenceImageId(img.id);
      setProjectImages((prev) => [...prev, img]);
      // 同步更新缩略图映射
      if (activeStyleId && !projectThumbnails[activeStyleId]) {
        setProjectThumbnails((prev) => ({ ...prev, [activeStyleId]: img.filePath }));
      }
      toast.success('图片已上传');
    } catch (err: any) {
      setUploadError(err?.message || '上传失败');
      setPreviewUrl(null);
      toast.error(`上传失败：${err?.message || '请稍后重试'}`);
    } finally {
      setUploading(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file && file.type.startsWith('image/')) {
      handleFileSelect(file);
    }
  };

  // ---- 从已有图片中选择（跨所有项目） ----
  const loadGalleryImages = useCallback(
    async (filter: GalleryFilterKey, page: number) => {
      setLoadingGallery(true);
      try {
        const role = filter === 'all' ? 'reference,selected_style' : filter;
        const imgRes = await listImages({
          page,
          pageSize: GALLERY_PAGE_SIZE,
          role,
        });
        const imgData = unwrapApiData<{ items: ImageAsset[]; total: number; page: number }>(imgRes);
        const images: ImageAsset[] = imgData?.items || [];
        setGalleryImages(images);
        setGalleryTotal(imgData?.total || 0);
        setGalleryPage(imgData?.page || page);
      } catch (err: any) {
        const status = getHttpStatus(err);
        setGalleryImages([]);
        setGalleryTotal(0);
        if (status && status !== 401) {
          toast.error(`加载图库失败：${err?.message || '请稍后重试'}`);
        }
      } finally {
        setLoadingGallery(false);
      }
    },
    [toast],
  );

  const openGallery = async () => {
    setShowGallery(true);
    setGalleryFilter('all');
    await loadGalleryImages('all', 1);
  };

  const selectFromGallery = async (image: ImageAsset) => {
    if (!isReferenceSelectableRole(image.role)) {
      toast.warn('这张图不能作为主参考图，请选择原图或提取单款');
      return;
    }

    let nextImage = image;
    // 跨项目使用图库图时复制一份到当前项目，避免移动原图破坏旧项目引用。
    if (activeStyleProject && image.styleProjectId !== activeStyleProject.id) {
      try {
        const res = await copyImageToProject(image.id, activeStyleProject.id);
        nextImage = unwrapApiData<ImageAsset>(res) || image;
      } catch (err: any) {
        const status = getHttpStatus(err);
        if (status && status !== 401) {
          toast.warn(`复制参考图到当前项目失败：${err?.message || ''}`);
        }
        return;
      }
    }

    if (activeStyleProject && nextImage.styleProjectId && nextImage.styleProjectId !== activeStyleProject.id) {
      toast.warn('参考图不属于当前项目，请重新选择');
      return;
    }

    setSelectedImage(nextImage);
    setCurrentReferenceImageId(nextImage.id);
    setPreviewUrl(uploadUrl(nextImage.filePath));
    setShowGallery(false);

    // 同步到当前项目图片列表
    setProjectImages((prev) => {
      if (prev.some((img) => img.id === nextImage.id)) return prev;
      return [...prev, nextImage];
    });
  };

  // ---- 清除已选图片 ----
  const clearSelectedImage = () => {
    setSelectedImage(null);
    setPreviewUrl(null);
    setUploadError('');
    setCurrentReferenceImageId(null);
  };

  // ---- 进入改款功能 ----
  const handleEnterFeature = (featureKey: string) => {
    if (!selectedImage || !activeStyleId) return;
    if (featurePricingMap[featureKey]?.isEnabled === false) {
      toast.warn('该功能已被管理员暂时关闭');
      return;
    }
    if (!isReferenceSelectableRole(selectedImage.role)) {
      toast.warn('请选择原图或提取单款作为参考图');
      return;
    }
    if (selectedImage.styleProjectId && selectedImage.styleProjectId !== activeStyleId) {
      toast.warn('参考图不属于当前项目，请重新选择');
      return;
    }
    navigate(`/generate/${featureKey}`, {
      state: { preselectImageId: selectedImage.id, preselectImage: selectedImage },
    });
  };

  // 等待上下文初始化
  if (!isReady) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 size={28} className="animate-spin text-blue-400" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 animate-fade-in">

      {/* ============ 欢迎区域 + 项目栏 ============ */}
      <section className="glass-panel overflow-hidden p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-5">
          <div className="min-w-0 max-w-2xl">
            <h1 className="text-3xl font-bold tracking-tight text-slate-950 lg:text-4xl">
              从母款做出可打样的新款
            </h1>
            <p className="mt-3 text-base leading-7 text-slate-600">
              {activeStyleProject
                ? selectedImage
                  ? `正在做「${activeStyleProject.name}」，母款图已准备好，下一步出 4 个可挑方案。`
                  : `正在做「${activeStyleProject.name}」，先放一张母款参考图。`
                : '先建一款，放母款图，AI 帮你出 4 个可挑的新款方案。'}
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => {
                  if (!activeStyleProject) {
                    const now = new Date();
                    const pad = (n: number) => String(n).padStart(2, '0');
                    setNewProjectName(`${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`);
                    setShowCreateProject(true);
                  } else if (selectedImage) {
                    handleEnterFeature('reshape');
                  } else {
                    fileRef.current?.click();
                  }
                }}
                className="btn btn-primary h-11 px-5 text-sm"
              >
                {activeStyleProject ? (
                  selectedImage ? <><Sparkles size={17} /> 生成 4 个改款方案</> : <><Upload size={17} /> 上传母款图</>
                ) : (
                  <><Plus size={17} /> 新建一款并上传母款</>
                )}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (activeStyleProject) {
                    if (selectedImage) clearSelectedImage();
                    else openGallery();
                  } else {
                    setShowProjectPicker(true);
                    await loadProjectList();
                  }
                }}
                className="btn h-11 px-5 text-sm"
              >
                {activeStyleProject ? (
                  selectedImage ? <><Images size={17} /> 换母款图</> : <><Images size={17} /> 从我的款选图</>
                ) : (
                  <><FolderOpen size={17} /> 继续做已有款</>
                )}
              </button>
            </div>
            <div className="mt-4 flex items-center gap-4 lg:hidden">
              <span className="flex items-center gap-1 text-sm text-slate-500"><Coins size={14} className="text-amber-500" /> {user?.pointsBalance ?? 0}</span>
              <span className="flex items-center gap-1 text-sm text-slate-500"><Clock size={14} className="text-blue-400" /> {tasks.length}</span>
              <span className="flex items-center gap-1 text-sm text-slate-500"><CheckCircle size={14} className="text-emerald-500" /> {finishedCount}</span>
            </div>
          </div>

          <div className="hidden lg:grid grid-cols-3 gap-3 self-start">
            <MetricCard label="可用积分" value={String(user?.pointsBalance ?? 0)} />
            <MetricCard label="出图记录" value={String(tasks.length)} />
            <MetricCard label="完成款式" value={String(finishedCount)} />
          </div>
        </div>

        <div className="mt-5">
          <StyleFlowProgress current={flowStep} />
        </div>

        {activeStyleProject && (
          <div className="mt-5 flex items-center gap-2 lg:gap-3 rounded-xl border border-blue-100 bg-gradient-to-r from-blue-50/60 to-white px-3 lg:px-4 py-3">
            <div className="flex h-8 w-8 lg:h-9 lg:w-9 shrink-0 items-center justify-center rounded-xl bg-blue-100 text-blue-600">
              <FolderOpen size={18} />
            </div>

            <div className="min-w-0 flex-1">
              <div className="text-xs text-slate-500">正在做</div>
              <div className="truncate text-sm font-semibold text-slate-900">{activeStyleProject.name}</div>
            </div>
            <button
              type="button"
              onClick={async () => {
                setShowProjectPicker(true);
                await loadProjectList();
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-blue-200 bg-white px-2 lg:px-3 py-1.5 text-xs font-medium text-blue-600 transition-colors hover:bg-blue-50 shrink-0"
            >
              <ChevronDown size={14} />
              <span className="hidden sm:inline">换一款</span>
            </button>
            <button
              type="button"
              onClick={() => {
                clearActiveStyle();
                setTimeout(() => loadProjectList(), 500);
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-2 lg:px-3 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-rose-600 hover:border-rose-200 shrink-0"
            >
              <X size={14} />
              <span className="hidden sm:inline">关闭</span>
            </button>
          </div>
        )}

        {/* ---- 当前项目图片预览 ---- */}
        {activeStyleProject && projectImagesLoaded && projectImages.length > 0 && (
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-700">这款衣服的参考图备选</h3>
              <button
                type="button"
                onClick={() =>
                  navigate('/gallery', {
                    state: { openProjectId: activeStyleProject.id },
                  })
                }
                className="text-xs font-medium text-blue-600 transition-colors hover:text-blue-700"
              >
                查看全部
              </button>
            </div>
            <div className="grid grid-cols-4 gap-2.5 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-10">
              {[...projectImages]
                .sort((a, b) => {
                  const aSel = isReferenceSelectableRole(a.role);
                  const bSel = isReferenceSelectableRole(b.role);
                  if (aSel !== bSel) return aSel ? -1 : 1;
                  return 0;
                })
                .slice(0, HOME_PROJECT_IMAGE_LIMIT)
                .map((image) => {
                  const isSelectable = isReferenceSelectableRole(image.role);
                  const isSelected = selectedImage?.id === image.id;
                  return (
                    <div
                      key={image.id}
                      className={`group relative aspect-[3/4] overflow-hidden rounded-lg border-2 bg-slate-50/60 transition-all ${
                        isSelectable
                          ? isSelected
                            ? 'border-blue-500 ring-1 ring-blue-200 cursor-pointer'
                            : 'border-slate-100 hover:border-blue-300 cursor-pointer'
                          : 'border-slate-100 opacity-70'
                      }`}
                      onClick={() => {
                        if (isSelectable) {
                          setSelectedImage(image);
                          setCurrentReferenceImageId(image.id);
                          setPreviewUrl(uploadUrl(image.filePath));
                        }
                      }}
                    >
                      <img
                        src={imageAssetUrl(image, 'thumb')}
                        alt={image.originalName || ''}
                        className="h-full w-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                      {isSelected && (
                        <div className="absolute inset-0 flex items-center justify-center bg-blue-500/10">
                          <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow">
                            当前母款
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
            </div>
          </div>
        )}
      </section>

      {/* ============ 无项目时：引导创建 + 最近项目 ============ */}
      {!activeStyleProject && (
        <>
          <section className="glass-panel overflow-hidden p-8 text-center">
            <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-50 ring-1 ring-blue-100 mb-6">
              <FolderOpen size={36} className="text-blue-400" />
            </div>
            <h2 className="text-xl font-semibold text-slate-950">先建一款并上传母款</h2>
            <p className="mt-2 text-slate-500">
              每个项目管理一款衣服的母款图、生成图、提取单款和打样资料。
            </p>
            <div className="mt-6 flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  const pad = (n: number) => String(n).padStart(2, '0');
                  setNewProjectName(`${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}_${pad(now.getHours())}${pad(now.getMinutes())}`);
                  setShowCreateProject(true);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:bg-blue-700"
              >
                <Plus size={18} />
                新建一款并上传母款
              </button>
              <button
                type="button"
                onClick={() => navigate('/selection-board')}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-5 py-3 text-sm font-semibold text-blue-600 transition-all hover:bg-blue-50"
              >
                <ClipboardList size={18} />
                去选款打样
              </button>
            </div>
          </section>

          {projectList.length > 0 && (
            <section>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-base font-semibold text-slate-950">继续做一款衣服</h3>
                <button
                  type="button"
                  onClick={() => navigate('/gallery')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 transition-colors"
                >
                  查看我的款
                  <ChevronDown size={14} className="-rotate-90" />
                </button>
              </div>
              <RecentProjects
                projects={projectList}
                thumbnails={projectThumbnails}
                onSelect={async (id) => {
                  await setActiveStyle(id);
                }}
              />
            </section>
          )}
        </>
      )}

      {/* ============ 有项目 + 图片加载中：显示加载态 ============ */}
      {activeStyleProject && !projectImagesLoaded && (
        <section className="glass-panel overflow-hidden p-8 lg:p-12 flex flex-col items-center justify-center gap-3">
          <Loader2 size={32} className="animate-spin text-blue-400" />
          <p className="text-sm text-slate-500">正在加载这款衣服的图片...</p>
        </section>
      )}

      {/* ============ 有项目但无图片：上传/选择区域 ============ */}
      {activeStyleProject && projectImagesLoaded && !selectedImage && (
        <section className="glass-panel overflow-hidden p-8 lg:p-12">
          <div
            className="relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-blue-200 bg-gradient-to-b from-blue-50/60 to-white p-12 text-center transition-all hover:border-blue-400 hover:from-blue-50 hover:shadow-lg hover:shadow-blue-500/10"
            onDragOver={(e) => e.preventDefault()}
            onDrop={handleDrop}
          >
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-2xl bg-blue-600/10 ring-1 ring-blue-600/20">
              {uploading ? (
                <Loader2 size={36} className="animate-spin text-blue-600" />
              ) : (
                <Upload size={36} className="text-blue-600" />
              )}
            </div>

            <h2 className="text-2xl font-semibold text-slate-950">上传母款图</h2>
            <p className="mt-2 text-slate-500">
              为「{activeStyleProject.name}」放入母款图，后面所有改款都从它开始
            </p>

            {uploadError && (
              <div className="mt-3 rounded-xl bg-rose-50 px-4 py-2 text-sm text-rose-600">
                {uploadError}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <input
                ref={fileRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelect(file);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-8 py-4 text-base font-semibold text-white shadow-lg shadow-blue-500/25 transition-all hover:bg-blue-700 hover:shadow-xl hover:shadow-blue-500/30 disabled:opacity-60"
              >
                <Upload size={18} />
                上传母款图
              </button>
              <button
                type="button"
                onClick={openGallery}
                className="inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-white px-5 py-2.5 text-sm font-medium text-blue-600 transition-all hover:border-blue-300 hover:bg-blue-50 hover:shadow-md"
              >
                <Images size={18} />
                从我的款选择
              </button>
            </div>

            <p className="mt-4 text-xs text-slate-400">
              支持 JPG、PNG、WebP 格式，建议上传清晰正面的产品图或模特图
            </p>
          </div>
        </section>
      )}

      {/* ============ 有项目 + 有图片：参考图 + 改款方式 ============ */}
      {activeStyleProject && projectImagesLoaded && selectedImage && (
        <section className="glass-panel overflow-hidden p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold text-slate-950">
              {activeStyleProject.name} · 母款参考图
            </h2>
          </div>

          <div className="flex flex-col lg:flex-row gap-6 items-stretch">
            <div className="relative shrink-0 overflow-hidden rounded-xl border border-slate-100 bg-gray-50 shadow-sm w-full sm:w-[210px] lg:w-[210px]">
              <div className="aspect-[3/4]">
                <img
                  src={previewUrl!}
                  alt="参考图片"
                  className="h-full w-full object-cover"
                  decoding="async"
                />
              </div>
              <button
                type="button"
                onClick={clearSelectedImage}
                className="absolute top-2 right-2 p-1.5 bg-white/90 rounded-full shadow hover:bg-white transition-colors"
                title="更换图片"
              >
                <X size={14} />
              </button>
              <div className="mt-2 px-2 pb-2">
                <div className="text-xs text-slate-500">母款图已就绪</div>
                <div className="text-[11px] text-slate-400 truncate">
                  {selectedImage.originalName || selectedImage.filePath}
                </div>
              </div>
            </div>

            <div className="min-w-0 flex-1 flex flex-col">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-950">你想对这张母款做什么？</h3>
                  <p className="mt-1 text-xs text-slate-500">先选大方向，进页面后再选具体工具。</p>
                </div>
              </div>
              <div className="card-stagger grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5 items-stretch content-stretch">
                {GENERATION_FEATURE_GROUPS.map((group) => {
                  const feature = FEATURE_CONFIGS.find((item) => item.key === group.primaryFeature);
                  if (!feature || feature.workbenchOnly) return null;
                  const Icon = iconMap[feature.icon] || Shirt;
                  const groupEnabled = group.features.some((key) => featurePricingMap[key]?.isEnabled !== false);

                  return (
                    <div key={group.key} className="animate-card-enter h-full min-w-0">
                      <button
                        type="button"
                        onClick={() => handleEnterFeature(group.primaryFeature)}
                        disabled={!groupEnabled}
                        className={`group card relative flex h-full min-h-[178px] w-full min-w-0 flex-col overflow-hidden text-left transition-all ${
                          groupEnabled
                            ? 'hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-500/10'
                            : 'cursor-not-allowed opacity-55'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600 ring-1 ring-blue-100 transition-colors group-hover:bg-blue-600 group-hover:text-white">
                            <Icon size={20} />
                          </div>
                          <span className="shrink-0 rounded-lg bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-500 ring-1 ring-slate-200">
                            {group.shortLabel}
                          </span>
                        </div>
                        <div className="mt-3 min-h-0 flex-1">
                          <h3 className="line-clamp-2 text-base font-semibold leading-tight text-slate-950">{group.label}</h3>
                          <p className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-slate-500">{group.description}</p>
                        </div>
                        <div className="mt-auto flex items-center border-t border-slate-100 pt-2.5 text-xs font-semibold text-blue-600">
                          <span>{groupEnabled ? '进入选择' : '已关闭'}</span>
                          <ArrowRight
                            size={14}
                            className="ml-auto transition-transform group-hover:translate-x-1"
                          />
                        </div>
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ============ 最近出图记录 ============ */}
      {tasks.length > 0 && (
        <RecentTasks
          tasks={tasks}
          onTaskClick={(taskId) => navigate(`/tasks/${taskId}`)}
        />
      )}

      {/* ============ 弹窗区 ============ */}
      <CreateProjectDialog
        open={showCreateProject}
        value={newProjectName}
        submitting={creatingProject}
        onChange={setNewProjectName}
        onClose={() => setShowCreateProject(false)}
        onSubmit={handleCreateProject}
      />

      <ProjectPickerDialog
        open={showProjectPicker}
        projects={projectList}
        loading={loadingProjects}
        activeProjectId={activeStyleId}
        onSelect={handleSelectProject}
        onClose={() => setShowProjectPicker(false)}
      />

      <GalleryPickerDialog
        open={showGallery}
        filter={galleryFilter}
        images={galleryImages}
        loading={loadingGallery}
        total={galleryTotal}
        page={galleryPage}
        pageSize={GALLERY_PAGE_SIZE}
        onFilterChange={(f) => {
          setGalleryFilter(f);
          loadGalleryImages(f, 1);
        }}
        onPageChange={(p) => loadGalleryImages(galleryFilter, p)}
        onSelect={selectFromGallery}
        onClose={() => setShowGallery(false)}
      />
    </div>
  );
}
