import type { SelectionBoardItem } from '../api/client';

export type BossVerdictKey = 'need_analyze' | 'recommended' | 'caution' | 'not_recommended' | 'sampling' | 'listing';

export type BossVerdict = {
  key: BossVerdictKey;
  label: string;
  reason: string;
  tone: 'slate' | 'emerald' | 'amber' | 'rose' | 'violet' | 'blue';
};

const RISK_WORDS = ['成本高', '工艺复杂', '风险高', '不建议', '侵权', '难做', '复杂', '高风险'];

const stringify = (value: unknown): string => {
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (Array.isArray(value)) return value.map(stringify).join(' ');
  if (typeof value === 'object') return Object.values(value as Record<string, unknown>).map(stringify).join(' ');
  return String(value);
};

export function hasHighRisk(item: SelectionBoardItem) {
  const text = stringify(item.costRiskResult);
  return RISK_WORDS.some((word) => text.includes(word));
}

export function getBossVerdict(item: SelectionBoardItem): BossVerdict {
  if (item.status === 'sampling') {
    return { key: 'sampling', label: '已打样', reason: '这个款已经进入打样阶段，下一步看工厂资料。', tone: 'violet' };
  }
  if (item.status === 'listing') {
    return { key: 'listing', label: '待上架', reason: '这个款已经准备上架，下一步看卖点和文案。', tone: 'blue' };
  }
  if (!item.scoreResult) {
    return { key: 'need_analyze', label: '先判断', reason: '先点一键判断，看它能不能做、值不值得打样。', tone: 'slate' };
  }

  const score = Number(item.scoreResult?.totalScore || 0);
  const risky = hasHighRisk(item);

  if (score >= 80 && !risky) {
    return { key: 'recommended', label: '建议打样', reason: '分数不错，风险不明显，可以优先拿去打样。', tone: 'emerald' };
  }
  if (score < 65) {
    return { key: 'not_recommended', label: '不建议做', reason: '分数偏低，先别急着花打样钱。', tone: 'rose' };
  }
  return {
    key: 'caution',
    label: '谨慎打样',
    reason: risky ? '有成本或工艺风险，打样前先看清楚风险点。' : '分数中等，可以再看竞品和风险后决定。',
    tone: 'amber',
  };
}

export const VERDICT_CLASS: Record<BossVerdict['tone'], string> = {
  slate: 'bg-slate-100 text-slate-600',
  emerald: 'bg-emerald-100 text-emerald-700',
  amber: 'bg-amber-100 text-amber-700',
  rose: 'bg-rose-100 text-rose-700',
  violet: 'bg-violet-100 text-violet-700',
  blue: 'bg-blue-100 text-blue-700',
};
