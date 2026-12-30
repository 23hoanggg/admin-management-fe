/* eslint-disable @next/next/no-img-element */
import { type MouseEvent, useState } from "react";
import type { PdfDetail, SelectedBox } from "../types/pdf";
import BoxLayer from "./BoxLayer";

const MAGNIFIER_SIZE = 180;
const ZOOM_LEVEL = 2.5;

interface MagnifierLensProps {
  imageUrl: string;
  details: PdfDetail[];
  page: number;
  selected: SelectedBox | null;
}

export default function MagnifierLens({
  imageUrl,
  details,
  page,
  selected,
}: MagnifierLensProps) {
  const [zoomable, setZoomable] = useState(false);
  const [imageSize, setImageSize] = useState({ width: 0, height: 0 });
  const [position, setPosition] = useState({
    x: 0,
    y: 0,
    mouseX: 0,
    mouseY: 0,
  });

  // Cập nhật kích thước ảnh và tọa độ kính lúp theo vị trí con trỏ chuột
  function updatePosition(event: MouseEvent<HTMLDivElement>): void {
    const rect = event.currentTarget.getBoundingClientRect();
    const left = rect.left;
    const top = rect.top;
    const width = rect.width;
    const height = rect.height;

    if (width !== imageSize.width || height !== imageSize.height) {
      setImageSize({ width: width, height: height });
    }

    const x = event.clientX - left;
    const y = event.clientY - top;

    setPosition({
      x: -x * ZOOM_LEVEL + MAGNIFIER_SIZE / 2,
      y: -y * ZOOM_LEVEL + MAGNIFIER_SIZE / 2,
      mouseX: x - MAGNIFIER_SIZE / 2,
      mouseY: y - MAGNIFIER_SIZE / 2,
    });
  }

  function handleMouseEnter(event: MouseEvent<HTMLDivElement>): void {
    const rect = event.currentTarget.getBoundingClientRect();
    setImageSize({ width: rect.width, height: rect.height });
    setZoomable(true);
    updatePosition(event);
  }

  function handleMouseLeave(): void {
    setZoomable(false);
  }

  function handleMouseMove(event: MouseEvent<HTMLDivElement>): void {
    updatePosition(event);
  }

  let lensDisplay = "none";
  if (zoomable) {
    lensDisplay = "block";
  }

  return (
    <>
      {/* Lớp phủ bắt sự kiện chuột trên toàn bộ trang ảnh */}
      <div
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onMouseMove={handleMouseMove}
        onPointerDown={(event) => {
          event.stopPropagation();
        }}
        className="absolute inset-0 z-40 cursor-zoom-in"
      />

      {/* Khung tròn kính lúp phóng to */}
      <div
        style={{
          display: lensDisplay,
          top: `${position.mouseY}px`,
          left: `${position.mouseX}px`,
          width: `${MAGNIFIER_SIZE}px`,
          height: `${MAGNIFIER_SIZE}px`,
        }}
        className="pointer-events-none absolute z-50 overflow-hidden border-2 rounded-full border-cyan-500 bg-white"
      >
        <div
          style={{
            left: `${position.x}px`,
            top: `${position.y}px`,
            width: `${imageSize.width * ZOOM_LEVEL}px`,
            height: `${imageSize.height * ZOOM_LEVEL}px`,
          }}
          className="absolute"
        >
          <img
            src={imageUrl}
            alt=""
            draggable={false}
            className="block h-full w-full max-w-none"
          />
          <BoxLayer
            details={details}
            page={page}
            selected={selected}
            editable={false}
          />
        </div>
      </div>
    </>
  );
}
