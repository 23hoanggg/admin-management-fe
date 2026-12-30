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

interface UpdateJobItemParams {
  id: string;
  input: UpdateItemInput;
}

interface ItemInfoChanges {
  name: string;
  shelfDigit: string;
}

export function useShelfEditor(jobId: string, items: ShelfItem[]) {
  const queryClient = useQueryClient();
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [draft, setDraft] = useState<PolygonDraft | null>(null);
  const [infoId, setInfoId] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const matchedIds = useMemo(() => {
    return getMatchedIds(items, query);
  }, [items, query]);

  const infoItem = items.find((item) => {
    return item.id === infoId;
  });

  const mutation = useMutation({
    mutationFn: (params: UpdateJobItemParams) => {
      return updateJobItem(jobId, params.id, params.input);
    },
    onSuccess: (savedItem) => {
      queryClient.setQueryData<EditorData>(
        ["jobs", jobId, "editor"],
        (oldData) => {
          if (!oldData) {
            return oldData;
          }

          const updatedItems = oldData.items.map((item) => {
            if (item.id === savedItem.id) {
              return savedItem;
            }
            return item;
          });

          return { ...oldData, items: updatedItems };
        },
      );
      queryClient.invalidateQueries({ queryKey: ["jobs", jobId, "editor"] });
    },
  });

  function handleSelect(id: string | null) {
    if (id === null) {
      setSelectedId(null);
      setDraft(null);
      return;
    }

    const foundItem = items.find((item) => {
      return item.id === id;
    });
    if (!foundItem) {
      return;
    }

    let points: Polygon;
    if (foundItem.polygon.length === 4) {
      points = foundItem.polygon;
    } else {
      points = bboxToPolygon(foundItem.bbox);
    }

    setSelectedId(id);
    setDraft({ itemId: id, points: points });
  }

  function handleDraftChange(points: Polygon) {
    setDraft((previousDraft) => {
      if (!previousDraft) {
        return null;
      }
      return { ...previousDraft, points: points };
    });
  }

  function handleSave() {
    if (!draft) {
      return;
    }

    mutation.mutate(
      { id: draft.itemId, input: { polygon: draft.points } },
      {
        onSuccess: () => {
          setDraft(null);
          setSelectedId(null);
        },
      },
    );
  }

  function handleCancel() {
    mutation.reset();
    setDraft(null);
    setSelectedId(null);
  }

  function handleSaveInfo(changes: ItemInfoChanges) {
    if (!infoId) {
      return;
    }

    mutation.mutate(
      { id: infoId, input: changes },
      {
        onSuccess: () => {
          setInfoId(null);
        },
      },
    );
  }

  function openInfo(id: string) {
    mutation.reset();
    setInfoId(id);
  }

  function closeInfo() {
    mutation.reset();
    setInfoId(null);
  }

  function clearSaveError() {
    mutation.reset();
  }

  let saveError: string | null = null;
  if (mutation.isError) {
    saveError = mutation.error.message;
  }

  return {
    items: items,
    hoveredId: hoveredId,
    selectedId: selectedId,
    draft: draft,
    query: query,
    matchedIds: matchedIds,
    infoItem: infoItem,
    isSaving: mutation.isPending,
    saveError: saveError,
    clearSaveError: clearSaveError,
    setHoveredId: setHoveredId,
    setQuery: setQuery,
    openInfo: openInfo,
    handleSelect: handleSelect,
    handleDraftChange: handleDraftChange,
    handleSave: handleSave,
    handleCancel: handleCancel,
    handleSaveInfo: handleSaveInfo,
    closeInfo: closeInfo,
  };
}
