import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { readFile } from 'fs/promises';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationHelper } from '../common/pagination.helper';
import { AiClientService } from '../generation/ai-client.service';
import { FeaturePricingService } from '../common/feature-pricing.service';
import { UPLOAD_ROOT } from '../common/upload-path';

type AddItemInput = {
  imageId: string;
  sourceTaskId?: string;
  styleProjectId?: string;
  note?: string;
};

type UpdateItemInput = {
  status?: string;
  decisionTag?: string;
  note?: string;
};

type SampleTaskInput = {
  status?: string;
  factoryName?: string;
  quoteAmount?: string;
  dueDate?: string;
  notes?: string;
  packageItems?: string[];
  packageSnapshot?: Record<string, any>;
};

type BusinessAnalysisContext = {
  channel?: string;
  targetPrice?: string;
  platform?: string;
  audience?: string;
};

type CompetitorInput = {
  competitorImageId?: string;
  competitorNotes?: string;
};

const parseJson = (value?: string | null, fallback: any = null) => {
  if (!value) return fallback;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
};

const stringifyJson = (value: any) => JSON.stringify(value ?? {});

const isPlainObject = (value: unknown): value is Record<string, any> =>
  Boolean(value) && typeof value === 'object' && !Array.isArray(value);

const deepMerge = (...sources: Array<Record<string, any> | null | undefined>) => {
  const result: Record<string, any> = {};
  for (const source of sources) {
    if (!isPlainObject(source)) continue;
    for (const [key, value] of Object.entries(source)) {
      if (isPlainObject(value) && isPlainObject(result[key])) {
        result[key] = deepMerge(result[key], value);
      } else {
        result[key] = value;
      }
    }
  }
  return result;
};

const SELECTION_PRICING = {
  businessAnalysis: 'selection_business_analysis',
  competitor: 'selection_competitor',
} as const;

const normalizeBusinessDomain = (value?: string | null) =>
  value === 'jewelry' ? 'jewelry' : 'fashion';

