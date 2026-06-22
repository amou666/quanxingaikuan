import type { ReactNode } from 'react';

export const GRADE_CLASS: Record<string, string> = {
  S: 'bg-emerald-100 text-emerald-700',
  A: 'bg-blue-100 text-blue-700',
  B: 'bg-amber-100 text-amber-700',
  C: 'bg-rose-100 text-rose-700',
};

const WINNER_LABEL: Record<string, string> = {
  ours: '我方更适合',
  competitor: '竞品更强',
  tie: '各有优势',
};

const SCORE_LABELS: Record<string, string> = {
  visualHook: '视觉吸引',
  commercialFit: '商业匹配',
  differentiation: '差异化',
  productionSafety: '生产安全',
  listingPotential: '上架转化',
};

function asList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => {
      if (typeof item === 'string') return item;
      if (item == null) return '';
      if (typeof item === 'object') return Object.values(item as Record<string, unknown>).filter(Boolean).join(' / ');
      return String(item);
    })
    .filter(Boolean);
}

function firstText(...values: unknown[]) {
  for (const value of values) {
    if (typeof value === 'string' && value.trim()) return value.trim();
    const first = asList(value)[0];
    if (first) return first;
  }
  return '';
}

function flattenText(value: unknown): string {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(flattenText).join(' ');
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).map(flattenText).join(' ');
  return String(value);
}

export function DetailBlock({ title, children, className = '' }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-slate-200 bg-white p-4 ${className}`}>
      <h3 className="mb-3 text-base font-semibold text-slate-950">{title}</h3>
      {children}
    </section>
  );
}

export function ResultList({ title, value }: { title: string; value: unknown }) {
  const list = asList(value);
  if (list.length === 0) return null;
  return (
    <div>
      <div className="mb-2 text-sm font-semibold text-slate-900">{title}</div>
      <ul className="space-y-2 text-sm text-slate-600">
        {list.map((text, index) => (
          <li key={`${title}-${index}`} className="rounded-lg bg-slate-50 px-3 py-2 leading-relaxed">
            {text}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ScoreResult({ result, emptyText = '还没有判断，点一键判断。' }: { result: any; emptyText?: string }) {
  if (!result) return <div className="text-sm text-slate-500">{emptyText}</div>;
  const scoreSummary = firstText(result.oneSentenceVerdict, result.reasons, result.advice);
  const grade = result.grade;
  return (
    <div className="space-y-3 text-sm">
      <div className="rounded-xl bg-blue-50 p-3">
        <div className="mb-2 text-xs font-medium text-blue-600">好卖判断</div>
        <div className="flex flex-wrap items-center gap-2">
        {grade && (
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${GRADE_CLASS[grade] || 'bg-slate-100 text-slate-600'}`}>
            {grade} 级
          </span>
        )}
        <span className="rounded-full bg-blue-50 px-3 py-1 font-semibold text-blue-700">
          {result.totalScore ?? '-'} 分
        </span>
        {result.bossDecision && (
          <span className="rounded-full bg-slate-100 px-3 py-1 font-medium text-slate-600">{result.bossDecision}</span>
        )}
        </div>
        {scoreSummary && <p className="mt-2 leading-relaxed text-slate-700">{scoreSummary}</p>}
      </div>
      <ResultList title="评分理由" value={result.reasons} />
      <ResultList title="改进建议" value={result.advice || result.improvements} />
    </div>
  );
}

