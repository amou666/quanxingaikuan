import { createPortal } from 'react-dom';
import { Download, ExternalLink, X, ZoomIn, ZoomOut, RotateCcw } from 'lucide-react';
import { useState, useRef, useCallback, useEffect } from 'react';

interface ImagePreviewPortalProps {
  open: boolean;
  src: string;
  originalSrc?: string;
  downloadSrc?: string;
  downloadName?: string;
  alt?: string;
  onClose: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 5;
const SCALE_STEP = 0.25;
const WHEEL_STEP = 0.1;

export default function ImagePreviewPortal({
  open,
  src,
  originalSrc,
  downloadSrc,
  downloadName,
  alt = '图片预览',
  onClose,
}: ImagePreviewPortalProps) {
  const [scale, setScale] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ mx: 0, my: 0, px: 0, py: 0 });
  const containerRef = useRef<HTMLDivElement>(null);

  // 关闭时重置
  const handleClose = useCallback(() => {
    setScale(1);
    setPos({ x: 0, y: 0 });
    onClose();
  }, [onClose]);

  // ESC 关闭
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') handleClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, handleClose]);

  // 放大
  const zoomIn = useCallback(() => setScale(s => Math.min(MAX_SCALE, +(s + SCALE_STEP).toFixed(2))), []);
  // 缩小
  const zoomOut = useCallback(() => setScale(s => Math.max(MIN_SCALE, +(s - SCALE_STEP).toFixed(2))), []);
  // 重置
  const zoomReset = useCallback(() => { setScale(1); setPos({ x: 0, y: 0 }); }, []);
  const fullSrc = originalSrc || src;
  const fileSrc = downloadSrc || originalSrc || src;

  // 滚轮缩放
  const handleWheel = useCallback((e: WheelEvent) => {
    e.preventDefault();
    const delta = e.deltaY > 0 ? -WHEEL_STEP : WHEEL_STEP;
    setScale(s => Math.min(MAX_SCALE, Math.max(MIN_SCALE, +(s + delta).toFixed(2))));
  }, []);

  useEffect(() => {
    if (!open) return;
    const container = containerRef.current;
    if (!container) return;
    container.addEventListener('wheel', handleWheel, { passive: false });
    return () => container.removeEventListener('wheel', handleWheel);
  }, [open, handleWheel]);

  // 双击切换 1x / 2x
  const handleDoubleClick = useCallback(() => {
    if (scale > 1) {
      setScale(1);
      setPos({ x: 0, y: 0 });
    } else {
      setScale(2);
    }
  }, [scale]);

  // 拖拽开始
  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (scale <= 1) return;
    e.stopPropagation();
    setDragging(true);
    dragStart.current = { mx: e.clientX, my: e.clientY, px: pos.x, py: pos.y };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, [scale, pos]);

  // 拖拽移动
  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - dragStart.current.mx;
    const dy = e.clientY - dragStart.current.my;
    setPos({ x: dragStart.current.px + dx, y: dragStart.current.py + dy });
  }, [dragging]);

  // 拖拽结束
  const handlePointerUp = useCallback(() => {
    setDragging(false);
  }, []);

  // 缩放比例回 1 时自动归位
  useEffect(() => {
    if (scale <= 1) setPos({ x: 0, y: 0 });
  }, [scale]);

  if (!open) return null;

  const cursorStyle = scale > 1 ? (dragging ? 'grabbing' : 'grab') : 'default';

  return createPortal(
    <div
      ref={containerRef}
      className="fixed inset-0 z-[9999] flex flex-col bg-black/60 select-none"
      onClick={handleClose}
    >
      {/* 顶部工具栏 */}
      <div className="flex items-center justify-between px-4 py-3">
        <span className="text-sm text-white/70 tabular-nums">
          {Math.round(scale * 100)}%
        </span>
        <div className="flex items-center gap-1">
          {originalSrc && originalSrc !== src && (
            <a
              href={originalSrc}
              target="_blank"
              rel="noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 rounded-lg bg-white/15 px-2.5 py-2 text-xs font-medium text-white/80 transition hover:bg-white/25 hover:text-white"
              title="查看原图"
            >
              <ExternalLink size={16} />
              原图
            </a>
          )}
          {fileSrc && (
            <a
              href={fileSrc}
              download={downloadName || true}
              onClick={(e) => e.stopPropagation()}
              className="rounded-lg bg-white/15 p-2 text-white/80 transition hover:bg-white/25 hover:text-white"
              title="下载原图"
            >
              <Download size={18} />
            </a>
          )}
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); zoomOut(); }}
            disabled={scale <= MIN_SCALE}
            className="rounded-lg bg-white/15 p-2 text-white/80 transition hover:bg-white/25 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
            title="缩小"
          >
            <ZoomOut size={18} />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); zoomIn(); }}
            disabled={scale >= MAX_SCALE}
            className="rounded-lg bg-white/15 p-2 text-white/80 transition hover:bg-white/25 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed"
            title="放大"
          >
            <ZoomIn size={18} />
          </button>
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); zoomReset(); }}
            className="rounded-lg bg-white/15 p-2 text-white/80 transition hover:bg-white/25 hover:text-white"
            title="重置"
          >
            <RotateCcw size={18} />
          </button>
          <div className="mx-2 h-5 w-px bg-white/20" />
          <button
            type="button"
            onClick={(e) => { e.stopPropagation(); handleClose(); }}
            className="rounded-lg bg-white/15 p-2 text-white/80 transition hover:bg-white/25 hover:text-white"
            title="关闭 (Esc)"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* 图片区域 */}
      <div
        className="flex min-h-0 flex-1 items-center justify-center overflow-hidden p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          style={{
            transform: `scale(${scale}) translate(${pos.x / scale}px, ${pos.y / scale}px)`,
            cursor: cursorStyle,
            transition: dragging ? 'none' : 'transform 0.08s linear',
          }}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onDoubleClick={handleDoubleClick}
        >
          <img
            src={src}
            alt={alt}
            draggable={false}
            decoding="async"
            className="max-h-[calc(100vh-120px)] max-w-full object-contain"
          />
        </div>
      </div>

      {/* 底部提示 */}
      <div className="pb-3 text-center text-xs text-white/40">
        滚轮缩放 · 双击切换 · 放大后拖拽平移{fullSrc !== src ? ' · 顶部可查看原图' : ''}
      </div>
    </div>,
    document.body,
  );
}
