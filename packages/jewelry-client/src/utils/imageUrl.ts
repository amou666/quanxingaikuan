import type { ImageAsset } from '@fashionai/shared';

export type ImageUrlVariant = 'thumb' | 'preview' | 'original';

export function imageAssetUrl(
  image?: Pick<ImageAsset, 'filePath' | 'thumbPath' | 'previewPath'> | null,
  variant: ImageUrlVariant = 'original',
) {
  if (!image) return '';
  const path =
    variant === 'thumb'
      ? image.thumbPath || image.previewPath || image.filePath
      : variant === 'preview'
        ? image.previewPath || image.filePath
        : image.filePath;
  return uploadUrl(path);
}

export function uploadUrl(filePath?: string | null) {
  if (!filePath) return '';
  if (/^(https?:|data:|blob:)/i.test(filePath)) return filePath;
  if (filePath.startsWith('/uploads/')) return filePath;
  return `/uploads/${filePath.replace(/^\/+/, '')}`;
}
