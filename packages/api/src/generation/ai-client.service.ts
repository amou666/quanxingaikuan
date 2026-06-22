import { Injectable, Logger } from '@nestjs/common';
import * as dotenv from 'dotenv';
import * as path from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { ApiKeyVaultService } from '../common/api-key-vault.service';

dotenv.config({ path: path.resolve(__dirname, '../../../../.env') });

type AiProvider = 'apiyi' | 'toapis' | 'custom';

type AiProviderConfig = {
  provider: AiProvider;
  baseUrl: string;
  apiKey: string;
  endpoint: string;
  model: string;
};

class NoImageCandidateError extends Error {}

@Injectable()
export class AiClientService {
  private readonly logger = new Logger(AiClientService.name);
  private static readonly TEXT_TIMEOUT_MS = 120_000;
  private static readonly IMAGE_TIMEOUT_MS = 180_000;
  private static readonly DOWNLOAD_TIMEOUT_MS = 60_000;

  constructor(
    private prisma: PrismaService,
    private apiKeyVault: ApiKeyVaultService,
  ) {}

  private async resolveProviderConfig(kind: 'vision' | 'image', userId?: number): Promise<AiProviderConfig> {
    const prefix = kind === 'vision' ? 'VISION' : 'IMAGE';
    const explicitProvider = this.normalizeProvider(process.env[`${prefix}_PROVIDER`]);
    const explicitBaseUrl = process.env[`${prefix}_BASE_URL`];
    const explicitApiKey = process.env[`${prefix}_API_KEY`];

    if (explicitProvider) {
      const baseUrl = explicitBaseUrl || this.defaultBaseUrlForProvider(explicitProvider);
      return {
        provider: explicitProvider,
        baseUrl,
        apiKey: await this.apiKeyForProvider(explicitProvider, explicitApiKey || this.defaultApiKeyForProvider(explicitProvider), userId),
        endpoint: this.defaultEndpointForProvider(explicitProvider, kind, baseUrl),
        model: this.defaultModelForProvider(explicitProvider, kind),
      };
    }

    if (explicitBaseUrl || explicitApiKey) {
      const provider = this.providerFromBaseUrl(explicitBaseUrl || '') || 'custom';
      return {
        provider,
        baseUrl: explicitBaseUrl || this.defaultBaseUrlForProvider(provider),
        apiKey: await this.apiKeyForProvider(provider, explicitApiKey || this.defaultApiKeyForProvider(provider), userId),
        endpoint: this.defaultEndpointForProvider(provider, kind, explicitBaseUrl),
        model: this.defaultModelForProvider(provider, kind),
      };
    }

    if (kind === 'vision') {
      if (process.env.APIYI_API_KEY) {
        const baseUrl = this.defaultBaseUrlForProvider('apiyi');
        return {
          provider: 'apiyi',
          baseUrl,
          apiKey: await this.apiKeyForProvider('apiyi', process.env.APIYI_API_KEY, userId),
          endpoint: this.defaultEndpointForProvider('apiyi', kind, baseUrl),
          model: this.defaultModelForProvider('apiyi', kind),
        };
      }
      const baseUrl = this.defaultBaseUrlForProvider('toapis');
      return {
        provider: 'toapis',
        baseUrl,
        apiKey: await this.apiKeyForProvider('toapis', process.env.TOAPIS_API_KEY || '', userId),
        endpoint: this.defaultEndpointForProvider('toapis', kind, baseUrl),
        model: this.defaultModelForProvider('toapis', kind),
      };
    }

    if (process.env.TOAPIS_API_KEY) {
      const baseUrl = this.defaultBaseUrlForProvider('toapis');
      return {
        provider: 'toapis',
        baseUrl,
        apiKey: await this.apiKeyForProvider('toapis', process.env.TOAPIS_API_KEY, userId),
        endpoint: this.defaultEndpointForProvider('toapis', kind, baseUrl),
        model: this.defaultModelForProvider('toapis', kind),
      };
    }
    const baseUrl = this.defaultBaseUrlForProvider('apiyi');
    return {
      provider: 'apiyi',
      baseUrl,
      apiKey: await this.apiKeyForProvider('apiyi', process.env.APIYI_API_KEY || '', userId),
      endpoint: this.defaultEndpointForProvider('apiyi', kind, baseUrl),
      model: this.defaultModelForProvider('apiyi', kind),
    };
  }

