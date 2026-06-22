export type JewelryOption = { key: string; label: string; desc: string; prompt: string };

type JewelryCategory = 'ring' | 'necklace' | 'earring' | 'bracelet' | 'brooch' | 'hair_accessory' | 'set';

const COMMON_PRESERVE: JewelryOption[] = [
  { key: 'outline', label: '主体轮廓', desc: '', prompt: '保留主体轮廓、大小关系和核心识别点' },
  { key: 'gem_color', label: '宝石颜色', desc: '', prompt: '保留宝石、珍珠或装饰件的颜色逻辑' },
  { key: 'setting', label: '镶嵌方式', desc: '', prompt: '保留镶嵌方式、包边、爪镶或固定工艺' },
  { key: 'metal_tone', label: '金属色调', desc: '', prompt: '保留金属色调、光泽和表面处理方向' },
];

const COMMON_CHANGE: JewelryOption[] = [
  { key: 'proportion', label: '比例', desc: '', prompt: '调整主体比例、厚薄、大小关系和视觉重心' },
  { key: 'gem', label: '宝石', desc: '', prompt: '调整宝石大小、颜色、排列、主副石关系或珍珠节奏' },
  { key: 'craft', label: '工艺', desc: '', prompt: '调整镶嵌、雕刻、拉丝、抛光、珐琅或肌理工艺' },
];

const COMMON_SELLING: JewelryOption[] = [
  { key: 'gemstone', label: '宝石吸睛', desc: '', prompt: '增加宝石、珍珠、锆石或彩宝的视觉卖点' },
  { key: 'engraving', label: '刻字纪念', desc: '', prompt: '增加刻字、纪念、定制或情感寓意卖点' },
  { key: 'texture', label: '质感纹理', desc: '', prompt: '增加纹理、雕刻、拉丝、抛光或珐琅质感卖点' },
  { key: 'gift', label: '礼物感', desc: '', prompt: '增加送礼感、节日属性、情侣寓意或礼盒联想' },
];

const COMMON_PHOTO: JewelryOption[] = [
  { key: 'white', label: '白底主图', desc: '', prompt: '白底或浅灰电商商品主图，主体清楚可上架' },
  { key: 'velvet', label: '丝绒托盘', desc: '', prompt: '丝绒托盘或珠宝托盘陈列，高级柔光，突出材质' },
  { key: 'marble', label: '大理石台面', desc: '', prompt: '大理石台面或干净桌面陈列，适合电商详情页' },
  { key: 'gift_box', label: '首饰礼盒', desc: '', prompt: '首饰盒或礼盒陈列，强调送礼感和高级包装' },
  { key: 'live', label: '直播封面', desc: '', prompt: '直播封面或直播间近景展示，商品识别强' },
];

