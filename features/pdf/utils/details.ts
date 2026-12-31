import type { BoxCoord, PdfDetail } from "../types/pdf";

export function createBoxKey(): string {
  if (
    typeof crypto !== "undefined" &&
    typeof crypto.randomUUID === "function"
  ) {
    return crypto.randomUUID().slice(0, 8);
  }
  return Math.random().toString(36).slice(2, 10);
}

export function getEditableDetails(details: PdfDetail[]): PdfDetail[] {
  const ngDetails = details.filter((detail) => {
    return (
      !detail.isAdded && detail.overall !== "OK" && detail.boxes.length > 0
    );
  });
  const addedBoxes = details.filter((detail) => {
    return detail.isAdded;
  });
  return [...ngDetails, ...addedBoxes];
}

export function getBoxName(detail: PdfDetail): string {
  if (detail.isAdded) {
    return `${detail.outputKey}`;
  }
  return detail.outputKey;
}

// Cập nhật tọa độ của một box cụ thể trong danh sách detail
export function updateDetailBoxCoord(
  details: PdfDetail[],
  outputKey: string,
  boxIndex: number,
  coord: BoxCoord,
): PdfDetail[] {
  return details.map((detail) => {
    if (detail.outputKey !== outputKey) {
      return detail;
    }

    const boxes = detail.boxes.map((box, index) => {
      if (index !== boxIndex) {
        return box;
      }
      return { coord: coord, pageId: box.pageId };
    });
    return { ...detail, boxes: boxes };
  });
}

export function removeDetailBox(
  details: PdfDetail[],
  outputKey: string,
  boxIndex: number,
): PdfDetail[] {
  const result: PdfDetail[] = [];
  for (const detail of details) {
    if (detail.outputKey !== outputKey) {
      result.push(detail);
      continue;
    }
    if (detail.isAdded) {
      continue;
    }
    const boxes = detail.boxes.filter((_box, index) => {
      return index !== boxIndex;
    });
    result.push({ ...detail, boxes: boxes });
  }
  return result;
}
