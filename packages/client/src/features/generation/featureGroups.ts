import type { GenerationFeature } from '@fashionai/shared';

export type FeatureGroupKey = 'ai' | 'modify' | 'new' | 'display' | 'advanced';

export type FeatureGroup = {
  key: FeatureGroupKey;
  label: string;
  shortLabel: string;
  description: string;
  primaryFeature: GenerationFeature;
  features: GenerationFeature[];
};

export const GENERATION_FEATURE_GROUPS: FeatureGroup[] = [
  {
    key: 'ai',
    label: '改款变款',
    shortLabel: '改款变款',
    description: '围绕当前母款改出 4 个不同方案，适合先试方向、看哪款更好卖。',
    primaryFeature: 'reshape',
    features: ['reshape'],
  },
  {
    key: 'modify',
    label: '修改当前款',
    shortLabel: '修改当前款',
    description: '锁住母款，改颜色、卖点、材质或图案，适合快速测款。',
    primaryFeature: 'recolor',
    features: ['recolor', 'add_element', 'change_material'],
  },
  {
    key: 'new',
    label: '围绕它出一组货',
    shortLabel: '出一组货',
    description: '基于当前母款扩一组商业货盘，适合上新、测爆款、补系列。',
    primaryFeature: 'series',
    features: ['series'],
  },
  {
    key: 'display',
    label: '做展示图',
    shortLabel: '展示图',
    description: '款式定下来后，做模特上身和上架展示图。',
    primaryFeature: 'try_on',
    features: ['try_on'],
  },
  {
    key: 'advanced',
    label: '高级融合',
    shortLabel: '高级',
    description: '需要第二张参考图时使用，适合两款融合等更复杂玩法。',
    primaryFeature: 'fusion',
    features: ['fusion'],
  },
];

export const getFeatureGroup = (feature?: string) =>
  GENERATION_FEATURE_GROUPS.find((group) => group.features.includes(feature as GenerationFeature)) ||
  GENERATION_FEATURE_GROUPS[0];
