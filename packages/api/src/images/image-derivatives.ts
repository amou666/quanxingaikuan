import { mkdir, unlink } from 'fs/promises';
import { dirname, extname, join } from 'path';
import sharp from 'sharp';
import { UPLOAD_ROOT } from '../common/upload-path';

export type ImageDerivativeResult = {
  thumbPath: string | null;
  previewPath: string | null;
  width: number | null;
  height: number | null;
};

const normalizedExt = (filePath: string) => {
  const ext = extname(filePath).toLowerCase();
  return ext === '.jpg' || ext === '.jpeg' || ext === '.webp' ? ext : '.png';
};

const variantPath = (relativePath: string, suffix: string) => {
  const ext = normalizedExt(relativePath);
  const withoutExt = relativePath.replace(/\.[^.]+$/, '');
  return `${withoutExt}${suffix}${ext}`;
};

export async function createImageDerivatives(buffer: Buffer, relativePath: string): Promise<ImageDerivativeResult> {
  try {
    const image = sharp(buffer, { failOn: 'none' }).rotate();
    const metadata = await image.metadata();
    const ext = normalizedExt(relativePath);
    const thumbPath = variantPath(relativePath, '.thumb');
    const previewPath = variantPath(relativePath, '.preview');
    const thumbFullPath = join(UPLOAD_ROOT, thumbPath);
    const previewFullPath = join(UPLOAD_ROOT, previewPath);
    await Promise.all([
      mkdir(dirname(thumbFullPath), { recursive: true }),
      mkdir(dirname(previewFullPath), { recursive: true }),
    ]);

    const thumb = sharp(buffer, { failOn: 'none' }).rotate().resize({
      width: 360,
      height: 480,
      fit: 'inside',
      withoutEnlargement: true,
    });
    const preview = sharp(buffer, { failOn: 'none' }).rotate().resize({
      width: 1200,
      height: 1600,
      fit: 'inside',
      withoutEnlargement: true,
    });

    if (ext === '.webp') {
      await Promise.all([thumb.webp({ quality: 78 }).toFile(thumbFullPath), preview.webp({ quality: 84 }).toFile(previewFullPath)]);
    } else if (ext === '.jpg' || ext === '.jpeg') {
      await Promise.all([thumb.jpeg({ quality: 78 }).toFile(thumbFullPath), preview.jpeg({ quality: 84 }).toFile(previewFullPath)]);
    } else {
      await Promise.all([thumb.png({ compressionLevel: 8 }).toFile(thumbFullPath), preview.png({ compressionLevel: 7 }).toFile(previewFullPath)]);
    }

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
