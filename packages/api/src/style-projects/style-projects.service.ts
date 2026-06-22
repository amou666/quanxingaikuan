import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationHelper } from '../common/pagination.helper';
import { isReferenceSelectableRole } from '@fashionai/shared/src/constants';
import { removeImageFiles } from '../images/image-derivatives';

interface ProjectBusinessInput {
  styleNo?: string | null;
  season?: string | null;
  workflowStatus?: string | null;
  tags?: string[] | null;
  activeReferenceImageId?: string | null;
  workbenchState?: Record<string, any> | null;
}

const normalizeBusinessDomain = (value?: string | null) =>
  value === 'jewelry' ? 'jewelry' : 'fashion';

@Injectable()
export class StyleProjectsService {
  constructor(
    private prisma: PrismaService,
    private pagination: PaginationHelper,
  ) {}

  private parseTags(value?: string | null): string[] {
    if (!value) return [];
    try {
      const parsed = JSON.parse(value);
      return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : [];
    } catch {
      return [];
    }
  }

  private parseWorkbenchState(value?: string | null): any {
    if (!value) return null;
    try { return JSON.parse(value); } catch { return null; }
  }

  private parseGenerationOptions(value?: string | null): Record<string, any> | null {
    if (!value) return null;
    try {
      const parsed = JSON.parse(value);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch {
      return null;
    }
  }

  private parseSince(value?: string) {
    if (!value) return null;
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  private async getUserBusinessDomain(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { businessDomain: true },
    });
    return normalizeBusinessDomain(user?.businessDomain);
  }

