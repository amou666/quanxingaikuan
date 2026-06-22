import { ImageIcon } from 'lucide-react';
import type { ImageAsset } from '@fashionai/shared';
import { IMAGE_ROLE_LABELS } from '@fashionai/shared/src/constants';
import { imageAssetUrl } from '../../utils/imageUrl';

interface ImageGridProps {
  images: ImageAsset[];
  onImageClick: (image: ImageAsset) => void;
  /** 显示分组（按角色），用于"全部图片"视图避免用户误解 */
  showGrouping?: boolean;
  emptyText?: string;
}

/**
 * 图片网格。
 * - 默认按 role 分组展示（避免"全部图片按角色分组时，显示的是当前页分组"误解）
 * - 可由父组件决定是否显示分组标题
 */
export default function ImageGrid({
  images,
  onImageClick,
  showGrouping = true,
  emptyText = '还没有图片',
}: ImageGridProps) {
  if (images.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 bg-white/60 p-12 text-center">
        <ImageIcon size={36} className="mx-auto mb-3 text-slate-300" />
        <p className="text-slate-500">{emptyText}</p>
      </div>
    );
  }

  if (!showGrouping) {
    return <ImageCells images={images} onClick={onImageClick} />;
  }

  // 按角色分组
  const groups: Record<string, ImageAsset[]> = {};
  for (const image of images) {
    const key = image.role || (image.type === 'generated' ? 'generated_canvas' : 'reference');
    groups[key] = groups[key] || [];
    groups[key].push(image);
  }

  // 按显示顺序排序：reference / selected_style / generated_canvas / 其他
  const order = ['reference', 'selected_style', 'generated_canvas', 'pattern_attached_reference', 'factory_sheet', 'secondary_reference'];
  const sortedKeys = Object.keys(groups).sort((a, b) => {
    const ai = order.indexOf(a);
    const bi = order.indexOf(b);
    if (ai === -1 && bi === -1) return a.localeCompare(b);
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });

  return (
    <div className="space-y-6">
      {sortedKeys.map((key) => (
        <section key={key}>
          <div className="mb-3 flex items-center gap-2">
            <h3 className="text-sm font-semibold text-slate-700">
              {IMAGE_ROLE_LABELS[key] || key}
            </h3>
            <span className="text-xs text-slate-400">（{groups[key].length} 张，本页）</span>
          </div>
          <ImageCells images={groups[key]} onClick={onImageClick} />
        </section>
      ))}
    </div>
  );
}

function ImageCells({
  images,
  onClick,
}: {
  images: ImageAsset[];
  onClick: (image: ImageAsset) => void;
}) {
  return (
    <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6">
      {images.map((image) => (
        <button
          key={image.id}
          type="button"
          onClick={() => onClick(image)}
          className="group relative aspect-[3/4] overflow-hidden rounded-xl border border-slate-100 bg-slate-50 transition-colors hover:border-blue-300 [content-visibility:auto] [contain-intrinsic-size:160px_220px]"
        >
          <img
            src={imageAssetUrl(image, 'thumb')}
            alt={image.originalName || 'image'}
            className="h-full w-full object-cover"
            loading="lazy"
            decoding="async"
          />
          {image.role && (
            <div className="absolute right-1.5 top-1.5 rounded-md bg-blue-600/85 px-1.5 py-0.5 text-[10px] text-white backdrop-blur-sm">
              {IMAGE_ROLE_LABELS[image.role] || image.role}
            </div>
          )}
          {image.styleProject?.name && (
            <div className="absolute left-1.5 top-1.5 rounded-md bg-slate-900/70 px-1.5 py-0.5 text-[10px] text-white/90 backdrop-blur-sm">
              {image.styleProject.name}
            </div>
          )}
        </button>
      ))}
    </div>
  );
}
