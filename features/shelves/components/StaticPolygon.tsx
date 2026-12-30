import { Point } from "../types/shelf";

interface StaticPolygonProps {
  points: Point[];
  shelfDigit: string;
  itemId: string;
  isHovered: boolean;
  isMatched?: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
}

export default function StaticPolygon({
  points,
  shelfDigit,
  itemId,
  isHovered,
  isMatched = false,
  onHover,
  onSelect,
}: StaticPolygonProps) {
  if (points.length === 0) {
    return null;
  }

  const pointsString = points
    .map((point) => {
      return `${point.x},${point.y}`;
    })
    .join(" ");

  let strokeColor = "#ef4444";
  let fillColor = "transparent";
  if (isHovered) {
    strokeColor = "#00FF7F";
    fillColor = "rgba(34, 197, 94, 0.25)";
  } else if (isMatched) {
    strokeColor = "#2C2CFF";
    fillColor = "rgba(59, 130, 246, 0.25)";
  }

  function handleMouseEnter() {
    onHover(itemId);
  }

  function handleMouseLeave() {
    onHover(null);
  }

  function handleClick() {
    onSelect(itemId);
  }

  return (
    <g
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleClick}
      className="cursor-pointer"
    >
      <polygon
        points={pointsString}
        fill={fillColor}
        stroke={strokeColor}
        strokeWidth="16"
      />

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
    </g>
  );
}
