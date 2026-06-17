import { Injectable, NotFoundException, BadRequestException, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiClientService } from './ai-client.service';
import { PromptBuilderService } from './prompt-builder.service';
import { TaskQueueService } from './task-queue.service';
import { SuggestionPromptService } from './suggestion-prompt.service';
import { FeaturePricingService } from '../common/feature-pricing.service';
import { PaginationHelper } from '../common/pagination.helper';
import { readFile, writeFile, mkdir, unlink } from 'fs/promises';
import { join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { UPLOAD_ROOT } from '../common/upload-path';
import { isReferenceSelectableRole } from '@fashionai/shared/src/constants';
import { createImageDerivatives, removeImageFiles } from '../images/image-derivatives';

const parseGenerationOptions = (value?: string | null): Record<string, any> | null => {
  if (!value) return null;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : null;
  } catch {
    return null;
  }
};

const stringifyGenerationOptions = (value?: Record<string, any> | null) => {
  if (!value || Object.keys(value).length === 0) return null;
  return JSON.stringify(value);
};

const isSampleViewFeature = (feature?: string | null) =>
  feature === 'sample_style_view' || feature === 'sample_line_view';

const isThreeViewLikeFeature = (feature?: string | null) =>
  feature === 'three_view' || isSampleViewFeature(feature);

const promptFeatureForTask = (feature: string) =>
  isThreeViewLikeFeature(feature) ? 'three_view' : feature;

const formatGenerationFailure = (errorMessage?: string | null) => {
  const normalized = String(errorMessage || '').toLowerCase();
  if (
    normalized.includes('image generation timeout') ||
    normalized.includes('chat-based image generation timeout')
  ) {
    return '生图接口响应超时，请稍后重试';
  }
  if (
    normalized.includes('insufficient_user_quota') ||
    normalized.includes('preconsumedquota') ||
    normalized.includes('预扣费额度失败') ||
    normalized.includes('剩余额度') ||
    normalized.includes('quota is not enough')
  ) {
    return '生图额度不足，请充值或更换可用的生图接口密钥';
  }
  const isProviderError =
    normalized.includes('image generation api error') ||
    normalized.includes('chat-based image generation') ||
    normalized.includes('shell_api_error') ||
    /\b403\b/.test(normalized);

  return isProviderError ? '生图接口出错，请联系管理员' : errorMessage || '';
};

const presentGenerationTask = <T extends { generationOptions?: string | null; errorMessage?: string | null }>(task: T) => {
  return {
    ...task,
    generationOptions: parseGenerationOptions(task.generationOptions),
    errorMessage: task.errorMessage ? formatGenerationFailure(task.errorMessage) : task.errorMessage,
  };
};

@Injectable()
export class GenerationService implements OnModuleInit {
  private readonly logger = new Logger(GenerationService.name);
  private uploadBase = UPLOAD_ROOT;

  constructor(
    private prisma: PrismaService,
    private aiClient: AiClientService,
    private promptBuilder: PromptBuilderService,
    private taskQueue: TaskQueueService,
    private suggestionPrompt: SuggestionPromptService,
    private featurePricing: FeaturePricingService,
    private pagination: PaginationHelper,
  ) {}

  onModuleInit() {
    this.taskQueue.setHandler((taskId, context) => this.processGeneration(taskId, context));
  }

  // ============ Task CRUD ============

