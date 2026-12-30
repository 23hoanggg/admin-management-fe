import { ShelfItem } from "../types/shelf";
import EditToolbar from "./EditToolbar";
import ItemCard from "./ItemCard";
import SearchBar from "./SearchBar";

interface InfoListProps {
  items: ShelfItem[];
  hoveredId: string | null;
  selectedId: string | null;
  onHover: (id: string | null) => void;
  onSelect: (id: string | null) => void;
  onSave: () => void;
  onCancel: () => void;
  onEditInfo: (id: string) => void;
  isSaving?: boolean;
  query: string;
  onQueryChange: (value: string) => void;
  matchedIds: Set<string> | null;
  canEdit: boolean;
}

export default function InfoList({
  items,
  hoveredId,
  selectedId,
  onHover,
  onSelect,
  onSave,
  onCancel,
  onEditInfo,
  isSaving = false,
  query,
  onQueryChange,
  matchedIds,
  canEdit,
}: InfoListProps) {
  const isEditingSelected = Boolean(selectedId) && canEdit;

  let displayItems: ShelfItem[] = items;
  if (isEditingSelected) {
    displayItems = items.filter((item) => {
      return item.id === selectedId;
    });
  } else if (matchedIds) {
    displayItems = items.filter((item) => {
      return matchedIds.has(item.id);
    });
  }

  let emptyMessage = "No items yet.";
  if (query.trim() !== "") {
    emptyMessage = `No product match "${query}"`;
  }

  return (
    <div className="w-full md:w-80 lg:w-96 p-3 md:p-4 flex flex-col gap-2 overflow-y-auto h-full md:h-full max-h-125 md:max-h-none border-l border-border bg-card text-card-foreground">
      {isEditingSelected ? (
        <EditToolbar
          totalCount={items.length}
          isSaving={isSaving}
          onSave={onSave}
          onCancel={onCancel}
        />
      ) : (
        <SearchBar
          query={query}
          onQueryChange={onQueryChange}
          isFiltering={matchedIds !== null}
          resultCount={displayItems.length}
          totalCount={items.length}
        />
      )}

      <div className="space-y-2 overflow-y-auto">
        {!selectedId && displayItems.length === 0 && (
          <p className="text-sm text-muted-foreground text-center py-6">
            {emptyMessage}
          </p>
        )}

        {displayItems.map((item) => {
          return (
            <ItemCard
              key={item.id}
              item={item}
              isSelected={selectedId === item.id}
              isHovered={hoveredId === item.id}
              onHover={onHover}
              onSelect={onSelect}
              onEditInfo={onEditInfo}
              canEdit={canEdit}
            />
          );
        })}
      </div>
    </div>
  );
}