const CATEGORY_OPTIONS: Record<JewelryCategory, {
  preserve: JewelryOption[];
  change: JewelryOption[];
  selling: JewelryOption[];
  photoshoot: JewelryOption[];
  seriesMix: JewelryOption[];
  fusionSources: { body: string; gem: string; structure: string; categoryHint: string };
}> = {
  ring: {
    preserve: [
      ...COMMON_PRESERVE,
      { key: 'ring_band', label: '戒臂结构', desc: '', prompt: '保留戒臂、戒托、开口或闭口佩戴结构' },
      { key: 'ring_face', label: '戒面比例', desc: '', prompt: '保留戒面轮廓、主石位置和手部佩戴尺度' },
    ],
    change: [
      ...COMMON_CHANGE,
      { key: 'ring_band', label: '戒臂/戒托', desc: '', prompt: '调整戒臂宽窄、戒托高度、开口或叠戴结构' },
      { key: 'ring_face', label: '戒面', desc: '', prompt: '调整戒面轮廓、主石包边、围石或装饰层次' },
      { key: 'stacking', label: '叠戴', desc: '', prompt: '增加戒指叠戴、套戒或双层戒臂逻辑' },
    ],
    selling: [
      ...COMMON_SELLING,
      { key: 'stacking', label: '叠戴套戒', desc: '', prompt: '增加叠戴、套戒、开口可调或情侣对戒卖点' },
      { key: 'hand_flattering', label: '显手细', desc: '', prompt: '优化上手比例，让手指显细、显长、镜头更好看' },
    ],
    photoshoot: [
      ...COMMON_PHOTO,
      { key: 'wearing', label: '手部佩戴', desc: '', prompt: '真实手部局部佩戴图，戒指在手指上比例准确' },
      { key: 'ring_stand', label: '戒指支架', desc: '', prompt: '戒指支架、戒枕或戒托陈列，展示戒面和戒臂' },
    ],
    seriesMix: [
      { key: 'same_category', label: '同品类戒指组', desc: '单戒/开口戒/叠戴戒', prompt: '同品类戒指系列：单戒、开口戒、叠戴戒、利润款戒指，保持同一母款 DNA。' },
      { key: 'ring_bracelet', label: '戒指 + 手链', desc: '手部联动套组', prompt: '戒指和手链组合结构：戒指做核心，手链延展同元素，适合连带销售。' },
      { key: 'full_set', label: '全套组合', desc: '戒指带项链/耳饰/手链', prompt: '全套组合结构：戒指、项链、耳饰、手链共享同一主元素和材质语言。' },
      { key: 'cross_category', label: '跨品类延展', desc: '从戒指扩成其他首饰', prompt: '跨品类系列：以戒指母款元素延展到项链、耳饰、手链或胸针。' },
      { key: 'price_ladder', label: '价格梯度', desc: '引流/走量/利润/高价', prompt: '价格梯度系列：低价引流戒、中价走量戒、高利润镶嵌戒、高价质感戒。' },
    ],
    fusionSources: { body: '戒面 / 主体轮廓', gem: '主石 / 副石', structure: '戒臂 / 戒托 / 开口结构', categoryHint: '戒指融合只参考适合手指佩戴的结构，不引入项链链条或耳扣。' },
  },
  necklace: {
    preserve: [
      ...COMMON_PRESERVE,
      { key: 'pendant', label: '吊坠主体', desc: '', prompt: '保留吊坠主体轮廓、挂点和正面识别点' },
      { key: 'chain', label: '项链链条', desc: '', prompt: '保留项链链条、扣头、延长链和连接方式' },
    ],
    change: [
      ...COMMON_CHANGE,
      { key: 'pendant', label: '吊坠', desc: '', prompt: '调整吊坠大小、挂点、层次或正面主视觉' },
      { key: 'chain', label: '链条/扣头', desc: '', prompt: '调整项链链条粗细、链型、扣头或延长链' },
      { key: 'layering', label: '叠戴层次', desc: '', prompt: '增加项链叠戴、双层链或长短链层次' },
    ],
    selling: [
      ...COMMON_SELLING,
      { key: 'pendant_story', label: '吊坠寓意', desc: '', prompt: '增加吊坠造型寓意、符号记忆点或送礼故事' },
      { key: 'layering', label: '叠戴层次', desc: '', prompt: '增加双层链、长短链或叠戴连带销售卖点' },
    ],
    photoshoot: [
      ...COMMON_PHOTO,
      { key: 'wearing', label: '颈部佩戴', desc: '', prompt: '真实颈部、锁骨局部佩戴图，项链垂坠和长度准确' },
      { key: 'bust_stand', label: '项链人台', desc: '', prompt: '项链在人台、颈托或展示架上陈列，展示链长和吊坠' },
    ],
    seriesMix: [
      { key: 'same_category', label: '同品类项链组', desc: '短链/长链/吊坠/叠戴', prompt: '同品类项链系列：短链、长链、吊坠链、叠戴链，保持同一母款 DNA。' },
      { key: 'necklace_earring', label: '项链 + 耳饰', desc: '最常见套组', prompt: '项链和耳饰组合结构：吊坠与耳饰共享主元素，适合礼盒和套装销售。' },
      { key: 'full_set', label: '全套组合', desc: '项链带耳饰/戒指/手链', prompt: '全套组合结构：项链、耳饰、戒指、手链共享同一主元素和材质语言。' },
      { key: 'cross_category', label: '跨品类延展', desc: '从项链扩成其他首饰', prompt: '跨品类系列：以项链吊坠元素延展到耳饰、戒指、手链或胸针。' },
      { key: 'price_ladder', label: '价格梯度', desc: '引流/走量/利润/高价', prompt: '价格梯度系列：低价小吊坠、中价走量链、高利润镶嵌链、高价质感项链。' },
    ],
    fusionSources: { body: '吊坠 / 主体轮廓', gem: '主石 / 宝石颜色', structure: '链条 / 扣头 / 延长链', categoryHint: '项链融合重点参考吊坠、链型和扣头，不使用戒臂或耳针结构。' },
  },
  earring: {
    preserve: [
      ...COMMON_PRESERVE,
      { key: 'ear_fixing', label: '耳针/耳扣', desc: '', prompt: '保留耳针、耳扣、夹耳或耳钩固定方式' },
      { key: 'drop_length', label: '垂坠长度', desc: '', prompt: '保留耳饰垂坠长度、左右成对关系和耳部比例' },
    ],
    change: [
      ...COMMON_CHANGE,
      { key: 'ear_fixing', label: '耳针/耳扣', desc: '', prompt: '调整耳针、耳扣、夹耳、耳钩或固定方式' },
      { key: 'drop_length', label: '垂坠', desc: '', prompt: '调整耳饰垂坠长度、动感连接或耳下比例' },
      { key: 'pair_balance', label: '成对关系', desc: '', prompt: '调整左右对称、非对称或成对销售结构' },
    ],
    selling: [
      ...COMMON_SELLING,
      { key: 'face_flattering', label: '修饰脸型', desc: '', prompt: '优化耳部佩戴比例，修饰脸型和脖颈线条' },
      { key: 'pair_combo', label: '成对/组合', desc: '', prompt: '增加耳钉耳坠组合、耳骨夹或多戴法卖点' },
    ],
    photoshoot: [
      ...COMMON_PHOTO,
      { key: 'wearing', label: '耳部佩戴', desc: '', prompt: '真实耳部或侧脸局部佩戴图，耳饰位置和比例准确' },
      { key: 'earring_stand', label: '耳饰架', desc: '', prompt: '耳饰展示架、耳钉卡或透明支架陈列，展示成对关系' },
    ],
    seriesMix: [
      { key: 'same_category', label: '同品类耳饰组', desc: '耳钉/耳坠/耳夹/套组', prompt: '同品类耳饰系列：耳钉、耳坠、耳夹、利润款耳饰，保持同一母款 DNA。' },
      { key: 'necklace_earring', label: '项链 + 耳饰', desc: '礼盒套组', prompt: '项链和耳饰组合结构：耳饰做主视觉，项链呼应同元素，适合礼盒销售。' },
      { key: 'full_set', label: '全套组合', desc: '耳饰带项链/戒指/手链', prompt: '全套组合结构：耳饰、项链、戒指、手链共享同一主元素和材质语言。' },
      { key: 'cross_category', label: '跨品类延展', desc: '从耳饰扩成其他首饰', prompt: '跨品类系列：以耳饰元素延展到项链、戒指、手链或胸针。' },
      { key: 'price_ladder', label: '价格梯度', desc: '引流/走量/利润/高价', prompt: '价格梯度系列：低价耳钉、中价耳坠、高利润镶嵌耳饰、高价质感耳饰。' },
    ],
    fusionSources: { body: '耳饰主体轮廓', gem: '主石 / 珍珠 / 装饰色', structure: '耳针 / 耳扣 / 耳钩 / 垂坠', categoryHint: '耳饰融合重点参考耳部固定和成对关系，不引入项链扣头或戒臂。' },
  },
  bracelet: {
    preserve: [
      ...COMMON_PRESERVE,
      { key: 'chain_link', label: '链节结构', desc: '', prompt: '保留手链链节、珠串、开合或调节结构' },
      { key: 'wrist_fit', label: '腕部比例', desc: '', prompt: '保留腕部佩戴弧度、长度和垂坠比例' },
    ],
    change: [
      ...COMMON_CHANGE,
      { key: 'chain_link', label: '链节/珠串', desc: '', prompt: '调整手链链节、珠串、宽窄或连接节奏' },
      { key: 'clasp', label: '扣头/调节', desc: '', prompt: '调整扣头、延长链、抽拉或可调节结构' },
      { key: 'charm', label: '吊饰', desc: '', prompt: '增加手链吊饰、挂牌或局部垂坠点' },
    ],
    selling: [
      ...COMMON_SELLING,
      { key: 'adjustable', label: '可调节', desc: '', prompt: '增加可调节、弹力、抽拉或多尺寸适配卖点' },
      { key: 'stacking', label: '叠戴手链', desc: '', prompt: '增加叠戴、组合手链或手部联动销售卖点' },
    ],
    photoshoot: [
      ...COMMON_PHOTO,
      { key: 'wearing', label: '腕部佩戴', desc: '', prompt: '真实腕部局部佩戴图，手链弧度和尺寸准确' },
      { key: 'bracelet_roll', label: '手链圆筒', desc: '', prompt: '手链圆筒、腕枕或平铺陈列，展示链节和扣头' },
    ],
    seriesMix: [
      { key: 'same_category', label: '同品类手链组', desc: '链式/珠串/开口/叠戴', prompt: '同品类手链系列：链式、珠串、开口、利润款手链，保持同一母款 DNA。' },
      { key: 'ring_bracelet', label: '戒指 + 手链', desc: '手部联动套组', prompt: '戒指和手链组合结构：手链做主体，戒指呼应同元素，适合手部套组销售。' },
      { key: 'full_set', label: '全套组合', desc: '手链带项链/耳饰/戒指', prompt: '全套组合结构：手链、项链、耳饰、戒指共享同一主元素和材质语言。' },
      { key: 'cross_category', label: '跨品类延展', desc: '从手链扩成其他首饰', prompt: '跨品类系列：以手链元素延展到戒指、项链、耳饰或胸针。' },
      { key: 'price_ladder', label: '价格梯度', desc: '引流/走量/利润/高价', prompt: '价格梯度系列：低价基础链、中价走量手链、高利润镶嵌手链、高价质感手链。' },
    ],
    fusionSources: { body: '手链主体轮廓', gem: '主石 / 珠子 / 装饰色', structure: '链节 / 扣头 / 调节结构', categoryHint: '手链融合重点参考腕部佩戴弧度、链节和扣头，不使用项链长度逻辑。' },
  },
  brooch: {
    preserve: [
      ...COMMON_PRESERVE,
      { key: 'pin_back', label: '别针背扣', desc: '', prompt: '保留胸针别针、背扣、固定方向和佩戴安全性' },
      { key: 'motif', label: '胸针图案', desc: '', prompt: '保留胸针图案轮廓、徽章感或胸前装饰识别点' },
    ],
    change: [
      ...COMMON_CHANGE,
      { key: 'motif', label: '图案主体', desc: '', prompt: '调整胸针图案主体、徽章轮廓或层次结构' },
      { key: 'pin_back', label: '背扣/别针', desc: '', prompt: '调整别针背扣、固定方向或佩戴稳定结构' },
      { key: 'chain_accent', label: '短挂链', desc: '', prompt: '增加胸针专用短挂链或垂坠装饰，不做项链链条' },
    ],
    selling: [
      ...COMMON_SELLING,
      { key: 'lapel_focus', label: '胸前点睛', desc: '', prompt: '增加西装、外套、围巾等胸前点睛搭配卖点' },
      { key: 'badge_story', label: '徽章故事', desc: '', prompt: '增加徽章、纪念、身份感或收藏属性卖点' },
    ],
    photoshoot: [
      ...COMMON_PHOTO,
      { key: 'wearing', label: '领口佩戴', desc: '', prompt: '真实领口、翻领或围巾局部佩戴图，胸针固定自然' },
      { key: 'pin_display', label: '胸针展示板', desc: '', prompt: '胸针展示板、绒布板或平铺陈列，展示背扣和正面图案' },
    ],
    seriesMix: [
      { key: 'same_category', label: '同品类胸针组', desc: '徽章/花型/动物/礼品', prompt: '同品类胸针系列：徽章款、花型款、动物款、利润款胸针，保持同一母款 DNA。' },
      { key: 'cross_category', label: '跨品类延展', desc: '胸针元素扩到项链/耳饰', prompt: '跨品类系列：以胸针图案元素延展到项链、耳饰、戒指或发饰。' },
      { key: 'full_set', label: '礼品套装', desc: '胸针带项链/耳饰/发饰', prompt: '礼品套装结构：胸针、项链、耳饰或发饰共享同一图案语言。' },
      { key: 'scene_series', label: '场景系列', desc: '通勤/节日/礼服/收藏', prompt: '场景系列：通勤翻领、节日礼物、礼服点缀、收藏纪念四种角色。' },
      { key: 'price_ladder', label: '价格梯度', desc: '引流/走量/利润/高价', prompt: '价格梯度系列：低价徽章、中价走量胸针、高利润镶嵌胸针、高价收藏胸针。' },
    ],
    fusionSources: { body: '胸针主体图案', gem: '宝石 / 珐琅 / 金属色', structure: '别针 / 背扣 / 短挂链', categoryHint: '胸针融合重点参考别针固定和胸前装饰，不生成项链链条或戒臂。' },
  },
  hair_accessory: {
    preserve: [
      ...COMMON_PRESERVE,
      { key: 'hair_fixing', label: '固定结构', desc: '', prompt: '保留发夹、发箍、抓夹、发梳或皮筋固定结构' },
      { key: 'hair_scale', label: '头部比例', desc: '', prompt: '保留头部佩戴尺度、弧度和装饰位置' },
    ],
    change: [
      ...COMMON_CHANGE,
      { key: 'hair_fixing', label: '夹体/发箍', desc: '', prompt: '调整发夹、发箍、抓夹、发梳或皮筋固定结构' },
      { key: 'bow_flower', label: '蝴蝶结/花型', desc: '', prompt: '调整蝴蝶结、花型、叶片或头部装饰主体' },
      { key: 'comfort', label: '佩戴舒适', desc: '', prompt: '优化防滑、轻量、弧度或不夹头的佩戴结构' },
    ],
    selling: [
      ...COMMON_SELLING,
      { key: 'hair_style', label: '造型感', desc: '', prompt: '增加盘发、半扎发、通勤或节日造型卖点' },
      { key: 'comfort', label: '舒适防滑', desc: '', prompt: '增加防滑、轻量、不夹头或多发量适配卖点' },
    ],
    photoshoot: [
      ...COMMON_PHOTO,
      { key: 'wearing', label: '头发佩戴', desc: '', prompt: '真实头发或侧头局部佩戴图，发饰固定自然' },
      { key: 'hair_display', label: '发饰陈列', desc: '', prompt: '发饰支架、发箍架或干净平铺陈列，展示夹体和正面装饰' },
    ],
    seriesMix: [
      { key: 'same_category', label: '同品类发饰组', desc: '发夹/发箍/抓夹/发梳', prompt: '同品类发饰系列：发夹、发箍、抓夹、发梳，保持同一母款 DNA。' },
      { key: 'cross_category', label: '跨品类延展', desc: '发饰元素扩到耳饰/胸针', prompt: '跨品类系列：以发饰元素延展到耳饰、胸针、项链或手链。' },
      { key: 'full_set', label: '造型套装', desc: '发饰带耳饰/胸针', prompt: '造型套装结构：发饰、耳饰、胸针共享同一图案语言，适合节日造型。' },
      { key: 'scene_series', label: '场景系列', desc: '通勤/约会/节日/童趣', prompt: '场景系列：通勤、约会、节日、甜美童趣四种角色。' },
      { key: 'price_ladder', label: '价格梯度', desc: '引流/走量/利润/高价', prompt: '价格梯度系列：低价基础发夹、中价走量发饰、高利润精致发饰、高价礼品发饰。' },
    ],
    fusionSources: { body: '发饰主体装饰', gem: '珍珠 / 宝石 / 装饰色', structure: '夹体 / 发箍 / 抓夹 / 固定方式', categoryHint: '发饰融合重点参考头发固定结构和头部比例，不生成项链或戒指结构。' },
  },
  set: {
    preserve: [
      ...COMMON_PRESERVE,
      { key: 'set_relation', label: '套装关系', desc: '', prompt: '保留套装中项链、耳饰、戒指、手链等配套关系' },
      { key: 'shared_motif', label: '统一元素', desc: '', prompt: '保留套装共享主元素、材质语言和视觉节奏' },
    ],
    change: [
      ...COMMON_CHANGE,
      { key: 'set_relation', label: '组合关系', desc: '', prompt: '调整套装中单品组合、主次关系和配套节奏' },
      { key: 'shared_motif', label: '统一元素', desc: '', prompt: '调整套装共享图案、宝石、金属色或装饰节奏' },
      { key: 'wearing_set', label: '佩戴套组', desc: '', prompt: '优化项链、耳饰、戒指、手链之间的佩戴协调度' },
    ],
    selling: [
      ...COMMON_SELLING,
      { key: 'gift_set', label: '礼盒套装', desc: '', prompt: '增加礼盒套装、成套送礼或婚礼纪念卖点' },
      { key: 'bundle_value', label: '连带加购', desc: '', prompt: '增加多件组合、加购、拆卖或套餐价值卖点' },
    ],
    photoshoot: [
      ...COMMON_PHOTO,
      { key: 'wearing', label: '套装佩戴', desc: '', prompt: '真实局部套装佩戴图，按套装构成展示颈部、耳部、手部或腕部' },
      { key: 'set_layout', label: '套装平铺', desc: '', prompt: '套装礼盒、托盘或整组平铺陈列，展示组合关系' },
    ],
    seriesMix: [
      { key: 'same_category', label: '套装变体组', desc: '同套装不同版本', prompt: '套装变体系列：基础套装、走量套装、利润套装、形象套装，保持同一母款 DNA。' },
      { key: 'necklace_earring', label: '项链 + 耳饰', desc: '核心礼盒组', prompt: '项链和耳饰组合结构：作为套装核心两件，保持统一元素和比例。' },
      { key: 'ring_bracelet', label: '戒指 + 手链', desc: '手部联动组', prompt: '戒指和手链组合结构：手部套组联动，适合连带销售。' },
      { key: 'full_set', label: '全套组合', desc: '项链/耳饰/戒指/手链', prompt: '全套组合结构：项链、耳饰、戒指、手链四件套，统一主元素和价格层次。' },
      { key: 'price_ladder', label: '价格梯度', desc: '入门/标准/利润/高价', prompt: '价格梯度系列：入门两件套、标准三件套、利润四件套、高价礼盒套装。' },
    ],
    fusionSources: { body: '套装主元素', gem: '宝石 / 珍珠 / 金属色逻辑', structure: '单品组合 / 配套关系', categoryHint: '套装融合重点参考多件首饰之间的统一关系，单品结构按各自品类成立。' },
  },
};

const getCategoryConfig = (category: string) => CATEGORY_OPTIONS[(category as JewelryCategory) || 'ring'] || CATEGORY_OPTIONS.ring;

export const getJewelryPreserveOptions = (category: string) => getCategoryConfig(category).preserve;
export const getJewelryChangeOptions = (category: string) => getCategoryConfig(category).change;
export const getJewelrySellingOptions = (category: string) => getCategoryConfig(category).selling;
export const getJewelryPhotoSceneOptions = (category: string) => getCategoryConfig(category).photoshoot;
export const getJewelrySeriesMixOptions = (category: string) => getCategoryConfig(category).seriesMix;
export const getJewelryFusionSourceLabels = (category: string) => getCategoryConfig(category).fusionSources;
