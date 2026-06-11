import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PaginationHelper } from '../common/pagination.helper';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { UPLOAD_ROOT } from '../common/upload-path';

interface ProjectBusinessInput {
  styleNo?: string | null;
  season?: string | null;
  workflowStatus?: string | null;
  tags?: string[] | null;
  activeReferenceImageId?: string | null;
  workbenchState?: Record<string, any> | null;
}

@Injectable()
export class StyleProjectsService {
  private readonly logger = new Logger(StyleProjectsService.name);
  private uploadBase = UPLOAD_ROOT;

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
    const trimmedName = name.trim();
    if (!trimmedName) {
      throw new BadRequestException('项目名称不能为空');
    }
    const project = await this.prisma.styleProject.create({
      data: { userId, name: trimmedName, folderPath: '' },
    });
    const folderPath = `styles/${project.id}/`;
    return this.prisma.styleProject.update({
      where: { id: project.id },
      data: { folderPath },
    });
  }

  async list(userId: number, options: { q?: string; since?: string; page?: number; pageSize?: number } = {}) {
    const p = this.pagination.normalize(options);
    const where: any = { userId };
    if (options.q) {
      where.name = { contains: options.q };
    }
    if (options.since) {
      where.updatedAt = { gte: new Date(options.since) };
    }

    const [items, total] = await Promise.all([
      this.prisma.styleProject.findMany({
        where,
        orderBy: { updatedAt: 'desc' },
        skip: p.skip,
        take: p.take,
        include: {
          rootImage: true,
          coverImage: true,
          images: { orderBy: { createdAt: 'asc' }, take: 12 },
          _count: { select: { images: true, tasks: true } },
        },
      }),
      this.prisma.styleProject.count({ where }),
    ]);

    return { items: this.formatProjects(items), total, page: p.page, pageSize: p.pageSize };
  }

  async get(id: string, userId: number) {
    const project = await this.prisma.styleProject.findFirst({
      where: { id, userId },
      include: {
        rootImage: true,
        coverImage: true,
        images: { orderBy: { createdAt: 'desc' } },
        tasks: {
          orderBy: { createdAt: 'desc' },
          take: 50,
          include: { referenceImage: true, secondaryImage: true, resultImage: true },
        },
        _count: { select: { tasks: true } },
      },
    });
    if (!project) throw new NotFoundException('项目不存在');
    return this.formatProject(project);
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
    const project = await this.prisma.styleProject.findFirst({ where: { id, userId } });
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
          where: { id: data.activeReferenceImageId, userId, styleProjectId: id },
          select: { id: true },
        });
        if (!image) {
          throw new BadRequestException('参考图不存在或不属于当前项目');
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
    const project = await this.prisma.styleProject.findFirst({ where: { id, userId } });
    if (!project) throw new NotFoundException('项目不存在');

    if (imageId) {
      const image = await this.prisma.image.findFirst({
        where: { id: imageId, userId, styleProjectId: id },
        select: { id: true },
      });
      if (!image) {
        throw new BadRequestException('参考图不存在或不属于当前用户');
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
    const project = await this.prisma.styleProject.findFirst({ where: { id, userId } });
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
    const project = await this.prisma.styleProject.findFirst({
      where: { id, userId },
      include: { images: true },
    });
    if (!project) throw new NotFoundException('项目不存在');

    const imageIds = project.images.map((image) => image.id);
    const filePaths = project.images.map((image) => image.filePath);

    await this.prisma.$transaction(async (tx) => {
      if (imageIds.length > 0) {
        await tx.generationTask.updateMany({
          where: { userId, secondaryImageId: { in: imageIds } },
          data: { secondaryImageId: null },
        });
        await tx.generationTask.updateMany({
          where: { userId, resultImageId: { in: imageIds } },
          data: { resultImageId: null },
        });
        await tx.generationTask.deleteMany({
          where: { userId, referenceImageId: { in: imageIds } },
        });
      }

      await tx.generationTask.updateMany({
        where: { userId, styleProjectId: id },
        data: { styleProjectId: null },
      });

      await tx.image.deleteMany({ where: { userId, styleProjectId: id } });
      await tx.styleProject.delete({ where: { id } });
    });

    // 数据库删除成功后再清磁盘，避免 DB 失败但文件已丢失。
    for (const filePath of filePaths) {
      const fullPath = join(this.uploadBase, filePath);
      try { await unlink(fullPath); } catch { /* ignore */ }
    }

    return { message: '项目已删除' };
  }
}
