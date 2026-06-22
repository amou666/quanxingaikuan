import type { AnalysisResult } from '@fashionai/shared';

type BossDecisionInput = {
  feature: string;
  categoryLabel: string;
  material?: string;
  requirements?: string;
  analysis: AnalysisResult | null;
  isRecolor: boolean;
  isFusion: boolean;
  isSeries: boolean;
  isAutoReshape: boolean;
  selectedElementLabels: string[];
  targetColorSummary?: string;
};

const hasAny = (text: string, keywords: string[]) => keywords.some((keyword) => text.includes(keyword));
const clampScore = (score: number) => Math.max(55, Math.min(96, score));

export const buildBossDecisionKit = (input: BossDecisionInput) => {
  const text = [
    input.requirements,
    input.material,
    input.analysis?.style,
    input.analysis?.summary,
    input.selectedElementLabels.join('、'),
  ].filter(Boolean).join(' ');
  const category = input.categoryLabel || input.analysis?.category || '服装';
  const material = input.material || input.analysis?.material || '常规面料';
  const color = input.isRecolor
    ? input.targetColorSummary || '新配色'
    : input.analysis?.color || '原有配色';
  const style = input.analysis?.style || '日常好卖风格';

  let volume = 74;
  if (input.isSeries) volume += 10;
  if (input.isRecolor) volume += 5;
  if (input.feature === 'add_element') volume += 6;
  if (hasAny(text, ['性价比', '走量', '低成本', '百搭', '通勤'])) volume += 8;
  if (hasAny(text, ['夸张', '复杂', '高定', '重工'])) volume -= 8;

  let live = 70;
  if (hasAny(text, ['直播', '吸睛', '主视觉', '爆款', '大图', '撞色'])) live += 14;
  if (input.isSeries || input.feature === 'add_element') live += 8;
  if (input.isRecolor) live += 5;

  let costRiskScore = 35;
  if (hasAny(text, ['刺绣', '贴布', '五金', '拉链', '拼接', '蕾丝', '镂空', '可拆卸'])) costRiskScore += 22;
  if (hasAny(material, ['皮', '真丝', '羊绒', '蕾丝', '欧根纱', '网纱', '绒'])) costRiskScore += 14;
  if (hasAny(text, ['低成本', '快反', '印花', '小标', '明线'])) costRiskScore -= 12;
  const costRisk = costRiskScore >= 68 ? '偏高' : costRiskScore >= 48 ? '中等' : '较低';
  const sampleDifficulty = costRiskScore >= 68 ? '先小单试样' : costRiskScore >= 48 ? '正常打样' : '打样较稳';

  const differentiation = clampScore(
    68 +
    (input.isSeries ? 8 : 0) +
    (input.feature === 'fusion' ? 10 : 0) +
    (input.feature === 'add_element' ? 9 : 0) +
    (hasAny(text, ['差异', '记忆点', '图案', '刺绣', '贴布', '五金']) ? 9 : 0),
  );

  const title = `${category}${input.isRecolor ? '新色' : input.isSeries ? '系列' : '卖点升级款'}`;
  const sellingPoints = [
    `${category}基础识别清楚，客户一眼能看懂是什么品类`,
    `${color}配合${material}，适合做上新测试和客户选款`,
    input.isSeries ? '同画布多方向，方便老板直接判断走量、利润和形象款' : '卖点集中，适合直播间或档口快速讲清楚',
  ];
  const liveScripts = [
    `这款主打${style}，版型和卖点比较直观，适合直接给客户看图选款。`,
    input.isRecolor ? `这个配色更适合做多色备货，直播间可以让客户按肤色和场景选。` : `这个细节不是乱加，重点是让原款更有记忆点，但不影响日常穿。`,
    costRisk === '偏高' ? '如果要控成本，可以先把复杂工艺改成印花、小标或局部压线。' : '工艺方向相对稳，适合先打一版样衣看上身效果。',
  ];
  const risks = [
    costRisk === '偏高' ? '工艺成本可能偏高，建议先小面积试样' : '成本风险可控，适合正常推进',
    hasAny(text, ['图案', '印花', '贴布']) ? '图案要贴合褶皱和裁片，避免像后贴贴纸' : '细节不要加太散，保持一个主卖点',
    hasAny(material, ['雪纺', '真丝', '网纱', '蕾丝']) ? '轻薄面料注意透明度、拉扯和边缘处理' : '工厂沟通时重点确认尺寸、位置和工艺边缘',
  ];
  return {
    scores: [
      { label: '走量潜力', value: clampScore(volume), tone: 'blue' },
      { label: '直播好讲', value: clampScore(live), tone: 'amber' },
      { label: '差异化', value: differentiation, tone: 'violet' },
    ],
    costRisk,
    sampleDifficulty,
    title,
    sellingPoints,
    liveScripts,
    audience: input.isAutoReshape ? '适合想看版型变化的客户' : input.isSeries ? '适合多渠道上新测试' : '适合档口、直播和电商测款',
    risks,
  };
};
