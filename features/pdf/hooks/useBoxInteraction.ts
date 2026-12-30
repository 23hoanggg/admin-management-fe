import { type PointerEvent, type RefObject, useState } from "react";
import type { BoxCoord, DragMode, Point, SelectedBox } from "../types/pdf";
import {
  createBox,
  isTooSmall,
  mouseToRatio,
  moveBox,
  resizeBox,
} from "../utils/geometry";

interface DragState {
  outputKey: string;
  index: number;
  mode: DragMode;
  startMouse: Point;
  startCoord: BoxCoord;
}

interface DrawingBoxState {
  start: Point;
  end: Point;
}

interface UseBoxInteractionOptions {
  containerRef: RefObject<HTMLDivElement | null>;
  isDrawing: boolean;
  onSelect: (selected: SelectedBox | null) => void;
  onChangeBox: (outputKey: string, index: number, coord: BoxCoord) => void;
  onAddBox: (coord: BoxCoord) => void;
}

export function useBoxInteraction(options: UseBoxInteractionOptions) {
  const containerRef = options.containerRef;
  const isDrawing = options.isDrawing;
  const onSelect = options.onSelect;
  const onChangeBox = options.onChangeBox;
  const onAddBox = options.onAddBox;

  const [dragState, setDragState] = useState<DragState | null>(null);
  const [drawingBox, setDrawingBox] = useState<DrawingBoxState | null>(null);

  // get position mouse (0 - 1)
  function getPointerPosition(event: PointerEvent): Point | null {
    const container = containerRef.current;
    if (container === null) {
      return null;
    }
    return mouseToRatio(event, container);
  }

  // lock mouse in container
  function capturePointer(event: PointerEvent): void {
    const container = containerRef.current;
    if (container !== null) {
      container.setPointerCapture(event.pointerId);
    }
  }

  // drag/resize 1 box co san
  function startDrag(
    outputKey: string,
    index: number,
    coord: BoxCoord,
    mode: DragMode,
    event: PointerEvent,
  ): void {
    const mouse = getPointerPosition(event);
    if (mouse === null) {
      return;
    }

    onSelect({ outputKey: outputKey, index: index });
    capturePointer(event);
    setDragState({
      outputKey: outputKey,
      index: index,
      mode: mode,
      startMouse: mouse,
      startCoord: coord,
    });
  }

  // draw box
  function onPointerDown(event: PointerEvent): void {
    if (!isDrawing) {
      return;
    }
    const mouse = getPointerPosition(event);
    if (mouse === null) {
      return;
    }

    capturePointer(event);
    setDrawingBox({ start: mouse, end: mouse });
  }

  // update box
  function onPointerMove(event: PointerEvent): void {
    if (drawingBox === null && dragState === null) {
      return;
    }

    const mouse = getPointerPosition(event);
    if (mouse === null) {
      return;
    }

    if (drawingBox !== null) {
      setDrawingBox({ start: drawingBox.start, end: mouse });
    }

    if (dragState !== null) {
      const dx = mouse.x - dragState.startMouse.x;
      const dy = mouse.y - dragState.startMouse.y;

      let nextCoord: BoxCoord;
      if (dragState.mode === "move") {
        nextCoord = moveBox(dragState.startCoord, dx, dy);
      } else {
        nextCoord = resizeBox(dragState.startCoord, dragState.mode, dx, dy);
      }

      onChangeBox(dragState.outputKey, dragState.index, nextCoord);
    }
  }

  // done
  function onPointerUp(): void {
    if (drawingBox !== null) {
      const coord = createBox(drawingBox.start, drawingBox.end);
      if (!isTooSmall(coord)) {
        onAddBox(coord);
      }
    }

    setDrawingBox(null);
    setDragState(null);
  }

  // cancel mouse
  function onPointerCancel(): void {
    setDrawingBox(null);
    setDragState(null);
  }

  // Tính tọa độ khung xem trước khi đang kéo vẽ box mới
  let previewCoord: BoxCoord | null = null;
  if (drawingBox !== null) {
    previewCoord = createBox(drawingBox.start, drawingBox.end);
  }

  return {
    previewCoord: previewCoord,
    startDrag: startDrag,
    onPointerDown: onPointerDown,
    onPointerMove: onPointerMove,
    onPointerUp: onPointerUp,
    onPointerCancel: onPointerCancel,
  };
}