  async createTask(userId: number, dto: any) {
    // B 修复：从 FeaturePricingService 取积分（后台可配）
    const cost = this.featurePricing.getPointsCost(dto.feature);
    this.featurePricing.isEnabled(dto.feature); // throws if disabled

    const refImage = await this.prisma.image.findFirst({
      where: { id: dto.referenceImageId, userId },
    });
    if (!refImage) {
      throw new BadRequestException('参考图不存在');
    }
    const allowThreeViewAsThreeViewReference = isThreeViewLikeFeature(dto.feature) && refImage.role === 'three_view';
    const allowModelAsTryOnReference = dto.feature === 'try_on' && refImage.role === 'model_reference';
    if (!isReferenceSelectableRole(refImage.role) && !allowThreeViewAsThreeViewReference && !allowModelAsTryOnReference) {
      throw new BadRequestException('当前图片不能作为主参考图，请选择原图或提取单款');
    }

    const styleProjectId = await this.resolveStyleProjectId(userId, dto.styleProjectId, refImage);
    if (styleProjectId && refImage.styleProjectId && refImage.styleProjectId !== styleProjectId) {
      throw new BadRequestException('参考图不属于当前项目，请重新选择');
    }

    if (dto.secondaryImageId) {
      const secImage = await this.prisma.image.findFirst({
        where: { id: dto.secondaryImageId, userId },
      });
      if (!secImage) {
        throw new BadRequestException('辅助参考图不存在');
      }
      if (styleProjectId && secImage.styleProjectId && secImage.styleProjectId !== styleProjectId) {
        throw new BadRequestException('辅助参考图不属于当前项目，请重新上传');
      }
      if (dto.feature === 'try_on' && secImage.role !== 'model_reference') {
        throw new BadRequestException('一键上身需要选择或上传模特图');
      }
    }

    const task = await this.prisma.$transaction(async (tx) => {
      const charged = await tx.user.updateMany({
        where: { id: userId, pointsBalance: { gte: cost } },
        data: {
          pointsBalance: { decrement: cost },
          frozenPoints: { increment: cost },
        },
      });
      if (charged.count !== 1) {
        const currentUser = await tx.user.findUnique({
          where: { id: userId },
          select: { pointsBalance: true },
        });
        throw new BadRequestException(`积分不足（需要 ${cost}，当前 ${currentUser?.pointsBalance ?? 0}）`);
      }

      const updatedUser = await tx.user.findUnique({
        where: { id: userId },
        select: { pointsBalance: true },
      });

      const createdTask = await tx.generationTask.create({
        data: {
          userId,
          feature: dto.feature,
          category: dto.category,
          material: dto.material || null,
          salesGoal: dto.salesGoal || null,
          requirements: dto.requirements || dto.generationOptions?.userRequirements || null,
          generationOptions: stringifyGenerationOptions(dto.generationOptions),
          status: 'queued',
          lockedAt: null,
          pointsCost: cost,
          referenceImageId: dto.referenceImageId,
          secondaryImageId: dto.secondaryImageId || null,
          styleProjectId,
          generatedVariants: dto.generatedVariants ? JSON.stringify(dto.generatedVariants) : null,
          genderGroup: dto.genderGroup || null,
        },
      });

      await tx.pointsTransaction.create({
        data: {
          userId,
          action: 'task_freeze',
          amount: -cost,
          balanceAfter: updatedUser?.pointsBalance ?? 0,
          description: `冻结 ${cost} 积分用于 ${dto.feature} 任务`,
          relatedTaskId: createdTask.id,
        },
      });

      return createdTask;
    });

    this.taskQueue.enqueue(task.id);
    return presentGenerationTask(task);
  }

