import type { PdfDetail } from "../types/pdf";
import { getBoxName } from "../utils/details";

interface DetailCardProps {
  detail: PdfDetail;
  isHovered: boolean;
  isSelected: boolean;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
}

// dang chon > hover > mac dinh
function getCardColorClass(isSelected: boolean, isHovered: boolean): string {
  if (isSelected) {
    return "border-blue-500 bg-blue-50";
  }
  if (isHovered) {
    return "border-green-400 bg-green-50";
  }
  return "border-border";
}

// Thẻ hiển thị thông tin một mục lỗi hoặc box thêm tay
export default function DetailCard({
  detail,
  isHovered,
  isSelected,
  onHover,
  onSelect,
}: DetailCardProps) {
  const colorClass = getCardColorClass(isSelected, isHovered);
  const title = getBoxName(detail);

  let status = detail.overall;
  if (detail.isAdded) {
    status = "Added";
  }

  return (
    <div
      onMouseEnter={() => {
        onHover(detail.outputKey);
      }}
      onMouseLeave={() => {
        onHover(null);
      }}
      onClick={() => {
        onSelect(detail.outputKey);
      }}
      className={`cursor-pointer rounded-md border p-3 transition-colors ${colorClass}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm font-bold">{title}</span>
        <span className="text-xs font-medium text-destructive">{status}</span>
      </div>

      {detail.text.map((line, index) => {
        return (
          <p key={index} className="mt-1 text-sm">
            {line}
          </p>
        );
      })}
    </div>
  );
}
