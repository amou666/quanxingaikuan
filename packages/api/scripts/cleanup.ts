/**
 * 清理脚本：删除所有生成图片、上传图片、任务、项目及磁盘文件
 * 保留 User 和 ModelConfig 数据
 *
 * 运行方式：npx ts-node scripts/cleanup.ts
 *
 * 删除顺序（解决外键约束）：
 * 1. PointsTransaction（引用 GenerationTask）
 * 2. GenerationTask（引用 Image 作为 referenceImageId，ON DELETE RESTRICT）
 * 3. Image（全部删除）
 * 4. StyleProject（全部删除）
 * 5. 磁盘文件（uploads/ 目录和 apps/api/uploads/）
 */

import { PrismaClient } from '@prisma/client';
import * as fs from 'fs';
import * as path from 'path';

const prisma = new PrismaClient();

async function deleteDiskFiles(dir: string) {
  if (!fs.existsSync(dir)) return;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await deleteDiskFiles(fullPath);
      // 删除空目录
      try {
        fs.rmdirSync(fullPath);
      } catch {}
    } else {
      try {
        fs.unlinkSync(fullPath);
        console.log(`  已删除文件: ${fullPath}`);
      } catch (e: any) {
        console.error(`  删除文件失败: ${fullPath} - ${e.message}`);
      }
    }
  }
}

async function main() {
  console.log('=== 开始清理 ===\n');

  // 1. 统计当前数据
  const taskCount = await prisma.generationTask.count();
  const imageCount = await prisma.image.count();
  const generatedCount = await prisma.image.count({ where: { type: 'generated' } });
  const uploadedCount = await prisma.image.count({ where: { type: 'uploaded' } });
  const projectCount = await prisma.styleProject.count();
  const txCount = await prisma.pointsTransaction.count();

  console.log('当前数据统计:');
  console.log(`  生成任务: ${taskCount}`);
  console.log(`  图片总数: ${imageCount} (生成图: ${generatedCount}, 上传图: ${uploadedCount})`);
  console.log(`  款式项目: ${projectCount}`);
  console.log(`  积分交易: ${txCount}`);
  console.log('');

  // 2. 删除积分交易记录
  console.log('1. 删除积分交易记录...');
  const deletedTx = await prisma.pointsTransaction.deleteMany();
  console.log(`   已删除 ${deletedTx.count} 条记录`);

  // 3. 删除生成任务
  console.log('2. 删除生成任务...');
  const deletedTasks = await prisma.generationTask.deleteMany();
  console.log(`   已删除 ${deletedTasks.count} 条记录`);

  // 4. 删除所有图片
  console.log('3. 删除所有图片记录...');
  const deletedImages = await prisma.image.deleteMany();
  console.log(`   已删除 ${deletedImages.count} 条记录`);

  // 5. 删除所有项目
  console.log('4. 删除所有款式项目...');
  const deletedProjects = await prisma.styleProject.deleteMany();
  console.log(`   已删除 ${deletedProjects.count} 条记录`);

  // 6. 清理磁盘文件
  console.log('\n5. 清理磁盘文件...');

  const projectRoot = path.resolve(__dirname, '..', '..', '..');
  const uploadsDir = path.join(projectRoot, 'uploads');
  const oldUploadsDir = path.join(projectRoot, 'apps', 'api', 'uploads');

  console.log(`  清理 ${uploadsDir} ...`);
  await deleteDiskFiles(uploadsDir);

  if (fs.existsSync(oldUploadsDir)) {
    console.log(`  清理旧版 ${oldUploadsDir} ...`);
    await deleteDiskFiles(oldUploadsDir);
    try { fs.rmdirSync(oldUploadsDir); } catch {}
  }

  // 7. 重新创建 uploads 基础目录
  const dirs = ['styles', 'originals', 'generated'];
  for (const d of dirs) {
    const dirPath = path.join(uploadsDir, d);
    if (!fs.existsSync(dirPath)) {
      fs.mkdirSync(dirPath, { recursive: true });
    }
  }

  console.log('\n=== 清理完成 ===');
  console.log('系统已恢复干净状态，可以重新开始使用。');
  console.log('用户数据（User）和模型配置（ModelConfig）已保留。');
}

main()
  .catch((e) => {
    console.error('清理失败:', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
