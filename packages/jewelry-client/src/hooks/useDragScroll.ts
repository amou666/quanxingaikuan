import { useCallback, useRef, useState } from 'react';

interface UseDragScrollReturn {
  /** 容器 ref，挂到要拖动滚动的 div 上 */
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** 是否正在拖动（用于显示 grab/grabbing 光标） */
  isDragging: boolean;
  setIsDragging: (v: boolean) => void;
  /** 拖动开始时的 X 坐标 */
  dragStartX: number;
  setDragStartX: (v: number) => void;
  /** 拖动开始时的 scrollLeft */
  scrollLeft: number;
  setScrollLeft: (v: number) => void;
  /**
   * pointer 事件版本的 drag start（移动端兼容）。
   * 用法：onPointerDown={dragHandlers.onPointerDown}
   */
  onPointerDown: (e: React.PointerEvent) => void;
  /**
   * pointer 事件版本的 drag move。
   * 用法：onPointerMove={dragHandlers.onPointerMove}
   */
  onPointerMove: (e: React.PointerEvent) => void;
  /**
   * pointer 事件版本的 drag end。
   * 用法：onPointerUp / onPointerLeave={dragHandlers.onPointerUp}
   */
  onPointerUp: (e?: React.PointerEvent) => void;
}

/**
 * 横向拖动滚动 hook。
 *
 * 适用于：色系标签栏、横向 chip 选择器等需要鼠标/触摸拖动滚动的场景。
 *
 * 用法：
 * ```tsx
 * const { containerRef, isDragging, onPointerDown, onPointerMove, onPointerUp } = useDragScroll();
 *
 * return (
 *   <div
 *     ref={containerRef}
 *     onPointerDown={onPointerDown}
 *     onPointerMove={onPointerMove}
 *     onPointerUp={onPointerUp}
 *     onPointerLeave={onPointerUp}
 *   >...</div>
 * );
 * ```
 *
 * 设计要点：
 * - 使用 PointerEvent（同时支持鼠标 + 触摸）
 * - 拖动期间调用 setPointerCapture() 确保手指/鼠标离开元素也持续触发事件
 * - 1.5x 速度系数匹配常见 UX 习惯
 */
export function useDragScroll(): UseDragScrollReturn {
  const containerRef = useRef<HTMLDivElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [dragStartX, setDragStartX] = useState(0);
  const [scrollLeft, setScrollLeft] = useState(0);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    if (!containerRef.current) return;
    e.preventDefault();
    containerRef.current.setPointerCapture(e.pointerId);
    setIsDragging(true);
    setDragStartX(e.pageX - containerRef.current.offsetLeft);
    setScrollLeft(containerRef.current.scrollLeft);
  }, []);

  const onPointerUp = useCallback((e?: React.PointerEvent) => {
    if (e && containerRef.current) {
      try {
        containerRef.current.releasePointerCapture(e.pointerId);
      } catch {
        /* noop */
      }
    }
    setIsDragging(false);
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isDragging || !containerRef.current) return;
      e.preventDefault();
      const x = e.pageX - containerRef.current.offsetLeft;
      const walk = (x - dragStartX) * 1.5; // 1.5x 速度系数
      containerRef.current.scrollLeft = scrollLeft - walk;
    },
    [isDragging, dragStartX, scrollLeft],
  );

  return {
    containerRef,
    isDragging,
    setIsDragging,
    dragStartX,
    setDragStartX,
    scrollLeft,
    setScrollLeft,
    onPointerDown,
    onPointerMove,
    onPointerUp,
  };
}

export type UseDragScroll = ReturnType<typeof useDragScroll>;
