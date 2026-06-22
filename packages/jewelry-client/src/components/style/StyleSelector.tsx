import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useActiveStyle } from '../../contexts/ActiveStyleContext';
import { listStyleProjects } from '../../api/client';
import type { StyleProject } from '@fashionai/shared';
import {
  Check,
  FolderOpen,
  Loader2,
  Plus,
  Shirt,
  X,
} from 'lucide-react';
import Pagination from '../common/Pagination';
import { imageAssetUrl } from '../../utils/imageUrl';

const SELECTOR_PAGE_SIZE = 20;

interface StyleSelectorProps {
  /** 是否以弹窗模式显示 */
  open: boolean;
  /** 关闭弹窗 */
  onClose: () => void;
}

export default function StyleSelector({ open, onClose }: StyleSelectorProps) {
  const { activeStyleId, setActiveStyle, clearActiveStyle } = useActiveStyle();
  const [projects, setProjects] = useState<StyleProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [switchingId, setSwitchingId] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [total, setTotal] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (open) {
      setCurrentPage(1);
      loadProjects(1);
    }
  }, [open]);

  const loadProjects = async (page: number) => {
    setLoading(true);
    try {
      const res: any = await listStyleProjects({ page, pageSize: SELECTOR_PAGE_SIZE });
      const data = res.data || res;
      setProjects(data.items || []);
      setTotal(data.total || 0);
    } finally {
      setLoading(false);
    }
  };

  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    loadProjects(page);
  };

  const handleSelect = async (projectId: string) => {
    setSwitchingId(projectId);
    await setActiveStyle(projectId);
    setSwitchingId(null);
    onClose();
  };

  const handleNewStyle = () => {
    clearActiveStyle();
    onClose();
    navigate('/');
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-overlay-in">
      {/* 背景遮罩 */}
      <button
        type="button"
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
        onClick={onClose}
        aria-label="关闭款式选择"
      />

      {/* 弹窗内容 */}
      <div className="relative z-10 w-full max-w-lg rounded-2xl border border-blue-100 bg-white p-6 shadow-2xl shadow-blue-500/10 animate-modal-in">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-950">选择要操作的款式</h2>
            <p className="mt-1 text-sm text-slate-500">
              选择一个款式进入工作，之后所有操作都会归于该款式
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="关闭"
          >
            <X size={18} />
          </button>
        </div>

        {/* 新建款式入口 */}
        <button
          type="button"
          onClick={handleNewStyle}
          className="mb-4 flex w-full items-center gap-3 rounded-xl border-2 border-dashed border-blue-200 bg-blue-50/50 p-4 text-left transition-colors hover:border-blue-400 hover:bg-blue-50"
        >
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-white">
            <Plus size={20} />
          </div>
          <div>
            <div className="font-medium text-blue-700">新建款式</div>
            <div className="text-sm text-blue-500">上传新的参考图开始一个新款式</div>
          </div>
        </button>

        {/* 款式列表 */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 size={24} className="animate-spin text-blue-400" />
          </div>
        ) : projects.length === 0 ? (
          <div className="py-10 text-center">
            <FolderOpen size={40} className="mx-auto mb-3 text-blue-200" />
            <p className="text-slate-500">暂无款式，请先新建款式</p>
          </div>
        ) : (
          <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
            {projects.map((project) => {
              const isActive = activeStyleId === project.id;
              const isSwitching = switchingId === project.id;
              const coverUrl = imageAssetUrl(project.coverImage, 'thumb');

              return (
                <button
                  key={project.id}
                  type="button"
                  onClick={() => handleSelect(project.id)}
                  disabled={isActive || isSwitching}
                  className={`flex w-full items-center gap-4 rounded-xl border p-3 text-left transition-all ${
                    isActive
                      ? 'border-blue-400 bg-blue-50 ring-2 ring-blue-200'
                      : 'border-slate-100 bg-white hover:border-blue-200 hover:shadow-md'
                  } ${isSwitching ? 'opacity-70' : ''}`}
                >
                  {/* 封面缩略图 */}
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-slate-100">
                    {coverUrl ? (
                      <img
                        src={coverUrl}
                        alt={project.name}
                        className="h-full w-full object-cover"
                        loading="lazy"
                        decoding="async"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-blue-200">
                        <Shirt size={24} />
                      </div>
                    )}
                  </div>

                  {/* 款式信息 */}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-semibold text-slate-900">
                      {project.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {(project._count?.images ?? 0)} 图片 ·{' '}
                      {(project._count?.tasks ?? 0)} 任务
                      {project.category ? ` · ${project.category}` : ''}
                    </div>
                  </div>

                  {/* 状态标识 */}
                  <div className="shrink-0">
                    {isSwitching ? (
                      <Loader2 size={18} className="animate-spin text-blue-500" />
                    ) : isActive ? (
                      <Check size={18} className="text-blue-600" />
                    ) : (
                      <span className="rounded-lg bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-400 ring-1 ring-slate-200">
                        选择
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
        {total > SELECTOR_PAGE_SIZE && (
          <div className="mt-3">
            <Pagination
              page={currentPage}
              totalPages={Math.max(1, Math.ceil(total / SELECTOR_PAGE_SIZE))}
              total={total}
              pageSize={SELECTOR_PAGE_SIZE}
              onPageChange={handlePageChange}
              totalLabel="个项目"
            />
          </div>
        )}
      </div>
    </div>
  );
}
