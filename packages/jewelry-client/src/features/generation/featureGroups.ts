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
    label: '加卖点',
    shortLabel: '加卖点',
    description: '锁住母款，增加宝石、吊坠、刻字、纹理或礼物感，适合直播讲卖点。',
    primaryFeature: 'add_element',
    features: ['add_element'],
  },
  {
    key: 'new',
    label: '围绕它出一组货',
    shortLabel: '出一组货',
    description: '基于当前首饰母款扩一组商业货盘：走量、直播、利润、差异四个角色。',
    primaryFeature: 'jewelry_series',
    features: ['jewelry_series'],
  },
  {
    key: 'display',
    label: '做展示图',
    shortLabel: '展示图',
    description: '款式定下来后，做首饰盒、托盘、支架、局部佩戴和电商主图。',
    primaryFeature: 'jewelry_photoshoot',
    features: ['jewelry_photoshoot'],
  },
  {
    key: 'advanced',
    label: '高级融合',
    shortLabel: '高级',
    description: '需要第二张参考图时使用，适合两款首饰融合等更复杂玩法。',
    primaryFeature: 'fusion',
    features: ['fusion'],
  },
];

export const getFeatureGroup = (feature?: string) =>
  GENERATION_FEATURE_GROUPS.find((group) => group.features.includes(feature as GenerationFeature)) ||
  GENERATION_FEATURE_GROUPS[0];