  private imageRoleWhere(role?: string): Record<string, any> {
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

  private normalizeImageRole(image: { role?: string | null; type?: string | null }) {
    if (image.role) return image.role === 'original' ? 'reference' : image.role;
    return image.type === 'uploaded' ? 'reference' : 'generated_canvas';
  }

  /**
   * A3 修复：使用 Prisma 标准 API，不再依赖 $queryRaw。
   * 现 schema 中所有字段（styleNo/season/workflowStatus/tags/activeReferenceImageId/workbenchState）
   * 都已是显式列，Prisma client 可直接 select。
   */
  private formatProject<T extends {
    styleNo?: string | null;
    season?: string | null;
    workflowStatus?: string | null;
    tags?: string | null;
    activeReferenceImageId?: string | null;
    workbenchState?: string | null;
  }>(project: any) {
    return {
      ...project,
      tags: this.parseTags(project.tags),
      workbenchState: this.parseWorkbenchState(project.workbenchState),
      tasks: Array.isArray(project.tasks)
        ? project.tasks.map((task: any) => ({
          ...task,
          generationOptions: this.parseGenerationOptions(task.generationOptions),
        }))
        : project.tasks,
    };
  }

  private formatProjects(projects: any[]) {
    return projects.map((p) => this.formatProject(p));
  }

  async create(userId: number, name: string) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw new BadRequestException('项目名称不能为空');
    }
    const project = await this.prisma.styleProject.create({
      data: { userId, businessDomain, name: trimmedName, folderPath: '' },
    });
    const folderPath = `styles/${project.id}/`;
    return this.prisma.styleProject.update({
      where: { id: project.id },
      data: { folderPath },
    });
  }

  async list(userId: number, options: { q?: string; since?: string; page?: number; pageSize?: number } = {}) {
    const p = this.pagination.normalize(options);
    const businessDomain = await this.getUserBusinessDomain(userId);
    const where: any = { userId, businessDomain };
    if (options.q) {
      where.name = { contains: options.q };
    }
    const since = this.parseSince(options.since);
    if (since) where.updatedAt = { gte: since };

    const cardImageSelect = {
      id: true,
      userId: true,
      type: true,
      originalName: true,
      filePath: true,
      thumbPath: true,
      previewPath: true,
      role: true,
      styleProjectId: true,
      createdAt: true,
    } as const;

    const [items, total] = await Promise.all([
      this.prisma.styleProject.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: p.skip,
        take: p.take,
        select: {
          id: true,
          userId: true,
          name: true,
          folderPath: true,
          coverImageId: true,
          rootImageId: true,
          category: true,
          material: true,
          styleNo: true,
          season: true,
          workflowStatus: true,
          tags: true,
          activeReferenceImageId: true,
          workbenchState: true,
          createdAt: true,
          updatedAt: true,
          rootImage: { select: cardImageSelect },
          coverImage: { select: cardImageSelect },
          images: { select: cardImageSelect, orderBy: { createdAt: 'asc' }, take: 4 },
          _count: { select: { images: true, tasks: true } },
        },
      }),
      this.prisma.styleProject.count({ where }),
    ]);

    return { items: this.formatProjects(items), total, page: p.page, pageSize: p.pageSize };
  }

  async get(id: string, userId: number) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const project = await this.prisma.styleProject.findFirst({
      where: { id, userId, businessDomain },
      include: {
        rootImage: true,
        coverImage: true,
        images: {
          orderBy: { createdAt: 'desc' },
          take: 8,
        },
        _count: { select: { tasks: true, images: true } },
      },
    });
    if (!project) throw new NotFoundException('项目不存在');
    return this.formatProject(project);
  }

  async listImages(id: string, userId: number, options: { role?: string; page?: number; pageSize?: number } = {}) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const project = await this.prisma.styleProject.findFirst({
      where: { id, userId, businessDomain },
      select: { id: true },
    });
    if (!project) throw new NotFoundException('项目不存在');

    const p = this.pagination.normalize(options);
    const where: any = { userId, businessDomain, styleProjectId: id, ...this.imageRoleWhere(options.role) };

    const [items, total, countRows] = await Promise.all([
      this.prisma.image.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: p.skip,
        take: p.take,
      }),
      this.prisma.image.count({ where }),
      this.prisma.image.findMany({
        where: { userId, businessDomain, styleProjectId: id },
        select: { role: true, type: true },
      }),
    ]);

    const roleCounts = countRows.reduce<Record<string, number>>((acc, image) => {
      const roleKey = this.normalizeImageRole(image);
      acc[roleKey] = (acc[roleKey] || 0) + 1;
      return acc;
    }, {});

    return { ...this.pagination.result(items, total, p), roleCounts };
  }

  /**
   * A3 修复：使用 Prisma.update，不再 $executeRaw。
   */
  async update(id: string, userId: number, data: {
    name?: string;
    styleNo?: string;
    season?: string;
    workflowStatus?: string;
    tags?: string[];
    activeReferenceImageId?: string | null;
    workbenchState?: Record<string, any> | null;
  }) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const project = await this.prisma.styleProject.findFirst({ where: { id, userId, businessDomain } });
    if (!project) throw new NotFoundException('项目不存在');

    const updateData: any = {};
    if (data.name !== undefined) {
      const trimmed = data.name.trim();
      if (trimmed) updateData.name = trimmed;
    }
    if (data.styleNo !== undefined) updateData.styleNo = data.styleNo.trim() || null;
    if (data.season !== undefined) updateData.season = data.season || null;
    if (data.workflowStatus !== undefined) updateData.workflowStatus = data.workflowStatus || null;
    if (data.tags !== undefined) {
      const normalizedTags = Array.from(
        new Set(
          data.tags
            .filter((tag) => typeof tag === 'string' && tag.trim())
            .map((tag) => tag.trim().slice(0, 20)),
        ),
      ).slice(0, 20);
      updateData.tags = JSON.stringify(normalizedTags);
    }
    if (data.activeReferenceImageId !== undefined) {
      if (data.activeReferenceImageId) {
        const image = await this.prisma.image.findFirst({
          where: { id: data.activeReferenceImageId, userId, businessDomain, styleProjectId: id },
          select: { id: true, role: true },
        });
        if (!image) {
          throw new BadRequestException('参考图不存在或不属于当前项目');
        }
        if (!isReferenceSelectableRole(image.role)) {
          throw new BadRequestException('当前图片不能作为主参考图');
        }
      }
      updateData.activeReferenceImageId = data.activeReferenceImageId || null;
    }
    if (data.workbenchState !== undefined) {
      updateData.workbenchState = data.workbenchState ? JSON.stringify(data.workbenchState) : null;
    }

    const updated = await this.prisma.styleProject.update({
      where: { id },
      data: updateData,
    });
    return this.formatProject(updated);
  }

  /**
   * A3 修复：setActiveReferenceImage 改用 prisma.update。
   */
  async setActiveReferenceImage(id: string, userId: number, imageId: string | null) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const project = await this.prisma.styleProject.findFirst({ where: { id, userId, businessDomain } });
    if (!project) throw new NotFoundException('项目不存在');

    if (imageId) {
      const image = await this.prisma.image.findFirst({
        where: { id: imageId, userId, businessDomain, styleProjectId: id },
        select: { id: true, role: true },
      });
      if (!image) {
        throw new BadRequestException('参考图不存在或不属于当前用户');
      }
      if (!isReferenceSelectableRole(image.role)) {
        throw new BadRequestException('当前图片不能作为主参考图');
      }
    }

    const updated = await this.prisma.styleProject.update({
      where: { id },
      data: { activeReferenceImageId: imageId || null },
    });
    return this.formatProject(updated);
  }

  /**
   * A3 修复：setWorkbenchState 改用 prisma.update。
   */
  async setWorkbenchState(id: string, userId: number, state: Record<string, any> | null) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const project = await this.prisma.styleProject.findFirst({ where: { id, userId, businessDomain } });
    if (!project) throw new NotFoundException('项目不存在');

    const updated = await this.prisma.styleProject.update({
      where: { id },
      data: { workbenchState: state ? JSON.stringify(state) : null },
    });
    return this.formatProject(updated);
  }

  /**
   * B4 修复：删除项目时同时清理磁盘文件。
   * 原代码只清数据库，导致磁盘上残留孤儿文件。
   */
  async delete(id: string, userId: number) {
    const businessDomain = await this.getUserBusinessDomain(userId);
    const project = await this.prisma.styleProject.findFirst({
      where: { id, userId, businessDomain },
      include: { images: true },
    });
    if (!project) throw new NotFoundException('项目不存在');

    const imageIds = project.images.map((image) => image.id);
    const filePaths = project.images.flatMap((image) => [image.filePath, image.thumbPath, image.previewPath]);

    const activeTaskCount = await this.prisma.generationTask.count({
      where: {
        userId,
        businessDomain,
        status: { in: ['queued', 'processing'] },
        OR: [
          { styleProjectId: id },
          ...(imageIds.length > 0
            ? [
                { referenceImageId: { in: imageIds } },
                { secondaryImageId: { in: imageIds } },
                { resultImageId: { in: imageIds } },
              ]
            : []),
        ],
      },
    });
    if (activeTaskCount > 0) {
      throw new BadRequestException('项目内还有生成任务正在运行，请等待任务完成后再删除项目');
    }
    if (imageIds.length > 0) {
      const historicalImageTaskCount = await this.prisma.generationTask.count({
        where: {
          userId,
          businessDomain,
          OR: [
            { referenceImageId: { in: imageIds } },
            { secondaryImageId: { in: imageIds } },
            { resultImageId: { in: imageIds } },
          ],
        },
      });
      if (historicalImageTaskCount > 0) {
        throw new BadRequestException('项目图片已被生成记录引用，删除项目会破坏历史记录，请先保留项目');
      }
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.generationTask.updateMany({
        where: { userId, businessDomain, styleProjectId: id },
        data: { styleProjectId: null },
      });

      await tx.image.deleteMany({ where: { userId, businessDomain, styleProjectId: id } });
      await tx.styleProject.delete({ where: { id } });
    });

    // 数据库删除成功后再清磁盘，避免 DB 失败但文件已丢失。
    await removeImageFiles(filePaths);

    return { message: '项目已删除' };
  }
}