  private async resolveActiveConfig(kind: 'vision' | 'image', userId?: number): Promise<AiProviderConfig> {
    const type = kind === 'vision' ? 'vision' : 'image_generation';
    const model = await this.prisma.modelConfig.findFirst({
      where: { type, isEnabled: true },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    });

    if (!model) {
      const configuredCount = await this.prisma.modelConfig.count({ where: { type } });
      if (configuredCount > 0) {
        throw new Error(`${kind === 'vision' ? 'AI 分析' : '生图'}模型未启用，请在后台模型设置中启用一个可用模型`);
      }
      return this.resolveProviderConfig(kind, userId);
    }

    const provider = this.normalizeProvider(model.provider) || this.providerFromBaseUrl(model.endpoint) || 'custom';
    const baseUrl = this.baseUrlFromEndpoint(model.endpoint) || this.defaultBaseUrlForProvider(provider);
    return {
      provider,
      baseUrl,
      endpoint: model.endpoint || this.defaultEndpointForProvider(provider, kind, baseUrl),
      apiKey: await this.apiKeyForActiveModel(provider, kind, userId),
      model: this.normalizeModelNameForProvider(model.name, provider, kind),
    };
  }

  private async apiKeyForActiveModel(provider: AiProvider, kind: 'vision' | 'image', userId?: number) {
    const userApiKey = await this.apiKeyVault.getUserApiKey(userId, provider);
    if (userApiKey) return userApiKey;

    const prefix = kind === 'vision' ? 'VISION' : 'IMAGE';
    const scopedProvider = this.normalizeProvider(process.env[`${prefix}_PROVIDER`]);
    const scopedApiKey = process.env[`${prefix}_API_KEY`];

    if (scopedApiKey && (scopedProvider === provider || provider === 'custom')) {
      return scopedApiKey;
    }

    return this.defaultApiKeyForProvider(provider);
  }

  private async apiKeyForProvider(provider: AiProvider, fallback: string, userId?: number) {
    const userApiKey = await this.apiKeyVault.getUserApiKey(userId, provider);
    return userApiKey || fallback;
  }

  private assertApiKey(config: AiProviderConfig, label: string) {
    if (!config.apiKey) {
      throw new Error(`${label} provider "${config.provider}" API key is not configured`);
    }
  }

  private normalizeProvider(value?: string): AiProvider | null {
    const normalized = value?.trim().toLowerCase();
    if (normalized === 'apiyi' || normalized === 'toapis' || normalized === 'custom') {
      return normalized;
    }
    return null;
  }

  private providerFromBaseUrl(baseUrl: string): AiProvider | null {
    if (baseUrl.includes('apiyi.com')) return 'apiyi';
    if (baseUrl.includes('toapis.com')) return 'toapis';
    return null;
  }

  private defaultBaseUrlForProvider(provider: AiProvider) {
    if (provider === 'apiyi') return process.env.APIYI_BASE_URL || 'https://api.apiyi.com/v1';
    if (provider === 'toapis') return process.env.TOAPIS_BASE_URL || 'https://toapis.com/v1';
    return process.env.CUSTOM_BASE_URL || 'https://api.openai.com/v1';
  }

  private defaultApiKeyForProvider(provider: AiProvider) {
    if (provider === 'apiyi') return process.env.APIYI_API_KEY || '';
    if (provider === 'toapis') return process.env.TOAPIS_API_KEY || '';
    return process.env.CUSTOM_API_KEY || '';
  }

  private defaultEndpointForProvider(provider: AiProvider, kind: 'vision' | 'image', baseUrl = this.defaultBaseUrlForProvider(provider)) {
    const suffix = kind === 'vision' ? '/chat/completions' : '/images/generations';
    return `${baseUrl.replace(/\/$/, '')}${suffix}`;
  }

  private chatEndpointForConfig(config: AiProviderConfig) {
    return `${config.baseUrl.replace(/\/$/, '')}/chat/completions`;
  }

  private baseUrlFromEndpoint(endpoint: string) {
    return endpoint
      .replace(/\/chat\/completions\/?$/, '')
      .replace(/\/images\/generations\/?$/, '')
      .replace(/\/$/, '');
  }

  private defaultModelForProvider(provider: AiProvider, kind: 'vision' | 'image') {
    if (kind === 'vision') {
      return provider === 'apiyi' ? 'nano-banana-2' : 'nano_banana_2';
    }
    return provider === 'apiyi' ? 'gpt-image-2-all' : 'gpt-image-2';
  }

  private normalizeModelNameForProvider(model: string, provider: AiProvider, kind: 'vision' | 'image') {
    if (provider === 'apiyi' && model === 'nano_banana_2') return 'nano-banana-2';
    if (provider === 'toapis' && model === 'nano-banana-2') return 'nano_banana_2';
    return model || this.defaultModelForProvider(provider, kind);
  }

  private isChatImageGenerationModel(config: AiProviderConfig) {
    const model = config.model.toLowerCase();
    return model.includes('banana');
  }

