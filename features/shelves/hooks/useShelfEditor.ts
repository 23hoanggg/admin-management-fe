import { useMemo, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { ShelfItem, Polygon, PolygonDraft } from "../types/shelf";
import { bboxToPolygon } from "../utils/geometry";
import { getMatchedIds } from "../utils/search";
import {
  type EditorData,
  updateJobItem,
  type UpdateItemInput,
} from "../api/editor";

export function useShelfEditor(jobId: string, items: ShelfItem[]) {
  const queryClient = useQueryClient();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PolygonDraft | null>(null);
  const [infoId, setInfoId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const matchedIds = useMemo(() => getMatchedIds(items, query), [items, query]);
  const infoItem = items.find((i) => i.id === infoId);

  const mutation = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateItemInput }) =>
      updateJobItem(jobId, id, input),
    onSuccess: (saved) => {
      queryClient.setQueryData<EditorData>(["jobs", jobId, "editor"], (old) => {
        if (!old) {
          return old;
        }

        const updatedItems = old.items.map((item) => {
          if (item.id === saved.id) {
            return saved;
          }
          return item;
        });

        return { ...old, items: updatedItems };
      });
      queryClient.invalidateQueries({ queryKey: ["jobs", jobId, "editor"] });
    },
  });

  const handleSelect = (id: string | null) => {
    if (id === null) {
      setSelectedId(null);
      setDraft(null);
      return;
    }
    const item = items.find((i) => i.id === id);
    if (!item) return;

    const points: Polygon =
      item.polygon.length === 4 ? item.polygon : bboxToPolygon(item.bbox);
    setSelectedId(id);
    setDraft({ itemId: id, points });
  };

  const handleDraftChange = (points: Polygon) => {
    setDraft((prev) => (prev ? { ...prev, points } : null));
  };

  const handleSave = () => {
    if (!draft) return;
    mutation.mutate(
      { id: draft.itemId, input: { polygon: draft.points } },
      {
        onSuccess: () => {
          setDraft(null);
          setSelectedId(null);
        },
      },
    );
  };

  const handleCancel = () => {
    mutation.reset();
    setDraft(null);
    setSelectedId(null);
  };

  const handleSaveInfo = (changes: { name: string; shelfDigit: string }) => {
    if (!infoId) return;
    mutation.mutate(
      { id: infoId, input: changes },
      { onSuccess: () => setInfoId(null) },
    );
  };

  const openInfo = (id: string) => {
    mutation.reset();
    setInfoId(id);
  };

  const closeInfo = () => {
    mutation.reset();
    setInfoId(null);
  };

  return {
    items,
    hoveredId,
    selectedId,
    draft,
    query,
    matchedIds,
    infoItem,
    isSaving: mutation.isPending,
    saveError: mutation.isError ? mutation.error.message : null,
    clearSaveError: () => mutation.reset(),
    setHoveredId,
    setQuery,
    openInfo,
    handleSelect,
    handleDraftChange,
    handleSave,
    handleCancel,
    handleSaveInfo,
    closeInfo,
  };
}
