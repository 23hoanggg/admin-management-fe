import { memo, type PointerEvent } from "react";
import type { BoxCoord, DragMode, PdfDetail, SelectedBox } from "../types/pdf";
import { getBoxName } from "../utils/details";
import BoxOverlay from "./BoxOverlay";

interface BoxLayerProps {
  details: PdfDetail[];
  page: number;
  selected: SelectedBox | null;
  hoveredKey?: string | null;
  editable: boolean;
  onHover?: (key: string | null) => void;
  onDragStart?: (
    outputKey: string,
    index: number,
    coord: BoxCoord,
    mode: DragMode,
    event: PointerEvent,
  ) => void;
  onDelete?: (outputKey: string, index: number) => void;
}

function BoxLayer({
  details,
  page,
  selected,
  hoveredKey = null,
  editable,
  onHover,
  onDragStart,
  onDelete,
}: BoxLayerProps) {
  const currentPageId = page - 1;

  return (
    <>
      {details.map((detail) => {
        const label = getBoxName(detail);

        return detail.boxes.map((box, index) => {
          if (box.pageId !== currentPageId) {
            return null;
          }

          const isSelected =
            selected !== null &&
            selected.outputKey === detail.outputKey &&
            selected.index === index;

          const isHovered = editable && hoveredKey === detail.outputKey;

          return (
            <BoxOverlay
              key={`${detail.outputKey}-${index}`}
              outputKey={detail.outputKey}
              box={box}
              isHovered={isHovered}
              isSelected={isSelected}
              editable={editable}
              label={label}
              onHover={onHover}
              onDragStart={(dragMode, event) => {
                if (onDragStart !== undefined) {
                  onDragStart(
                    detail.outputKey,
                    index,
                    box.coord,
                    dragMode,
                    event,
                  );
                }
              }}
              onDelete={() => {
                if (onDelete !== undefined) {
                  onDelete(detail.outputKey, index);
                }
              }}
            />
          );
        });
      })}
    </>
  );
}

export default memo(BoxLayer);
