import type { AddElementIntent, ReshapeAutoIntent } from './types';

export const RESHAPE_AUTO_FALLBACKS: ReshapeAutoIntent[] = [
  { label: '创意改款', prompt: 'AI根据这件衣服的品类、面料和卖点，直接生成4个更好卖的改款方案。' },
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

export const ADD_ELEMENT_SELLING_DIRECTIONS = [
  { key: 'slim_tall', label: '显瘦显高', prompt: 'Commercial selling direction: make the garment look slimmer and taller through local visual details, vertical lines, waist emphasis, or proportion-friendly detail. Do not drastically change the original silhouette.' },
  { key: 'cover_body', label: '遮肉宽松', prompt: 'Commercial selling direction: improve body tolerance and easy-wear appeal with details that make the garment look comfortable, forgiving, and suitable for more body types.' },
  { key: 'premium', label: '高级质感', prompt: 'Commercial selling direction: increase perceived value through restrained, refined details, better trims, subtle material contrast, or delicate craftsmanship. Avoid cheap-looking decoration.' },
  { key: 'livestream', label: '直播吸睛', prompt: 'Commercial selling direction: add a camera-visible selling point that a live-stream host can explain in 10 seconds, but keep it manufacturable and not noisy.' },
  { key: 'young', label: '年轻潮流', prompt: 'Commercial selling direction: make it feel younger and more trend-aware through current but manufacturable details, without making it childish.' },
  { key: 'commute', label: '通勤百搭', prompt: 'Commercial selling direction: add a clean, practical, daily-wear detail suitable for commuting and easy outfit matching.' },
  { key: 'sweet', label: '甜美减龄', prompt: 'Commercial selling direction: add a sweet, youthful, age-reducing detail while keeping the garment wearable and not overly childish.' },
  { key: 'differentiated', label: '差异记忆点', prompt: 'Commercial selling direction: add one memorable differentiated selling point that buyers can recognize quickly, while preserving the original product DNA.' },
  { key: 'volume', label: '性价比走量', prompt: 'Commercial selling direction: add a simple high-value-looking detail with low production risk, suitable for quick sampling and volume sales.' },
  { key: 'functional', label: '户外机能', prompt: 'Commercial selling direction: add practical outdoor or utility-inspired details such as webbing, pockets, drawcords, tabs, or functional-looking trims where appropriate.' },
];

export const ADD_ELEMENT_POSITIONS = [
  { key: 'auto', label: 'AI判断最佳位置', prompt: 'Preferred placement: let AI choose the most commercially useful and structurally suitable position based on the garment category, audience, material, and existing details.' },
  { key: 'neck_hood', label: '领口/帽子', prompt: 'Preferred placement: collar, neckline, hood, or neck-related area when applicable. For non-applicable categories, choose the closest equivalent upper focal area.' },
  { key: 'shoulder', label: '肩部', prompt: 'Preferred placement: shoulder or shoulder seam area, using details that follow the garment structure.' },
  { key: 'chest_front', label: '胸前/正面', prompt: 'Preferred placement: front chest or main front visual area, balanced with the garment proportion.' },
  { key: 'sleeve_cuff', label: '袖子/袖口', prompt: 'Preferred placement: sleeves or cuffs when the category has sleeves; otherwise choose a suitable side detail area.' },
  { key: 'waist', label: '腰部/腰头', prompt: 'Preferred placement: waistline, waistband, belt area, or waist-related structure where applicable.' },
  { key: 'placket_zipper', label: '门襟/拉链位', prompt: 'Preferred placement: placket, zipper, closure, opening, or center-front construction area where applicable.' },
  { key: 'pocket', label: '口袋附近', prompt: 'Preferred placement: pocket, pocket opening, pocket flap, or nearby panel area.' },
  { key: 'hem', label: '下摆/裙摆', prompt: 'Preferred placement: hem, skirt hem, garment bottom edge, or lower body edge where applicable.' },
  { key: 'back', label: '背部', prompt: 'Preferred placement: back body area, back yoke, back waist, or rear focal area, keeping the front/back logic manufacturable.' },
  { key: 'pants_leg', label: '裤腿/侧缝', prompt: 'Preferred placement: trouser leg, side seam, outseam, inseam-adjacent visible area, or lower side panel.' },
  { key: 'shoe_bag_hat', label: '鞋面/包身/帽檐', prompt: 'Preferred placement: for shoes, bags, hats, or accessories, use the main visible product surface such as vamp, bag body, strap, brim, or front panel.' },
];

export const ADD_ELEMENT_DETAIL_TYPES = [
  { key: 'panel', label: '拼接', prompt: 'Detail type: manufacturable paneling or seam-based contrast that follows the garment construction.' },
  { key: 'contrast_color', label: '撞色', prompt: 'Detail type: controlled color blocking or contrast trim that improves visual value without changing the main garment color logic too much.' },
  { key: 'webbing', label: '织带', prompt: 'Detail type: webbing, tape, tabs, or strap-like trim, placed naturally along seams, edges, or functional positions.' },
  { key: 'drawstring', label: '抽绳', prompt: 'Detail type: drawcord or adjustable cord detail with realistic eyelets, cord ends, and garment tension.' },
  { key: 'pocket', label: '口袋', prompt: 'Detail type: pocket, pocket flap, welt pocket, cargo pocket, or decorative pocket detail suitable for the category.' },
  { key: 'zipper', label: '拉链', prompt: 'Detail type: zipper, zip puller, zipper tape, or small closure detail with realistic scale and placement.' },
  { key: 'button_hardware', label: '纽扣/五金', prompt: 'Detail type: buttons, snaps, buckles, rivets, eyelets, metal tabs, or small hardware that looks production-ready.' },
  { key: 'embroidery', label: '刺绣', prompt: 'Detail type: embroidery or stitched motif, integrated with fabric texture and not pasted flat.' },
  { key: 'print', label: '印花', prompt: 'Detail type: print, graphic, logo, motif, or localized pattern that follows fabric folds and scale.' },
  { key: 'patch', label: '贴布/章标', prompt: 'Detail type: patch, badge, fabric label, rubber patch, leather label, or appliqué with realistic edge treatment.' },
  { key: 'lace_mesh', label: '蕾丝/网纱', prompt: 'Detail type: lace, mesh, sheer overlay, or delicate trim only where compatible with the original material and category.' },
  { key: 'stitching', label: '明线/压线', prompt: 'Detail type: topstitching, quilting line, piping, binding, or visible seam detail that improves craftsmanship value.' },
  { key: 'slit_cutout', label: '开衩/镂空', prompt: 'Detail type: controlled slit, opening, cutout, or vent detail with realistic construction and appropriate exposure.' },
  { key: 'detachable', label: '可拆卸设计', prompt: 'Detail type: detachable or adjustable component such as removable strap, collar, hood, sleeve tab, or ornament when manufacturable.' },
];

export const ADD_ELEMENT_COST_LEVELS = [
  { key: 'fast_low_cost', label: '低成本快反', prompt: 'Cost/craft level: low-cost quick sampling. Prefer small-area, low-risk details such as trim, print, buttons, contrast edges, simple labels, or topstitching. Avoid complex construction.' },
  { key: 'normal', label: '正常加卖点', prompt: 'Cost/craft level: normal manufacturable selling-point upgrade. Allow moderate details such as pockets, drawcords, webbing, embroidery, small paneling, or localized craft.' },
  { key: 'strong_visual', label: '强视觉款', prompt: 'Cost/craft level: stronger visual hook is allowed, but still must be feasible for factory sampling. Keep the base silhouette and material logic stable.' },
  { key: 'premium', label: '高级质感款', prompt: 'Cost/craft level: focus on premium-looking details, refined trims, subtle material contrast, and craftsmanship. Avoid loud decoration and cheap effects.' },
];

export const PATTERN_FUSION_MODES = [
  { key: 'auto', label: 'AI智能融合', prompt: 'Pattern fusion mode: let AI choose the most manufacturable and commercially suitable way to integrate the motif based on category, audience, fabric, seams, folds, and existing garment structure.' },
  { key: 'allover', label: '满身印花', prompt: 'Pattern fusion mode: all-over print or repeated pattern. Make the motif follow garment panels, folds, seams, perspective, and fabric drape. Avoid flat wallpaper or sticker effects.' },
  { key: 'front_small', label: '胸前小图', prompt: 'Pattern fusion mode: small localized front chest graphic, logo, embroidery, badge, or label. Keep scale commercially wearable and integrated with fabric texture.' },
  { key: 'front_main', label: '正面主视觉', prompt: 'Pattern fusion mode: larger front graphic or motif as the main selling point. Keep it production-ready and naturally distorted by folds and fabric tension.' },
  { key: 'back_main', label: '后背大图', prompt: 'Pattern fusion mode: large back graphic or motif, suitable for T-shirts, hoodies, jackets, shirts, or outerwear when structurally appropriate.' },
  { key: 'sleeve', label: '袖子图案', prompt: 'Pattern fusion mode: sleeve or cuff motif. If there is no sleeve, adapt to the closest side/edge area of the garment or accessory.' },
  { key: 'hem_edge', label: '下摆/边缘图案', prompt: 'Pattern fusion mode: hem, skirt hem, trouser cuff, edge, or border motif. Follow the garment edge, drape, pleats, and construction line.' },
  { key: 'localized_embroidery', label: '局部刺绣', prompt: 'Pattern fusion mode: localized embroidery with realistic thread texture, stitch density, and fabric tension. Do not look printed or pasted.' },
  { key: 'patch_badge', label: '贴布章标', prompt: 'Pattern fusion mode: patch, badge, fabric label, leather/rubber label, or appliqué with realistic edge treatment, slight thickness, stitching, and shadow.' },
  { key: 'label_hardware', label: '领标/吊牌/五金', prompt: 'Pattern fusion mode: label, neck label, hang tag, small hardware, zipper pull, rivet, buckle, or branded trim where structurally appropriate.' },
];

export const PATTERN_INTENSITY_LEVELS = [
  { key: 'subtle', label: '轻微点缀', prompt: 'Pattern visibility: subtle accent. Keep the motif small or restrained, suitable for broad buyers and low production risk.' },
  { key: 'clear', label: '明显卖点', prompt: 'Pattern visibility: clear selling point. The motif should be visible and easy to explain, but still wearable and manufacturable.' },
  { key: 'bold', label: '爆款夸张', prompt: 'Pattern visibility: bold live-stream visual hook. Stronger scale or contrast is allowed, but keep it realistic and production-ready.' },
  { key: 'natural', label: '自然融合', prompt: 'Pattern visibility: naturally fused with the fabric. Preserve folds, seams, fabric texture, transparency, thickness, and drape.' },
  { key: 'clear_original', label: '图案清晰', prompt: 'Pattern visibility: preserve the motif identity and readability clearly while still adapting to folds, perspective, and material texture.' },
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
  { key: 'balanced', label: '均衡货盘', prompt: 'Assortment structure: create a balanced mix covering traffic appeal, livestream appeal, margin potential, and a differentiated image style. This is internal planning only; do not draw role names or text.' },
  { key: 'volume_first', label: '走量优先', prompt: 'Assortment structure: emphasize volume-selling options, with one stronger camera hook and one safe differentiated option. This is internal planning only; do not draw role names or text.' },
  { key: 'profit_first', label: '利润优先', prompt: 'Assortment structure: emphasize higher-margin options, with one stable traffic option and one premium image option. This is internal planning only; do not draw role names or text.' },
  { key: 'scene_series', label: '场景系列', prompt: 'Assortment structure: create related styles for different wearing scenes while keeping the same product DNA. This is internal planning only; do not draw scene names or text.' },
];

export const TRY_ON_GENDERS = [
  { key: 'auto', label: 'AI判断', prompt: 'choose the most commercially suitable model gender based on garment category, audience, and style' },
  { key: 'female', label: '女模特', prompt: 'female model; feminine body proportions when appropriate for the garment' },
  { key: 'male', label: '男模特', prompt: 'male model; masculine body proportions when appropriate for the garment' },
  { key: 'kid_girl', label: '女童模特', prompt: 'child girl model; age-appropriate proportions and styling' },
  { key: 'kid_boy', label: '男童模特', prompt: 'child boy model; age-appropriate proportions and styling' },
];

export const TRY_ON_COUNTRIES = [
  { key: 'auto', label: 'AI判断', prompt: 'choose a model nationality/region that best matches the garment and selling scene' },
  { key: 'china', label: '中国', prompt: 'Chinese model with realistic local commercial styling' },
  { key: 'korea', label: '韩国', prompt: 'Korean style model with natural contemporary styling' },
  { key: 'japan', label: '日本', prompt: 'Japanese style model with clean natural styling' },
  { key: 'europe', label: '欧美', prompt: 'European or American model with realistic commercial styling' },
  { key: 'southeast_asia', label: '东南亚', prompt: 'Southeast Asian model with warm natural realism' },
];

export const TRY_ON_AGES = [
  { key: 'auto', label: 'AI判断', prompt: 'choose an age range suitable for the garment audience' },
  { key: '18_22', label: '18-22岁', prompt: '18 to 22 years old' },
  { key: '23_28', label: '23-28岁', prompt: '23 to 28 years old' },
  { key: '29_35', label: '29-35岁', prompt: '29 to 35 years old' },
  { key: '36_45', label: '36-45岁', prompt: '36 to 45 years old' },
  { key: 'kids', label: '儿童', prompt: 'child model, age appropriate and safe commercial styling' },
];

export const TRY_ON_HEIGHTS = [
  { key: 'auto', label: 'AI判断', prompt: 'choose suitable height and proportions based on category and selling point' },
  { key: 'petite', label: '小个子', prompt: 'petite model proportions' },
  { key: 'standard', label: '标准身高', prompt: 'standard commercial model height and proportions' },
  { key: 'tall', label: '高挑', prompt: 'tall model proportions' },
  { key: 'plus', label: '大码友好', prompt: 'plus-size friendly realistic body proportions' },
];

export const TRY_ON_HAIRSTYLES = [
  { key: 'auto', label: 'AI判断', prompt: 'choose hairstyle that best matches garment style and audience' },
  { key: 'black_long_straight', label: '黑长直', prompt: 'natural native black long straight hair with slight flyaways' },
  { key: 'shoulder_wavy', label: '锁骨微卷', prompt: 'shoulder-length slightly wavy hair, natural volume' },
  { key: 'short_clean', label: '清爽短发', prompt: 'clean short hair, natural hairline and flyaways' },
  { key: 'ponytail', label: '马尾', prompt: 'simple ponytail with loose baby hair around hairline' },
];

export const TRY_ON_SKIN_TONES = [
  { key: 'auto', label: 'AI判断', prompt: 'choose skin tone suitable for the model and scene' },
  { key: 'cool_fair', label: '冷白皮', prompt: 'cool fair skin with natural texture, visible pores, not plastic smooth' },
  { key: 'natural_fair', label: '自然白', prompt: 'natural fair skin with subtle skin texture' },
  { key: 'warm', label: '暖肤色', prompt: 'warm skin tone with realistic texture' },
  { key: 'wheat', label: '小麦色', prompt: 'healthy wheat skin tone with realistic natural light' },
  { key: 'deep', label: '深肤色', prompt: 'deep skin tone with realistic texture and natural highlights' },
];

export const TRY_ON_BODY_TYPES = [
  { key: 'auto', label: 'AI判断', prompt: 'choose body type suitable for the garment category and audience' },
  { key: 'slim', label: '纤细匀称', prompt: 'slim and balanced body, realistic natural proportions' },
  { key: 'standard', label: '标准匀称', prompt: 'standard balanced body proportions' },
  { key: 'curvy', label: '微曲线', prompt: 'slightly curvy realistic body proportions' },
  { key: 'athletic', label: '运动感', prompt: 'athletic body proportions, not exaggerated' },
  { key: 'plus', label: '大码', prompt: 'plus-size realistic body proportions, flattering commercial pose' },
];

export const TRY_ON_FACE_SHAPES = [
  { key: 'auto', label: 'AI判断', prompt: 'choose face shape suitable for model style and garment mood' },
  { key: 'oval', label: '鹅蛋脸', prompt: 'oval face, soft facial features' },
  { key: 'round', label: '圆脸', prompt: 'round face, friendly natural expression' },
  { key: 'square', label: '方圆脸', prompt: 'soft square face, natural balanced features' },
  { key: 'sharp', label: '清冷骨相', prompt: 'defined facial structure with relaxed natural expression' },
];

export const TRY_ON_MODEL_STYLES = [
  { key: 'auto', label: 'AI判断', prompt: 'choose model style based on garment analysis and sales scene' },
  { key: 'casual', label: '简约休闲', prompt: 'simple casual commercial styling, relaxed and approachable' },
  { key: 'korean', label: '韩系自然', prompt: 'Korean-inspired natural model mood, clean and gentle' },
  { key: 'commute', label: '通勤气质', prompt: 'commuting elegant model mood, refined but not stiff' },
  { key: 'street', label: '潮流街头', prompt: 'streetwear model mood, confident and natural' },
  { key: 'premium', label: '高级棚拍', prompt: 'premium studio model mood, realistic light and texture' },
];

export const TRY_ON_SCENES = [
  { key: 'auto', label: 'AI判断', prompt: 'choose the most commercially useful scene for this garment' },
  { key: 'white_studio', label: '电商白底', prompt: 'clean ecommerce white or light gray studio background' },
  { key: 'indoor_natural', label: '干净室内', prompt: 'clean indoor background with soft natural light' },
  { key: 'street', label: '街拍', prompt: 'realistic street snapshot scene with natural light' },
  { key: 'commute', label: '通勤场景', prompt: 'modern commuting scene, simple office or city background' },
  { key: 'vacation', label: '度假场景', prompt: 'relaxed vacation scene, bright natural atmosphere' },
  { key: 'kids_lifestyle', label: '童装生活', prompt: 'safe child lifestyle scene, age-appropriate and natural' },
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
