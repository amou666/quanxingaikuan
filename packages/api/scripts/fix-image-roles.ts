/**
 * 一次性脚本：修复图片 role 字段
 *
 * 规则：
 *   1. role=NULL + type='uploaded' + 有项目 → 'reference'（项目参考图）
 *   2. role=NULL + type='uploaded' + 无项目 → 'original'（独立上传）
 *   3. role='original' + 有项目 → 'reference'（项目参考图，之前 backfill 设错了）
 *   4. role=NULL + type='generated' → 'generated_canvas'
 *
 * 运行方式：npx ts-node -P packages/api/tsconfig.json packages/api/scripts/fix-image-roles.ts
 */
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('开始修复图片 role 字段...');

  // 1. role=NULL + 上传图 + 有项目 → reference
  const r1 = await prisma.image.updateMany({
    where: { role: null, type: 'uploaded', styleProjectId: { not: null } },
    data: { role: 'reference' },
  });
  console.log(`[1] ${r1.count} 张：NULL → 'reference'（项目参考图）`);

  // 2. role=NULL + 上传图 + 无项目 → original
  const r2 = await prisma.image.updateMany({
    where: { role: null, type: 'uploaded', styleProjectId: null },
    data: { role: 'original' },
  });
  console.log(`[2] ${r2.count} 张：NULL → 'original'（独立上传）`);

  // 3. role='original' + 有项目 → reference（历史 backfill 错误修正）
  const r3 = await prisma.image.updateMany({
    where: { role: 'original', type: 'uploaded', styleProjectId: { not: null } },
    data: { role: 'reference' },
  });
  console.log(`[3] ${r3.count} 张：'original' → 'reference'（项目参考图，修正历史错误）`);

  // 4. role=NULL + 生成图 → generated_canvas
  const r4 = await prisma.image.updateMany({
    where: { role: null, type: 'generated' },
    data: { role: 'generated_canvas' },
  });
  console.log(`[4] ${r4.count} 张：NULL → 'generated_canvas'（生成图）`);

  const total = r1.count + r2.count + r3.count + r4.count;
  console.log(`\n修复完成，共处理 ${total} 张图片。`);
}

main()
  .catch((e) => {
    console.error('修复失败：', e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
