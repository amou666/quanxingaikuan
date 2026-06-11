import { Injectable } from '@nestjs/common';

type SuggestionPromptParams = {
  genderGroup?: string;
  category: string;
  material?: string;
  requirements?: string;
  selectedStyles?: string[];
  selectedCategories?: string[];
  selectedScenes?: string[];
  selectedMaterials?: string[];
};

@Injectable()
export class SuggestionPromptService {
  buildReshapeSuggestionsPrompt(params: SuggestionPromptParams): string {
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
    };
    return map[category] || category;
  }
}
