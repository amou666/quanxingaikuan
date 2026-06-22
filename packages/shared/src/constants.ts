import type { GenerationFeature, PricedFeatureKey } from './index';

// ============ Feature Configs (前端默认显示用) ============
//
// 注意：积分价格由后端 FeaturePricingService 动态管理（后台可配）。
// 前端 FEATURE_CONFIGS 仅为展示默认值，运行时必须用 useFeaturePricing() hook 异步获取真实价格。
// 后端初始化时也会写入同样的默认值到 FeaturePricing 表。
export interface FeatureConfig {
  key: GenerationFeature;
  label: string;
  description: string;
  /** 默认值，仅在 API 不可达时使用。生产环境永远用后端返回的 pointsCost。 */
  defaultPointsCost: number;
  icon: string;
  /**
   * 是否仅在工作台/编辑流中提供。
   * true = 不在首页 feature 入口卡片里展示，但仍然在 GenerationPage 的功能选择中可用。
   * 例如 three_view 通常配合"提取单款 → 生成三视图 → 工厂参数"完整工作流，
   * 单独从首页点进去没有合适上下文。
   */
  workbenchOnly?: boolean;
}

export const FEATURE_CONFIGS: FeatureConfig[] = [
  {
    key: 'recolor',
    label: '换颜色',
    description: '保留版型和材质感，一键生成多色款。',
    defaultPointsCost: 5,
    icon: 'Palette',
  },
  {
    key: 'reshape',
    label: '一键改款',
    description: '短款、宽松、收腰、大码、长款快速延展。',
    defaultPointsCost: 10,
    icon: 'Shirt',
  },
  {
    key: 'add_element',
    label: '加卖点',
    description: '加蝴蝶结、蕾丝、口袋、拉链、撞色边。',
    defaultPointsCost: 10,
    icon: 'Sparkles',
  },
  {
    key: 'change_material',
    label: '换个材质',
    description: '保留版型和颜色，一键更换面料材质。',
    defaultPointsCost: 10,
    icon: 'SwatchBook',
  },
  {
    key: 'fusion',
    label: '两款融合',
    description: 'A 的版型融合 B 的元素、颜色或风格。',
    defaultPointsCost: 15,
    icon: 'Blend',
  },
  {
    key: 'series',
    label: '出系列款',
    description: '走量款、直播款、高利润款一次出方案。',
    defaultPointsCost: 30,
    icon: 'Layers3',
  },
  {
    key: 'model_asset',
    label: '生成模特',
    description: '按性别、地区、年龄、发型和风格生成可复用模特图。',
    defaultPointsCost: 5,
    icon: 'UserRound',
    workbenchOnly: true,
  },
  {
    key: 'try_on',
    label: '一键上身',
    description: '服装参考图 + 模特图，生成 2x2 四姿势上身组图。',
    defaultPointsCost: 20,
    icon: 'Camera',
  },
  {
    key: 'three_view',
    label: '三视图',
    description: '生成正面、侧面、背面的三视图，方便工厂打样。',
    defaultPointsCost: 10,
    icon: 'Box',
    // 三视图需要"先在编辑工作台提取单款"才有合适上下文，不在首页入口展示
    workbenchOnly: true,
  },
  {
    key: 'jewelry_series',
    label: '首饰出系列款',
    description: '围绕母款扩展走量款、直播款、利润款和差异款。',
    defaultPointsCost: 30,
    icon: 'Gem',
  },
  {
    key: 'jewelry_photoshoot',
    label: '做实拍图',
    description: '首饰盒、支架、局部佩戴和电商主图一次生成。',
    defaultPointsCost: 20,
    icon: 'Gem',
  },
];

/**
 * 后台可调价格的功能点 default 数据。前端可忽略，
 * 后端启动时会写入 FeaturePricing 表。
 */
