import type { ChangeEvent } from "react";

interface SearchBarProps {
  query: string;
  onQueryChange: (value: string) => void;
  isFiltering: boolean;
  resultCount: number;
  totalCount: number;
}

export default function SearchBar({
  query,
  onQueryChange,
  isFiltering,
  resultCount,
  totalCount,
}: SearchBarProps) {
  function handleInputChange(event: ChangeEvent<HTMLInputElement>) {
    onQueryChange(event.target.value);
  }

  function handleClearClick() {
    onQueryChange("");
  }

  let statusText = `Total: ${totalCount} products`;
  if (isFiltering) {
    statusText = `${resultCount} / ${totalCount} shelves`;
  }

  return (
    <div className="pb-2 mb-1 border-b border-border flex flex-col gap-2 sticky top-0 bg-card z-10">
      <div className="relative">
        <input
          type="text"
          value={query}
          onChange={handleInputChange}
          placeholder="Search by name or shelf number..."
          className="w-full px-3 py-1.5 pr-8 text-sm border border-input bg-input-background text-input-foreground placeholder:text-placeholder rounded-md outline-none focus:border-ring"
        />
        {query && (
          <button
            type="button"
            onClick={handleClearClick}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground text-sm"
          >
            ✕
          </button>
        )}
      </div>
      <div className="text-xs text-muted-foreground font-medium">
        {statusText}
      </div>
    </div>
  );
}
