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

// list detail items
export function getEditableDetails(details: PdfDetail[]): PdfDetail[] {
  // bo qua loi da xoa het box
  const ngDetails = details.filter(
    (detail) =>
      !detail.isAdded && detail.overall !== "OK" && detail.boxes.length > 0,
  );
  const addedBoxes = details.filter((detail) => detail.isAdded);
  return [...ngDetails, ...addedBoxes];
}

// box name
export function getBoxName(detail: PdfDetail): string {
  if (detail.isAdded) return `${detail.outputKey}`;
  return detail.outputKey;
}

// update detail box coord
export function updateDetailBoxCoord(
  details: PdfDetail[],
  outputKey: string,
  boxIndex: number,
  coord: BoxCoord,
): PdfDetail[] {
  return details.map((detail) => {
    if (detail.outputKey !== outputKey) return detail;

    const boxes = detail.boxes.map((box, index) => {
      if (index !== boxIndex) return box;
      return { coord, pageId: box.pageId };
    });
    return { ...detail, boxes };
  });
}

// delete box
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
    const boxes = detail.boxes.filter((_, index) => index !== boxIndex);
    result.push({ ...detail, boxes });
  }
  return result;
}
