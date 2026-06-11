import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AiClientService } from '../generation/ai-client.service';
import { FeaturePricingService } from '../common/feature-pricing.service';
import { PaginationHelper } from '../common/pagination.helper';
import { writeFile, mkdir, unlink, readFile } from 'fs/promises';
import { extname, join } from 'path';
import { v4 as uuidv4 } from 'uuid';
import { UPLOAD_ROOT } from '../common/upload-path';

type UploadOptions = {
  styleProjectId?: string;
  role?: string;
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

  async upload(file: Express.Multer.File, userId: number, options: UploadOptions = {}) {
    const detectedFormat = detectImageFormat(file.buffer);
    if (!detectedFormat) {
      throw new BadRequestException('图片内容格式无效，仅支持 JPG、PNG、WEBP');
    }

    const filename = `${uuidv4()}${detectedFormat.ext}`;

    let styleProjectId = options.styleProjectId || null;

    if (styleProjectId) {
      const project = await this.prisma.styleProject.findFirst({
        where: { id: styleProjectId, userId },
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
        data: { userId, name: projectName, folderPath: '' },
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

    const image = await this.prisma.image.create({
      data: {
        userId,
        type: 'uploaded',
        originalName: file.originalname,
        filePath: relativePath,
        mimeType: detectedFormat.mimeType,
        styleProjectId,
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
    const where: any = { userId };
    if (options.type === 'uploaded' || options.type === 'generated') {
      where.type = options.type;
    }
    if (options.styleProjectId) {
      where.styleProjectId = options.styleProjectId;
    }
    if (options.role) {
      const roles = options.role.split(',').map((role) => role.trim()).filter(Boolean);
      if (roles.length > 1) where.role = { in: roles };
      else if (roles.length === 1) where.role = roles[0];
    }
    const query = options.q?.trim();
    if (query) {
      where.OR = [
        { originalName: { contains: query } },
        { category: { contains: query } },
        { role: { contains: query } },
      ];
    }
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
    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId } });
    if (!image) throw new NotFoundException('图片不存在');
    return image;
  }

  async moveImage(imageId: string, userId: number, targetProjectId: string) {
    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId } });
    if (!image) throw new NotFoundException('图片不存在');

    const project = await this.prisma.styleProject.findFirst({
      where: { id: targetProjectId, userId },
    });
    if (!project) throw new NotFoundException('目标项目不存在');

    const oldFullPath = join(this.uploadBase, image.filePath);
    const ext = extname(image.filePath);
    const filename = `${uuidv4()}${ext}`;
    const targetDir = join(this.uploadBase, 'styles', targetProjectId, 'originals');
    await mkdir(targetDir, { recursive: true });
    const newRelativePath = `styles/${targetProjectId}/originals/${filename}`;
    const newFullPath = join(targetDir, filename);

    const fs = await import('fs/promises');
    try {
      await fs.copyFile(oldFullPath, newFullPath);
    } catch {
      throw new BadRequestException('复制文件到目标项目失败');
    }

    try { await fs.unlink(oldFullPath); } catch { /* ignore */ }

    const updated = await this.prisma.image.update({
      where: { id: imageId },
      data: { styleProjectId: targetProjectId, filePath: newRelativePath },
    });

    await this.touchProject(targetProjectId, imageId, image.role ?? undefined);
    return updated;
  }

  /**
   * 删图时也要清磁盘文件（B4 修复扩展）。
   */
  async deleteImage(imageId: string, userId: number) {
    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId } });
    if (!image) throw new NotFoundException('图片不存在');

    await this.prisma.generationTask.deleteMany({
      where: { referenceImageId: imageId },
    });
    await this.prisma.generationTask.updateMany({
      where: { OR: [{ secondaryImageId: imageId }, { resultImageId: imageId }] },
      data: { secondaryImageId: null, resultImageId: null },
    });

    if (image.styleProjectId) {
      await this.prisma.styleProject.updateMany({
        where: { OR: [{ coverImageId: imageId }, { rootImageId: imageId }] },
        data: { coverImageId: null, rootImageId: null },
      });
    }

    const fullPath = join(this.uploadBase, image.filePath);
    try { await unlink(fullPath); } catch { /* ignore */ }

    await this.prisma.image.delete({ where: { id: imageId } });
    return { success: true };
  }

  /**
   * AI 智能分析，扣积分。积分从 FeaturePricingService 动态读取。
   */
  async analyze(imageId: string, userId: number) {
    const cost = this.featurePricing.getPointsCost('ai_analyze');

    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId } });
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

    const analysisResult = await this.aiClient.analyzeImage(dataUrl);
    const analysisJson = JSON.stringify(analysisResult);

    // 扣积分（事务：先减积分，再写分析结果）
    await this.prisma.$transaction(async (tx) => {
      const charged = await tx.user.updateMany({
        where: { id: userId, pointsBalance: { gte: cost } },
        data: { pointsBalance: { decrement: cost } },
      });
      if (charged.count !== 1) {
        throw new BadRequestException(`积分不足（需要 ${cost}）`);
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
    });

    return { ...analysisResult, pointsCost: cost, cached: false };
  }

  async analyzeFactoryParams(imageId: string, userId: number, context?: any) {
    const image = await this.prisma.image.findFirst({ where: { id: imageId, userId } });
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

    return this.aiClient.analyzeFactoryParams(dataUrl, context);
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
