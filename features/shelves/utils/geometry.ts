import { BoundingBox, Point, Polygon } from "../types/shelf";

// Chuyển đổi hình chữ nhật [x, y, width, height] thành 4 đỉnh theo chiều kim đồng hồ
export function bboxToPolygon(bbox: BoundingBox): Polygon {
  const x = bbox[0];
  const y = bbox[1];
  const width = bbox[2];
  const height = bbox[3];

  return [
    { x: x, y: y },
    { x: x + width, y: y },
    { x: x + width, y: y + height },
    { x: x, y: y + height },
  ];
}

// Giới hạn tọa độ điểm nằm trong phạm vi kích thước ảnh [0..width, 0..height]
export function clampPoint(
  point: Point,
  imageWidth: number,
  imageHeight: number,
): Point {
  const x = point.x;
  const y = point.y;

  const clampedX = Math.max(0, Math.min(imageWidth, x));
  const clampedY = Math.max(0, Math.min(imageHeight, y));

  return {
    x: clampedX,
    y: clampedY,
  };
}

// Tịnh tiến toàn bộ đa giác theo (dx, dy) nhưng không cho vượt ra ngoài biên ảnh
export function translatePolygonWithinBounds(
  polygon: Polygon,
  dx: number,
  dy: number,
  imageWidth: number,
  imageHeight: number,
): Polygon {
  const xValues = polygon.map((point) => {
    return point.x;
  });
  const yValues = polygon.map((point) => {
    return point.y;
  });

  const minX = Math.min(...xValues);
  const maxX = Math.max(...xValues);
  const minY = Math.min(...yValues);
  const maxY = Math.max(...yValues);

  // Tính khoảng dịch chuyển tối đa được phép trên trục X và trục Y
  const allowedDx = Math.max(-minX, Math.min(dx, imageWidth - maxX));
  const allowedDy = Math.max(-minY, Math.min(dy, imageHeight - maxY));

  const translatedPoints = polygon.map((point) => {
    return {
      x: point.x + allowedDx,
      y: point.y + allowedDy,
    };
  });

  return translatedPoints as Polygon;
}
