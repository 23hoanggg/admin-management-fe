import type { ViewerMode } from "../types/pdf";
import { MAX_ZOOM, MIN_ZOOM } from "../hooks/usePdfEditor";

interface PdfToolbarProps {
  currentPage: number;
  totalPages: number;
  zoom: number;
  mode: ViewerMode;
  imageUrl: string;
  onGoToPage: (page: number) => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onResetZoom: () => void;
  onToggleMode: (target: "draw" | "magnify") => void;
}

export default function PdfToolbar({
  currentPage,
  totalPages,
  zoom,
  mode,
  imageUrl,
  onGoToPage,
  onZoomOut,
  onZoomIn,
  onResetZoom,
  onToggleMode,
}: PdfToolbarProps) {
  let drawButtonText = "Add Box";
  if (mode === "draw") {
    drawButtonText = "Cancel";
  }

  let magnifierClass = "";
  if (mode === "magnify") {
    magnifierClass = "btn-primary";
  }

  return (
    <div className="panel-header">
      {/* Điều hướng chuyển trang */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="btn btn-sm"
          disabled={currentPage === 1}
          onClick={() => {
            onGoToPage(currentPage - 1);
          }}
        >
          Previous
        </button>
        <span className="text-sm">
          Page {currentPage} / {totalPages}
        </span>
        <button
          type="button"
          className="btn btn-sm"
          disabled={currentPage === totalPages}
          onClick={() => {
            onGoToPage(currentPage + 1);
          }}
        >
          Next
        </button>
      </div>

      {/* Điều khiển mức phóng to / thu nhỏ */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="btn btn-sm"
          disabled={zoom <= MIN_ZOOM}
          onClick={onZoomOut}
        >
          -
        </button>
        <button
          type="button"
          className="btn btn-sm min-w-14"
          onClick={onResetZoom}
        >
          {zoom}%
        </button>
        <button
          type="button"
          className="btn btn-sm"
          disabled={zoom >= MAX_ZOOM}
          onClick={onZoomIn}
        >
          +
        </button>
      </div>

      {/* Các công cụ bổ trợ */}
      <div className="flex gap-2">
        <a
          href={imageUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="btn btn-sm"
        >
          Open full size
        </a>
        <button
          type="button"
          className={`btn btn-sm ${magnifierClass}`}
          onClick={() => {
            onToggleMode("magnify");
          }}
        >
          Magnifier
        </button>
        <button
          type="button"
          className="btn btn-sm"
          onClick={() => {
            onToggleMode("draw");
          }}
        >
          {drawButtonText}
        </button>
      </div>
    </div>
  );
}
