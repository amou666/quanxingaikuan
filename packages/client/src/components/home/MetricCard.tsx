interface MetricCardProps {
  label: string;
  value: string;
}

/**
 * 首页右上的指标卡：积分 / 任务数 / 完成数。
 * 已抽为独立组件，便于以后挪到其他页面复用。
 */
export default function MetricCard({ label, value }: MetricCardProps) {
  return (
    <div className="rounded-xl border border-white/70 bg-white/60 px-5 py-3 shadow-sm shadow-blue-500/5 backdrop-blur">
      <div className="text-sm text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-semibold text-slate-950">{value}</div>
    </div>
  );
}
