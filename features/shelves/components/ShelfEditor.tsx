"use client";

import { ImageInfo, PolygonDraft, ShelfItem } from "../types/shelf";
import { useShelfEditor } from "../hooks/useShelfEditor";
import ImageArea from "./ImageArea";
import InfoList from "./InfoList";
import EditItemModal from "./EditItemModal";

export interface ShelfEditorProps {
  image: ImageInfo;
  initialItems: ShelfItem[];
  jobId: string;
  canEdit: boolean;
}

export default function ShelfEditor({
  image,
  initialItems,
  jobId,
  canEdit,
}: ShelfEditorProps) {
  const editor = useShelfEditor(jobId, initialItems);

  // admin canEdit
  let selectedId: string | null = null;
  let draft: PolygonDraft | null = null;
  if (canEdit) {
    selectedId = editor.selectedId;
    draft = editor.draft;
  }

  function handleSelect(id: string | null) {
    if (!canEdit) {
      return;
    }
    editor.handleSelect(id);
  }

  return (
    <div className="flex flex-col md:flex-row h-full w-full p-2 md:p-4 gap-3 md:gap-4 overflow-y-auto md:overflow-hidden">
      {editor.saveError && !editor.infoItem && (
        <div
          role="alert"
          className="fixed top-4 right-4 z-50 flex items-center gap-3 rounded-md border bg-card px-4 py-2 text-sm text-destructive shadow-md"
        >
          <span>Save error: {editor.saveError}</span>
          <button
            type="button"
            aria-label="Close error"
            onClick={editor.clearSaveError}
            className="text-muted-foreground hover:text-foreground"
          >
            ✕
          </button>
        </div>
      )}

      <ImageArea
        items={editor.items}
        hoveredId={editor.hoveredId}
        selectedId={selectedId}
        draft={draft}
        image={image}
        matchedIds={editor.matchedIds}
        onHover={editor.setHoveredId}
        onSelect={handleSelect}
        onDraftChange={editor.handleDraftChange}
      />

      <InfoList
        items={editor.items}
        hoveredId={editor.hoveredId}
        selectedId={selectedId}
        isSaving={editor.isSaving}
        query={editor.query}
        onQueryChange={editor.setQuery}
        matchedIds={editor.matchedIds}
        onHover={editor.setHoveredId}
        onSelect={handleSelect}
        onSave={editor.handleSave}
        onCancel={editor.handleCancel}
        onEditInfo={editor.openInfo}
        canEdit={canEdit}
      />

      {canEdit && editor.infoItem && (
        <EditItemModal
          key={editor.infoItem.id}
          item={editor.infoItem}
          isSaving={editor.isSaving}
          error={editor.saveError}
          onSave={editor.handleSaveInfo}
          onClose={editor.closeInfo}
        />
      )}
    </div>
  );
}
