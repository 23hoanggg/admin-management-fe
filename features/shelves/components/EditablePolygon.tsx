import React, { useState } from "react";
import { clampPoint, translatePolygonWithinBounds } from "../utils/geometry";
import { Point, Polygon } from "../types/shelf";

interface EditablePolygonProps {
  points: Polygon;
  shelfDigit: string;
  imageWidth: number;
  imageHeight: number;
  getSvgPoint: (clientX: number, clientY: number) => Point;
  onChange: (points: Polygon) => void;
}

export default function EditablePolygon({
  points,
  shelfDigit,
  imageWidth,
  imageHeight,
  getSvgPoint,
  onChange,
}: EditablePolygonProps) {
  const [draggingIndex, setDraggingIndex] = useState<number | null>(null);
  const [isDraggingPolygon, setIsDraggingPolygon] = useState(false);
  const [lastPointer, setLastPointer] = useState<Point | null>(null);

  function handleCornerPointerDown(
    index: number,
    event: React.PointerEvent<SVGCircleElement>,
  ) {
    event.stopPropagation();
    setDraggingIndex(index);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handleCornerPointerMove(
    event: React.PointerEvent<SVGCircleElement>,
  ) {
    if (draggingIndex === null) {
      return;
    }

    const svgCoords = getSvgPoint(event.clientX, event.clientY);
    const clampedPoint = clampPoint(svgCoords, imageWidth, imageHeight);

    const newPoints = [...points] as Polygon;
    newPoints[draggingIndex] = clampedPoint;
    onChange(newPoints);
  }

  function handleCornerPointerUp(event: React.PointerEvent<SVGCircleElement>) {
    if (draggingIndex === null) {
      return;
    }
    setDraggingIndex(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  function handlePolygonPointerDown(
    event: React.PointerEvent<SVGPolygonElement>,
  ) {
    event.stopPropagation();
    setIsDraggingPolygon(true);
    const startPoint = getSvgPoint(event.clientX, event.clientY);
    setLastPointer(startPoint);
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function handlePolygonPointerMove(
    event: React.PointerEvent<SVGPolygonElement>,
  ) {
    if (!isDraggingPolygon || !lastPointer) {
      return;
    }

    const currentPoint = getSvgPoint(event.clientX, event.clientY);
    const dx = currentPoint.x - lastPointer.x;
    const dy = currentPoint.y - lastPointer.y;

    const newPoints = translatePolygonWithinBounds(
      points,
      dx,
      dy,
      imageWidth,
      imageHeight,
    );

    onChange(newPoints);
    setLastPointer(currentPoint);
  }

  function handlePolygonPointerUp(
    event: React.PointerEvent<SVGPolygonElement>,
  ) {
    if (!isDraggingPolygon) {
      return;
    }
    setIsDraggingPolygon(false);
    setLastPointer(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }

  const pointsString = points
    .map((point) => {
      return `${point.x},${point.y}`;
    })
    .join(" ");

  return (
    <g>
      {/* Polygon */}
      <polygon
        points={pointsString}
        fill="rgba(34, 197, 94, 0.4)"
        stroke="#16a34a"
        strokeWidth="16"
        className="cursor-move touch-none"
        onPointerDown={handlePolygonPointerDown}
        onPointerMove={handlePolygonPointerMove}
        onPointerUp={handlePolygonPointerUp}
        onPointerCancel={handlePolygonPointerUp}
      />

      {/* Label */}
      <text
        x={points[0].x}
        y={Math.max(75, points[0].y - 20)}
        fill="white"
        stroke="black"
        strokeWidth="8"
        paintOrder="stroke fill"
        fontSize="85"
        fontWeight="bold"
        className="pointer-events-none select-none"
      >
        {shelfDigit}
      </text>

      {/* 4 Corners */}
      {points.map((point, index) => {
        return (
          <circle
            key={index}
            cx={point.x}
            cy={point.y}
            r="30"
            fill="white"
            stroke="red"
            strokeWidth="10"
            className="cursor-move touch-none"
            onPointerDown={(event) => {
              handleCornerPointerDown(index, event);
            }}
            onPointerMove={handleCornerPointerMove}
            onPointerUp={handleCornerPointerUp}
            onPointerCancel={handleCornerPointerUp}
          />
        );
      })}
    </g>
  );
}