export const DEFAULT_FEATURE_PRICING: Array<{
  featureKey: PricedFeatureKey;
  displayName: string;
  description: string;
  pointsCost: number;
  sortOrder: number;
}> = [
  { featureKey: 'ai_analyze',      displayName: 'AI 智能分析',   description: '上传参考图后，AI 自动分析款式（颜色/版型/材质/卖点）',      pointsCost: 2,  sortOrder: 0 },
  { featureKey: 'recolor',         displayName: '换个颜色',       description: '保留版型和材质感，生成同色系多个配色方案',                  pointsCost: 5,  sortOrder: 1 },
  { featureKey: 'reshape',         displayName: '改个版型',       description: '按人群、品类和材质重塑廓形，可一键自动改款',                pointsCost: 10, sortOrder: 2 },
  { featureKey: 'add_element',     displayName: '加个卖点',       description: '在原材质上增加蕾丝、口袋、图案、拼接等设计点',              pointsCost: 10, sortOrder: 3 },
  { featureKey: 'change_material', displayName: '换个材质',       description: '保留版型和颜色，将面料更换为指定材质',                      pointsCost: 10, sortOrder: 4 },
  { featureKey: 'fusion',          displayName: '两款合一',       description: '上传 A/B 两个款，控制参考比例后生成融合款',                pointsCost: 15, sortOrder: 5 },
  { featureKey: 'series',          displayName: '一键出爆款',     description: '围绕母款扩展走量款、直播款、高利润款、差异款',              pointsCost: 30, sortOrder: 6 },
  { featureKey: 'model_asset',     displayName: '生成模特',       description: '生成单张可复用的真实模特参考图，并保存到项目模特分类',        pointsCost: 5,  sortOrder: 7 },
  { featureKey: 'try_on',          displayName: '一键上身',       description: '服装参考图 + 模特图，生成 2x2 四姿势模特上身组图',           pointsCost: 20, sortOrder: 8 },
  { featureKey: 'image_hd',        displayName: '图片变高清',     description: '对提取单款图做 AI 高清重绘，并替换原图',                    pointsCost: 5,  sortOrder: 9 },
  { featureKey: 'jewelry_series',  displayName: '首饰出系列款',   description: '围绕首饰母款扩展走量款、直播款、高利润款和差异款',          pointsCost: 30, sortOrder: 10 },
  { featureKey: 'jewelry_photoshoot', displayName: '首饰做实拍图', description: '首饰参考图生成盒装、支架、局部佩戴和电商主图四宫格',          pointsCost: 20, sortOrder: 10 },
  { featureKey: 'three_view',      displayName: '三视图',         description: '生成正面、侧面、背面的三视图，方便工厂打样',                pointsCost: 10, sortOrder: 11 },
  { featureKey: 'sample_style_view', displayName: '打样包-款式三视图', description: '打样包中生成彩色款式三视图',                           pointsCost: 10, sortOrder: 12 },
  { featureKey: 'sample_line_view',  displayName: '打样包-线稿三视图', description: '打样包中基于款式三视图生成黑白线稿三视图',                 pointsCost: 10, sortOrder: 13 },
  { featureKey: 'sample_factory_data', displayName: '打样包-工艺单资料', description: '打样包中生成工艺说明、尺寸表和打样资料初稿',              pointsCost: 5,  sortOrder: 14 },
  { featureKey: 'pattern_asset',   displayName: 'AI 生成图案素材', description: '在图案参考融合中生成可用于服装图案融合的素材图',             pointsCost: 5,  sortOrder: 15 },
  { featureKey: 'selection_business_analysis', displayName: '选款综合分析', description: '选款看板中一次生成爆款评分、成本工艺风险和上架资料', pointsCost: 5, sortOrder: 20 },
  { featureKey: 'selection_competitor', displayName: '选款竞品对比', description: '选款看板中上传竞品图，与原款逐项对比并给出改款建议', pointsCost: 5, sortOrder: 21 },
];

// ============ Category Options ============

export interface CategoryOption {
  key: string;
  label: string;
}

export const CATEGORY_OPTIONS: CategoryOption[] = [
  { key: 'top', label: '上装' },
  { key: 'bottom', label: '下装' },
  { key: 'dress', label: '裙装' },
  { key: 'set', label: '套装' },
  { key: 'outerwear', label: '外套' },
  { key: 'jumpsuit', label: '连体衣' },
  { key: 'underwear', label: '内衣' },
  { key: 'accessory', label: '配饰' },
];

export const JEWELRY_CATEGORY_OPTIONS: CategoryOption[] = [
  { key: 'ring', label: '戒指' },
  { key: 'necklace', label: '项链' },
  { key: 'earring', label: '耳饰' },
  { key: 'bracelet', label: '手链' },
  { key: 'brooch', label: '胸针' },
  { key: 'hair_accessory', label: '发饰' },
  { key: 'set', label: '套装' },
];

