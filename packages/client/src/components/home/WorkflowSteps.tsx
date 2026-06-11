import { CheckCircle, FolderOpen, Upload, WandSparkles, type LucideIcon } from 'lucide-react';

export interface WorkflowStep {
  title: string;
  description: string;
  icon: LucideIcon;
}

interface WorkflowStepsProps {
  steps: WorkflowStep[];
  currentStep: number; // 1-based
}

/**
 * 首页顶部三步引导卡（选择款式项目 → 准备参考图 → 选择改款方式）。
 * 当前步骤高亮，已完成步骤显示绿色对勾。
 */
export default function WorkflowSteps({ steps, currentStep }: WorkflowStepsProps) {
  return (
    <div className="mt-6 grid gap-3 lg:grid-cols-3">
      {steps.map((step, index) => {
        const number = index + 1;
        const Icon = step.icon;
        const done = currentStep > number;
        const active = currentStep === number;
        return (
          <div
            key={step.title}
            className={`rounded-2xl border px-4 py-3 transition-colors ${
              done
                ? 'border-emerald-200 bg-emerald-50/70'
                : active
                  ? 'border-blue-200 bg-blue-50/80'
                  : 'border-slate-200/70 bg-white/55'
            }`}
          >
            <div className="flex items-center gap-3">
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                  done
                    ? 'bg-emerald-600 text-white'
                    : active
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 text-slate-400'
                }`}
              >
                {done ? <CheckCircle size={19} /> : <Icon size={19} />}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-slate-400">STEP {number}</span>
                  {active && (
                    <span className="rounded-full bg-blue-100 px-2 py-0.5 text-[10px] font-medium text-blue-700">
                      当前步骤
                    </span>
                  )}
                </div>
                <div className="truncate text-sm font-semibold text-slate-950">{step.title}</div>
                <div className="truncate text-xs text-slate-500">{step.description}</div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
