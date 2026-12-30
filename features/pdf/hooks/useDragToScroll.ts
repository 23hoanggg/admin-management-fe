import { type PointerEvent, useRef } from "react";

interface DragStart {
  mouseX: number;
  mouseY: number;
  scrollLeft: number;
  scrollTop: number;
}

// drag zoom (> 100%)
export function useDragToScroll(enabled: boolean) {
  const dragStart = useRef<DragStart | null>(null);

  // Lưu vị trí chuột và thanh cuộn khi bắt đầu kéo
  function onPointerDown(event: PointerEvent<HTMLDivElement>): void {
    if (!enabled) {
      return;
    }
    dragStart.current = {
      mouseX: event.clientX,
      mouseY: event.clientY,
      scrollLeft: event.currentTarget.scrollLeft,
      scrollTop: event.currentTarget.scrollTop,
    };
  }

  // Cập nhật vị trí cuộn theo khoảng cách kéo chuột
  function onPointerMove(event: PointerEvent<HTMLDivElement>): void {
    const start = dragStart.current;
    if (start === null) {
      return;
    }

    const dx = event.clientX - start.mouseX;
    const dy = event.clientY - start.mouseY;

    event.currentTarget.scrollLeft = start.scrollLeft - dx;
    event.currentTarget.scrollTop = start.scrollTop - dy;
  }

  function stopDrag(): void {
    dragStart.current = null;
  }

  return {
    onPointerDown: onPointerDown,
    onPointerMove: onPointerMove,
    onPointerUp: stopDrag,
    onPointerLeave: stopDrag,
  };
}
