import type { AddElementIntent, ReshapeAutoIntent } from './types';

export const RESHAPE_AUTO_FALLBACKS: ReshapeAutoIntent[] = [
  { label: 'AI自己出4款', prompt: 'AI根据这件衣服的品类、面料和卖点，直接生成4个更好卖的改款方案。' },
  { label: '按原款升级', prompt: '在不改变原款核心风格的前提下，升级版型、细节和卖点，生成4种更好卖的方案。' },
  { label: '直播爆款感', prompt: '改成更适合直播间售卖的款式，卖点更明显，生成4种方案。' },
  { label: '高级一点', prompt: '改得更高级、更有质感，减少廉价感，生成4种方案。' },
];

export const clampFusionRatio = (value: number) => Math.min(90, Math.max(10, Math.round(value)));

export const getFusionVariantRatios = (blendA: number) =>
  [15, 5, -5, -15].map((offset) => {
    const a = clampFusionRatio(blendA + offset);
    return { a, b: 100 - a };
  });

export const ADD_ELEMENT_AUTO_FALLBACKS: AddElementIntent[] = [
  { label: 'AI推荐卖点', prompt: 'AI根据这件衣服的品类、材质、风格和已有细节，自动生成4个更好卖、可生产的加卖点方案。' },
  { label: '直播好讲', prompt: '增加直播间一眼能看懂、主播容易讲清楚的视觉卖点，生成4个醒目但可生产的方案。' },
  { label: '高级质感', prompt: '增加更高级、更有质感的局部细节卖点，减少廉价感，生成4个方案。' },
  { label: '年轻潮流', prompt: '增加更年轻、更潮流、更适合社交平台传播的设计点，生成4个方案。' },
  { label: '更显瘦', prompt: '增加能帮助显瘦、优化比例、强调腰线或视觉纵向感的局部卖点，生成4个可生产方案。' },
  { label: '差异化记忆点', prompt: '增加一个让买家记得住、但不破坏原款风格的差异化设计卖点，生成4个方案。' },
];

export const SERIES_DIRECTIONS = [
  { key: 'ai', label: 'AI出爆款', prompt: 'AI根据母款的品类、材质、风格和卖点，自动扩展成一组更好卖的爆款方案。' },
  { key: 'commercial', label: '走量组合', prompt: '生成基础走量款、直播吸睛款、高级质感款、差异化卖点款，形成清晰货盘。' },
  { key: 'live', label: '直播爆款', prompt: '整体更适合直播间展示和成交，差异一眼能看懂，卖点明确但可生产。' },
  { key: 'premium', label: '高利润款', prompt: '整体更有质感，强调面料、剪裁、比例、细节工艺和高级配色。' },
  { key: 'scene', label: '场景系列', prompt: '围绕不同穿着场景扩展，比如日常、通勤、约会、度假或轻户外。' },
];

export const SERIES_VARIATION_LEVELS = [
  { key: 'stable', label: '稳一点', prompt: '变化幅度小，保留母款核心识别点，只做颜色、细节、长度、局部元素的轻微变化。' },
  { key: 'normal', label: '正常变化', prompt: '变化幅度适中，保留同系列感，同时在版型、细节、卖点和风格上做清晰差异。' },
  { key: 'bold', label: '大胆一点', prompt: '变化幅度更大，可以做明显版型、局部结构、材质拼接和风格方向变化，但仍要像同一系列。' },
];

