import { Injectable, NotFoundException, BadRequestException, BadGatewayException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiClientService } from '../generation/ai-client.service';
import { FeaturePricingService } from '../common/feature-pricing.service';
import { PaginationHelper } from '../common/pagination.helper';
import { writeFile, mkdir, readFile } from 'fs/promises';
import { extname, join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { UPLOAD_ROOT } from '../common/upload-path';
import { createImageDerivatives, removeImageFiles } from './image-derivatives';

type UploadOptions = {
  styleProjectId?: string;
  role?: string;
  sourceTaskId?: string;
  createProject?: boolean;
};

type ListImagesOptions = {
  type?: string;
  styleProjectId?: string;
  role?: string;
  q?: string;
  since?: string;
  page?: number;
  pageSize?: number;
};

type DetectedImageFormat = {
  ext: '.jpg' | '.png' | '.webp';
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
};

function formatAiServiceError(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : String(error || '');
  const cleaned = message
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer ***')
    .replace(/sk-[A-Za-z0-9._-]+/gi, 'sk-***')
    .slice(0, 500);
  return cleaned ? `${fallback}：${cleaned}` : fallback;
}

function detectImageFormat(buffer: Buffer): DetectedImageFormat | null {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: '.jpg', mimeType: 'image/jpeg' };
  }
  if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: '.png', mimeType: 'image/png' };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: '.webp', mimeType: 'image/webp' };
  }
  return null;
}

function imageRoleWhere(role?: string): Record<string, any> {
  if (!role || role === 'all') return {};
  const roles = role.split(',').map((item) => item.trim()).filter(Boolean);
  const or: any[] = [];
  for (const item of roles) {
    if (item === 'reference') {
      or.push({ role: { in: ['reference', 'original'] } }, { role: null, type: 'uploaded' });
      continue;
    }
    if (item === 'generated_canvas') {
      or.push({ role: 'generated_canvas' }, { role: null, type: 'generated' });
      continue;
    }
    or.push({ role: item });
  }
  return or.length === 1 ? or[0] : { OR: or };
}

const normalizeBusinessDomain = (value?: string | null) =>
  value === 'jewelry' ? 'jewelry' : 'fashion';

/**
 * A4 修复：ImagesService 专注于"图片"管理。
 * - 项目 CRUD 全部由 StyleProjectsService 负责。
 * - 这里仅保留：upload / list / getImage / moveImage / deleteImage / analyze / factory-params
 * - aiAnalyze 接入 FeaturePricingService 动态读取积分成本
 */
@Injectable()
export class ImagesService {
  private uploadBase = UPLOAD_ROOT;

  constructor(
    private prisma: PrismaService,
    private aiClient: AiClientService,
    private featurePricing: FeaturePricingService,
    private pagination: PaginationHelper,
  ) {}

