import { Injectable } from '@nestjs/common';

type SuggestionPromptParams = {
  genderGroup?: string;
  category: string;
  material?: string;
  requirements?: string;
  businessDomain?: 'fashion' | 'jewelry' | string;
  selectedStyles?: string[];
  selectedCategories?: string[];
  selectedScenes?: string[];
  selectedMaterials?: string[];
};

@Injectable()
export class SuggestionPromptService {
  buildReshapeSuggestionsPrompt(params: SuggestionPromptParams): string {
    if (params.businessDomain === 'jewelry') {
      return this.buildJewelryReshapeSuggestionsPrompt(params);
    }
    return `你是一位专业的时尚设计师。请根据下面的服装信息，生成 40 种不同的款式改版方案。

重要要求：
- 只输出简体中文。
- 只返回 JSON 字符串数组，不要 Markdown，不要解释文字。
- 每项 15-30 个字，具体、可执行、适合工厂和设计师理解。
- 重点围绕版型、廓形、长度、结构线、领口、袖型、下摆、腰部、分割线等变化。
- 必须适合当前品类、材质和生产逻辑，不要生成不适合落地的方案。
- 40 个方案之间要有明显差异，不要同义重复。

服装信息：
${this.buildBaseInfo(params)}
${this.buildDiversityText(params)}

输出示例：
["改短衣长做高腰比例", "增加箱型宽松廓形", "调整为收腰荷叶下摆"]

请生成 40 种款式改版方案：`;
  }

  buildAddElementSuggestionsPrompt(params: SuggestionPromptParams): string {
    if (params.businessDomain === 'jewelry') {
      return this.buildJewelryAddElementSuggestionsPrompt(params);
    }
    return `你是一位专业的服装商品设计师。请根据下面的服装信息，生成 40 种不同的加点卖点方案。

重要要求：
- 只输出简体中文。
- 只返回 JSON 字符串数组，不要 Markdown，不要解释文字。
- 每项 8-18 个字，短、准、可点击。
- 每项都应该是在原款基础上增加卖点，不是大改版型，也不是单纯换颜色。
- 覆盖图案印花、刺绣、贴布、五金、口袋、拉链、领口、袖口、下摆、腰部细节、拼接、撞色边等方向。
- 必须适合当前品类、材质和生产逻辑，不要生成不适合落地的卖点。
- 40 个方案之间要有明显差异，不要同义重复。

服装信息：
${this.buildBaseInfo(params)}
${this.buildDiversityText(params)}

输出示例：
["胸前小面积刺绣", "袖口撞色织带", "下摆抽绳细节"]

请生成 40 种加点卖点方案：`;
  }

  private buildJewelryReshapeSuggestionsPrompt(params: SuggestionPromptParams): string {
    return `你是一位专业的首饰商品设计师和首饰工艺顾问。请根据下面的首饰信息，生成 40 种不同的首饰改款方案。

重要要求：
- 只输出简体中文。
- 只返回 JSON 字符串数组，不要 Markdown，不要解释文字。
- 每项 8-22 个字，短、准、可点击，老板一眼能懂。
- 每项都必须是真实首饰可打样方向，不要写服装词，不要出现领口、袖口、下摆、腰线、面料、版型等服饰术语。
- 围绕首饰结构、比例、主石/副石、链条、扣头、连接环、开合结构、镶嵌方式、金属色、表面工艺、吊坠/戒面/耳坠/链节/发夹结构等变化。
- 必须适合当前首饰品类：戒指、项链、耳饰、手链、胸针、发饰、套装要分别给适合该品类的改法。
- 40 个方案之间要有明显差异，不要同义重复，不要只换颜色。

首饰信息：
${this.buildBaseInfo(params)}
${this.buildDiversityText(params)}

品类参考：
- 戒指：戒臂、戒面、主石、副石、爪镶、包镶、开口、叠戴、宽窄、戒圈比例。
- 项链：吊坠、链型、链长、扣头、连接环、主石比例、Y链、多层链、吊坠层次。
- 耳饰：耳钉、耳坠、耳圈、耳夹、垂坠长度、不对称、耳骨夹、流苏。
- 手链：链节、串珠、吊牌、调节扣、开口镯、叠戴、编织、主装饰位。
- 胸针：别针结构、主体轮廓、花型/动物/几何、珐琅、镶石、挂链。
- 发饰：发夹、发箍、抓夹、发梳、珍珠排布、花朵结构、流苏。
- 套装：同元素延展、主次款、项链配耳饰、戒指配手链、礼盒套组。

输出示例：
["主石放大做利润款", "链条改细蛇骨链", "吊坠加一圈副石"]

请生成 40 种首饰改款方案：`;
  }

