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

// Lọc danh sách các mục có thể chỉnh sửa (lỗi NG còn box và các box thêm tay)
export function getEditableDetails(details: PdfDetail[]): PdfDetail[] {
  // Bỏ qua các lỗi đã xóa hết box
  const ngDetails = details.filter((detail) => {
    return !detail.isAdded && detail.overall !== "OK" && detail.boxes.length > 0;
  });
  const addedBoxes = details.filter((detail) => {
    return detail.isAdded;
  });
  // Gộp mảng ngDetails và mảng addedBoxes thành một mảng mới
  return [...ngDetails, ...addedBoxes];
}

// Lấy tên hiển thị của box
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
    // Sao chép toàn bộ thuộc tính của detail và thay thế danh sách boxes mới
    return { ...detail, boxes: boxes };
  });
}

// Xóa một box khỏi danh sách detail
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
    // Sao chép toàn bộ thuộc tính của detail và cập nhật danh sách boxes còn lại
    result.push({ ...detail, boxes: boxes });
  }
  return result;
}
