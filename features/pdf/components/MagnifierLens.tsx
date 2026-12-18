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
  // console.log(position);

  const handleMouseEnter = (e: MouseEvent<HTMLDivElement>) => {
    const { width, height } = e.currentTarget.getBoundingClientRect();
    // console.log("height-width: ", height, width);
    setImageSize({ width, height });
    setZoomable(true);
    updatePosition(e);
  };

  const handleMouseLeave = () => {
    setZoomable(false);
  };

  const handleMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    updatePosition(e);
  };

  const updatePosition = (e: MouseEvent<HTMLDivElement>) => {
    const { left, top } = e.currentTarget.getBoundingClientRect();
    console.log(left, top);
    const x = e.clientX - left;
    const y = e.clientY - top;
    // console.log(x, y);

    setPosition({
      x: -x * ZOOM_LEVEL + MAGNIFIER_SIZE / 2,
      y: -y * ZOOM_LEVEL + MAGNIFIER_SIZE / 2,
      mouseX: x - MAGNIFIER_SIZE / 2,
      mouseY: y - MAGNIFIER_SIZE / 2,
    });
  };

  return (
    <>
      {/* overlay page */}
      <div
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        onMouseMove={handleMouseMove}
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute inset-0 z-40 cursor-zoom-in"
      />

      {/* zoom lens */}
      <div
        style={{
          display: zoomable ? "block" : "none",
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
