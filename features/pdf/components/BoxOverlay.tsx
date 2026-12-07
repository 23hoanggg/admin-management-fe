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
  isDrawing: boolean;
  label: string;
  onHover: (key: string | null) => void;
  onDragStart: (mode: DragMode, event: PointerEvent) => void;
  onDelete: () => void;
}

// slected > hover > default
function getBoxStateClass(isSelected: boolean, isHovered: boolean): string {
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
  isDrawing,
  label,
  onHover,
  onDragStart,
  onDelete,
}: BoxOverlayProps) {
  const stateClass = getBoxStateClass(isSelected, isHovered);

  let interactionClass = "cursor-move";
  if (isDrawing) {
    interactionClass = "pointer-events-none";
  }

  return (
    <div
      onMouseEnter={() => onHover(outputKey)}
      onMouseLeave={() => onHover(null)}
      onPointerDown={(event) => {
        if (isDrawing) {
          return;
        }
        event.stopPropagation();
        onDragStart("move", event);
      }}
      className={`absolute border-2 ${interactionClass} ${stateClass}`}
      style={boxToStyle(box.coord)}
    >
      {label !== "" && (
        <span className="pointer-events-none absolute bottom-full left-0 bg-black px-1 text-xs font-bold text-white">
          {label}
        </span>
      )}

      {/* delete button */}
      {isSelected && !isDrawing && (
        <button
          type="button"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={onDelete}
          className="absolute top-full right-0 bg-red-600 px-1 text-xs font-bold text-white hover:bg-red-700"
        >
          x
        </button>
      )}

      {isSelected &&
        !isDrawing &&
        RESIZE_CORNERS.map((corner) => (
          <ResizeHandle
            key={corner}
            corner={corner}
            onDragStart={(event) => onDragStart(corner, event)}
          />
        ))}
    </div>
  );
}
