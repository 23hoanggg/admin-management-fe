import { useRef } from "react";
import {
  ImageInfo,
  ShelfItem,
  Point,
  Polygon,
  PolygonDraft,
} from "../types/shelf";
import StaticPolygon from "./StaticPolygon";
import EditablePolygon from "./EditablePolygon";
import { bboxToPolygon } from "../utils/geometry";

type PolygonState = "normal" | "matched" | "dimmed";

function getPolygonState(
  id: string,
  selectedId: string | null,
  matchedIds: Set<string> | null,
): PolygonState {
  if (selectedId !== null) {
    return "dimmed";
  }
  if (matchedIds === null) {
    return "normal";
  }
  if (matchedIds.has(id)) {
    return "matched";
  }
  return "dimmed";
}

interface ImageAreaProps {
  items: ShelfItem[];
  hoveredId: string | null;
  selectedId: string | null;
  draft: PolygonDraft | null;
  image: ImageInfo;
  matchedIds: Set<string> | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
  onDraftChange: (points: Polygon) => void;
}

export default function ImageArea({
  items,
  hoveredId,
  selectedId,
  draft,
  image,
  matchedIds,
  onHover,
  onSelect,
  onDraftChange,
}: ImageAreaProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  function getSvgPoint(clientX: number, clientY: number): Point {
    if (!svgRef.current) {
      return { x: 0, y: 0 };
    }

    const point = svgRef.current.createSVGPoint();
    point.x = clientX;
    point.y = clientY;

    const ctm = svgRef.current.getScreenCTM();
    if (!ctm) {
      return { x: 0, y: 0 };
    }

    const transformed = point.matrixTransform(ctm.inverse());
    return { x: transformed.x, y: transformed.y };
  }

  let editingId: string | null = null;
  if (draft !== null) {
    editingId = selectedId;
  }

  const unselectedItems = items.filter((item) => {
    return Boolean(item.id) && item.id !== editingId;
  });

  let selectedItem: ShelfItem | undefined = undefined;
  if (editingId !== null) {
    selectedItem = items.find((item) => {
      return item.id === editingId;
    });
  }

  return (
    <div className="relative flex-1 bg-muted p-2 flex items-center justify-center overflow-auto h-[50vh] sm:h-[55vh] md:h-full w-full">
      <div className="relative h-full transition-all duration-150">
        <svg
          ref={svgRef}
          viewBox={`0 0 ${image.width} ${image.height}`}
          className="w-full h-full block"
        >
          <image
            href={image.src}
            width={image.width}
            height={image.height}
            preserveAspectRatio="none"
            className="pointer-events-none"
          />

          {/* Unselected items rendered first */}
          {unselectedItems.map((item) => {
            let points: Polygon;
            if (item.polygon.length === 4) {
              points = item.polygon;
            } else {
              points = bboxToPolygon(item.bbox);
            }

            const state = getPolygonState(item.id, editingId, matchedIds);
            let opacity = 1;
            let pointerEvents: "none" | "auto" = "auto";
            if (state === "dimmed") {
              opacity = 0.1;
              pointerEvents = "none";
            }

            return (
              <g key={item.id} opacity={opacity} pointerEvents={pointerEvents}>
                <StaticPolygon
                  points={points}
                  shelfDigit={item.shelfDigit}
                  itemId={item.id}
                  isHovered={hoveredId === item.id}
                  isMatched={state === "matched"}
                  onHover={onHover}
                  onSelect={onSelect}
                />
              </g>
            );
          })}

          {/* Selected / Editable item rendered last (highest z-order) */}
          {selectedItem && draft && (
            <EditablePolygon
              key={selectedItem.id}
              points={draft.points}
              shelfDigit={selectedItem.shelfDigit}
              imageWidth={image.width}
              imageHeight={image.height}
              getSvgPoint={getSvgPoint}
              onChange={onDraftChange}
            />
          )}
        </svg>
      </div>
    </div>
  );
}
