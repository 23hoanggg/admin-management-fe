/* eslint-disable @next/next/no-img-element */
import { type PointerEvent, useRef, useState } from "react";
import type {
  BoxCoord,
  DragMode,
  PdfDetail,
  Point,
  SelectedBox,
} from "../types/pdf";
import {
  boxToStyle,
  createBox,
  isTooSmall,
  mouseToRatio,
  moveBox,
  resizeBox,
} from "../utils/geometry";
import { getBoxName } from "../utils/details";
import { useDragToScroll } from "../hooks/useDragToScroll";
import BoxOverlay from "./BoxOverlay";

interface PageImageProps {
  imageUrl: string;
  page: number;
  details: PdfDetail[];
  hoveredKey: string | null;
  selected: SelectedBox | null;
  onHover: (key: string | null) => void;
  onSelect: (selected: SelectedBox | null) => void;
  onChangeBox: (outputKey: string, index: number, coord: BoxCoord) => void;
  isDrawing: boolean;
  onAddBox: (coord: BoxCoord) => void;
  onDeleteBox: (outputKey: string, index: number) => void;
  zoom: number;
}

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

export default function PageImage({
  imageUrl,
  page,
  details,
  hoveredKey,
  selected,
  onHover,
  onSelect,
  onChangeBox,
  isDrawing,
  onAddBox,
  onDeleteBox,
  zoom,
}: PageImageProps) {
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const [dragState, setDragState] = useState<DragState | null>(null);
  const [drawingBox, setDrawingBox] = useState<DrawingBoxState | null>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<number>();
  const isLoading = loadedUrl !== imageUrl;

  const canPan = !isDrawing && zoom > 100;
  const pan = useDragToScroll(canPan);

  // chuot -> ti le tren anh
  function getPointerPosition(event: PointerEvent): Point | null {
    const container = imageContainerRef.current;
    if (container === null) {
      return null;
    }
    return mouseToRatio(event, container);
  }

  function capturePointer(event: PointerEvent): void {
    const container = imageContainerRef.current;
    if (container !== null) {
      container.setPointerCapture(event.pointerId);
    }
  }

  // drag box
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

    onSelect({ outputKey, index });
    capturePointer(event);
    setDragState({
      outputKey,
      index,
      mode,
      startMouse: mouse,
      startCoord: coord,
    });
  }

  function startDrawing(event: PointerEvent): void {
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

  function handlePointerMove(event: PointerEvent): void {
    const mouse = getPointerPosition(event);
    if (mouse === null) {
      return;
    }

    // ve box
    if (drawingBox !== null) {
      setDrawingBox({ start: drawingBox.start, end: mouse });
    }

    // keo box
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

  function handlePointerUp(): void {
    if (drawingBox !== null) {
      const coord = createBox(drawingBox.start, drawingBox.end);
      if (!isTooSmall(coord)) {
        onAddBox(coord);
      }
    }

    setDrawingBox(null);
    setDragState(null);
  }

  // cancel
  function handlePointerCancel(): void {
    setDrawingBox(null);
    setDragState(null);
  }

  let containerCursorClass = "";
  if (isDrawing) {
    containerCursorClass = "cursor-crosshair";
  }

  const currentPageId = page - 1;

  // loading
  let imageClass = "opacity-100 transition-opacity duration-200";
  if (isLoading) {
    imageClass = "opacity-0";
  }

  return (
    <div
      onPointerDown={(event) => {
        onSelect(null);
        pan.onPointerDown(event);
      }}
      // mouse handle move
      onPointerMove={pan.onPointerMove}
      onPointerUp={pan.onPointerUp}
      onPointerLeave={pan.onPointerLeave}
      className="relative flex flex-1 overflow-auto bg-muted p-2"
    >
      {isLoading && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-gray-600" />
        </div>
      )}

      <div
        ref={imageContainerRef}
        onPointerDown={startDrawing}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerCancel}
        style={{ height: `${zoom}%`, aspectRatio }}
        className={`relative m-auto shrink-0 touch-none select-none ${containerCursorClass}`}
      >
        <img
          src={imageUrl}
          alt={`Page ${page}`}
          draggable={false}
          onLoad={(event) => {
            const img = event.currentTarget;
            setAspectRatio(img.naturalWidth / img.naturalHeight);
            setLoadedUrl(imageUrl);
          }}
          onError={() => setLoadedUrl(imageUrl)}
          className={`block h-full w-full max-w-none border bg-white ${imageClass}`}
        />

        {!isLoading &&
          details.map((detail) =>
            detail.boxes.map((box, index) => {
              if (box.pageId !== currentPageId) {
                return null;
              }

              let selectedNow = false;
              if (selected !== null) {
                selectedNow =
                  selected.outputKey === detail.outputKey &&
                  selected.index === index;
              }

              return (
                <BoxOverlay
                  key={`${detail.outputKey}-${index}`}
                  outputKey={detail.outputKey}
                  box={box}
                  isHovered={hoveredKey === detail.outputKey}
                  isSelected={selectedNow}
                  isDrawing={isDrawing}
                  label={getBoxName(detail)}
                  onHover={onHover}
                  onDragStart={(mode, event) =>
                    startDrag(detail.outputKey, index, box.coord, mode, event)
                  }
                  onDelete={() => onDeleteBox(detail.outputKey, index)}
                />
              );
            }),
          )}

        {drawingBox !== null && (
          <div
            className="pointer-events-none absolute z-30 border-2 border-blue-500 bg-blue-500/10"
            style={boxToStyle(createBox(drawingBox.start, drawingBox.end))}
          />
        )}
      </div>
    </div>
  );
}
