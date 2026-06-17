import { useState } from 'react';
import { Download, ImageIcon } from 'lucide-react';
import type { ImageAsset } from '@fashionai/shared';
import { IMAGE_ROLE_LABELS, isTwoXImage } from '@fashionai/shared/src/constants';
import { imageAssetUrl } from '../../utils/imageUrl';

interface ImageTileProps {
  image: ImageAsset;
  onOpen: () => void;
  compact?: boolean;
  downloadPosition?: 'top' | 'stacked';
  children?: React.ReactNode;
}

const downloadImage = (image: ImageAsset, event: React.MouseEvent) => {
  event.stopPropagation();
  const a = document.createElement('a');
  a.href = `/uploads/${image.filePath}`;
  a.download = image.originalName || `fashionai-image-${image.id}.png`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

/**
 * 单张图片磁贴：缩略图 + 失败降级 + 类型/角色标签。
 * children 渲染在缩略图下方，可由父组件注入"删除"、"设为当前参考图"、"进入工作台"等操作。
 */
export default function ImageTile({ image, onOpen, compact = false, downloadPosition = 'top', children }: ImageTileProps) {
  const [broken, setBroken] = useState(false);
  const downloadTopClass = downloadPosition === 'stacked' ? 'top-10' : 'top-2';

  return (
    <div className="group">
      <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-slate-50/60 backdrop-blur-sm ring-1 ring-slate-200/70">
        <button
          type="button"
          onClick={onOpen}
          className="h-full w-full cursor-zoom-in"
        >
          {broken ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-300">
              <ImageIcon size={20} />
              <span className="text-[10px]">图片已丢失</span>
            </div>
          ) : (
            <img
              src={imageAssetUrl(image, 'thumb')}
              alt={image.originalName || '图片'}
              className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
              loading="lazy"
              decoding="async"
              onError={() => setBroken(true)}
            />
          )}
        </button>
        {isTwoXImage(image) && (
          <span className="absolute left-2 top-2 z-10 rounded-md bg-blue-600 px-2 py-1 text-xs font-bold text-white shadow-sm">
            2X
          </span>
        )}
        <button
          type="button"
          onClick={(event) => downloadImage(image, event)}
          className={`absolute right-2 ${downloadTopClass} z-10 flex h-7 w-7 items-center justify-center rounded-lg bg-white/90 text-slate-600 shadow-sm backdrop-blur transition-colors hover:bg-blue-600 hover:text-white`}
          title="下载图片"
          aria-label="下载图片"
        >
          <Download size={14} />
        </button>
      </div>
      {!compact && (
        <div className="mt-1 flex items-center justify-between gap-2">
          <span className={`badge text-[10px] ${image.type === 'generated' ? 'badge-info' : 'badge-gray'}`}>
            {image.type === 'generated' ? '生成图' : '参考图'}
          </span>
          <span className="truncate text-[10px] text-slate-400">
            {IMAGE_ROLE_LABELS[image.role || ''] || image.category || '未分类'}
          </span>
        </div>
      )}
      {children}
    </div>
  );
}
