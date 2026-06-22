import { Loader2, X } from 'lucide-react';

interface CreateProjectDialogProps {
  open: boolean;
  value: string;
  submitting: boolean;
  onChange: (value: string) => void;
  onClose: () => void;
  onSubmit: () => void;
}

/**
 * "新建项目"弹窗：填名称 → 调父组件 onSubmit 创建。
 * 父组件维护 submitting 状态（避免父组件在弹窗关闭时还持有 loading）。
 */
export default function CreateProjectDialog({
  open,
  value,
  submitting,
  onChange,
  onClose,
  onSubmit,
}: CreateProjectDialogProps) {
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center animate-overlay-in">
      <div
        className="absolute inset-0 bg-slate-950/40 backdrop-blur-sm"
        onClick={onClose}
      />
      <div className="relative mx-4 w-full max-w-md overflow-hidden rounded-2xl border border-blue-100 bg-white shadow-2xl shadow-blue-500/10 animate-modal-in">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <h2 className="text-lg font-semibold text-slate-950">新建项目</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 items-center justify-center rounded-xl text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={18} />
          </button>
        </div>
        <div className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1.5">项目名称</label>
            <input
              className="input w-full"
              placeholder="例如：20260604_1915"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSubmit();
              }}
              autoFocus
            />
          </div>
          <div className="flex items-center justify-end gap-3">
            <button type="button" onClick={onClose} className="btn btn-secondary">
              取消
            </button>
            <button
              type="button"
              onClick={onSubmit}
              disabled={submitting || !value.trim()}
              className="btn btn-primary inline-flex items-center gap-2"
            >
              {submitting ? <Loader2 size={16} className="animate-spin" /> : null}
              创建项目
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
