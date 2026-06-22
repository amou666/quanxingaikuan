type FusionRatio = { a: number; b: number };

type FusionControlsProps = {
  blendA: number;
  ratios: FusionRatio[];
  requirements: string;
  onBlendAChange: (value: number) => void;
  onRequirementsChange: (value: string) => void;
};

export default function FusionControls({
  blendA,
  ratios,
  requirements,
  onBlendAChange,
  onRequirementsChange,
}: FusionControlsProps) {
  return (
    <div className="card space-y-4 p-5">
      <div>
        <h3 className="font-semibold text-gray-900">融合比例</h3>
        <p className="text-xs text-gray-500 mt-1">控制新款更像图 A 还是图 B，一次生成 4 个微调后的融合方案。</p>
      </div>

      <div>
        <div className="flex items-center justify-between text-sm font-medium text-gray-700 mb-2">
          <span>图 A {blendA}%</span>
          <span>图 B {100 - blendA}%</span>
        </div>
        <input
          type="range"
          min={10}
          max={90}
          step={5}
          value={100 - blendA}
          onChange={(event) => onBlendAChange(100 - Number(event.target.value))}
          className="w-full"
        />
        <div className="mt-2 flex items-center justify-between text-xs text-gray-400">
          <span>更像图 A</span>
          <span>均衡融合</span>
          <span>更像图 B</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {ratios.map((ratio, index) => (
          <div key={`${ratio.a}-${ratio.b}-${index}`} className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-center">
            <div className="text-xs font-medium text-gray-500">方案 {index + 1}</div>
            <div className="mt-1 text-sm font-semibold text-gray-800">A {ratio.a}% / B {ratio.b}%</div>
          </div>
        ))}
      </div>

      <div>
        <h3 className="font-semibold text-gray-900 mb-2">融合要求（可选）</h3>
        <textarea
          className="input min-h-[88px] resize-y"
          value={requirements}
          onChange={(event) => onRequirementsChange(event.target.value)}
          placeholder="例如：保留图A版型，多参考图B领口和袖子；或者图A的皮革感融合图B的廓形"
        />
      </div>
    </div>
  );
}
