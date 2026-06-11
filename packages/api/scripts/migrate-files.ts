/**
 * 文件迁移脚本：将已有款式图片迁移到 styles/{projectId}/ 文件夹结构
 *
 * 运行方式：
 *   npx ts-node scripts/migrate-files.ts
 *
 * 功能：
 * 1. 为所有已有 StyleProject 设置 folderPath（如果缺失）
 * 2. 将现有图片文件复制到样式文件夹结构下
 * 3. 更新数据库中图片的 filePath
 */

import { PrismaClient } from '@prisma/client';
import * as fs from 'fs/promises';
import * as path from 'path';

const prisma = new PrismaClient();
// uploads 目录位于项目根目录下（packages/api 的上级上级）
const UPLOAD_BASE = path.join(__dirname, '..', '..', '..', 'uploads');

interface MigrationStats {
  projectsUpdated: number;
  imagesMoved: number;
  imagesSkipped: number;
  errors: string[];
}

async function migrate() {
  const stats: MigrationStats = {
    projectsUpdated: 0,
    imagesMoved: 0,
    imagesSkipped: 0,
    errors: [],
  };

  console.log('🚀 开始迁移现有数据...\n');

  // ========== Step 1: 为所有已有款式设置 folderPath ==========
  const projects = await prisma.styleProject.findMany();

  for (const project of projects) {
    if (!project.folderPath) {
      const folderPath = `styles/${project.id}/`;
      await prisma.styleProject.update({
        where: { id: project.id },
        data: { folderPath },
      });
      stats.projectsUpdated++;
    }
  }

  console.log(`✅ 已更新 ${stats.projectsUpdated} 个款式的 folderPath`);

  // ========== Step 2: 迁移已有图片到新文件夹结构 ==========
  const images = await prisma.image.findMany({
    where: {
      // 仅处理那些路径还是旧格式（非 styles/* 开头）的图片
      NOT: { filePath: { startsWith: 'styles/' } },
    },
    orderBy: { createdAt: 'asc' },
  });

  console.log(`📦 需要迁移的图片数: ${images.length}`);

  for (const image of images) {
    try {
      const oldPath = path.join(UPLOAD_BASE, image.filePath);

      // 检查源文件是否存在
      try {
        await fs.access(oldPath);
      } catch {
        stats.errors.push(`源文件不存在: ${oldPath}`);
        stats.imagesSkipped++;
        continue;
      }

      if (!image.styleProjectId) {
        // 无款式归属的图片，跳过
        stats.imagesSkipped++;
        continue;
      }

      // 计算新的存储路径
      const type = image.type === 'generated' ? 'generated' : 'originals';
      const ext = path.extname(image.filePath);
      const filename = `${image.id}${ext}`;
      const newRelativePath = `styles/${image.styleProjectId}/${type}/${filename}`;
      const newFullPath = path.join(UPLOAD_BASE, newRelativePath);

      // 如果新路径文件已存在，跳过
      try {
        await fs.access(newFullPath);
        stats.imagesSkipped++;
        await prisma.image.update({
          where: { id: image.id },
          data: { filePath: newRelativePath },
        });
        continue;
      } catch {
        // 文件不存在，正常继续
      }

      // 创建目标目录
      const targetDir = path.dirname(newFullPath);
      await fs.mkdir(targetDir, { recursive: true });

      // 复制文件（保留原文件作为备份）
      await fs.copyFile(oldPath, newFullPath);

      // 更新数据库中的 filePath
      await prisma.image.update({
        where: { id: image.id },
        data: { filePath: newRelativePath },
      });

      stats.imagesMoved++;
    } catch (err: any) {
      stats.errors.push(`迁移图片 ${image.id} 失败: ${err.message}`);
    }
  }

  console.log(`✅ 已迁移 ${stats.imagesMoved} 个图片`);
  console.log(`⏭ 跳过 ${stats.imagesSkipped} 个图片`);

  if (stats.errors.length > 0) {
    console.log(`\n⚠ 错误 (${stats.errors.length}):`);
    stats.errors.slice(0, 10).forEach((e) => console.log(`  - ${e}`));
    if (stats.errors.length > 10) {
      console.log(`  ... 还有 ${stats.errors.length - 10} 个错误`);
    }
  }

  console.log('\n🎉 迁移完成！');
  return stats;
}

migrate()
  .then(() => prisma.$disconnect())
  .catch((err) => {
    console.error('❌ 迁移失败:', err);
    prisma.$disconnect();
    process.exit(1);
  });
