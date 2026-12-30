import type { PointerEvent } from "react";
import type { ResizeCorner } from "../types/pdf";

interface ResizeHandleProps {
  corner: ResizeCorner;
  onDragStart: (event: PointerEvent) => void;
}

// resize corner
function getCornerCursorClass(corner: ResizeCorner): string {
  if (corner === "top-left" || corner === "bottom-right") {
    return "cursor-nwse-resize";
  }
  return "cursor-nesw-resize";
}

// Nút kéo đổi kích thước ở 4 góc của box
export default function ResizeHandle({
  corner,
  onDragStart,
}: ResizeHandleProps) {
  let left = "100%";
  if (corner === "top-left" || corner === "bottom-left") {
    left = "0%";
  }

  let top = "100%";
  if (corner === "top-left" || corner === "top-right") {
    top = "0%";
  }

  const cursorClass = getCornerCursorClass(corner);

  function handlePointerDown(event: PointerEvent): void {
    event.stopPropagation();
    onDragStart(event);
  }

  return (
    <div
      onPointerDown={handlePointerDown}
      className={`absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-blue-500 bg-white ${cursorClass}`}
      style={{ left: left, top: top }}
    />
  );
}
