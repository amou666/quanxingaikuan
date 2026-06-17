import {
  CheckCircle2,
  ClipboardList,
  FileText,
  ImagePlus,
  PackageCheck,
  Scissors,
  Sparkles,
} from 'lucide-react';

export type StyleFlowStep = 'reference' | 'generate' | 'extract' | 'selection' | 'sample' | 'listing';

type StepConfig = {
  key: StyleFlowStep;
  label: string;
  description: string;
  icon: typeof ImagePlus;
};

const STEPS: StepConfig[] = [
  { key: 'reference', label: '放母款图', description: '上传或选择参考图', icon: ImagePlus },
  { key: 'generate', label: '出4个方案', description: '生成一组可选款', icon: Sparkles },
  { key: 'extract', label: '挑1个单款', description: '裁成可落地单款', icon: Scissors },
  { key: 'selection', label: '进打样', description: '加入选款打样', icon: ClipboardList },
  { key: 'sample', label: '生成资料', description: '三视图、工艺单', icon: FileText },
  { key: 'listing', label: '导出给工厂', description: '打样包交付', icon: PackageCheck },
];

type StyleFlowProgressProps = {
  current: StyleFlowStep;
  compact?: boolean;
  className?: string;
};

export default function StyleFlowProgress({ current, compact = false, className = '' }: StyleFlowProgressProps) {
  const currentIndex = Math.max(0, STEPS.findIndex((step) => step.key === current));

  return (
    <div className={`rounded-2xl border border-white/70 bg-white/70 p-2 shadow-sm backdrop-blur ${className}`}>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {STEPS.map((step, index) => {
          const Icon = step.icon;
          const isDone = index < currentIndex;
          const isCurrent = index === currentIndex;
          return (
            <div
              key={step.key}
              className={`flex min-w-[128px] flex-1 items-center gap-2 rounded-xl border px-3 py-2 transition-colors ${
                isCurrent
                  ? 'border-blue-200 bg-blue-50 text-blue-700'
                  : isDone
                    ? 'border-emerald-100 bg-emerald-50/70 text-emerald-700'
                    : 'border-slate-100 bg-white/70 text-slate-500'
              }`}
            >
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                  isCurrent
                    ? 'bg-blue-600 text-white'
                    : isDone
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-100 text-slate-500'
                }`}
              >
                {isDone ? <CheckCircle2 size={17} /> : <Icon size={17} />}
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold">{step.label}</div>
                {!compact && <div className="truncate text-xs opacity-75">{step.description}</div>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
