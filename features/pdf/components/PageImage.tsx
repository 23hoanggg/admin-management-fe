/* eslint-disable @next/next/no-img-element */
import { useRef, useState } from "react";
import type {
  BoxCoord,
  PdfDetail,
  SelectedBox,
  ViewerMode,
} from "../types/pdf";
import { boxToStyle } from "../utils/geometry";
import { useDragToScroll } from "../hooks/useDragToScroll";
import { useBoxInteraction } from "../hooks/useBoxInteraction";
import BoxLayer from "./BoxLayer";
import MagnifierLens from "./MagnifierLens";

interface PageImageProps {
  imageUrl: string;
  page: number;
  zoom: number;
  mode: ViewerMode;
  isSaving: boolean;
  details: PdfDetail[];
  hoveredKey: string | null;
  selected: SelectedBox | null;
  onHover: (key: string | null) => void;
  onSelect: (selected: SelectedBox | null) => void;
  onChangeBox: (outputKey: string, index: number, coord: BoxCoord) => void;
  onAddBox: (coord: BoxCoord) => void;
  onDeleteBox: (outputKey: string, index: number) => void;
}

export default function PageImage({
  imageUrl,
  page,
  zoom,
  mode,
  isSaving,
  details,
  hoveredKey,
  selected,
  onHover,
  onSelect,
  onChangeBox,
  onAddBox,
  onDeleteBox,
}: PageImageProps) {
  const imageContainerRef = useRef<HTMLDivElement>(null);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [aspectRatio, setAspectRatio] = useState<number>();
  const hasError = failedUrl === imageUrl;
  const isLoading = loadedUrl !== imageUrl && !hasError;

  const isDrawing = mode === "draw" && !isSaving;
  const isMagnifying = mode === "magnify";
  const canEditBoxes = mode === "view" && !isSaving;
  const canDragScroll = mode === "view" && zoom > 100;

  const dragScroll = useDragToScroll(canDragScroll);
  const boxInteraction = useBoxInteraction({
    containerRef: imageContainerRef,
    isDrawing: isDrawing,
    onSelect: onSelect,
    onChangeBox: onChangeBox,
    onAddBox: onAddBox,
  });

  let containerCursorClass = "";
  if (isDrawing) {
    containerCursorClass = "cursor-crosshair";
  }

  let imageVisibilityClass = "opacity-100 transition-opacity duration-200";
  if (isLoading || hasError) {
    imageVisibilityClass = "opacity-0";
  }

  return (
    /* Khung cuộn chứa ảnh trang PDF */
    <div
      onPointerDown={(event) => {
        onSelect(null);
        dragScroll.onPointerDown(event);
      }}
      onPointerMove={dragScroll.onPointerMove}
      onPointerUp={dragScroll.onPointerUp}
      onPointerLeave={dragScroll.onPointerLeave}
      className="relative flex flex-1 overflow-auto p-2"
    >
      {isLoading && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-300 border-t-gray-600" />
        </div>
      )}

      {hasError && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center">
          <p className="text-sm text-destructive">Failed to load page image.</p>
        </div>
      )}

      {/* Khung ảnh PDF và các lớp box đè lên */}
      <div
        ref={imageContainerRef}
        onPointerDown={boxInteraction.onPointerDown}
        onPointerMove={boxInteraction.onPointerMove}
        onPointerUp={boxInteraction.onPointerUp}
        onPointerCancel={boxInteraction.onPointerCancel}
        style={{ height: `${zoom}%`, aspectRatio: aspectRatio }}
        className={`relative m-auto shrink-0 touch-none select-none ${containerCursorClass}`}
      >
        <img
          src={imageUrl}
          alt={`Page ${page}`}
          draggable={false}
          onLoad={(event) => {
            const imageElement = event.currentTarget;
            setAspectRatio(
              imageElement.naturalWidth / imageElement.naturalHeight,
            );
            setLoadedUrl(imageUrl);
          }}
          onError={() => {
            setFailedUrl(imageUrl);
          }}
          className={`block h-full w-full max-w-none border bg-white ${imageVisibilityClass}`}
        />

        {!isLoading && !hasError && (
          <BoxLayer
            details={details}
            page={page}
            selected={selected}
            hoveredKey={hoveredKey}
            editable={canEditBoxes}
            onHover={onHover}
            onDragStart={boxInteraction.startDrag}
            onDelete={onDeleteBox}
          />
        )}

        {boxInteraction.previewCoord !== null && (
          <div
            className="pointer-events-none absolute z-30 border-2 border-blue-500 bg-blue-500/10"
            style={boxToStyle(boxInteraction.previewCoord)}
          />
        )}

        {/* magnify = zoom lens) */}
        {!isLoading && !hasError && isMagnifying && (
          <MagnifierLens
            imageUrl={imageUrl}
            details={details}
            page={page}
            selected={selected}
          />
        )}
      </div>
    </div>
  );
}
