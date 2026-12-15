import { type PointerEvent, useRef } from "react";

export function useDragToScroll(enabled: boolean) {
  const isDragging = useRef(false);
  const lastMouse = useRef({ x: 0, y: 0 });

  function onPointerDown(event: PointerEvent<HTMLDivElement>): void {
    if (!enabled) return;
    isDragging.current = true;
    lastMouse.current = { x: event.clientX, y: event.clientY };
    console.log("last mouse: ", lastMouse.current);
  }

  function onPointerMove(event: PointerEvent<HTMLDivElement>): void {
    if (!isDragging.current) return;
    event.currentTarget.scrollLeft -= event.clientX - lastMouse.current.x;
    event.currentTarget.scrollTop -= event.clientY - lastMouse.current.y;
    lastMouse.current = { x: event.clientX, y: event.clientY };
  }

  function stopDrag(): void {
    isDragging.current = false;
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: stopDrag,
    onPointerLeave: stopDrag,
  };
}