export const SERIES_CHANNELS = [
  { key: '', label: '不指定', prompt: '' },
  { key: 'auto', label: 'AI判断', prompt: 'Sales channel: let AI choose the best commercial channel based on the garment category, style, material, and likely buyer behavior.' },
  { key: 'livestream', label: '直播间', prompt: 'Target channel: livestream selling. Each design needs a clear camera-visible selling point that can be explained within 10 seconds.' },
  { key: 'taobao', label: '淘宝主图', prompt: 'Target channel: Taobao ecommerce. Prioritize clean product image appeal, searchable style logic, and strong first-image conversion.' },
  { key: 'pdd', label: '拼多多走量', prompt: 'Target channel: value-driven volume sales. Prioritize low production risk, easy acceptance, and strong price-performance feeling.' },
  { key: 'xiaohongshu', label: '小红书种草', prompt: 'Target channel: lifestyle seeding. Prioritize styling scene, photogenic detail, outfit mood, and shareable visual hook.' },
  { key: 'wholesale', label: '批发档口', prompt: 'Target channel: wholesale market. Prioritize fast sample making, broad buyer acceptance, clear SKU spread, and manufacturable details.' },
];

export const SERIES_PRICE_BANDS = [
  { key: '', label: '不指定', prompt: '' },
  { key: 'auto', label: 'AI判断', prompt: 'Price strategy: let AI choose the best price band based on the garment, production complexity, and commercial positioning.' },
  { key: 'traffic', label: '低价引流', prompt: 'Price strategy: traffic entry item. Keep details simple, cost controlled, and visual value higher than production cost.' },
  { key: 'volume', label: '中价走量', prompt: 'Price strategy: mid-price volume. Balance strong commercial appeal, cost safety, and visible but not expensive details.' },
  { key: 'margin', label: '利润款', prompt: 'Price strategy: higher margin item. Improve perceived quality through fabric texture, tailoring, detail, and color logic.' },
  { key: 'premium', label: '高价质感', prompt: 'Price strategy: premium look. Emphasize refined material, restrained details, better silhouette, and sophisticated styling.' },
];

export const SERIES_AUDIENCES = [
  { key: '', label: '不指定', prompt: '' },
  { key: 'auto', label: 'AI判断', prompt: 'Audience: let AI choose the best customer group from the garment analysis.' },
  { key: 'young', label: '年轻甜酷', prompt: 'Audience: young sweet-cool buyers. Add youthful but not childish visual hooks.' },
  { key: 'commute', label: '通勤气质', prompt: 'Audience: commuting women. Prioritize slimming, neat proportion, refined detail, and daily styling.' },
  { key: 'plus_slim', label: '微胖显瘦', prompt: 'Audience: customers who care about slimming effect. Emphasize proportion, vertical lines, waist/shoulder balance, and comfortable fit.' },
  { key: 'mature', label: '成熟女装', prompt: 'Audience: mature womenswear buyers. Prioritize texture, elegance, body tolerance, and understated value.' },
  { key: 'casual', label: '休闲度假', prompt: 'Audience: casual or vacation wear. Prioritize relaxed mood, light styling scenes, and easy outfit matching.' },
];

export const SERIES_SEASONS = [
  { key: '', label: '不指定', prompt: '' },
  { key: 'auto', label: 'AI判断', prompt: 'Season: choose based on the garment category, fabric, and visual style.' },
  { key: 'spring_summer', label: '春夏轻薄', prompt: 'Season: spring/summer. Use lighter fabric feeling, breathable details, fresh color logic, and comfortable silhouette.' },
  { key: 'autumn_winter', label: '秋冬厚实', prompt: 'Season: autumn/winter. Use warmer texture, layered feeling, denser fabric logic, and richer colors.' },
  { key: 'transitional', label: '换季过渡', prompt: 'Season: transitional. Make the series wearable across temperature changes, with moderate fabric and layering-friendly design.' },
  { key: 'holiday', label: '活动节日', prompt: 'Season/event: campaign or holiday item. Add a stronger visual hook without making the garment hard to produce.' },
];

