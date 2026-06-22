import type { AnalysisResult } from '@fashionai/shared';

interface AnalysisSummaryProps {
  analysis: AnalysisResult | null;
  isRecolor: boolean;
  targetColors: string[];
  getColorHex: (color: string) => string;
  embedded?: boolean;
}

export default function AnalysisSummary({
  analysis,
  isRecolor,
  targetColors,
  getColorHex,
  embedded = false,
}: AnalysisSummaryProps) {
  if (!analysis) return null;
  const recommendedColors = Array.isArray(analysis.recommendedColors)
    ? analysis.recommendedColors.filter(Boolean)
    : [];
  const displayColors = recommendedColors.length > 0 ? recommendedColors : targetColors;

  return (
    <div className={embedded ? 'rounded-lg border border-white/70 bg-white/70 px-3 py-3 text-gray-700' : 'card p-5'}>
      {!embedded && (
        <h3 className="font-semibold text-gray-900 mb-2">{isRecolor ? '原款识别' : '参考图分析结果'}</h3>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
        <span><span className="text-gray-500">品类：</span>{analysis.category}</span>
        <span><span className="text-gray-500">廓形：</span>{analysis.silhouette}</span>
        <span><span className="text-gray-500">{isRecolor ? '原颜色：' : '颜色：'}</span>{analysis.color}</span>
        <span><span className="text-gray-500">材质：</span>{analysis.material}</span>
        {!isRecolor && <span><span className="text-gray-500">风格：</span>{analysis.style}</span>}
      </div>
      {displayColors.length > 0 && (
        <div className="mt-2 text-sm">
          <div className="mb-1 text-gray-500">{recommendedColors.length > 0 ? '推荐颜色：' : '已应用配色：'}</div>
          <div className="flex flex-wrap gap-2" title={displayColors.join('、')}>
            {displayColors.map((color) => (
              <span key={color} className="inline-flex items-center gap-1.5 rounded-md bg-white/80 px-2 py-1 text-xs text-gray-700 shadow-sm">
                <span
                  className="h-4 w-4 rounded-full border border-white shadow-sm"
                  style={{ backgroundColor: getColorHex(color) }}
                />
                <span>{color}</span>
              </span>
            ))}
          </div>
        </div>
      )}
      {analysis.elements?.length > 0 && (
        <div className="flex items-center gap-2 mt-2 text-sm">
          <span className="text-gray-500">元素：</span>
          <div className="flex flex-wrap gap-1">
            {analysis.elements.map((element, index) => (
              <span key={index} className="badge badge-info">{element}</span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
