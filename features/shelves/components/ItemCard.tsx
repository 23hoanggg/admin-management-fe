import type { MouseEvent } from "react";
import { ShelfItem } from "../types/shelf";

interface ItemCardProps {
  item: ShelfItem;
  isSelected: boolean;
  isHovered: boolean;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
  onEditInfo: (id: string) => void;
  canEdit: boolean;
}

export default function ItemCard({
  item,
  isSelected,
  isHovered,
  onHover,
  onSelect,
  onEditInfo,
  canEdit,
}: ItemCardProps) {
  const id = item.id;

  let cardStateClass = "border-border hover:border-input";
  if (isSelected) {
    cardStateClass = "bg-green-100 border-green-500";
  } else if (isHovered) {
    cardStateClass = "bg-green-50 border-green-400";
  }

  let displayName = item.name;
  if (!displayName) {
    displayName = "Unknown Item";
  }

  function handleMouseEnter() {
    onHover(id);
  }

  function handleMouseLeave() {
    onHover(null);
  }

  function handleCardClick() {
    if (isSelected) {
      onSelect(null);
    } else {
      onSelect(id);
    }
  }

  function handleEditInfoClick(event: MouseEvent<HTMLButtonElement>) {
    event.stopPropagation();
    onEditInfo(id);
  }

  return (
    <div
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onClick={handleCardClick}
      className={`p-3 rounded-md border cursor-pointer transition-colors ${cardStateClass}`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold text-sm text-foreground">
          Shelf: {item.shelfDigit}
        </span>
        <div className="flex items-center gap-2">
          {canEdit && isSelected && (
            <span className="text-xs font-medium text-muted-foreground border px-1.5 py-0.5 rounded tabular-nums">
              Editing
            </span>
          )}
          {canEdit && (
            <button
              type="button"
              onClick={handleEditInfoClick}
              className="text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              Edit info
            </button>
          )}
        </div>
      </div>

      <div className="text-sm text-foreground mt-1 font-medium">
        Name: {displayName}
      </div>
    </div>
  );
}