export const SERIES_COST_LEVELS = [
  { key: '', label: '不指定', prompt: '' },
  { key: 'auto', label: 'AI判断', prompt: 'Cost and production constraint: let AI choose a reasonable production-cost strategy based on the garment and commercial plan.' },
  { key: 'safe', label: '普通工厂好做', prompt: 'Cost and production constraint: normal factories should be able to make it. Avoid complex construction and high-risk craft.' },
  { key: 'controlled', label: '严格控成本', prompt: 'Cost and production constraint: strictly control cost. Use simple pattern changes, color, trims, and low-risk details.' },
  { key: 'craft', label: '允许加工艺', prompt: 'Cost and production constraint: allow moderate craft such as embroidery, print, trim, or panel detail if it improves sales value.' },
  { key: 'texture', label: '面料升级', prompt: 'Cost and production constraint: allow fabric upgrade or material contrast to increase perceived value, but keep manufacturable.' },
];

export const SERIES_HOOK_TYPES = [
  { key: '', label: '不指定', prompt: '' },
  { key: 'auto', label: 'AI判断', prompt: 'Selling hook: let AI choose the strongest commercial hook for this garment.' },
  { key: 'slimming', label: '显瘦版型', prompt: 'Selling hook: slimming silhouette and better body proportion.' },
  { key: 'fabric', label: '面料质感', prompt: 'Selling hook: material texture, tactile value, and premium fabric feeling.' },
  { key: 'color', label: '颜色吸睛', prompt: 'Selling hook: commercially attractive color combinations and camera-friendly color logic.' },
  { key: 'detail', label: '局部设计点', prompt: 'Selling hook: one clear detail such as collar, sleeve, pocket, hem, trim, button, panel, print, or embroidery.' },
  { key: 'scene', label: '场景穿搭', prompt: 'Selling hook: clear outfit scene and lifestyle usage.' },
  { key: 'main_image', label: '主图冲击', prompt: 'Selling hook: stronger first-image impact while staying like a real product.' },
];

export const SERIES_ASSORTMENTS = [
  { key: '', label: '不指定', prompt: '' },
  { key: 'auto', label: 'AI判断', prompt: 'Assortment structure: let AI choose the best 4-item assortment structure for this mother style and commercial direction.' },
  { key: 'balanced', label: '均衡货盘', prompt: 'Assortment structure: 1 traffic item, 1 livestream hero, 1 margin item, and 1 differentiated image item.' },
  { key: 'volume_first', label: '走量优先', prompt: 'Assortment structure: 2 volume sellers, 1 livestream hook item, and 1 safe differentiated item.' },
  { key: 'profit_first', label: '利润优先', prompt: 'Assortment structure: 1 stable traffic item, 2 margin items, and 1 premium image item.' },
  { key: 'scene_series', label: '场景系列', prompt: 'Assortment structure: 4 related styles for different wearing scenes while keeping the same product DNA.' },
];

export const PATTERN_LIBRARY: AddElementIntent[] = [
  { label: '美式字母', prompt: '使用美式复古字母图案，适合胸前或背后主视觉，注意不要像廉价贴纸。' },
  { label: '国潮纹样', prompt: '使用国潮风纹样，比如龙纹、祥云、书法字或东方图腾，面积和位置由AI根据衣服判断。' },
  { label: '小花满印', prompt: '使用小花碎花或满印图案，整体清新但不杂乱，跟随面料褶皱和裁片逻辑。' },
  { label: '卡通童趣', prompt: '使用卡通童趣图案，适合童装或休闲款，保持可爱但不要幼稚过度。' },
  { label: '户外机能', prompt: '使用户外机能风图案，比如山系、坐标、徽章和功能标识，适合休闲或工装方向。' },
  { label: '抽象几何', prompt: '使用抽象几何图案，现代、干净、有设计感，适合提升差异化。' },
  { label: '运动徽章', prompt: '使用运动徽章、学院章或队标风图案，适合卫衣、外套或休闲款。' },
  { label: '甜酷蝴蝶', prompt: '使用甜酷蝴蝶、星星或闪钻感图案，适合年轻女装和直播视觉卖点。' },
];

export const PATTERN_POSITIONS = [
  'AI选择最合适位置',
  '胸前小面积',
  '胸前主视觉',
  '背部主视觉',
  '袖子局部',
  '下摆局部',
  '口袋附近',
  '整体满印',
];
