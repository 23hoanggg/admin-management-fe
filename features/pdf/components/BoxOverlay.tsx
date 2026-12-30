import type { PointerEvent } from "react";
import type { DragMode, PdfBox, ResizeCorner } from "../types/pdf";
import { boxToStyle } from "../utils/geometry";
import ResizeHandle from "./ResizeHandle";

const RESIZE_CORNERS: ResizeCorner[] = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
];

interface BoxOverlayProps {
  outputKey: string;
  box: PdfBox;
  isHovered: boolean;
  isSelected: boolean;
  editable: boolean;
  label: string;
  onHover?: (key: string | null) => void;
  onDragStart?: (mode: DragMode, event: PointerEvent) => void;
  onDelete?: () => void;
}

//color:  selected > hover > defautl
function getBoxColorClass(isSelected: boolean, isHovered: boolean): string {
  if (isSelected) {
    return "z-20 border-blue-500 bg-blue-500/25";
  }
  if (isHovered) {
    return "z-10 border-green-500 bg-green-500/25";
  }
  return "z-0 border-red-500";
}

export default function BoxOverlay({
  outputKey,
  box,
  isHovered,
  isSelected,
  editable,
  label,
  onHover,
  onDragStart,
  onDelete,
}: BoxOverlayProps) {
  const colorClass = getBoxColorClass(isSelected, isHovered);

  // Chế độ chỉ xem (dùng khi đang vẽ box mới hoặc bật kính lúp)
  if (!editable) {
    return (
      <div
        className={`pointer-events-none absolute border-2 ${colorClass}`}
        style={boxToStyle(box.coord)}
      >
        {label !== "" && (
          <span className="pointer-events-none absolute bottom-full left-0 bg-black px-1 text-xs font-bold text-white">
            {label}
          </span>
        )}
      </div>
    );
  }

  // Chế độ chỉnh sửa: bắt đầu kéo di chuyển box
  function handleMoveStart(event: PointerEvent): void {
    event.stopPropagation();
    if (onDragStart !== undefined) {
      onDragStart("move", event);
    }
  }

  function handleMouseEnter(): void {
    if (onHover !== undefined) {
      onHover(outputKey);
    }
  }

  function handleMouseLeave(): void {
    if (onHover !== undefined) {
      onHover(null);
    }
  }

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onPointerDown={handleMoveStart}
      className={`absolute cursor-move border-2 ${colorClass}`}
      style={boxToStyle(box.coord)}
    >
      {label !== "" && (
        <span className="pointer-events-none absolute bottom-full left-0 bg-black px-1 text-xs font-bold text-white">
          {label}
        </span>
      )}

      {isSelected && (
        <button
          type="button"
          onPointerDown={(event) => {
            event.stopPropagation();
          }}
          onClick={onDelete}
          className="absolute top-full right-0 bg-red-600 px-1 text-xs font-bold text-white hover:bg-red-700"
        >
          x
        </button>
      )}

      {isSelected &&
        RESIZE_CORNERS.map((corner) => {
          return (
            <ResizeHandle
              key={corner}
              corner={corner}
              onDragStart={(event) => {
                if (onDragStart !== undefined) {
                  onDragStart(corner, event);
                }
              }}
            />
          );
        })}
    </div>
  );
}