  private async getUserBusinessDomain(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { businessDomain: true },
    });
    return normalizeBusinessDomain(user?.businessDomain);
  }

  async upload(file: Express.Multer.File, userId: number, options: UploadOptions = {}) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const detectedFormat = detectImageFormat(file.buffer);
    if (!detectedFormat) {
      throw new BadRequestException('图片内容格式无效，仅支持 JPG、PNG、WEBP');
    }

    const filename = `${uuidv4()}${detectedFormat.ext}`;

    let styleProjectId = options.styleProjectId || null;
    let sourceTaskId: string | null = null;

    if (options.sourceTaskId) {
      const sourceTask = await this.prisma.generationTask.findFirst({
        where: { id: options.sourceTaskId, userId, businessDomain },
        select: { id: true, styleProjectId: true },
      });
      if (!sourceTask) {
        throw new BadRequestException('来源任务不存在');
      }
      sourceTaskId = sourceTask.id;
      if (!styleProjectId && sourceTask.styleProjectId) {
        styleProjectId = sourceTask.styleProjectId;
      }
    }

    if (styleProjectId) {
      const project = await this.prisma.styleProject.findFirst({
        where: { id: styleProjectId, userId, businessDomain },
      });
      if (!project) {
        throw new BadRequestException('款式项目不存在');
      }
      if (!project.folderPath) {
        await this.prisma.styleProject.update({
          where: { id: project.id },
          data: { folderPath: `styles/${project.id}/` },
        });
      }
    }

    if (!styleProjectId && options.createProject === true) {
      const projectName = this.buildDefaultProjectName(file.originalname);
      const project = await this.prisma.styleProject.create({
        data: { userId, businessDomain, name: projectName, folderPath: '' },
      });
      const folderPath = `styles/${project.id}/`;
      await this.prisma.styleProject.update({
        where: { id: project.id },
        data: { folderPath },
      });
      styleProjectId = project.id;
    }

    let relativePath: string;
    if (styleProjectId) {
      const dir = join(this.uploadBase, 'styles', styleProjectId, 'originals');
      await mkdir(dir, { recursive: true });
      relativePath = `styles/${styleProjectId}/originals/${filename}`;
      const fullPath = join(dir, filename);
      await writeFile(fullPath, file.buffer);
    } else {
      const now = new Date();
      const year = now.getFullYear();
      const month = String(now.getMonth() + 1).padStart(2, '0');
      const dir = join(this.uploadBase, 'originals', String(year), month);
      await mkdir(dir, { recursive: true });
      relativePath = `originals/${year}/${month}/${filename}`;
      const fullPath = join(dir, filename);
      await writeFile(fullPath, file.buffer);
    }
    const derivatives = await createImageDerivatives(file.buffer, relativePath);

    const image = await this.prisma.image.create({
      data: {
        userId,
        businessDomain,
        type: 'uploaded',
        originalName: file.originalname,
        filePath: relativePath,
        thumbPath: derivatives.thumbPath,
        previewPath: derivatives.previewPath,
        width: derivatives.width,
        height: derivatives.height,
        mimeType: detectedFormat.mimeType,
        styleProjectId,
        sourceTaskId,
        role: options.role || (styleProjectId ? 'reference' : 'original'),
      },
    });

    if (styleProjectId && !options.styleProjectId) {
      await this.prisma.styleProject.update({
        where: { id: styleProjectId },
        data: {
          rootImageId: image.id,
          coverImageId: image.id,
        },
      });
    }

    if (styleProjectId) {
      await this.touchProject(styleProjectId, image.id, options.role);
    }

    return image;
  }

  async list(userId: number, options: ListImagesOptions = {}) {
    const p = this.pagination.normalize(options);
    const businessDomain = await this.getUserBusinessDomain(userId);
    const where: any = { userId, businessDomain };
    if (options.type === 'uploaded' || options.type === 'generated') {
      where.type = options.type;
    }
    if (options.styleProjectId) {
      where.styleProjectId = options.styleProjectId;
    }
    const andConditions: any[] = [];
    const roleWhere = imageRoleWhere(options.role);
    if (Object.keys(roleWhere).length > 0) {
      andConditions.push(roleWhere);
    }
    const query = options.q?.trim();
    if (query) {
      andConditions.push({
        OR: [
          { originalName: { contains: query } },
          { category: { contains: query } },
          { role: { contains: query } },
        ],
      });
    }
    if (andConditions.length > 0) where.AND = andConditions;
    const since = this.parseSince(options.since);
    if (since) where.createdAt = { gte: since };

    const [items, total] = await Promise.all([
      this.prisma.image.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: p.skip,
        take: p.take,
        include: { styleProject: { select: { id: true, name: true } } },
      }),
      this.prisma.image.count({ where }),
    ]);

    return this.pagination.result(items, total, p);
  }

  async getImage(imageId: string, userId: number) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId, businessDomain } });
    if (!image) throw new NotFoundException('图片不存在');
    return image;
  }

  async moveImage(imageId: string, userId: number, targetProjectId: string) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId, businessDomain } });
    if (!image) throw new NotFoundException('图片不存在');

    const project = await this.prisma.styleProject.findFirst({
      where: { id: targetProjectId, userId, businessDomain },
    });
    if (!project) throw new NotFoundException('目标项目不存在');
    if (image.styleProjectId === targetProjectId) {
      return image;
    }

    const referencedTaskCount = await this.prisma.generationTask.count({
      where: {
        userId,
        businessDomain,
        OR: [
          { referenceImageId: imageId },
          { secondaryImageId: imageId },
          { resultImageId: imageId },
        ],
      },
    });
    if (referencedTaskCount > 0) {
      throw new BadRequestException('图片已被生成记录引用，不能移动到其他项目；请使用复制到项目');
    }

    const oldFullPath = join(this.uploadBase, image.filePath);
    const ext = extname(image.filePath);
    const filename = `${uuidv4()}${ext}`;
    const targetDir = join(this.uploadBase, 'styles', targetProjectId, 'originals');
    await mkdir(targetDir, { recursive: true });
    const newRelativePath = `styles/${targetProjectId}/originals/${filename}`;
    const newFullPath = join(targetDir, filename);

    let buffer: Buffer;
    try {
      buffer = await readFile(oldFullPath);
      await writeFile(newFullPath, buffer);
    } catch {
      throw new BadRequestException('复制文件到目标项目失败');
    }
    const derivatives = await createImageDerivatives(buffer, newRelativePath);

    let updated: any;
    try {
      updated = await this.prisma.image.update({
        where: { id: imageId },
        data: {
          styleProjectId: targetProjectId,
          filePath: newRelativePath,
          thumbPath: derivatives.thumbPath,
          previewPath: derivatives.previewPath,
          width: derivatives.width,
          height: derivatives.height,
        },
      });
    } catch (error) {
      await removeImageFiles([newRelativePath, derivatives.thumbPath, derivatives.previewPath]);
      throw error;
    }

    await removeImageFiles([image.filePath, image.thumbPath, image.previewPath]);

    await this.touchProject(targetProjectId, imageId, image.role ?? undefined);
    return updated;
  }

  async copyImageToProject(imageId: string, userId: number, targetProjectId: string) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId, businessDomain } });
    if (!image) throw new NotFoundException('图片不存在');

    const project = await this.prisma.styleProject.findFirst({
      where: { id: targetProjectId, userId, businessDomain },
    });
    if (!project) throw new NotFoundException('目标项目不存在');

    if (image.styleProjectId === targetProjectId) {
      return image;
    }

    const oldFullPath = join(this.uploadBase, image.filePath);
    const ext = extname(image.filePath) || '.png';
    const filename = `${uuidv4()}${ext}`;
    const targetDir = join(this.uploadBase, 'styles', targetProjectId, 'originals');
    await mkdir(targetDir, { recursive: true });
    const newRelativePath = `styles/${targetProjectId}/originals/${filename}`;
    const newFullPath = join(targetDir, filename);

    let buffer: Buffer;
    try {
      buffer = await readFile(oldFullPath);
      await writeFile(newFullPath, buffer);
    } catch {
      throw new BadRequestException('复制文件到目标项目失败');
    }
    const derivatives = await createImageDerivatives(buffer, newRelativePath);

    let sourceTaskId: string | null = null;
    if (image.sourceTaskId) {
      const sourceTask = await this.prisma.generationTask.findFirst({
        where: {
          id: image.sourceTaskId,
          userId,
          businessDomain,
          styleProjectId: targetProjectId,
          resultImageId: image.id,
        },
        select: { id: true },
      });
      sourceTaskId = sourceTask?.id ?? null;
    }

    const copied = await this.prisma.image.create({
      data: {
        userId,
        businessDomain,
        type: image.type,
        originalName: image.originalName,
        filePath: newRelativePath,
        thumbPath: derivatives.thumbPath,
        previewPath: derivatives.previewPath,
        width: derivatives.width,
        height: derivatives.height,
        mimeType: image.mimeType,
        category: image.category,
        analysisResult: image.analysisResult,
        role: image.role || 'reference',
        styleProjectId: targetProjectId,
        sourceTaskId,
      },
    });

    await this.touchProject(targetProjectId, copied.id, copied.role ?? undefined);
    return copied;
  }

  async replaceImageFile(imageId: string, userId: number, sourceImageId: string) {
    if (imageId === sourceImageId) {
      throw new BadRequestException('不能用同一张图片替换自己');
    }

    const businessDomain = await this.getUserBusinessDomain(userId);
    const [target, source] = await Promise.all([
      this.prisma.image.findFirst({ where: { id: imageId, userId, businessDomain } }),
      this.prisma.image.findFirst({ where: { id: sourceImageId, userId, businessDomain } }),
    ]);
    if (!target) throw new NotFoundException('目标图片不存在');
    if (!source) throw new NotFoundException('高清图片不存在');

    const sourceFullPath = join(this.uploadBase, source.filePath);
    try {
      await readFile(sourceFullPath);
    } catch {
      throw new BadRequestException('高清图片文件不存在，请重新生成高清图');
    }
    const updatedName = target.originalName?.startsWith('2X_')
      ? target.originalName
      : `2X_${target.originalName || 'selected-style.png'}`;

    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.generationTask.updateMany({
        where: { userId, businessDomain, resultImageId: sourceImageId },
        data: { resultImageId: imageId },
      });
      await tx.styleProject.updateMany({
        where: { userId, businessDomain, rootImageId: sourceImageId },
        data: { rootImageId: imageId },
      });
      await tx.styleProject.updateMany({
        where: { userId, businessDomain, coverImageId: sourceImageId },
        data: { coverImageId: imageId },
      });
      await tx.styleProject.updateMany({
        where: { userId, businessDomain, activeReferenceImageId: sourceImageId },
        data: { activeReferenceImageId: imageId },
      });
      await tx.image.delete({ where: { id: sourceImageId } });
      return tx.image.update({
        where: { id: imageId },
        data: {
          filePath: source.filePath,
          thumbPath: source.thumbPath,
          previewPath: source.previewPath,
          width: source.width,
          height: source.height,
          mimeType: source.mimeType || target.mimeType,
          originalName: updatedName,
          category: '2x_hd',
          analysisResult: null,
        },
      });
    });

    await removeImageFiles([target.filePath, target.thumbPath, target.previewPath]);
    if (updated.styleProjectId) {
      await this.touchProject(updated.styleProjectId, updated.id, updated.role ?? undefined);
    }
    return updated;
  }

  /**
   * 删图时也要清磁盘文件（B4 修复扩展）。
   */
  async deleteImage(imageId: string, userId: number) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId, businessDomain } });
    if (!image) throw new NotFoundException('图片不存在');

    const activeReferenceTasks = await this.prisma.generationTask.count({
      where: {
        userId,
        businessDomain,
        OR: [
          { referenceImageId: imageId },
          { secondaryImageId: imageId },
          { resultImageId: imageId },
        ],
        status: { in: ['queued', 'processing'] },
      },
    });
    if (activeReferenceTasks > 0) {
      throw new BadRequestException('图片正在被生成任务使用，请等待任务完成或失败后再删除');
    }
    const historicalReferenceTasks = await this.prisma.generationTask.count({
      where: {
        userId,
        businessDomain,
        OR: [
          { referenceImageId: imageId },
          { secondaryImageId: imageId },
          { resultImageId: imageId },
        ],
      },
    });
    if (historicalReferenceTasks > 0) {
      throw new BadRequestException('图片已被生成记录引用，删除会破坏历史记录，请先保留在项目中');
    }

    await this.prisma.$transaction(async (tx) => {
      if (image.styleProjectId) {
        await tx.styleProject.updateMany({
          where: { userId, businessDomain, coverImageId: imageId },
          data: { coverImageId: null },
        });
        await tx.styleProject.updateMany({
          where: { userId, businessDomain, rootImageId: imageId },
          data: { rootImageId: null },
        });
        await tx.styleProject.updateMany({
          where: { userId, businessDomain, activeReferenceImageId: imageId },
          data: { activeReferenceImageId: null },
        });
      }

      await tx.image.delete({ where: { id: imageId } });
    });

    await removeImageFiles([image.filePath, image.thumbPath, image.previewPath]);
    return { success: true };
  }

  private async persistAnalysisResult(
    imageId: string,
    userId: number,
    cost: number,
    analysisResult: any,
  ): Promise<{ cached?: any; saved: boolean }> {
    const analysisJson = JSON.stringify(analysisResult);

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.image.findFirst({
        where: { id: imageId, userId },
        select: { analysisResult: true },
      });
      if (!current) throw new NotFoundException('图片不存在');
      if (current.analysisResult) {
        try {
          return { cached: JSON.parse(current.analysisResult), saved: false };
        } catch {
          // 缓存损坏，继续覆盖
        }
      }

      const charged = await tx.user.updateMany({
        where: { id: userId, pointsBalance: { gte: cost } },
        data: { pointsBalance: { decrement: cost } },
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
      await tx.pointsTransaction.create({
        data: {
          userId,
          action: 'analyze_consume',
          amount: -cost,
          balanceAfter: updatedUser?.pointsBalance ?? 0,
          description: `AI 智能分析图片消耗 ${cost} 积分`,
        },
      });
      await tx.image.update({
        where: { id: imageId },
        data: {
          analysisResult: analysisJson,
          category: analysisResult.category || null,
        },
      });
      return { saved: true };
    });
  }

  /**
   * AI 智能分析，扣积分。积分从 FeaturePricingService 动态读取。
   */
  async analyze(imageId: string, userId: number) {
    const cost = this.featurePricing.getPointsCost('ai_analyze');
    const businessDomain = await this.getUserBusinessDomain(userId);

    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId, businessDomain } });
    if (!image) throw new NotFoundException('图片不存在');

    if (image.analysisResult) {
      try {
        const cached = JSON.parse(image.analysisResult);
        return { ...cached, pointsCost: cost, cached: true };
      } catch {
        // 缓存已损坏，重新分析
      }
    }

    const fullPath = join(this.uploadBase, image.filePath);
    let buffer: Buffer;
    try {
      buffer = await readFile(fullPath);
    } catch {
      throw new BadRequestException('图片文件不存在');
    }

    const base64 = buffer.toString('base64');
    const mimeType = image.mimeType || 'image/jpeg';
    const dataUrl = `data:${mimeType};base64,${base64}`;

    let analysisResult: any;
    try {
      analysisResult = await this.aiClient.analyzeImage(dataUrl, userId, businessDomain);
    } catch (error) {
      throw new BadGatewayException(formatAiServiceError(error, 'AI 分析服务异常，请检查后台分析模型配置'));
    }

    const persisted = await this.persistAnalysisResult(imageId, userId, cost, analysisResult);
    if (persisted.cached) {
      return { ...persisted.cached, pointsCost: cost, cached: true };
    }

    return { ...analysisResult, pointsCost: cost, cached: false };
  }

  async analyzeFactoryParams(imageId: string, userId: number, context?: any) {
    const cost = this.featurePricing.getPointsCost('sample_factory_data');
    if (cost > 0) {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { pointsBalance: true },
      });
      if (!user || user.pointsBalance < cost) {
        throw new BadRequestException(`积分不足（需要 ${cost}，当前 ${user?.pointsBalance ?? 0}）`);
      }
    }
    const businessDomain = await this.getUserBusinessDomain(userId);
    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId, businessDomain } });
    if (!image) throw new NotFoundException('图片不存在');

    const fullPath = join(this.uploadBase, image.filePath);
    let buffer: Buffer;
    try {
      buffer = await readFile(fullPath);
    } catch {
      throw new BadRequestException('图片文件不存在');
    }

    const base64 = buffer.toString('base64');
    const mimeType = image.mimeType || 'image/jpeg';
    const dataUrl = `data:${mimeType};base64,${base64}`;

    let result: any;
    try {
      result = await this.aiClient.analyzeFactoryParams(dataUrl, context, userId);
    } catch (error) {
      throw new BadGatewayException(formatAiServiceError(error, '工艺资料分析服务异常，请检查后台分析模型配置'));
    }

    await this.prisma.$transaction(async (tx) => {
      if (cost <= 0) return;
      const charged = await tx.user.updateMany({
        where: { id: userId, pointsBalance: { gte: cost } },
        data: { pointsBalance: { decrement: cost } },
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
      await tx.pointsTransaction.create({
        data: {
          userId,
          action: 'sample_factory_data_consume',
          amount: -cost,
          balanceAfter: updatedUser?.pointsBalance ?? 0,
          description: `打样包工艺单资料消费 ${cost} 积分`,
        },
      });
    });

    return { ...result, pointsCost: cost };
  }

  private buildDefaultProjectName(originalName?: string | null) {
    const baseName = (originalName || '').replace(/\.[^.]+$/, '').trim();
    return baseName || `我的项目 ${new Date().toLocaleDateString('zh-CN')}`;
  }

  private async touchProject(projectId: string, imageId?: string, role?: string) {
    const project = await this.prisma.styleProject.findUnique({
      where: { id: projectId },
      select: { rootImageId: true, coverImageId: true },
    });
    const isReference = role === 'reference' || role === 'original' || !role;

    await this.prisma.styleProject.update({
      where: { id: projectId },
      data: {
        rootImageId: isReference && !project?.rootImageId ? imageId : undefined,
        coverImageId: isReference ? imageId : undefined,
        updatedAt: new Date(),
      },
    });
  }

  private parseSince(value?: string) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }
}
