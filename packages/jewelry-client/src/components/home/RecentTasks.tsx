import { Clock, CheckCircle, Loader2, XCircle, Upload, type LucideIcon } from 'lucide-react';
import type { GenerationTask } from '@fashionai/shared';
import { FEATURE_COPY } from '@fashionai/shared/src/constants';
import {
  RECOLOR_RETAIN_TEXT,
  formatTargetColors,
  getRecolorTargetColors,
  getTaskGenerationOptions,
  getTaskOriginalColor,
} from '../../utils/generationRecord';
import { imageAssetUrl } from '../../utils/imageUrl';

interface StatusConfig {
  icon: LucideIcon;
  color: string;
  label: string;
  bg: string;
}

const STATUS_CONFIG: Record<string, StatusConfig> = {
  queued: { icon: Clock, color: 'text-amber-600', label: '排队中', bg: 'bg-amber-50' },
  processing: { icon: Loader2, color: 'text-blue-600', label: '生成中', bg: 'bg-blue-50' },
  succeeded: { icon: CheckCircle, color: 'text-emerald-600', label: '已完成', bg: 'bg-emerald-50' },
  failed: { icon: XCircle, color: 'text-rose-600', label: '失败', bg: 'bg-rose-50' },
  refunded: { icon: CheckCircle, color: 'text-slate-500', label: '已退回', bg: 'bg-slate-50' },
  cancelled: { icon: XCircle, color: 'text-slate-500', label: '已取消', bg: 'bg-slate-50' },
};

interface RecentTasksProps {
  tasks: GenerationTask[];
  onTaskClick: (taskId: string) => void;
}

export default function RecentTasks({ tasks, onTaskClick }: RecentTasksProps) {
  if (tasks.length === 0) return null;
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-xl font-semibold text-slate-950">最近做过的款</h2>
        <p className="mt-1 text-sm text-slate-500">打开旧结果，继续挑款、提取或加入选款打样。</p>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {tasks.slice(0, 4).map((task) => (
          <TaskCard key={task.id} task={task} onClick={() => onTaskClick(task.id)} />
        ))}
      </div>
    </section>
  );
}

interface TaskCardProps {
  task: GenerationTask;
  onClick: () => void;
}

export function TaskCard({ task, onClick }: TaskCardProps) {
  const feature = FEATURE_COPY[task.feature] || { label: task.feature };
  const status = STATUS_CONFIG[task.status] || STATUS_CONFIG.queued;
  const StatusIcon = status.icon;
  const isAnimating = task.status === 'processing';
  const options = getTaskGenerationOptions(task);
  const targetColors = getRecolorTargetColors(options);
  const targetColorText = formatTargetColors(targetColors, task.requirements);
  const recolorVersionCount = targetColors.length || (targetColorText ? 4 : 0);
  const originalColor = getTaskOriginalColor(task);
  const isRecolor = task.feature === 'recolor';

  return (
    <button
      type="button"
      onClick={onClick}
      className="card overflow-hidden !p-0 text-left transition-all hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-xl hover:shadow-blue-500/10"
    >
      <div className="aspect-[3/4] bg-gradient-to-br from-blue-50 to-white">
        {task.resultImage ? (
          <img
            src={imageAssetUrl(task.resultImage, 'thumb')}
            alt="生成结果"
            className="h-full w-full scale-[1.04] object-cover"
            loading="lazy"
            decoding="async"
          />
        ) : task.referenceImage ? (
          <img
            src={imageAssetUrl(task.referenceImage, 'thumb')}
            alt="参考图"
            className="h-full w-full scale-[1.04] object-cover opacity-60"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-blue-200">
            <Upload size={34} />
          </div>
        )}
      </div>

      <div className="space-y-3 p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold text-slate-950">{feature.label}</div>
            <div className="truncate text-xs text-slate-500">{task.category}</div>
          </div>
          <span
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-medium ${status.bg} ${status.color}`}
          >
            <StatusIcon size={13} className={isAnimating ? 'animate-spin' : ''} />
            {status.label}
          </span>
        </div>

        {isRecolor && (
          <div className="space-y-1 rounded-lg bg-slate-50 px-2.5 py-2 text-xs text-slate-500">
            {originalColor && <div className="truncate">原颜色：{originalColor}</div>}
            {targetColorText && <div className="line-clamp-2">目标颜色：{targetColorText}</div>}
            {recolorVersionCount > 0 && <div>同画布：{recolorVersionCount} 个颜色版本</div>}
            <div>保留：{RECOLOR_RETAIN_TEXT}</div>
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>{task.pointsCost} 积分</span>
          <span className="font-medium text-blue-600">{task.status === 'succeeded' ? '继续处理' : new Date(task.createdAt).toLocaleDateString()}</span>
        </div>

        {task.errorMessage && (
          <div className="truncate text-xs text-rose-500">{task.errorMessage}</div>
        )}
      </div>
    </button>
  );
}