// ============ Material Options ============

export interface MaterialCategory {
  key: string;
  label: string;
}

export interface MaterialOption {
  key: string;
  label: string;
  category: string;
}

export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  { key: 'natural', label: '天然纤维' },
  { key: 'sheer', label: '纱质/飘逸' },
  { key: 'pile', label: '绒面/质感' },
  { key: 'synthetic', label: '化纤/弹力' },
  { key: 'functional', label: '功能性面料' },
  { key: 'craft', label: '织法/工艺' },
];

export const MATERIAL_OPTIONS: MaterialOption[] = [
  // 天然纤维
  { key: 'cotton', label: '棉', category: 'natural' },
  { key: 'linen', label: '亚麻', category: 'natural' },
  { key: 'hemp', label: '麻', category: 'natural' },
  { key: 'silk', label: '真丝', category: 'natural' },
  { key: 'cashmere', label: '羊绒', category: 'natural' },
  { key: 'wool', label: '羊毛', category: 'natural' },
  { key: 'woolen', label: '毛呢', category: 'natural' },
  // 纱质/飘逸
  { key: 'chiffon', label: '雪纺', category: 'sheer' },
  { key: 'lace', label: '蕾丝', category: 'sheer' },
  { key: 'organza', label: '欧根纱', category: 'sheer' },
  { key: 'mesh', label: '网纱', category: 'sheer' },
  { key: 'satin', label: '绸缎', category: 'sheer' },
  // 绒面/质感
  { key: 'velvet', label: '天鹅绒', category: 'pile' },
  { key: 'corduroy', label: '灯芯绒', category: 'pile' },
  { key: 'flannel', label: '法兰绒', category: 'pile' },
  { key: 'suede', label: '麂皮', category: 'pile' },
  { key: 'leather', label: '皮革', category: 'pile' },
  // 化纤/弹力
  { key: 'polyester', label: '涤纶', category: 'synthetic' },
  { key: 'nylon', label: '尼龙', category: 'synthetic' },
  { key: 'chinlon', label: '锦纶', category: 'synthetic' },
  { key: 'spandex', label: '氨纶', category: 'synthetic' },
  { key: 'modal', label: '莫代尔', category: 'synthetic' },
  { key: 'tencel', label: '天丝', category: 'synthetic' },
  { key: 'acetate', label: '醋酸', category: 'synthetic' },
  // 功能性面料
  { key: 'fleece', label: '摇粒绒', category: 'functional' },
  { key: 'waterproof', label: '防水布', category: 'functional' },
  { key: 'canvas', label: '帆布', category: 'functional' },
  { key: 'quilted', label: '绗棉', category: 'functional' },
  // 织法/工艺
  { key: 'knit', label: '针织', category: 'craft' },
  { key: 'woven', label: '梭织', category: 'craft' },
  { key: 'denim', label: '牛仔', category: 'craft' },
];

export const JEWELRY_MATERIAL_CATEGORIES: MaterialCategory[] = [
  { key: 'metal', label: '贵金属' },
  { key: 'gem', label: '宝石' },
  { key: 'craft', label: '工艺' },
  { key: 'surface', label: '表面质感' },
];

export const JEWELRY_MATERIAL_OPTIONS: MaterialOption[] = [
  { key: 'gold', label: '黄金', category: 'metal' },
  { key: 'white_gold', label: '白金', category: 'metal' },
  { key: 'silver', label: '银', category: 'metal' },
  { key: 'pearl', label: '珍珠', category: 'gem' },
  { key: 'diamond', label: '钻石', category: 'gem' },
  { key: 'colored_gemstone', label: '彩宝', category: 'gem' },
  { key: 'enamel', label: '珐琅', category: 'craft' },
  { key: 'inlay', label: '镶嵌', category: 'craft' },
  { key: 'chain', label: '链条', category: 'craft' },
  { key: 'engraving', label: '雕刻', category: 'craft' },
  { key: 'polished', label: '抛光', category: 'surface' },
  { key: 'brushed', label: '拉丝', category: 'surface' },
];

// ============ Silhouette Options (for reshape) ============