  async listTasks(userId: number, status?: string, page?: number, pageSize?: number) {
    const p = this.pagination.normalize({ page, pageSize });
    const where: any = { userId };
    if (status) where.status = status;

    const [items, total] = await Promise.all([
      this.prisma.generationTask.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: p.skip,
        take: p.take,
        include: { referenceImage: true, resultImage: true },
      }),
      this.prisma.generationTask.count({ where }),
    ]);

    return this.pagination.result(items.map(presentGenerationTask), total, p);
  }

  async getTask(id: string, userId: number) {
    const task = await this.prisma.generationTask.findFirst({
      where: { id, userId },
      include: { referenceImage: true, secondaryImage: true, resultImage: true },
    });
    if (!task) throw new NotFoundException('任务不存在');
    return presentGenerationTask(task);
  }

  async refundTask(id: string, userId: number) {
    const task = await this.prisma.generationTask.findFirst({ where: { id, userId } });
    if (!task) throw new NotFoundException('任务不存在');
    if (task.status !== 'failed') {
      throw new BadRequestException('仅失败任务可退款');
    }

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.generationTask.updateMany({
        where: { id, userId, status: 'failed' },
        data: { status: 'refunded', lockedAt: null },
      });
      if (claimed.count !== 1) {
        throw new BadRequestException('该任务已处理或已退款');
      }

      const updated = await tx.user.updateMany({
        where: { id: userId, frozenPoints: { gte: task.pointsCost } },
        data: {
          pointsBalance: { increment: task.pointsCost },
          frozenPoints: { decrement: task.pointsCost },
        },
      });
      if (updated.count !== 1) {
        throw new BadRequestException('任务冻结积分异常，请联系管理员处理');
      }
      const updatedUser = await tx.user.findUnique({
        where: { id: userId },
        select: { pointsBalance: true },
      });

      await tx.pointsTransaction.create({
        data: {
          userId,
          action: 'task_refund',
          amount: task.pointsCost,
          balanceAfter: updatedUser?.pointsBalance ?? 0,
          description: `失败任务 ${id} 退款 ${task.pointsCost} 积分`,
          relatedTaskId: id,
        },
      });
    });

    return { message: '退款成功' };
  }

  // ============ AI Analyze ============

  async aiAnalyzeVariants(userId: number, dto: any) {
    const isAddElement = dto.purpose === 'add_element';
    // AI 智能分析也扣积分（后台可配）
    const cost = this.featurePricing.getPointsCost('ai_analyze');
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.pointsBalance < cost) {
      throw new BadRequestException(`积分不足（需要 ${cost}，当前 ${user?.pointsBalance ?? 0}）`);
    }

    const prompt = isAddElement
      ? this.suggestionPrompt.buildAddElementSuggestionsPrompt(dto)
      : this.suggestionPrompt.buildReshapeSuggestionsPrompt(dto);

    try {
      const response = await this.aiClient.generateText(prompt, {}, userId);
      this.logger.log(`[aiAnalyzeVariants] AI 返回前 500 字: ${response?.substring(0, 500)}`);

      let variants: string[] = [];
      try {
        let cleaned = response.replace(/```(?:json)?\s*/gi, '').replace(/```\s*/g, '');
        const jsonMatch = cleaned.match(/\[[\s\S]*\]/);
        if (jsonMatch) {
          let jsonStr = jsonMatch[0];
          jsonStr = jsonStr.replace(/,\s*]/g, ']');
          jsonStr = jsonStr.replace(/[\u201c\u201d]/g, '"');
          variants = JSON.parse(jsonStr);
        } else {
          variants = cleaned
            .split(/\n+/)
            .map(line => line.replace(/^\s*\d+[.、)\]:]\s*/, '').trim())
            .filter(line => line.length >= 4 && line.length <= 60)
            .slice(0, 40);
        }
      } catch {
        let cleaned = response.replace(/```(?:json)?\s*/gi, '').replace(/```\s*/g, '');
        variants = cleaned
          .split(/\n+/)
          .map(line => line.replace(/^\s*\d+[.、)\]:]\s*/, '').trim())
          .filter(line => line.length >= 4 && line.length <= 60)
          .slice(0, 40);
        if (variants.length === 0) {
          variants = this.getCategoryFallbackVariants(dto.category, isAddElement);
        }
      }

      variants = variants.filter(v => typeof v === 'string' && v.length >= 2);
      if (variants.length === 0) {
        variants = this.getCategoryFallbackVariants(dto.category, isAddElement);
      }

      await this.chargeAiAnalyze(userId, cost, isAddElement ? 'add_element' : 'reshape');

      return { variants, pointsCost: cost };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.logger.error(`[aiAnalyzeVariants] AI 请求异常: ${error.message}`);
      const variants = this.getCategoryFallbackVariants(dto.category, isAddElement);
      return { variants, pointsCost: cost, fallback: true };
    }
  }

  private async chargeAiAnalyze(userId: number, cost: number, purpose: string) {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: { id: userId, pointsBalance: { gte: cost } },
        data: { pointsBalance: { decrement: cost } },
      });
      if (updated.count !== 1) {
        throw new BadRequestException(`积分不足（需要 ${cost}）`);
      }

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: { pointsBalance: true },
      });

      await tx.pointsTransaction.create({
        data: {
          userId,
          action: 'ai_analyze_consume',
          amount: -cost,
          balanceAfter: user?.pointsBalance ?? 0,
          description: `AI 智能分析（${purpose}）消费 ${cost} 积分`,
        },
      });
    });
  }

  async generateSalesCopy(userId: number, dto: { imageId: string; audience?: string; channel?: string }) {
    const image = await this.prisma.image.findFirst({
      where: { id: dto.imageId, userId },
    });
    if (!image) {
      throw new NotFoundException('图片不存在');
    }

    let analysis: any = {};
    if (image.analysisResult) {
      try { analysis = JSON.parse(image.analysisResult); } catch { analysis = {}; }
    } else {
      const imageBase64 = await this.readImageAsBase64(image);
      analysis = await this.aiClient.analyzeImage(`data:${image.mimeType || 'image/jpeg'};base64,${imageBase64}`, userId);
      await this.prisma.image.update({
        where: { id: image.id },
        data: { analysisResult: JSON.stringify(analysis) },
      });
    }

    const prompt = `你是服装电商运营，请基于以下服装分析结果生成中文销售资料。
服装信息：${JSON.stringify(analysis)}
目标人群：${dto.audience || '大众消费者'}
渠道：${dto.channel || '直播间、电商详情页'}

只返回 JSON，不要 markdown，格式：
{
  "title": "商品标题",
  "shortTitle": "短标题",
  "sellingPoints": ["卖点1", "卖点2", "卖点3", "卖点4"],
  "liveScript": ["直播话术1", "直播话术2", "直播话术3"],
  "detailCopy": ["详情页文案1", "详情页文案2", "详情页文案3"],
  "factoryNotes": ["打样注意1", "打样注意2"]
}`;

    try {
      const response = await this.aiClient.generateText(prompt, {}, userId);
      const cleaned = response.replace(/```(?:json)?\s*/gi, '').replace(/```\s*/g, '').trim();
      const jsonMatch = cleaned.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        return JSON.parse(jsonMatch[0]);
      }
      throw new Error('AI response is not JSON');
    } catch {
      const category = analysis.category || image.category || '服装';
      const material = analysis.material || '舒适面料';
      return {
        title: `${category}质感升级款`,
        shortTitle: `${category}新款`,
        sellingPoints: [
          `保留${category}经典轮廓，日常更好穿`,
          `${material}质感清晰，适合上架展示`,
          '细节有辨识度，直播间容易讲清楚',
          '版型和工艺逻辑清楚，方便打样落地',
        ],
        liveScript: [
          '这款不是普通基础款，重点看它的版型和细节。',
          '上身显得更利落，日常通勤和出街都能穿。',
          '面料质感和工艺细节都比较好讲，适合做主推款。',
        ],
        detailCopy: [
          '版型利落，保留原款辨识度。',
          '面料纹理清晰，视觉更有质感。',
          '细节设计适合日常销售场景。',
        ],
        factoryNotes: [
          '打样时重点确认版型比例、面料厚度和缝线位置。',
          '大货前确认颜色、辅料和工艺稳定性。',
        ],
      };
    }
  }

  private getCategoryFallbackVariants(categoryLabel: string, isAddElement: boolean): string[] {
    if (isAddElement) {
      return [
        '加蕾丝花边点缀', '加金属扣装饰', '加刺绣图案', '加口袋设计',
        '加拉链装饰线', '加腰带设计', '加流苏元素', '加撞色拼接',
        '加珍珠纽扣', '加蝴蝶结系带', '加镂空细节', '加褶皱肌理',
      ];
    }

    const base = [
      '改宽松版型', '改修身版型', '改短款版', '改中长款',
      '改A字廓形', '改茧型廓形', '改收腰设计', '改直筒版型',
    ];

    const topDetails = [
      '改泡泡袖', '改灯笼袖', '改小立领', '改翻领设计',
      '改V领设计', '改落肩袖', '改插肩袖', '改无袖设计',
      '改开衫门襟', '改拉链门襟', '改不规则下摆', '改前短后长下摆',
    ];

    const bottomDetails = [
      '改阔腿版', '改锥形裤', '改直筒裤', '改微喇裤',
      '改高腰设计', '改松紧腰头', '改侧开叉', '改百褶设计',
    ];

    const cat = categoryLabel.toLowerCase();
    if (cat.includes('裤') || cat.includes('裙')) {
      return [...base, ...bottomDetails].slice(0, 16);
    }
    return [...base, ...topDetails].slice(0, 16);
  }

  // ============ Core Generation Pipeline ============

  private async processGeneration(taskId: string, context: { finalAttempt?: boolean } = {}) {
    try {
      const claimed = await this.prisma.generationTask.updateMany({
        where: { id: taskId, status: 'queued' },
        data: { status: 'processing', lockedAt: new Date() },
      });
      if (claimed.count !== 1) {
        this.logger.warn(`Task ${taskId} was not queued when picked; skipping duplicate worker claim`);
        return;
      }

      const task = await this.prisma.generationTask.findUnique({
        where: { id: taskId },
        include: { referenceImage: true, secondaryImage: true },
      });

      if (!task) {
        this.logger.error(`Task ${taskId} not found during processing`);
        return;
      }

      // B3 修复：合并读取，只读一次磁盘
      // 1. 读主参考图
      const refBase64 = await this.readImageAsBase64(task.referenceImage);
      const refBase64ForAnalysis = `data:${task.referenceImage.mimeType || 'image/jpeg'};base64,${refBase64}`;

      // 2. 读辅助参考图（fusion / add_element / three_view 领标 / try_on 模特图）
      let secondaryBase64: string | null = null;
      let secondaryBase64DataUrl: string | null = null;
      if ((task.feature === 'fusion' || task.feature === 'add_element' || task.feature === 'try_on' || isThreeViewLikeFeature(task.feature)) && task.secondaryImage) {
        secondaryBase64 = await this.readImageAsBase64(task.secondaryImage);
        secondaryBase64DataUrl = `data:${task.secondaryImage.mimeType || 'image/jpeg'};base64,${secondaryBase64}`;
      }

      // 3. 分析主图（用同一个 base64，避免重复读盘）
      let analysis: any = {};
      if (task.referenceImage.analysisResult) {
        try { analysis = JSON.parse(task.referenceImage.analysisResult); } catch { analysis = {}; }
      } else {
        try {
          analysis = await this.aiClient.analyzeImage(refBase64ForAnalysis, task.userId);
          await this.prisma.image.update({
            where: { id: task.referenceImageId },
            data: { analysisResult: JSON.stringify(analysis) },
          });
        } catch (error: any) {
          this.logger.warn(`Reference analysis unavailable for task ${taskId}; continuing with fallback prompt: ${error?.message || 'unknown error'}`);
          analysis = {};
        }
      }

      // 4. 分析辅图（如有）
      let secondaryAnalysis: any = null;
      if (secondaryBase64DataUrl) {
        if (task.secondaryImage!.analysisResult) {
          try { secondaryAnalysis = JSON.parse(task.secondaryImage!.analysisResult); } catch { secondaryAnalysis = {}; }
        } else {
          try {
            secondaryAnalysis = await this.aiClient.analyzeImage(secondaryBase64DataUrl, task.userId);
          } catch (error: any) {
            this.logger.warn(`Secondary analysis unavailable for task ${taskId}; continuing without it: ${error?.message || 'unknown error'}`);
            secondaryAnalysis = {};
          }
        }
      }

      // 5. Build prompt
      const generationOptions = parseGenerationOptions(task.generationOptions);
      const selectedCategory = task.category && task.category !== 'auto'
        ? task.category
        : '';
      const effectiveCategory = selectedCategory || analysis?.category || 'auto';
      const promptAnalysis = effectiveCategory
        ? { ...analysis, category: effectiveCategory }
        : analysis;
      const promptOptions = {
        feature: promptFeatureForTask(task.feature),
        category: effectiveCategory,
        material: task.material || undefined,
        salesGoal: task.salesGoal || undefined,
        requirements: task.requirements || undefined,
        genderGroup: task.genderGroup || undefined,
        generationOptions: generationOptions || undefined,
        analysis: promptAnalysis,
        secondaryAnalysis,
      };

      if (task.feature === 'series') {
        const prompts = this.promptBuilder.buildForSeries(promptOptions);
        const imageModelUsed = await this.aiClient.getActiveModelName('image', task.userId);
        const providerUsed = await this.aiClient.getActiveProviderName('image', task.userId);
        await this.prisma.generationTask.update({
          where: { id: taskId },
          data: {
            analysisResult: JSON.stringify(promptAnalysis),
            generatedPrompt: prompts.join('\n---\n'),
            modelUsed: imageModelUsed,
            providerUsed,
          },
        });

        const results = await Promise.allSettled(
          prompts.map((prompt) => this.aiClient.generateImage(prompt, refBase64, undefined, undefined, task.userId)),
        );

        for (const result of results) {
          if (result.status === 'fulfilled') {
            const resultImage = await this.saveGeneratedImage(result.value, task.userId, effectiveCategory, taskId, task.styleProjectId, 'generated_canvas');
            const accepted = await this.completeTask(taskId, resultImage.id, task.userId, task.pointsCost);
            if (!accepted) await this.discardGeneratedImage(resultImage.id, task.userId);
            return;
          }
        }
        throw new Error('All series generation attempts failed');
      } else {
        const prompt = this.promptBuilder.build(promptOptions);
        const imageModelUsed = await this.aiClient.getActiveModelName('image', task.userId);
        const providerUsed = await this.aiClient.getActiveProviderName('image', task.userId);
        await this.prisma.generationTask.update({
          where: { id: taskId },
          data: {
            analysisResult: JSON.stringify(promptAnalysis),
            generatedPrompt: prompt,
            modelUsed: imageModelUsed,
            providerUsed,
          },
        });

        const imageBase64 = await this.aiClient.generateImage(
          prompt,
          refBase64,
          secondaryBase64 ?? undefined,
          isThreeViewLikeFeature(task.feature) ? { size: '1024x576', aspectRatio: '16:9' } : undefined,
          task.userId,
        );
        const resultRole = task.feature === 'model_asset'
          ? 'model_reference'
          : isThreeViewLikeFeature(task.feature)
            ? 'three_view'
            : 'generated_canvas';
        const resultImage = await this.saveGeneratedImage(
          imageBase64,
          task.userId,
          effectiveCategory,
          taskId,
          task.styleProjectId,
          resultRole,
        );
        const accepted = await this.completeTask(taskId, resultImage.id, task.userId, task.pointsCost);
        if (!accepted) await this.discardGeneratedImage(resultImage.id, task.userId);
      }
    } catch (error) {
      this.logger.error(`Generation failed for task ${taskId}: ${error.message}`);
      if (context.finalAttempt === false) {
        await this.prisma.generationTask.updateMany({
          where: { id: taskId, status: 'processing' },
          data: {
            status: 'queued',
            lockedAt: null,
            errorMessage: formatGenerationFailure(error.message).slice(0, 1000),
          },
        });
        throw error;
      }
      await this.failTask(taskId, error.message);
    }
  }

  /**
   * 读取图片文件并返回纯 base64（不带 data: URL 前缀）。
   * 复用同一个 buffer，避免多次磁盘 I/O。
   */
  private async readImageAsBase64(image: { filePath: string }): Promise<string> {
    const fullPath = join(this.uploadBase, image.filePath);
    const buffer = await readFile(fullPath);
    return buffer.toString('base64');
  }

  private async saveGeneratedImage(
    base64: string,
    userId: number,
    category: string,
    taskId: string,
    styleProjectId?: string | null,
    role = 'generated_canvas',
  ) {
    const filename = `${uuidv4()}.png`;
    const buffer = Buffer.from(base64, 'base64');

    let relativePath: string;
    if (styleProjectId) {
      const dir = join(this.uploadBase, 'styles', styleProjectId, 'generated');
      await mkdir(dir, { recursive: true });
      relativePath = `styles/${styleProjectId}/generated/${filename}`;
      const fullPath = join(dir, filename);
      await writeFile(fullPath, buffer);
    } else {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const dir = join(this.uploadBase, 'generated', String(year), month);
      await mkdir(dir, { recursive: true });
      relativePath = `generated/${year}/${month}/${filename}`;
      const fullPath = join(dir, filename);
      await writeFile(fullPath, buffer);
    }

    const derivatives = await createImageDerivatives(buffer, relativePath);
    const image = await this.prisma.image.create({
      data: {
        userId,
        type: 'generated',
        originalName: `generated_${filename}`,
        filePath: relativePath,
        thumbPath: derivatives.thumbPath,
        previewPath: derivatives.previewPath,
        width: derivatives.width,
        height: derivatives.height,
        category,
        sourceTaskId: taskId,
        styleProjectId: styleProjectId || null,
        role,
        mimeType: 'image/png',
      },
    });

    if (styleProjectId) {
      await this.prisma.styleProject.update({
        where: { id: styleProjectId },
        data: { category, updatedAt: new Date() },
      });
    }

    return image;
  }

  private async discardGeneratedImage(imageId: string, userId: number) {
    const image = await this.prisma.image.findFirst({
      where: { id: imageId, userId },
      select: { id: true, filePath: true, thumbPath: true, previewPath: true },
    });
    if (!image) return;
    await this.prisma.image.delete({ where: { id: image.id } }).catch(() => undefined);
    await removeImageFiles([image.filePath, image.thumbPath, image.previewPath]);
  }

  private async completeTask(taskId: string, resultImageId: string, userId: number, cost: number) {
    return this.prisma.$transaction(async (tx) => {
      const claimed = await tx.generationTask.updateMany({
        where: { id: taskId, userId, status: 'processing' },
        data: {
          status: 'succeeded',
          lockedAt: null,
          resultImageId,
        },
      });
      if (claimed.count !== 1) return false;

      const settled = await tx.user.updateMany({
        where: { id: userId, frozenPoints: { gte: cost } },
        data: { frozenPoints: { decrement: cost } },
      });
      if (settled.count !== 1) {
        throw new Error(`任务 ${taskId} 冻结积分不足，无法完成结算`);
      }
      const updatedUser = await tx.user.findUnique({
        where: { id: userId },
        select: { pointsBalance: true },
      });

      await tx.pointsTransaction.create({
        data: {
          userId,
          action: 'task_consume',
          amount: 0,
          balanceAfter: updatedUser?.pointsBalance ?? 0,
          description: `任务 ${taskId.slice(-6)} 完成，确认消费已冻结的 ${cost} 积分`,
          relatedTaskId: taskId,
        },
      });
      return true;
    });
  }

  private async failTask(taskId: string, errorMessage: string) {
    const task = await this.prisma.generationTask.findUnique({ where: { id: taskId } });
    if (!task) return;

    await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.generationTask.updateMany({
        where: { id: taskId, status: 'processing' },
        data: {
          status: 'failed',
          lockedAt: null,
          errorMessage: formatGenerationFailure(errorMessage).slice(0, 1000),
        },
      });
      if (claimed.count !== 1) return;

      const refunded = await tx.user.updateMany({
        where: { id: task.userId, frozenPoints: { gte: task.pointsCost } },
        data: {
          pointsBalance: { increment: task.pointsCost },
          frozenPoints: { decrement: task.pointsCost },
        },
      });
      if (refunded.count !== 1) {
        throw new Error(`任务 ${taskId} 冻结积分不足，无法退款`);
      }
      const updatedUser = await tx.user.findUnique({
        where: { id: task.userId },
        select: { pointsBalance: true },
      });

      await tx.pointsTransaction.create({
        data: {
          userId: task.userId,
          action: 'task_refund',
          amount: task.pointsCost,
          balanceAfter: updatedUser?.pointsBalance ?? 0,
          description: `任务 ${taskId.slice(-6)} 失败自动退款 ${task.pointsCost} 积分`,
          relatedTaskId: taskId,
        },
      });
    });
  }

  /**
   * O5 修复：删除任务关联的磁盘文件。
   * 在被外部调用清理孤立文件时使用。
   */
  async cleanupOrphanFiles(): Promise<{ removed: number }> {
    const all = await this.prisma.image.findMany({ select: { filePath: true } });
    const knownPaths = new Set(all.map((i) => i.filePath));
    let removed = 0;
    // 简单实现：扫描 uploads/ 下所有 png/jpg，对比数据库
    const fs = await import('fs/promises');
    const dirs = ['originals', 'generated', 'styles'];
    for (const d of dirs) {
      const full = join(this.uploadBase, d);
      try {
        const entries = await fs.readdir(full, { withFileTypes: true });
        for (const e of entries) {
          if (e.isDirectory()) {
            const sub = join(full, e.name);
            const subEntries = await fs.readdir(sub, { withFileTypes: true });
            for (const se of subEntries) {
              if (se.isFile()) {
                const rel = `${d}/${e.name}/${se.name}`;
                if (!knownPaths.has(rel)) {
                  try { await unlink(join(sub, se.name)); removed++; } catch { /* ignore */ }
                }
              }
            }
          } else if (e.isFile()) {
            const rel = `${d}/${e.name}`;
            if (!knownPaths.has(rel)) {
              try { await unlink(join(full, e.name)); removed++; } catch { /* ignore */ }
            }
          }
        }
      } catch { /* dir may not exist */ }
    }
    return { removed };
  }

  private async resolveStyleProjectId(userId: number, requestedProjectId: string | undefined, refImage: any) {
    if (requestedProjectId) {
      const project = await this.prisma.styleProject.findFirst({
        where: { id: requestedProjectId, userId },
      });
      if (!project) {
        throw new BadRequestException('款式项目不存在');
      }
      return requestedProjectId;
    }
    if (refImage.styleProjectId) {
      return refImage.styleProjectId;
    }
    throw new BadRequestException('未指定款式项目，请先创建或选择项目');
  }
}
