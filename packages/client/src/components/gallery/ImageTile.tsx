import { useState } from 'react';
import { ImageIcon } from 'lucide-react';
import type { ImageAsset } from '@fashionai/shared';
import { IMAGE_ROLE_LABELS } from '@fashionai/shared/src/constants';

interface ImageTileProps {
  image: ImageAsset;
  onOpen: () => void;
  compact?: boolean;
  children?: React.ReactNode;
}

/**
 * 单张图片磁贴：缩略图 + 失败降级 + 类型/角色标签。
 * children 渲染在缩略图下方，可由父组件注入"删除"、"设为当前参考图"、"进入工作台"等操作。
 */
export default function ImageTile({ image, onOpen, compact = false, children }: ImageTileProps) {
  const [broken, setBroken] = useState(false);

  return (
    <div className="group">
      <button
        type="button"
        onClick={onOpen}
        className="aspect-[3/4] w-full cursor-zoom-in overflow-hidden rounded-xl bg-slate-50/60 backdrop-blur-sm ring-1 ring-slate-200/70"
      >
        {broken ? (
          <div className="flex h-full w-full flex-col items-center justify-center gap-1 text-slate-300">
            <ImageIcon size={20} />
            <span className="text-[10px]">图片已丢失</span>
          </div>
        ) : (
          <img
            src={`/uploads/${image.filePath}`}
            alt={image.originalName || '图片'}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
            onError={() => setBroken(true)}
          />
        )}
      </button>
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
