import { mkdir, unlink } from 'fs/promises';
import { dirname, join } from 'path';
import sharp from 'sharp';
import { UPLOAD_ROOT } from '../common/upload-path';

export type ImageDerivativeResult = {
  thumbPath: string | null;
  previewPath: string | null;
  width: number | null;
  height: number | null;
};

const variantPath = (relativePath: string, suffix: string) => {
  const withoutExt = relativePath.replace(/\.[^.]+$/, '');
  return `${withoutExt}${suffix}.webp`;
};

export async function createImageDerivatives(buffer: Buffer, relativePath: string): Promise<ImageDerivativeResult> {
  try {
    const image = sharp(buffer, { failOn: 'none' }).rotate();
    const metadata = await image.metadata();
    const thumbPath = variantPath(relativePath, '.thumb');
    const previewPath = variantPath(relativePath, '.preview');
    const thumbFullPath = join(UPLOAD_ROOT, thumbPath);
    const previewFullPath = join(UPLOAD_ROOT, previewPath);
    await Promise.all([
      mkdir(dirname(thumbFullPath), { recursive: true }),
      mkdir(dirname(previewFullPath), { recursive: true }),
    ]);

    const thumb = sharp(buffer, { failOn: 'none' }).rotate().resize({
      width: 512,
      height: 682,
      fit: 'inside',
      withoutEnlargement: true,
    });
    const preview = sharp(buffer, { failOn: 'none' }).rotate().resize({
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
  } catch {
    return {
      thumbPath: null,
      previewPath: null,
      width: null,
      height: null,
    };
  }
}

export async function removeImageFiles(paths: Array<string | null | undefined>) {
  await Promise.all(paths.filter(Boolean).map(async (filePath) => {
    try {
      await unlink(join(UPLOAD_ROOT, filePath!));
    } catch {
      // Best effort cleanup.
    }
  }));
}
