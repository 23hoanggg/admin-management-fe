import type { CSSProperties } from "react";
import type { BoxCoord, Point, ResizeCorner } from "../types/pdf";

export const MIN_BOX_SIZE = 0.01;

interface PointerClientPosition {
  clientX: number;
  clientY: number;
}

// coord -> css %
export function boxToStyle(coord: BoxCoord): CSSProperties {
  const x = coord[0];
  const y = coord[1];
  const width = coord[2];
  const height = coord[3];

  return {
    left: `${x * 100}%`,
    top: `${y * 100}%`,
    width: `${width * 100}%`,
    height: `${height * 100}%`,
  };
}

// Chuyển tọa độ chuột trên màn hình sang tỷ lệ 0..1 so với kích thước ảnh
export function mouseToRatio(
  event: PointerClientPosition,
  imageElement: HTMLElement,
): Point {
  const rect = imageElement.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) {
    return { x: 0, y: 0 };
  }

  return {
    x: (event.clientX - rect.left) / rect.width,
    y: (event.clientY - rect.top) / rect.height,
  };
}

function clamp(value: number, min: number, max: number): number {
  if (value < min) {
    return min;
  }

  if (value > max) {
    return max;
  }

  return value;
}

// keo goc (resize)
export function resizeBox(
  start: BoxCoord,
  corner: ResizeCorner,
  dx: number,
  dy: number,
): BoxCoord {
  const x = start[0];
  const y = start[1];
  const width = start[2];
  const height = start[3];

  let left = x;
  let top = y;
  let right = x + width;
  let bottom = y + height;

  const isLeftCorner = corner === "top-left" || corner === "bottom-left";
  if (isLeftCorner) {
    left = clamp(left + dx, 0, right - MIN_BOX_SIZE);
  } else {
    right = clamp(right + dx, left + MIN_BOX_SIZE, 1);
  }

  const isTopCorner = corner === "top-left" || corner === "top-right";
  if (isTopCorner) {
    top = clamp(top + dy, 0, bottom - MIN_BOX_SIZE);
  } else {
    bottom = clamp(bottom + dy, top + MIN_BOX_SIZE, 1);
  }

  return [left, top, right - left, bottom - top];
}

// keo box
export function moveBox(start: BoxCoord, dx: number, dy: number): BoxCoord {
  const x = start[0];
  const y = start[1];
  const width = start[2];
  const height = start[3];

  const newX = clamp(x + dx, 0, 1 - width);
  const newY = clamp(y + dy, 0, 1 - height);

  return [newX, newY, width, height];
}

// tao box tu 2 diem
export function createBox(start: Point, end: Point): BoxCoord {
  const left = clamp(Math.min(start.x, end.x), 0, 1);
  const right = clamp(Math.max(start.x, end.x), 0, 1);
  const top = clamp(Math.min(start.y, end.y), 0, 1);
  const bottom = clamp(Math.max(start.y, end.y), 0, 1);

  return [left, top, right - left, bottom - top];
}

// box < min size
export function isTooSmall(coord: BoxCoord): boolean {
  const width = coord[2];
  const height = coord[3];
  return width < MIN_BOX_SIZE || height < MIN_BOX_SIZE;
}
