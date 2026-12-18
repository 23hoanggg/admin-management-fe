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

  // mouse pos start
  function onPointerDown(event: PointerEvent<HTMLDivElement>): void {
    if (!enabled) return;
    dragStart.current = {
      mouseX: event.clientX,
      mouseY: event.clientY,
      scrollLeft: event.currentTarget.scrollLeft,
      scrollTop: event.currentTarget.scrollTop,
    };
    console.log("Drag start: ", dragStart.current);
  }

  // khoang cach keo
  function onPointerMove(event: PointerEvent<HTMLDivElement>): void {
    const start = dragStart.current;
    if (start === null) return;

    const dx = event.clientX - start.mouseX;
    const dy = event.clientY - start.mouseY;

    event.currentTarget.scrollLeft = start.scrollLeft - dx;
    event.currentTarget.scrollTop = start.scrollTop - dy;
    console.log("dx: ", dx);
    console.log("dy: ", dy);
    console.log("event target scroll left : ", event.currentTarget.scrollLeft);
    console.log("event target scroll top : ", event.currentTarget.scrollTop);
  }

  function stopDrag(): void {
    dragStart.current = null;
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: stopDrag,
    onPointerLeave: stopDrag,
  };
}
