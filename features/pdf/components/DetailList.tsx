import { PdfDetail } from "../types/pdf";
import DetailCard from "./DetailCard";

interface DetailListProps {
  details: PdfDetail[];
  hoveredKey: string | null;
  selectedKey: string | null;
  onHover: (key: string | null) => void;
  onSelect: (key: string) => void;
}

// Danh sách thẻ chi tiết bên phải
export default function DetailList({
  details,
  hoveredKey,
  selectedKey,
  onHover,
  onSelect,
}: DetailListProps) {
  if (details.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        No NG items
      </p>
    );
  }

  return (
    <>
      {details.map((detail) => {
        return (
          <DetailCard
            key={detail.outputKey}
            detail={detail}
            isHovered={hoveredKey === detail.outputKey}
            isSelected={selectedKey === detail.outputKey}
            onHover={onHover}
            onSelect={onSelect}
          />
        );
      })}
    </>
  );
}