export interface SilhouetteOption {
  key: string;
  label: string;
  description: string;
  category?: 'tops' | 'bottoms' | 'dresses' | 'outerwear' | 'general';
  gender?: 'unisex' | 'men' | 'women' | 'kids';
}

export const SILHOUETTE_OPTIONS: SilhouetteOption[] = [
  { key: 'loose', label: '宽松版型', description: '整体放松量增加，舒适休闲', category: 'general', gender: 'unisex' },
  { key: 'slim', label: '修身版型', description: '贴合身形，展现曲线', category: 'general', gender: 'unisex' },
  { key: 'oversized', label: '超大廓形', description: '夸张oversize街头风', category: 'general', gender: 'unisex' },
  { key: 'regular', label: '标准版型', description: '常规合身剪裁', category: 'general', gender: 'unisex' },
  { key: 'plus_size', label: '大码加宽', description: '整体比例放大，舒适不紧绷', category: 'general', gender: 'unisex' },
  { key: 'cropped', label: '短款露脐', description: '衣长缩短至腰线，显高显瘦', category: 'tops', gender: 'women' },
  { key: 'long_tops', label: '中长款', description: '衣长至臀部，遮肉显瘦', category: 'tops', gender: 'unisex' },
  { key: 'fitted_waist', label: '收腰显瘦', description: '腰部收紧呈现X轮廓', category: 'tops', gender: 'women' },
  { key: 'boxy', label: '箱型剪裁', description: '直筒利落，中性帅气', category: 'tops', gender: 'unisex' },
  { key: 'peplum', label: '下摆荷叶', description: '下摆展开，甜美优雅', category: 'tops', gender: 'women' },
  { key: 'asymmetric_top', label: '不对称下摆', description: '前短后长或斜裁设计', category: 'tops', gender: 'women' },
  { key: 'wide_leg', label: '阔腿裤', description: '裤管宽松，气场十足', category: 'bottoms', gender: 'unisex' },
  { key: 'straight_leg', label: '直筒裤', description: '裤管笔直，修饰腿型', category: 'bottoms', gender: 'unisex' },
  { key: 'skinny', label: '紧身裤', description: '紧贴腿部线条', category: 'bottoms', gender: 'unisex' },
  { key: 'flare', label: '微喇裤', description: '膝盖以下微扩，复古时髦', category: 'bottoms', gender: 'unisex' },
  { key: 'a_line', label: 'A字裙', description: '上窄下宽，遮胯显瘦', category: 'dresses', gender: 'women' },
  { key: 'bodycon', label: '包臀裙', description: '紧贴臀部曲线', category: 'dresses', gender: 'women' },
  { key: 'pleated_skirt', label: '百褶裙', description: '密集褶皱，学院甜美', category: 'dresses', gender: 'women' },
  { key: 'blazer', label: '西装外套', description: '正式挺括，职场通勤', category: 'outerwear', gender: 'unisex' },
  { key: 'bomber', label: '飞行员夹克', description: '短款束口，运动休闲', category: 'outerwear', gender: 'unisex' },
  { key: 'trench', label: '风衣款', description: '双排扣腰带，经典英伦', category: 'outerwear', gender: 'unisex' },
  { key: 'denim_jacket', label: '牛仔夹克', description: '经典丹宁，百搭休闲', category: 'outerwear', gender: 'unisex' },
  { key: 'puffer', label: '羽绒棉服', description: '蓬松保暖，冬季必备', category: 'outerwear', gender: 'unisex' },
];

// ============ Add-on Elements (for add_element) ============

export interface AddOnElement {
  key: string;
  label: string;
}

export const ADD_ON_ELEMENTS: AddOnElement[] = [
  { key: 'bow', label: '蝴蝶结' },
  { key: 'lace', label: '蕾丝' },
  { key: 'pocket', label: '口袋' },
  { key: 'zipper', label: '拉链' },
  { key: 'contrast_trim', label: '撞色边' },
  { key: 'ribbon', label: '飘带' },
  { key: 'pleat', label: '褶皱' },
  { key: 'button', label: '金属扣' },
  { key: 'embroidery', label: '刺绣' },
  { key: 'ruffle', label: '荷叶边' },
  { key: 'belt', label: '腰带' },
  { key: 'hood', label: '帽子/连帽' },
];