export function CostRiskResult({ result, emptyText = '还没有成本风险，点一键判断。' }: { result: any; emptyText?: string }) {
  if (!result) return <div className="text-sm text-slate-500">{emptyText}</div>;
  const text = flattenText(result);
  const cost = /成本高|高成本|贵/.test(text) ? '成本高' : /成本低|便宜|简单/.test(text) ? '成本低' : '成本中';
  const craft = /工艺复杂|难做|复杂|高风险/.test(text) ? '工艺复杂' : /工艺简单|简单/.test(text) ? '工艺简单' : '工艺一般';
  return (
    <div className="space-y-4 text-sm">
      <div className="flex flex-wrap gap-2">
        <span className={`rounded-full px-3 py-1 font-semibold ${cost === '成本高' ? 'bg-rose-100 text-rose-700' : cost === '成本低' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
          {cost}
        </span>
        <span className={`rounded-full px-3 py-1 font-semibold ${craft === '工艺复杂' ? 'bg-rose-100 text-rose-700' : craft === '工艺简单' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
          {craft}
        </span>
      </div>
      {result.riskSummary && <p className="leading-relaxed text-slate-700">{result.riskSummary}</p>}
      <ResultList title="风险点" value={result.risks || result.riskyDetails} />
      <ResultList title="降风险方案" value={result.riskReductionPlan || result.suggestions} />
      <ResultList title="工厂沟通重点" value={result.factoryNotes || result.sampleNotes} />
    </div>
  );
}

export function ListingResult({ result, emptyText = '还没有上架文案，点一键判断。' }: { result: any; emptyText?: string }) {
  if (!result) return <div className="text-sm text-slate-500">{emptyText}</div>;
  const sellingPoints = Array.isArray(result.sellingPoints) ? result.sellingPoints.slice(0, 3) : result.sellingPoints;
  return (
    <div className="space-y-4 text-sm">
      {result.title && (
        <div>
          <div className="mb-1 font-semibold text-slate-900">标题</div>
          <div className="rounded-lg bg-slate-50 px-3 py-2 text-slate-700">{result.title}</div>
        </div>
      )}
      <ResultList title="3个主卖点" value={sellingPoints} />
      <ResultList title="直播话术" value={result.liveScript || result.liveTalkingPoints} />
      <ResultList title="详情页文案" value={result.detailCopy || result.description || result.detailPage} />
      <ResultList title="搜索关键词" value={result.searchKeywords} />
    </div>
  );
}

function ScoreComparison({ scores }: { scores: any }) {
  const ours = scores?.ours || {};
  const competitor = scores?.competitor || {};
  const keys = Array.from(new Set([...Object.keys(ours), ...Object.keys(competitor)]));
  if (keys.length === 0) return null;
  const formatScore = (value: unknown) => (value === undefined || value === null || value === '' ? '-' : String(value));
  return (
    <div className="space-y-2">
      <div className="text-sm font-semibold text-slate-900">维度评分</div>
      <div className="grid gap-2 sm:grid-cols-2">
        {keys.map((key) => (
          <div key={key} className="rounded-xl border border-blue-100 bg-white p-3">
            <div className="mb-2 truncate text-sm font-semibold text-slate-900">{SCORE_LABELS[key] || key}</div>
            <div className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-blue-50 px-3 py-2 text-center">
                <div className="text-xs text-blue-500">我方</div>
                <div className="mt-0.5 text-lg font-bold leading-none text-blue-700">{formatScore(ours[key])}</div>
              </div>
              <div className="rounded-lg bg-amber-50 px-3 py-2 text-center">
                <div className="text-xs text-amber-500">竞品</div>
                <div className="mt-0.5 text-lg font-bold leading-none text-amber-700">{formatScore(competitor[key])}</div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function CompetitorResult({ result, emptyText = '上传竞品图片后，可以生成详细对比分析。' }: { result: any; emptyText?: string }) {
  if (!result) return <div className="text-sm text-slate-500">{emptyText}</div>;
  const details = Array.isArray(result?.detailedComparison) ? result.detailedComparison : [];
  return (
    <div className="space-y-4 text-sm">
      {(result?.winner || result?.winnerReason || result?.bossDecision) && (
        <div className="rounded-xl bg-blue-50 p-3 text-blue-900">
          <div className="mb-1 font-semibold text-blue-950">
            {WINNER_LABEL[result?.winner] || '竞品分析'}
            {result?.bossDecision ? ` · ${result.bossDecision}` : ''}
          </div>
          {result?.winnerReason && <div className="leading-relaxed">{result.winnerReason}</div>}
        </div>
      )}

      <ScoreComparison scores={result?.comparisonScores} />

      {details.length > 0 && (
        <div>
          <div className="mb-2 text-sm font-semibold text-slate-900">逐项对比详情</div>
          <div className="space-y-2">
            {details.map((detail: any, index: number) => (
              <div key={`${detail?.dimension || 'detail'}-${index}`} className="rounded-xl border border-slate-200 bg-white p-3">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-950">{detail?.dimension || `维度 ${index + 1}`}</span>
                  {detail?.better && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                      更好：{WINNER_LABEL[detail.better] || detail.better}
                    </span>
                  )}
                </div>
                {detail?.ours && <div className="mb-1 leading-relaxed"><span className="font-medium text-blue-700">我方：</span>{detail.ours}</div>}
                {detail?.competitor && <div className="mb-1 leading-relaxed"><span className="font-medium text-amber-700">竞品：</span>{detail.competitor}</div>}
                {detail?.reason && <div className="mb-1 leading-relaxed"><span className="font-medium text-slate-700">判断：</span>{detail.reason}</div>}
                {detail?.improvement && <div className="leading-relaxed"><span className="font-medium text-emerald-700">改法：</span>{detail.improvement}</div>}
              </div>
            ))}
          </div>
        </div>
      )}

      <ResultList title="我方优势" value={result?.ourAdvantages} />
      <ResultList title="竞品优势" value={result?.competitorAdvantages} />
      <ResultList title="竞品可能好卖的原因" value={result?.whyCompetitorMaySell} />
      <ResultList title="可以借鉴但不侵权的点" value={result?.copyableIdeas} />
      <ResultList title="不能照抄或高风险点" value={result?.avoidCopying} />
      <ResultList title="改款建议" value={result?.redesignIdeas} />
      {result?.pricingPosition && (
        <div>
          <div className="mb-2 text-sm font-semibold text-slate-900">价格和渠道定位</div>
          <div className="rounded-lg bg-slate-50 px-3 py-2 leading-relaxed text-slate-700">{result.pricingPosition}</div>
        </div>
      )}
      <ResultList title="下一步动作" value={result?.nextActions} />
    </div>
  );
}