  private buildJewelryAddElementSuggestionsPrompt(params: SuggestionPromptParams): string {
    return `你是一位专业的首饰商品设计师和直播电商选品顾问。请根据下面的首饰信息，生成 40 种不同的首饰加卖点方案。

重要要求：
- 只输出简体中文。
- 只返回 JSON 字符串数组，不要 Markdown，不要解释文字。
- 每项 6-18 个字，短、准、可点击，适合非专业老板选择。
- 每项都应该是在原首饰基础上增加商业卖点，不是彻底换品类，也不是单纯换颜色。
- 不要写服装词，不要出现领口、袖口、下摆、腰线、面料、版型等服饰术语。
- 覆盖宝石、珍珠、刻字、吊坠、纹理、链条、叠戴、多戴法、礼物寓意、情侣/纪念、节日主题、直播镜头卖点、低成本高级感等方向。
- 必须适合当前首饰品类和生产逻辑，不要推荐无法打样或容易断裂变形的结构。
- 40 个方案之间要有明显差异，不要同义重复。

首饰信息：
${this.buildBaseInfo(params)}
${this.buildDiversityText(params)}

输出示例：
["加可刻字吊牌", "主石周围加副石", "做成情侣寓意款"]

请生成 40 种首饰加卖点方案：`;
  }

  private buildBaseInfo(params: SuggestionPromptParams) {
    const lines = [
      `- 性别/年龄组：${params.genderGroup ? this.getGenderLabel(params.genderGroup) : '未指定'}`,
      `- 品类：${this.getCategoryLabel(params.category)}`,
    ];

    if (params.material) {
      lines.push(`- 材质：${params.material}`);
    }
    if (params.requirements) {
      lines.push(`- 用户需求：${params.requirements}`);
    }

    return lines.join('\n');
  }

  private buildDiversityText(params: SuggestionPromptParams): string {
    const lines: string[] = [];

    if (params.selectedStyles?.length) {
      lines.push(`- 跨风格融合：可结合 ${params.selectedStyles.join('、')} 等风格`);
    }
    if (params.selectedCategories?.length) {
      lines.push(`- 跨品类创新：可参考 ${params.selectedCategories.join('、')} 等品类细节`);
    }
    if (params.selectedScenes?.length) {
      lines.push(`- 场景适配：考虑 ${params.selectedScenes.join('、')} 等使用场景`);
    }
    if (params.selectedMaterials?.length) {
      lines.push(`- 材质变化：可参考 ${params.selectedMaterials.join('、')} 等材质组合`);
    }

    return lines.length ? `\n多样性要求：\n${lines.join('\n')}\n` : '';
  }

  private getGenderLabel(gender: string): string {
    const map: Record<string, string> = {
      men: '男装',
      women: '女装',
      boys: '男童',
      girls: '女童',
      kids: '童装',
      unisex: '中性',
    };
    return map[gender] || gender;
  }

  private getCategoryLabel(category: string): string {
    const map: Record<string, string> = {
      top: '上装',
      bottom: '下装',
      dress: '裙装',
      set: '套装',
      outerwear: '外套',
      jumpsuit: '连体装',
      underwear: '内衣',
      accessory: '配饰',
      ring: '戒指',
      necklace: '项链',
      earring: '耳饰',
      bracelet: '手链',
      brooch: '胸针',
      hair_accessory: '发饰',
    };
    return map[category] || category;
  }
}