// ============ Sales Goal Options ============

export const SALES_GOAL_OPTIONS: { key: string; label: string }[] = [
  { key: 'daily', label: '日常通勤' },
  { key: 'live_stream', label: '直播爆款' },
  { key: 'premium', label: '高端精品' },
  { key: 'mass_market', label: '大众平价' },
  { key: 'trendy', label: '潮流街头' },
];

// ============ Feature Copy (带 hint 的详细文案) ============

export const FEATURE_COPY: Record<string, { label: string; description: string; hint: string }> = {
  recolor: {
    label: '换个颜色',
    description: '保留版型和材质，一次生成同色系 4 个配色方案。',
    hint: '适合快速测款',
  },
  reshape: {
    label: '改个版型',
    description: '按人群、品类和材质重塑廓形，也可一键自动改款。',
    hint: '适合老款翻新',
  },
  add_element: {
    label: '加个卖点',
    description: '在原材质上增加蕾丝、口袋、图案、拼接等设计点。',
    hint: '适合增加差异',
  },
  change_material: {
    label: '换个材质',
    description: '保留版型和颜色，一键将面料更换为指定材质。',
    hint: '适合面料替换',
  },
  fusion: {
    label: '两款合一',
    description: '上传 A/B 两个款，控制参考比例后生成 4 个融合款。',
    hint: '适合组合爆款',
  },
  series: {
    label: '一键出爆款',
    description: '围绕母款扩展走量款、直播款、高利润款和差异卖点款。',
    hint: '适合老板选款',
  },
  model_asset: {
    label: '生成模特',
    description: '生成单张可复用的真实模特图，后续可在项目模特分类里选择。',
    hint: '适合上身参考',
  },
  try_on: {
    label: '一键上身',
    description: '用服装参考图和模特图生成 2x2 四姿势上身组图。',
    hint: '适合上架素材',
  },
  three_view: {
    label: '三视图',
    description: '生成正面、侧面、背面的三视图，方便工厂打样。',
    hint: '适合工厂对接',
  },
  jewelry_series: {
    label: '首饰出系列款',
    description: '围绕母款扩展走量款、直播款、高利润款和差异卖点款。',
    hint: '适合首饰选款',
  },
  jewelry_photoshoot: {
    label: '首饰做实拍图',
    description: '保留首饰原款，生成盒装、支架、局部佩戴和电商主图。',
    hint: '适合上架素材',
  },
};

export const FEATURE_LABELS: Record<string, string> = {
  recolor: '换个颜色',
  reshape: '改个版型',
  add_element: '加个卖点',
  change_material: '换个材质',
  fusion: '两款合一',
  series: '一键出爆款',
  model_asset: '生成模特',
  try_on: '一键上身',
  image_hd: '图片变高清',
  jewelry_series: '首饰出系列款',
  jewelry_photoshoot: '首饰做实拍图',
  three_view: '三视图',
  sample_style_view: '打样包-款式三视图',
  sample_line_view: '打样包-线稿三视图',
};

export const IMAGE_ROLE_LABELS: Record<string, string> = {
  original: '原始参考图',
  reference: '参考图',
  secondary_reference: '辅助参考图',
  pattern_attached_reference: '图案吸附参考',
  model_reference: '模特',
  generated_canvas: '生成画布',
  selected_style: '提取单款',
  three_view: '三视图',
  factory_sheet: '工厂参数',
};

export const REFERENCE_SELECTABLE_ROLES = new Set(['selected_style', 'reference', 'original']);
export const MODEL_SELECTABLE_ROLES = new Set(['model_reference']);

export function isReferenceSelectableRole(role?: string | null) {
  return REFERENCE_SELECTABLE_ROLES.has(role || '');
}

export function isTwoXImage(image?: { originalName?: string | null; category?: string | null }) {
  return image?.category === '2x_hd' || /^2X_/i.test(image?.originalName || '');
}

// ============ Helpers ============

export function getFeatureConfig(feature: GenerationFeature): FeatureConfig {
  return FEATURE_CONFIGS.find((f) => f.key === feature)!;
}

export function getCategoryLabel(key: string): string {
  return CATEGORY_OPTIONS.find((c) => c.key === key)?.label ?? key;
}