const safeJsonFromAi = (text: string, fallback: any) => {
  const raw = String(text || '')
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```$/i, '')
    .trim();
  try {
    return JSON.parse(raw);
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return fallback;
    try {
      return JSON.parse(match[0]);
    } catch {
      return fallback;
    }
  }
};

@Injectable()
export class SelectionBoardService {
  private readonly uploadBase = UPLOAD_ROOT;

  constructor(
    private readonly prisma: PrismaService,
    private readonly pagination: PaginationHelper,
    private readonly aiClient: AiClientService,
    private readonly featurePricing: FeaturePricingService,
  ) {}

  private itemInclude() {
    return {
      image: true,
      styleProject: { select: { id: true, name: true, styleNo: true, season: true } },
      competitorAnalyses: { orderBy: { createdAt: 'desc' as const }, take: 3 },
      sampleTasks: { orderBy: { updatedAt: 'desc' as const }, take: 3 },
    };
  }

  private presentItem(item: any) {
    return {
      ...item,
      scoreResult: parseJson(item.scoreResult),
      costRiskResult: parseJson(item.costRiskResult),
      listingContent: parseJson(item.listingContent),
      competitorAnalyses: (item.competitorAnalyses || []).map((analysis: any) => ({
        ...analysis,
        result: parseJson(analysis.result),
      })),
      sampleTasks: (item.sampleTasks || []).map((task: any) => ({
        ...task,
        packageSnapshot: parseJson(task.packageSnapshot),
      })),
    };
  }

  private async requireItem(userId: number, id: string) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const item = await this.prisma.selectionItem.findFirst({
      where: { id, userId, businessDomain },
      include: this.itemInclude(),
    });
    if (!item) throw new NotFoundException('选款项不存在');
    return item;
  }

  private async getUserBusinessDomain(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { businessDomain: true },
    });
    return normalizeBusinessDomain(user?.businessDomain);
  }

  private async generateShareToken() {
    for (let i = 0; i < 5; i += 1) {
      const token = randomBytes(18).toString('base64url');
      const existing = await this.prisma.selectionItem.findUnique({ where: { shareToken: token } });
      if (!existing) return token;
    }
    throw new BadRequestException('分享链接生成失败，请重试');
  }

  private async ensureImageAnalysis(image: any, userId?: number) {
    const cached = parseJson(image?.analysisResult, {});
    if (cached && Object.keys(cached).length > 0) return cached;
    if (!image?.filePath) return {};

    let buffer: Buffer;
    try {
      buffer = await readFile(join(this.uploadBase, image.filePath));
    } catch {
      throw new BadRequestException('图片文件不存在，无法进行 AI 分析');
    }

    const mimeType = image.mimeType || 'image/jpeg';
    const analysis = await this.aiClient.analyzeImage(
      `data:${mimeType};base64,${buffer.toString('base64')}`,
      userId,
      normalizeBusinessDomain(image.businessDomain),
    );
    await this.prisma.image.update({
      where: { id: image.id },
      data: {
        analysisResult: stringifyJson(analysis),
        category: analysis?.category || image.category || null,
      },
    });
    return analysis;
  }

  private async prepareFeatureCharge(userId: number, featureKey: string) {
    const cost = this.featurePricing.getPointsCost(featureKey);
    if (cost <= 0) return cost;

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { pointsBalance: true },
    });
    if (!user || user.pointsBalance < cost) {
      throw new BadRequestException(`积分不足（需要 ${cost}，当前 ${user?.pointsBalance ?? 0}）`);
    }
    return cost;
  }

  private async consumePreparedPoints(tx: any, userId: number, cost: number, action: string, description: string) {
    if (cost <= 0) return;
    const charged = await tx.user.updateMany({
      where: { id: userId, pointsBalance: { gte: cost } },
      data: { pointsBalance: { decrement: cost } },
    });
    if (charged.count !== 1) {
      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { pointsBalance: true },
      });
      throw new BadRequestException(`积分不足（需要 ${cost}，当前 ${user?.pointsBalance ?? 0}）`);
    }
    const updatedUser = await tx.user.findUnique({
      where: { id: userId },
      select: { pointsBalance: true },
    });
    await tx.pointsTransaction.create({
      data: {
        userId,
        action,
        amount: -cost,
        balanceAfter: updatedUser?.pointsBalance ?? 0,
        description,
      },
    });
  }

  private businessFallback(context: BusinessAnalysisContext) {
    return {
      scoreResult: {
        totalScore: 72,
        grade: 'B',
        channelFit: context.channel || '直播/电商',
        priceBand: context.targetPrice || '待定',
        oneSentenceVerdict: '款式可以进入备选，但需要结合竞品和打样成本再决定是否主推。',
        bossDecision: '试单',
        scores: {
          bestsellerPotential: 72,
          visualHook: 68,
          silhouetteAdvantage: 70,
          differentiation: 66,
          productionSafety: 76,
          grossMarginPotential: 70,
          contentVirality: 68,
        },
        reasons: ['图像信息有限，先按基础服装商品维度给出保守判断。'],
        weaknesses: ['缺少竞品价格、面料克重、目标客群和历史销售数据。'],
        optimizationMoves: ['补充竞品图后，从颜色、面料、局部细节中挑一个低风险差异点。'],
        sampleAdvice: '先做 1 个主推色小样，确认版型和面料手感后再放量。',
        pricingAdvice: '先以同类竞品中位价为锚点，靠细节和展示图提高溢价。',
        liveSellingAngle: '重点讲上身效果、显瘦位置、面料触感和适穿场景。',
      },
      costRiskResult: {
        riskLevel: 'medium',
        costLevel: 'medium',
        factoryDifficulty: 'medium',
        riskSummary: '需要人工确认面料、辅料、工艺复杂度和起订量。',
        costDrivers: ['面料单价', '辅料数量', '特殊工艺', '版型调试次数'],
        craftBreakdown: ['确认主面料和里布', '确认开版难度', '确认辅料和车缝工序'],
        patternMakingRisks: ['版型尺寸稳定性需要打样验证。'],
        qualityControlPoints: ['色差、缩水率、车线平整度、关键部位对称。'],
        sampleRoomQuestions: ['主面料克重是多少？', '是否需要特殊压褶/绣花/洗水？'],
        riskReductionPlan: ['先做基础版样衣，再逐步增加细节，避免一次性堆工艺。'],
        smallOrderAdvice: '先小单测试，确认退货原因和直播反馈后再补单。',
      },
      listingContent: {
        title: '质感通勤服装新款',
        shortTitle: '通勤质感新款',
        targetCustomer: context.audience || '重视质感、版型和日常搭配的消费人群。',
        platformTitles: ['直播间质感通勤新款', '电商日常好搭服装新款'],
        skuNames: ['主推色', '基础色', '直播福利款'],
        sellingPoints: ['版型利落，适合日常通勤。', '细节有设计感，上身更精神。'],
        detailPage: ['款式亮点', '面料手感', '版型说明', '搭配建议'],
        liveScript: ['这款重点看版型和上身精神感，通勤、出街都能穿。'],
        shortVideoHooks: ['普通基础款和这件的上身差距。'],
        searchKeywords: ['通勤', '质感', '显瘦', '新款'],
        mainImageText: ['质感通勤', '细节加分'],
        warnings: ['避免承诺绝对显瘦或夸大面料成分。'],
        pricePositioning: '中位价格带，靠版型和展示图承接转化。',
      },
    };
  }

  async addItem(userId: number, input: AddItemInput) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const image = await this.prisma.image.findFirst({
      where: { id: input.imageId, userId, businessDomain },
      include: { styleProject: { select: { id: true } } },
    });
    if (!image) throw new NotFoundException('图片不存在');

    const styleProjectId = input.styleProjectId || image.styleProjectId || null;
    if (styleProjectId) {
      const project = await this.prisma.styleProject.findFirst({
        where: { id: styleProjectId, userId, businessDomain },
        select: { id: true },
      });
      if (!project) throw new BadRequestException('项目不存在');
    }
    let sourceTaskId = image.sourceTaskId || null;
    if (input.sourceTaskId) {
      const taskImageMatch: Array<Record<string, string>> = [{ resultImageId: image.id }];
      if (image.sourceTaskId) {
        taskImageMatch.push({ id: image.sourceTaskId });
      }
      const sourceTask = await this.prisma.generationTask.findFirst({
        where: {
          id: input.sourceTaskId,
          userId,
          businessDomain,
          OR: taskImageMatch,
        },
        select: { id: true },
      });
      if (!sourceTask) {
        throw new BadRequestException('来源任务与当前图片不匹配');
      }
      sourceTaskId = sourceTask.id;
    }

    const item = await this.prisma.selectionItem.upsert({
      where: { userId_imageId: { userId, imageId: image.id } },
      update: {
        sourceTaskId: input.sourceTaskId ? sourceTaskId : undefined,
        styleProjectId,
        note: input.note ?? undefined,
        updatedAt: new Date(),
      },
      create: {
        userId,
        businessDomain,
        imageId: image.id,
        sourceTaskId,
        styleProjectId,
        note: input.note || null,
      },
      include: this.itemInclude(),
    });
    return this.presentItem(item);
  }

  async listItems(
    userId: number,
    options: { page?: number; pageSize?: number; status?: string; styleProjectId?: string; q?: string } = {},
  ) {
    const p = this.pagination.normalize(options);
    const businessDomain = await this.getUserBusinessDomain(userId);
    const where: any = { userId, businessDomain };
    if (options.status) where.status = options.status;
    if (options.styleProjectId) where.styleProjectId = options.styleProjectId;
    if (options.q?.trim()) {
      const q = options.q.trim();
      where.OR = [
        { note: { contains: q } },
        { decisionTag: { contains: q } },
        { image: { originalName: { contains: q } } },
        { styleProject: { name: { contains: q } } },
      ];
    }

    const [items, total] = await Promise.all([
      this.prisma.selectionItem.findMany({
        where,
        include: this.itemInclude(),
        orderBy: { updatedAt: 'desc' },
        skip: p.skip,
        take: p.take,
      }),
      this.prisma.selectionItem.count({ where }),
    ]);
    return this.pagination.result(items.map((item) => this.presentItem(item)), total, p);
  }

  async getItem(userId: number, id: string) {
    return this.presentItem(await this.requireItem(userId, id));
  }

  async createShare(userId: number, id: string) {
    const item = await this.requireItem(userId, id);
    if (!parseJson(item.scoreResult) || !parseJson(item.costRiskResult) || !parseJson(item.listingContent)) {
      throw new BadRequestException('请先完成 AI 综合分析后再分享');
    }

    const shareToken = item.shareToken || (await this.generateShareToken());
    const shareExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const updated = await this.prisma.selectionItem.update({
      where: { id },
      data: {
        shareToken,
        shareEnabled: true,
        shareExpiresAt,
      },
      include: this.itemInclude(),
    });
    return this.presentItem(updated);
  }

  async disableShare(userId: number, id: string) {
    await this.requireItem(userId, id);
    const updated = await this.prisma.selectionItem.update({
      where: { id },
      data: { shareEnabled: false },
      include: this.itemInclude(),
    });
    return this.presentItem(updated);
  }

  async getPublicItem(token: string) {
    const item = await this.prisma.selectionItem.findFirst({
      where: {
        shareToken: token,
        shareEnabled: true,
        OR: [{ shareExpiresAt: null }, { shareExpiresAt: { gt: new Date() } }],
      },
      select: {
        id: true,
        status: true,
        decisionTag: true,
        note: true,
        shareExpiresAt: true,
        scoreResult: true,
        costRiskResult: true,
        listingContent: true,
        createdAt: true,
        updatedAt: true,
        image: {
          select: {
            id: true,
            filePath: true,
            thumbPath: true,
            previewPath: true,
            originalName: true,
            category: true,
          },
        },
        styleProject: {
          select: {
            id: true,
            name: true,
            styleNo: true,
            season: true,
          },
        },
        competitorAnalyses: {
          orderBy: { createdAt: 'desc' },
          take: 1,
          select: {
            id: true,
            result: true,
            competitorNotes: true,
            createdAt: true,
          },
        },
      },
    });
    if (!item) throw new NotFoundException('分享链接不存在、已关闭或已过期');
    return {
      ...item,
      scoreResult: parseJson(item.scoreResult),
      costRiskResult: parseJson(item.costRiskResult),
      listingContent: parseJson(item.listingContent),
      competitorAnalyses: (item.competitorAnalyses || []).map((analysis: any) => ({
        ...analysis,
        result: parseJson(analysis.result),
      })),
    };
  }

  async updateItem(userId: number, id: string, input: UpdateItemInput) {
    await this.requireItem(userId, id);
    const item = await this.prisma.selectionItem.update({
      where: { id },
      data: {
        status: input.status,
        decisionTag: input.decisionTag,
        note: input.note,
      },
      include: this.itemInclude(),
    });
    return this.presentItem(item);
  }

  async deleteItem(userId: number, id: string) {
    await this.requireItem(userId, id);
    await this.prisma.selectionItem.delete({ where: { id } });
    return { success: true };
  }

  async analyzeBusinessPack(userId: number, id: string, context: BusinessAnalysisContext = {}) {
    const item = await this.requireItem(userId, id);
    const pointsCost = await this.prepareFeatureCharge(userId, SELECTION_PRICING.businessAnalysis);
    const analysis = await this.ensureImageAnalysis(item.image, userId);
    const fallback = this.businessFallback(context);

    const prompt = `你是服装买手、供应链顾问、电商运营和直播操盘手。请基于同一件衣服的 AI 图像分析，一次性完成三份结果：爆款评分、成本/工艺风险、上架资料。
只返回合法 JSON，不要 markdown。必须用简体中文。不要空泛夸奖，要给老板能执行的判断。信息不足时说明判断假设。

款式 AI 图像分析：
${JSON.stringify(analysis)}

项目：${item.styleProject?.name || '未指定'}
渠道：${context.channel || '直播/淘宝/抖音综合'}
目标售价：${context.targetPrice || '未指定'}
平台：${context.platform || '抖音/淘宝'}
人群：${context.audience || '常规服装消费人群'}

JSON 结构：
{
  "scoreResult": {
    "totalScore": 0-100,
    "grade": "S|A|B|C",
    "channelFit": "适合的渠道和理由",
    "priceBand": "建议价格带",
    "oneSentenceVerdict": "一句话老板结论",
    "bossDecision": "主推|试单|观察|暂缓",
    "scores": {
      "bestsellerPotential": 0-100,
      "visualHook": 0-100,
      "silhouetteAdvantage": 0-100,
      "differentiation": 0-100,
      "productionSafety": 0-100,
      "grossMarginPotential": 0-100,
      "contentVirality": 0-100
    },
    "reasons": ["3-5 条具体看中理由"],
    "weaknesses": ["2-4 条真实短板"],
    "optimizationMoves": ["3-5 条低成本改款动作"],
    "sampleAdvice": "打样建议",
    "pricingAdvice": "定价建议",
    "liveSellingAngle": "直播间怎么讲"
  },
  "costRiskResult": {
    "riskLevel": "low|medium|high",
    "costLevel": "low|medium|high",
    "factoryDifficulty": "low|medium|high",
    "riskSummary": "一句话风险结论",
    "costDrivers": ["成本驱动因素"],
    "craftBreakdown": ["可能涉及工艺/工序"],
    "patternMakingRisks": ["版型和打版风险"],
    "qualityControlPoints": ["验货重点"],
    "sampleRoomQuestions": ["给版师/工厂必须确认的问题"],
    "riskReductionPlan": ["降低成本和返工的动作"],
    "smallOrderAdvice": "小单试产建议"
  },
  "listingContent": {
    "title": "平台商品标题，40 字以内",
    "shortTitle": "短标题",
    "targetCustomer": "目标人群画像",
    "platformTitles": ["不同平台标题"],
    "skuNames": ["适合做 SKU 的颜色/版本命名"],
    "sellingPoints": ["5-8 条具体卖点，必须和图像特征相关"],
    "detailPage": ["详情页段落文案"],
    "liveScript": ["直播间可直接念的话术，3-5 条"],
    "shortVideoHooks": ["短视频开头钩子，3-5 条"],
    "searchKeywords": ["搜索关键词"],
    "mainImageText": ["主图短文案"],
    "warnings": ["合规或表达风险提醒"],
    "pricePositioning": "定价和促销建议"
  }
}`;

    const result = safeJsonFromAi(
      await this.aiClient.generateText(prompt, { maxTokens: 4200, temperature: 0.55 }, userId),
      fallback,
    );
    const scoreResult = result?.scoreResult || fallback.scoreResult;
    const costRiskResult = result?.costRiskResult || fallback.costRiskResult;
    const listingContent = result?.listingContent || fallback.listingContent;

    const updated = await this.prisma.$transaction(async (tx) => {
      await this.consumePreparedPoints(
        tx,
        userId,
        pointsCost,
        'selection_business_analysis_consume',
        `选款综合分析消费 ${pointsCost} 积分`,
      );
      return tx.selectionItem.update({
        where: { id },
        data: {
          scoreResult: stringifyJson(scoreResult),
          costRiskResult: stringifyJson(costRiskResult),
          listingContent: stringifyJson(listingContent),
          status: 'listing',
          updatedAt: new Date(),
        },
        include: this.itemInclude(),
      });
    });
    return { ...this.presentItem(updated), pointsCost };
  }

  async analyzeCompetitor(userId: number, id: string, input: CompetitorInput) {
    const item = await this.requireItem(userId, id);
    if (!input.competitorImageId) throw new BadRequestException('请先上传竞品图片');

    const businessDomain = await this.getUserBusinessDomain(userId);
    const competitorImage = await this.prisma.image.findFirst({
      where: { id: input.competitorImageId, userId, businessDomain },
    });
    if (!competitorImage) throw new NotFoundException('竞品图片不存在');
    const pointsCost = await this.prepareFeatureCharge(userId, SELECTION_PRICING.competitor);

    const ourAnalysis = await this.ensureImageAnalysis(item.image, userId);
    const competitorAnalysis = await this.ensureImageAnalysis(competitorImage, userId);
    const fallback = {
      winner: 'tie',
      winnerReason: '两款各有优势，需要结合价格、面料和渠道数据判断。',
      comparisonScores: {
        ours: { visualHook: 70, commercialFit: 70, differentiation: 68, productionSafety: 72, listingPotential: 70 },
        competitor: { visualHook: 70, commercialFit: 70, differentiation: 68, productionSafety: 72, listingPotential: 70 },
      },
      detailedComparison: [
        {
          dimension: '版型轮廓',
          ours: '我方版型信息可作为稳定基础款判断。',
          competitor: '竞品版型需要结合图片细节继续确认。',
          better: 'tie',
          reason: '当前图像信息不足，暂不能明显判断哪一方版型更强。',
          improvement: '补充上身图或平铺细节后，再判断肩线、腰身、衣长和廓形比例。',
        },
      ],
      ourAdvantages: ['保留原款优势，适合做稳定款。'],
      competitorAdvantages: ['竞品可作为卖点表达和展示方式参考。'],
      whyCompetitorMaySell: ['竞品可能在主图、颜色或场景表达上更直接。'],
      copyableIdeas: ['参考其可借鉴的颜色、场景或卖点表达。'],
      avoidCopying: ['不要照搬商标、图案、独特结构和拍摄构图。'],
      redesignIdeas: ['围绕颜色、面料、局部细节做差异化。'],
      pricingPosition: '按竞品中位价测算，先小单验证。',
      bossDecision: '观察',
      nextActions: ['补充竞品售价和销量截图，再决定是否打样。'],
    };
    const prompt = `你是服装买手、竞品分析师和供应链顾问。请比较“我们的选款”和“上传的竞品图”，判断哪个更好卖，以及我们的款应该怎么改。
只返回合法 JSON，不要 markdown。必须用简体中文。对比必须详细，不要只写总结。

我们的款式分析：
${JSON.stringify(ourAnalysis)}

竞品图片分析：
${JSON.stringify(competitorAnalysis)}

补充说明：${input.competitorNotes || '无'}

JSON 结构：
{
  "winner": "ours|competitor|tie",
  "winnerReason": "为什么这个更可能好卖",
  "comparisonScores": {
    "ours": { "visualHook": 0-100, "commercialFit": 0-100, "differentiation": 0-100, "productionSafety": 0-100, "listingPotential": 0-100 },
    "competitor": { "visualHook": 0-100, "commercialFit": 0-100, "differentiation": 0-100, "productionSafety": 0-100, "listingPotential": 0-100 }
  },
  "detailedComparison": [
    {
      "dimension": "版型轮廓|颜色视觉|面料质感|局部细节|显瘦适穿|主图冲击|直播话术|生产风险|上架转化",
      "ours": "我方在这个维度的具体优点和缺点",
      "competitor": "竞品在这个维度的具体优点和缺点",
      "better": "ours|competitor|tie",
      "reason": "为什么这个维度这一方更好",
      "improvement": "我方要怎么调整，具体到颜色/面料/版型/细节/拍摄或话术"
    }
  ],
  "ourAdvantages": ["我们的优势"],
  "competitorAdvantages": ["竞品优势"],
  "whyCompetitorMaySell": ["竞品可能卖得好的原因"],
  "copyableIdeas": ["可以学习但不侵权的点"],
  "avoidCopying": ["不能照搬或高风险点"],
  "redesignIdeas": ["基于竞品启发的改款动作"],
  "pricingPosition": "价格带和渠道定位建议",
  "bossDecision": "跟进|试改|观察|放弃",
  "nextActions": ["下一步动作"]
}`;
    const result = safeJsonFromAi(await this.aiClient.generateText(prompt, { maxTokens: 3800, temperature: 0.55 }, userId), fallback);
    const analysisRecord = await this.prisma.$transaction(async (tx) => {
      await this.consumePreparedPoints(
        tx,
        userId,
        pointsCost,
        'selection_competitor_consume',
        `选款竞品对比分析消费 ${pointsCost} 积分`,
      );
      return tx.competitorAnalysis.create({
        data: {
          userId,
          selectionItemId: id,
          competitorImageId: input.competitorImageId,
          competitorImageUrl: null,
          competitorNotes: input.competitorNotes || null,
          result: stringifyJson(result),
        },
      });
    });
    return { ...analysisRecord, result, pointsCost };
  }

  async createSampleTask(userId: number, selectionItemId: string, input: SampleTaskInput) {
    const item = await this.requireItem(userId, selectionItemId);
    const businessDomain = normalizeBusinessDomain(item.businessDomain);
    const existing = await this.prisma.sampleTask.findFirst({
      where: { userId, selectionItemId, selectionItem: { businessDomain } },
    });
    const previousSnapshot = existing ? parseJson(existing.packageSnapshot, {}) : {};
    const baseSnapshot = {
      imageId: item.imageId,
      imagePath: item.image.filePath,
      styleProjectId: item.styleProjectId,
      projectName: item.styleProject?.name || null,
      score: parseJson(item.scoreResult),
      costRisk: parseJson(item.costRiskResult),
      listing: parseJson(item.listingContent),
      packageItems: input.packageItems || ['款式图', '爆款评分', '成本工艺风险', '上架卖点'],
    };
    const data = {
      status: input.status || 'todo',
      factoryName: input.factoryName || null,
      quoteAmount: input.quoteAmount || null,
      dueDate: input.dueDate ? new Date(input.dueDate) : null,
      notes: input.notes || null,
      packageSnapshot: stringifyJson(deepMerge(baseSnapshot, previousSnapshot, input.packageSnapshot)),
    };
    const task = existing
      ? await this.prisma.sampleTask.update({ where: { id: existing.id }, data })
      : await this.prisma.sampleTask.create({
          data: {
            userId,
            selectionItemId,
            styleProjectId: item.styleProjectId,
            ...data,
          },
        });
    await this.prisma.selectionItem.update({
      where: { id: selectionItemId },
      data: { status: 'sampling', updatedAt: new Date() },
    });
    return { ...task, packageSnapshot: parseJson(task.packageSnapshot) };
  }

  async listSampleTasks(userId: number, options: { page?: number; pageSize?: number; status?: string } = {}) {
    const p = this.pagination.normalize(options);
    const businessDomain = await this.getUserBusinessDomain(userId);
    const where: any = { userId, selectionItem: { businessDomain } };
    if (options.status) where.status = options.status;
    const [items, total] = await Promise.all([
      this.prisma.sampleTask.findMany({
        where,
        include: {
          selectionItem: { include: { image: true, styleProject: { select: { id: true, name: true } } } },
          styleProject: { select: { id: true, name: true } },
        },
        orderBy: { updatedAt: 'desc' },
        skip: p.skip,
        take: p.take,
      }),
      this.prisma.sampleTask.count({ where }),
    ]);
    return this.pagination.result(
      items.map((item) => ({ ...item, packageSnapshot: parseJson(item.packageSnapshot) })),
      total,
      p,
    );
  }

  async updateSampleTask(userId: number, id: string, input: SampleTaskInput) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const task = await this.prisma.sampleTask.findFirst({
      where: { id, userId, selectionItem: { businessDomain } },
    });
    if (!task) throw new NotFoundException('打样任务不存在');
    const previousSnapshot = parseJson(task.packageSnapshot, {});
    const updated = await this.prisma.sampleTask.update({
      where: { id },
      data: {
        status: input.status,
        factoryName: input.factoryName,
        quoteAmount: input.quoteAmount,
        dueDate: input.dueDate ? new Date(input.dueDate) : undefined,
        notes: input.notes,
        packageSnapshot: input.packageSnapshot
          ? stringifyJson(deepMerge(previousSnapshot, input.packageSnapshot))
          : undefined,
      },
    });
    return { ...updated, packageSnapshot: parseJson(updated.packageSnapshot) };
  }
}
