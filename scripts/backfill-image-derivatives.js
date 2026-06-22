#!/usr/bin/env node
const { mkdir } = require('node:fs/promises');
const { existsSync } = require('node:fs');
const { dirname, join, resolve } = require('node:path');

const root = resolve(__dirname, '..');
process.env.DATABASE_URL = `file:${join(root, 'packages/api/prisma/dev.db')}`;

const sharp = require('sharp');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const uploadRoot = process.env.UPLOAD_DIR
  ? resolve(root, process.env.UPLOAD_DIR)
  : join(root, 'uploads');

function variantPath(relativePath, suffix) {
  const withoutExt = relativePath.replace(/\.[^.]+$/, '');
  return `${withoutExt}${suffix}.webp`;
}

async function writeDerivatives(relativePath) {
  const fullPath = join(uploadRoot, relativePath);
  if (!existsSync(fullPath)) {
    return { skipped: true, reason: 'missing-file' };
  }

  const image = sharp(fullPath, { failOn: 'none' }).rotate();
  const metadata = await image.metadata();
  const thumbPath = variantPath(relativePath, '.thumb');
  const previewPath = variantPath(relativePath, '.preview');
  const thumbFullPath = join(uploadRoot, thumbPath);
  const previewFullPath = join(uploadRoot, previewPath);

  await Promise.all([
    mkdir(dirname(thumbFullPath), { recursive: true }),
    mkdir(dirname(previewFullPath), { recursive: true }),
  ]);

  const thumb = sharp(fullPath, { failOn: 'none' }).rotate().resize({
    width: 512,
    height: 682,
    fit: 'inside',
    withoutEnlargement: true,
  });
  const preview = sharp(fullPath, { failOn: 'none' }).rotate().resize({
    width: 2400,
    height: 3200,
    fit: 'inside',
    withoutEnlargement: true,
  });

  await Promise.all([
    thumb.webp({ quality: 78, effort: 4 }).toFile(thumbFullPath),
    preview.webp({ quality: 92, effort: 4 }).toFile(previewFullPath),
  ]);

  return {
    thumbPath,
    previewPath,
    width: metadata.width ?? null,
    height: metadata.height ?? null,
  };
}

async function main() {
  const regenerateAll = process.argv.includes('--all');
  const images = await prisma.image.findMany({
    where: regenerateAll
      ? undefined
      : {
          OR: [
            { thumbPath: null },
            { thumbPath: '' },
            { previewPath: null },
            { previewPath: '' },
          ],
        },
    select: { id: true, filePath: true },
    orderBy: { createdAt: 'asc' },
  });

  let updated = 0;
  let skipped = 0;
  let failed = 0;

  console.log(`Found ${images.length} images ${regenerateAll ? 'to regenerate' : 'missing derivatives'}.`);
  for (const image of images) {
    try {
      const result = await writeDerivatives(image.filePath);
      if (result.skipped) {
        skipped += 1;
        console.log(`skip ${image.id}: ${result.reason}`);
        continue;
      }
      await prisma.image.update({
        where: { id: image.id },
        data: {
          thumbPath: result.thumbPath,
          previewPath: result.previewPath,
          width: result.width,
          height: result.height,
        },
      });
      updated += 1;
      if (updated % 20 === 0 || updated === images.length) {
        console.log(`updated ${updated}/${images.length}`);
      }
    } catch (error) {
      failed += 1;
      console.warn(`failed ${image.id}: ${error.message}`);
    }
  }

  console.log(`Done. updated=${updated} skipped=${skipped} failed=${failed}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
