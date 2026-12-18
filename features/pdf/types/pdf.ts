export type BoxCoord = [number, number, number, number];

export interface PdfBox {
  coord: BoxCoord;
  pageId: number;
}

// muc runpod hoac box them tay
export interface PdfDetail {
  outputKey: string;
  overall: string;
  text: string[];
  boxes: PdfBox[];
  isAdded: boolean;
}

export interface SelectedBox {
  outputKey: string;
  index: number;
}

export type ResizeCorner =
  "top-left" | "top-right" | "bottom-left" | "bottom-right";

export type DragMode = "move" | ResizeCorner;

export type ViewerMode = "view" | "draw" | "magnify";

export interface Point {
  x: number;
  y: number;
}
