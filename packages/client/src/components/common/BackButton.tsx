import type { ReactNode } from 'react';
import { ArrowLeft } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface BackButtonProps {
  /** 自定义返回路径，默认 navigate(-1) */
  to?: string;
  /** 按钮旁的描述文字 */
  hint?: string;
  /** 页面标题，显示在返回按钮右侧 */
  title?: string;
  /** 标题下方的副标题 */
  subtitle?: string;
  /** 右侧状态区，例如积分、状态标签 */
  rightSlot?: ReactNode;
}

export default function BackButton({ to, hint, title, subtitle, rightSlot }: BackButtonProps) {
  const navigate = useNavigate();

  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3 sm:gap-4">
        <button
          type="button"
          onClick={() => (to ? navigate(to) : navigate(-1))}
          className="group inline-flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-slate-500 transition-all hover:bg-white/70 hover:text-blue-600 hover:shadow-sm"
          style={{
            background: 'rgba(255,255,255,0.5)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5" />
          返回
        </button>
        {title && (
          <div className="min-w-0">
            <h1 className="truncate text-xl font-bold text-gray-900 lg:text-2xl">{title}</h1>
            {subtitle && (
              <p className="mt-0.5 truncate text-sm text-gray-500">{subtitle}</p>
            )}
          </div>
        )}
        {hint && !title && (
          <span className="hidden text-xs text-slate-400 sm:inline">{hint}</span>
        )}
      </div>
      {rightSlot && (
        <div className="shrink-0">
          {rightSlot}
        </div>
      )}
    </div>
  );
}