  private async fetchWithTimeout(url: string, init: RequestInit = {}, timeoutMs: number, label: string) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
      return await fetch(url, {
        ...init,
        signal: controller.signal,
      });
    } catch (error: any) {
      if (error?.name === 'AbortError') {
        throw new Error(`${label} timeout after ${Math.round(timeoutMs / 1000)}s`);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
    }
  }

  private fallbackImageAnalysis(content?: string) {
    return {
      category: 'top',
      silhouette: 'unknown',
      color: 'unknown',
      material: 'unknown',
      style: 'unknown',
      elements: [],
      modifiableParts: [],
      recommendedElements: [],
      recommendedColors: [],
      stylingElements: ['简约鞋履', '干净配饰', '同色系基础搭配'],
      modelSuggestions: ['AI判断适合人群', '自然真实商业模特', '松弛自然神态'],
      sceneSuggestions: ['电商白底', '干净室内', '自然街拍'],
      summary: content?.trim().slice(0, 500) || 'Analysis failed',
    };
  }

  private escapeControlCharsInJsonStrings(json: string) {
    let result = '';
    let inString = false;
    let escaped = false;

    for (const char of json) {
      if (escaped) {
        result += char;
        escaped = false;
        continue;
      }

      if (char === '\\') {
        result += char;
        escaped = true;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        result += char;
        continue;
      }

      if (inString) {
        if (char === '\n') {
          result += '\\n';
          continue;
        }
        if (char === '\r') {
          result += '\\r';
          continue;
        }
        if (char === '\t') {
          result += '\\t';
          continue;
        }
        if (char.charCodeAt(0) < 32) {
          continue;
        }
      }

      result += char;
    }

    return result;
  }

  private parseJsonObject(content: string, context: string) {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    const jsonText = jsonMatch ? jsonMatch[0] : content;

    try {
      return JSON.parse(jsonText);
    } catch (firstError: any) {
      try {
        return JSON.parse(this.escapeControlCharsInJsonStrings(jsonText));
      } catch (secondError: any) {
        this.logger.warn(
          `${context} JSON parse failed: ${secondError.message}; original error: ${firstError.message}`,
        );
        return null;
      }
    }
  }

  private normalizeImageAnalysis(analysis: any) {
    const normalized = analysis && typeof analysis === 'object' ? analysis : {};
    const category = String(normalized.category || 'top').toLowerCase();

    return {
      category: ['top', 'bottom', 'dress', 'set', 'outerwear', 'jumpsuit', 'underwear', 'accessory'].includes(category)
        ? category
        : 'top',
      silhouette: normalized.silhouette || 'unknown',
      color: normalized.color || 'unknown',
      material: normalized.material || 'unknown',
      style: normalized.style || 'unknown',
      elements: Array.isArray(normalized.elements) ? normalized.elements : [],
      modifiableParts: Array.isArray(normalized.modifiableParts) ? normalized.modifiableParts : [],
      recommendedElements: Array.isArray(normalized.recommendedElements) ? normalized.recommendedElements : [],
      stylingElements: Array.isArray(normalized.stylingElements) ? normalized.stylingElements : [],
      modelSuggestions: Array.isArray(normalized.modelSuggestions) ? normalized.modelSuggestions : [],
      sceneSuggestions: Array.isArray(normalized.sceneSuggestions) ? normalized.sceneSuggestions : [],
      recommendedColors: Array.isArray(normalized.recommendedColors) && normalized.recommendedColors.length > 0
        ? normalized.recommendedColors.slice(0, 4)
        : [
            '海军蓝 / PANTONE 19-4023 TCX',
            '酒红色 / PANTONE 19-1655 TCX',
            '橄榄绿 / PANTONE 18-0228 TCX',
            '暖灰色 / PANTONE 17-4402 TCX',
          ],
      summary: normalized.summary || 'Image analysis completed',
    };
  }

  async getActiveModelName(kind: 'vision' | 'image', userId?: number) {
    const config = await this.resolveActiveConfig(kind, userId);
    return config.model;
  }

  async getActiveProviderName(kind: 'vision' | 'image', userId?: number) {
    const config = await this.resolveActiveConfig(kind, userId);
    return config.provider;
  }

  async analyzeImage(imageDataUrl: string, userId?: number, businessDomain: 'fashion' | 'jewelry' | string = 'fashion'): Promise<any> {
    const isJewelry = businessDomain === 'jewelry';
    const systemPrompt = isJewelry
      ? `You are a professional jewelry product analyst. Analyze the jewelry image and return a JSON object with the following structure. Return ONLY valid JSON, no markdown or extra text:
{
  "category": "ring|necklace|earring|bracelet|brooch|hair_accessory|set|other",
  "silhouette": "description of the jewelry shape and structure",
  "color": "main metal color and gemstone colors",
  "material": "metal, gemstone, pearl, enamel, setting or craft description",
  "style": "style description",
  "elements": ["jewelry detail 1", "jewelry detail 2"],
  "modifiableParts": ["part that can be modified 1", "part 2"],
  "recommendedElements": ["recommended add-on jewelry element 1", "element 2"],
  "stylingElements": ["display or wearing context 1", "context 2", "context 3"],
  "modelSuggestions": ["local model close-up suggestion 1", "suggestion 2"],
  "sceneSuggestions": ["jewelry photoshoot scene 1", "scene 2", "scene 3"],
  "recommendedColors": ["metal/gem color option 1", "option 2", "option 3", "option 4"],
  "summary": "one sentence overall jewelry description"
}

Do not describe clothing-specific parts such as collar, sleeve, hem, fabric, garment, or outfit unless they physically appear as background noise. Focus on jewelry category, shape, metal tone, gemstones, setting, chain/link structure, surface finish, craft and commercial display potential.`
      : `You are a professional fashion analyst. Analyze the clothing image and return a JSON object with the following structure. Return ONLY valid JSON, no markdown or extra text:
{
  "category": "top|bottom|dress|set|outerwear|jumpsuit|underwear|accessory",
  "silhouette": "description of the silhouette/shape",
  "color": "main color description",
  "material": "material/fabric description",
  "style": "style description",
  "elements": ["detail element 1", "detail element 2"],
  "modifiableParts": ["part that can be modified 1", "part 2"],
  "recommendedElements": ["recommended add-on element 1", "element 2"],
  "stylingElements": ["matching item or styling element 1", "styling element 2", "styling element 3"],
  "modelSuggestions": ["specific suitable model direction 1", "model direction 2"],
  "sceneSuggestions": ["try-on scene 1", "try-on scene 2", "try-on scene 3"],
  "recommendedColors": [
    "中文名 / PANTONE xx-xxxx TCX",
    "中文名 / PANTONE xx-xxxx TCX",
    "中文名 / PANTONE xx-xxxx TCX",
    "中文名 / PANTONE xx-xxxx TCX"
  ],
  "summary": "one sentence overall description"
}

Category decision rules:
- Return "set" when the image shows a coordinated outfit, matching top-and-bottom set, suit set, two-piece set, or an upper/lower garment combination intended to be designed and sold together.
- If a set is present, do not return "top" merely because the upper garment is larger or more visually prominent.
- For "set", describe both pieces and their relationship in summary, silhouette, elements, and modifiableParts.

For recommendedColors, choose exactly 4 garment recolor options that suit the clothing category, material, original color, style, seasonality, and commercial appeal. Use Chinese color names (e.g. 酒红色, 雾霾蓝, 奶油白). Use only valid PANTONE Fashion, Home + Interiors TCX codes (format: xx-xxxx where xx is 11-19). Ensure the 4 colors are visually distinct from each other, not just slight shade variations. Avoid colors too close to the original color unless they create a useful commercial variant.`;

    try {
      const config = await this.resolveActiveConfig('vision', userId);
      this.assertApiKey(config, 'Vision analysis');

      if (config.provider === 'toapis') {
        const response = await this.fetchWithTimeout(config.endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${config.apiKey}`,
          },
          body: JSON.stringify({
            model: config.model,
            messages: [
              {
                role: 'user',
                content: [
                  {
                    type: 'text',
                    text: isJewelry
                      ? 'Analyze jewelry. Return JSON: {"category":"ring|necklace|earring|bracelet|brooch|hair_accessory|set|other","silhouette":"","color":"","material":"","style":"","elements":[],"modifiableParts":[],"recommendedElements":[],"stylingElements":["展示/佩戴建议1","展示/佩戴建议2","展示/佩戴建议3"],"modelSuggestions":["局部佩戴建议1","局部佩戴建议2"],"sceneSuggestions":["首饰实拍场景1","首饰实拍场景2","首饰实拍场景3"],"recommendedColors":["金属/宝石颜色1","金属/宝石颜色2","金属/宝石颜色3","金属/宝石颜色4"],"summary":""}. Return JSON only. Do not use clothing terms.'
                      : 'Analyze garment. Return JSON: {"category":"top|bottom|dress|set|outerwear|jumpsuit|underwear|accessory","silhouette":"","color":"","material":"","style":"","elements":[],"modifiableParts":[],"recommendedElements":[],"stylingElements":["搭配元素1","搭配元素2","搭配元素3"],"modelSuggestions":["具体模特建议1","具体模特建议2"],"sceneSuggestions":["上身场景1","上身场景2","上身场景3"],"recommendedColors":["中文名 / PANTONE xx-xxxx TCX","中文名 / PANTONE xx-xxxx TCX","中文名 / PANTONE xx-xxxx TCX","中文名 / PANTONE xx-xxxx TCX"],"summary":""}. Use lower-case category. Return JSON only.',
                  },
                  { type: 'image_url', image_url: { url: imageDataUrl } },
                ],
              },
            ],
            max_tokens: 1200,
            temperature: 0.2,
          }),
        }, AiClientService.TEXT_TIMEOUT_MS, 'Vision analysis');

        if (!response.ok) {
          const errText = await response.text();
          throw new Error(`Vision API error ${response.status}: ${errText}`);
        }

        const data = await response.json() as any;
        const content = data.choices?.[0]?.message?.content || '';
        return this.normalizeImageAnalysis(
          this.parseJsonObject(content, 'Image analysis') || this.fallbackImageAnalysis(content),
        );
      }

      const response = await this.fetchWithTimeout(config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: [
                { type: 'text', text: isJewelry ? 'Analyze this jewelry image and return structured JSON.' : 'Analyze this clothing image and return structured JSON.' },
                { type: 'image_url', image_url: { url: imageDataUrl } },
              ],
            },
          ],
          max_tokens: 2000,
          temperature: 0.3,
        }),
      }, AiClientService.TEXT_TIMEOUT_MS, 'Vision analysis');

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Vision API error ${response.status}: ${errText}`);
      }

      const data = await response.json() as any;
      const content = data.choices?.[0]?.message?.content || '';

      return this.normalizeImageAnalysis(
        this.parseJsonObject(content, 'Image analysis') || this.fallbackImageAnalysis(content),
      );
    } catch (error) {
      this.logger.error(`Image analysis failed: ${error.message}`);
      throw error;
    }
  }

  async analyzeFactoryParams(imageDataUrl: string, context?: any, userId?: number): Promise<any> {
    const userContext = [
      context?.audience ? `适用人群：${context.audience}` : '',
      context?.sampleSize ? `样衣尺码：${context.sampleSize}` : '',
      context?.sizeRange ? `目标尺码段/身高段：${context.sizeRange}` : '',
      context?.category ? `用户确认品类：${context.category}` : '',
      context?.material ? `用户确认/目标面料：${context.material}` : '',
      context?.gender ? `用户确认性别分组：${context.gender}` : '',
    ].filter(Boolean).join('\n');

    const systemPrompt = `You are a senior garment product developer, pattern technician, garment merchandiser, and factory technical analyst. Analyze the garment image and create a practical Tech Pack draft for sampling. Return ONLY valid JSON, no markdown or extra text.

Important:
- If user-provided audience/sample size/size range is present, use it as the source of truth.
- Do NOT infer adult vs kids from a white-background garment image when no model or measurement context is provided.
- If context is missing, explicitly mark uncertain sizing assumptions in productionRisks and factoryBrief.
- For sizeSpec.measurements: estimate realistic numeric values in cm based on sampleSize, sizeRange, audience, and garment type. Use standard industry garment measurements for the given size. Include 6-10 key measurement items with grading across sizes when sizeRange is present.
- This is a sampling draft, not a final production spec. Put uncertainty and factory confirmation points in warnings/risk fields.
- Be concrete and professional. Avoid generic statements like "confirm with factory" unless paired with a specific reason.
- If the image shows a set / suit / coordinated outfit, treat it as a set and provide measurements/BOM/craft for each piece.

Return this JSON structure in Simplified Chinese:
{
  "category": "品类",
  "targetCustomer": "适用人群/风格定位",
  "silhouette": "版型廓形",
  "estimatedMaterials": ["可能面料1", "可能面料2"],
  "colorAndPattern": "颜色/图案说明",
  "techPackViews": {
    "colorRenderBrief": "彩色效果图要求：正面/背面/侧面需要保留的廓形、颜色、图案、面料质感",
    "cadFlatBrief": "黑白 CAD 款式图要求：正面/背面/侧面需要表达的结构线和工艺线",
    "frontDetails": ["正面需要画清楚的细节"],
    "backDetails": ["背面需要画清楚的细节"],
    "sideDetails": ["侧面需要画清楚的细节"]
  },
  "structureDetails": [
    {"part": "领口", "description": "结构描述", "position": "位置", "factoryNote": "打样注意"},
    {"part": "袖型/肩部", "description": "结构描述", "position": "位置", "factoryNote": "打样注意"}
  ],
  "sizeSpec": {
    "sampleSize": "建议样衣码",
    "sizeRange": ["S", "M", "L", "XL"],
    "unit": "cm",
    "measurements": [
      {
        "name": "衣长",
        "measurePoint": "后中领口至下摆",
        "values": {"S": "58", "M": "60", "L": "62", "XL": "64"},
        "tolerance": "±1cm",
        "note": "测量方式或套装部位说明"
      },
      {
        "name": "胸围",
        "measurePoint": "腋下 2.5cm 平量一圈",
        "values": {"S": "92", "M": "96", "L": "100", "XL": "104"},
        "tolerance": "±1.5cm",
        "note": "如为套装，请说明上衣/下装"
      }
    ],
    "warnings": ["AI 尺寸为打样初稿，需版师结合面料弹性、缩水率和试穿确认"]
  },
  "constructionSpec": "完整工艺说明纯文本。用 1. 2. 3. 分条写清车缝、明线宽度、针距、包边、锁边、压线、领口/袖口/下摆/门襟/腰头处理、整烫和验货点。不要返回对象或数组。",
  "bomItems": "完整包装/辅料要求纯文本。用 1. 2. 3. 分条写清主面料、辅料、拉链/纽扣/织带/吊牌/水洗标/包装袋、规格、颜色、位置、数量和采购注意。不要返回对象或数组。",
  "specialCrafts": [
    {
      "craft": "刺绣/印花/压褶/洗水/烫钻/五金等",
      "position": "位置",
      "size": "尺寸范围",
      "process": "工艺做法",
      "referenceFile": "需要给工厂补充的参考文件",
      "risk": "风险点"
    }
  ],
  "sampleRequestSheet": {
    "styleNo": "款号初稿或待定",
    "productName": "品名",
    "season": "季节/波段",
    "sampleSize": "样衣尺码",
    "sizeRange": "目标尺码段",
    "sampleQuantity": "打样数量",
    "dueDate": "交样日期/待定",
    "designer": "设计师/待定",
    "merchandiser": "跟单/待定",
    "factory": "版房或工厂/待定",
    "purpose": "打样目的：选款/拍摄/直播测试/大货前确认",
    "designDescription": "整体款式设计描述",
    "frontDescription": "正面设计说明",
    "backDescription": "背面设计说明",
    "sideDescription": "侧面设计说明",
    "fabricRequirement": "面料要求",
    "accessoryRequirement": "辅料要求",
    "craftRequirement": "工艺要求",
    "fittingFocus": ["试身重点"],
    "confirmationPoints": ["需要版师/工厂确认的问题"],
    "revisionNotes": ["首轮打样修改记录占位"]
  },
  "sizeSuggestions": {
    "sampleSize": "建议样衣码",
    "keyMeasurements": ["胸围/腰围/衣长/袖长等需要打样确认的尺寸项名称"],
    "actualMeasurements": [
      {"item": "胸围 (Bust)", "value": "96cm", "note": "平铺或立体测量方式说明"},
      {"item": "腰围 (Waist)", "value": "80cm", "note": "自然腰位"}
    ]
  },
  "bomNotes": "BOM 物料清单补充说明纯文本",
  "patternMakingNotes": ["纸样/版型注意事项"],
  "productionRisks": ["生产风险和验货关注点"],
  "factoryBrief": "给工厂的简短打样说明",
  "disclaimer": "本 Tech Pack 为 AI 打样初稿，最终尺寸、工艺和物料需由版师/工厂确认"
}`;

    try {
      const config = await this.resolveActiveConfig('vision', userId);
      this.assertApiKey(config, 'Factory analysis');
      const response = await this.fetchWithTimeout(config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages: [
            { role: 'system', content: systemPrompt },
            {
              role: 'user',
              content: [
                { type: 'text', text: `请分析这张单款服装图，输出工厂打样需要的结构化参数。\n\n用户提供的打样基础信息：\n${userContext || '未提供，请不要擅自判断成人/童装和尺码段。'}` },
                { type: 'image_url', image_url: { url: imageDataUrl } },
              ],
            },
          ],
          temperature: 0.2,
          max_tokens: 4200,
        }),
      }, AiClientService.TEXT_TIMEOUT_MS, 'Factory analysis');

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`Factory analysis API error ${response.status}: ${errText}`);
      }

      const data = await response.json() as any;
      const content = data.choices?.[0]?.message?.content || '{}';
      return this.parseJsonObject(content, 'Factory parameter analysis') || {};
    } catch (error) {
      this.logger.error(`Factory parameter analysis failed: ${error.message}`);
      throw error;
    }
  }

  async generateText(prompt: string, options: { maxTokens?: number; temperature?: number } = {}, userId?: number): Promise<string> {
    try {
      const config = await this.resolveActiveConfig('vision', userId);
      this.assertApiKey(config, 'Text generation');
      const response = await this.fetchWithTimeout(config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          messages: [
            { role: 'system', content: 'You are a professional fashion designer. You must respond in Simplified Chinese (简体中文) unless explicitly asked otherwise.' },
            { role: 'user', content: prompt },
          ],
          temperature: options.temperature ?? 0.8,
          max_tokens: options.maxTokens ?? 2000,
        }),
      }, AiClientService.TEXT_TIMEOUT_MS, 'Text generation');

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(`API request failed: ${response.status} ${errText}`);
      }

      const data = await response.json();
      return data.choices?.[0]?.message?.content || '';
    } catch (error) {
      this.logger.error(`Text generation failed: ${error.message}`);
      throw error;
    }
  }

  async generateImage(
    prompt: string,
    referenceImageBase64: string,
    secondaryImageBase64?: string,
    outputOptions?: { size?: string; aspectRatio?: string },
    userId?: number,
  ): Promise<string> {
    const referenceImages = secondaryImageBase64
      ? [referenceImageBase64, secondaryImageBase64]
      : [referenceImageBase64];
    const size = outputOptions?.size || '768x1024';
    const aspectRatio = outputOptions?.aspectRatio || '3:4';

    try {
      const config = await this.resolveActiveConfig('image', userId);
      this.assertApiKey(config, 'Image generation');

      if (this.isChatImageGenerationModel(config)) {
        return this.generateImageViaChat(prompt, referenceImageBase64, secondaryImageBase64, config, {
          size,
          aspectRatio,
        });
      }

      // Try images/generations endpoint first
      const response = await this.fetchWithTimeout(config.endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify({
          model: config.model,
          prompt: prompt,
          image: referenceImages.length === 1 ? referenceImageBase64 : referenceImages,
          n: 1,
          size,
          aspect_ratio: aspectRatio,
        }),
      }, AiClientService.IMAGE_TIMEOUT_MS, 'Image generation');

      if (!response.ok) {
        const errText = await response.text();
        // Fallback to chat completions with image
        if (response.status === 404 || this.shouldFallbackToChatImageGeneration(response.status, errText)) {
          return this.generateImageViaChat(prompt, referenceImageBase64, secondaryImageBase64, config, {
            size,
            aspectRatio,
          });
        }
        throw new Error(`Image generation API error ${response.status}: ${errText}`);
      }

      const data = await response.json() as any;
      return await this.extractImageBase64FromProviderResponse(data, 'Image generation');
    } catch (error) {
      this.logger.error(`Image generation failed: ${error.message}`);
      throw error;
    }
  }

  private shouldFallbackToChatImageGeneration(status: number, errorText: string) {
    const normalized = errorText.toLowerCase();
    return status === 400 && (
      normalized.includes('base64 image is not allowed') ||
      normalized.includes('image input is not supported') ||
      normalized.includes('unsupported endpoint') ||
      normalized.includes('unknown endpoint') ||
      normalized.includes('not support image generation')
    );
  }

  private imageDataUrlFromBase64(base64: string) {
    let mimeType = 'image/jpeg';
    if (base64.startsWith('iVBORw0KGgo')) {
      mimeType = 'image/png';
    } else if (base64.startsWith('/9j/')) {
      mimeType = 'image/jpeg';
    } else if (base64.startsWith('UklGR')) {
      mimeType = 'image/webp';
    }

    return `data:${mimeType};base64,${base64}`;
  }

  private async extractImageBase64FromProviderResponse(data: any, label: string): Promise<string> {
    const candidates: any[] = [];
    const seen = new Set<any>();
    const push = (value: any, depth = 0) => {
      if (!value) return;
      if (depth > 6) return;
      if (Array.isArray(value)) {
        value.forEach((item) => push(item, depth + 1));
        return;
      }
      if (typeof value === 'object') {
        if (seen.has(value)) return;
        seen.add(value);
      }
      candidates.push(value);

      if (typeof value === 'object') {
        push(value.data, depth + 1);
        push(value.images, depth + 1);
        push(value.output, depth + 1);
        push(value.result, depth + 1);
        push(value.results, depth + 1);
        push(value.content, depth + 1);
        push(value.image, depth + 1);
        push(value.output_image, depth + 1);
        push(value.image_url, depth + 1);
        push(value.url, depth + 1);
        push(value.b64_json, depth + 1);
        push(value.base64, depth + 1);
        push(value.image_base64, depth + 1);
      }
    };

    push(data?.data);
    push(data?.images);
    push(data?.output);
    push(data?.result);
    push(data?.image);
    push(data?.image_url);
    push(data?.url);

    const message = data?.choices?.[0]?.message;
    push(message?.content);
    push(message?.images);
    push(message?.image);

    for (const candidate of candidates) {
      if (typeof candidate === 'string') {
        const dataUrlMatch = candidate.match(/data:image\/[^;]+;base64,([A-Za-z0-9+/=]+)/);
        if (dataUrlMatch) return dataUrlMatch[1];
        if (/^[A-Za-z0-9+/=\s]+$/.test(candidate) && candidate.replace(/\s/g, '').length > 200) {
          return candidate.replace(/\s/g, '');
        }
        const urlMatch = candidate.match(/https?:\/\/[^\s"')]+/i);
        if (urlMatch) return await this.downloadImageAsBase64(urlMatch[0]);
      }

      if (candidate && typeof candidate === 'object') {
        if (candidate.b64_json) return candidate.b64_json;
        if (candidate.base64) return String(candidate.base64).replace(/^data:image\/[^;]+;base64,/, '');
        if (candidate.image_base64) return String(candidate.image_base64).replace(/^data:image\/[^;]+;base64,/, '');
        if (candidate.url) return await this.downloadImageAsBase64(candidate.url);
        if (candidate.image_url?.url) return await this.downloadImageAsBase64(candidate.image_url.url);
        if (candidate.image_url && typeof candidate.image_url === 'string') return await this.downloadImageAsBase64(candidate.image_url);
      }
    }

    this.logger.warn(`${label} unexpected response keys: ${Object.keys(data || {}).join(',')}`);
    throw new NoImageCandidateError(`Unexpected ${label.toLowerCase()} response format`);
  }

  private async generateImageViaChat(
    prompt: string,
    referenceImageBase64: string,
    secondaryImageBase64?: string,
    config?: AiProviderConfig,
    outputOptions?: { size?: string; aspectRatio?: string },
  ): Promise<string> {
    const runtimeConfig = config || await this.resolveActiveConfig('image');
    this.assertApiKey(runtimeConfig, 'Chat-based image generation');
    const imageContent = [
      {
        type: 'text',
        text: secondaryImageBase64
          ? 'Reference Image A / first attached image:'
          : 'Reference image:',
      },
      {
        type: 'image_url',
        image_url: { url: this.imageDataUrlFromBase64(referenceImageBase64) },
      },
    ];

    if (secondaryImageBase64) {
      imageContent.push({
        type: 'text',
        text: 'Reference Image B / second attached image:',
      });
      imageContent.push({
        type: 'image_url',
        image_url: { url: this.imageDataUrlFromBase64(secondaryImageBase64) },
      });
    }

    const ratioInstruction = outputOptions?.aspectRatio
      ? `\n\nOutput canvas requirement: generate the final image as ${outputOptions.aspectRatio} with pixel size ${outputOptions.size || 'the requested high-resolution canvas'}. Return an actual high-resolution image at this size, not a low-resolution preview. Preserve this aspect ratio exactly.`
      : '';

    const response = await this.fetchWithTimeout(this.chatEndpointForConfig(runtimeConfig), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${runtimeConfig.apiKey}`,
      },
      body: JSON.stringify({
        model: runtimeConfig.model,
        ...(outputOptions?.size ? { size: outputOptions.size } : {}),
        ...(outputOptions?.aspectRatio ? { aspect_ratio: outputOptions.aspectRatio } : {}),
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: `${prompt}${ratioInstruction}` },
              ...imageContent,
            ],
          },
        ],
        max_tokens: 4000,
      }),
    }, AiClientService.IMAGE_TIMEOUT_MS, 'Chat-based image generation');

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Chat-based image generation error ${response.status}: ${errText}`);
    }

    const data = await response.json() as any;
    try {
      return await this.extractImageBase64FromProviderResponse(data, 'Chat-based image generation');
    } catch (error) {
      if (!(error instanceof NoImageCandidateError)) {
        throw error;
      }
      // Fall through to legacy text extraction for providers that wrap the URL in prose.
    }
    const content = data.choices?.[0]?.message?.content || '';

    // Try to extract base64 or URL from response
    const b64Match = content.match(/data:image\/[^;]+;base64,([A-Za-z0-9+/=]+)/);
    if (b64Match) return b64Match[1];

    const urlMatch = content.match(/https?:\/\/[^\s"']+\.(png|jpg|jpeg|webp)/i);
    if (urlMatch) return await this.downloadImageAsBase64(urlMatch[0]);

    throw new Error('Could not extract image from chat response');
  }

  private async downloadImageAsBase64(url: string): Promise<string> {
    const response = await this.fetchWithTimeout(url, undefined, AiClientService.DOWNLOAD_TIMEOUT_MS, 'Image download');
    if (!response.ok) throw new Error(`Failed to download image from ${url}`);
    const buffer = await response.arrayBuffer();
    return Buffer.from(buffer).toString('base64');
  }
}
