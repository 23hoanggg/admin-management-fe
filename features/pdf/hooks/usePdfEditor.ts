import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { saveAddedBoxes, updatePdfDetail } from "../api/pdf";
import type {
  BoxCoord,
  PdfDetail,
  SelectedBox,
  ViewerMode,
} from "../types/pdf";
import {
  createBoxKey,
  getEditableDetails,
  removeDetailBox,
  updateDetailBoxCoord,
} from "../utils/details";

export const MIN_ZOOM = 50;
export const MAX_ZOOM = 300;
export const ZOOM_STEP = 25;

export function usePdfEditor(
  conversionId: string,
  totalPages: number,
  details: PdfDetail[],
) {
  const queryClient = useQueryClient();

  const [currentPage, setCurrentPage] = useState(1);
  const [mode, setMode] = useState<ViewerMode>("view");
  const [zoom, setZoom] = useState(100);
  const [selected, setSelected] = useState<SelectedBox | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<PdfDetail[] | null>(null);

  const baseDetails = getEditableDetails(details);
  const shownDetails = draft ?? baseDetails;
  const listDetails = shownDetails.filter((detail) => detail.boxes.length > 0);
  const selectedKey = selected?.outputKey ?? null;
  const hasUnsavedChanges = draft !== null;

  useEffect(() => {
    if (!hasUnsavedChanges) {
      return;
    }

    function handleBeforeUnload(event: BeforeUnloadEvent): void {
      event.preventDefault();
    }

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);

  // chuyen trang
  function goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > totalPages) {
      return;
    }
    setCurrentPage(nextPage);
    setMode("view");
    setSelected(null);
    setHoveredKey(null);
  }

  // chon mode
  function toggleMode(target: "draw" | "magnify"): void {
    if (mode === target) {
      setMode("view");
      return;
    }

    setMode(target);
    if (target === "draw") {
      setSelected(null);
    }
    if (target === "magnify") {
      setHoveredKey(null);
    }
  }

  // logic zoom
  function zoomOut(): void {
    if (zoom > MIN_ZOOM) {
      setZoom(zoom - ZOOM_STEP);
    }
  }

  function zoomIn(): void {
    if (zoom < MAX_ZOOM) {
      setZoom(zoom + ZOOM_STEP);
    }
  }

  function resetZoom(): void {
    setZoom(100);
  }

  // resize box fn
  function handleChangeBox(
    outputKey: string,
    index: number,
    coord: BoxCoord,
  ): void {
    if (saveMutation.isPending) return;
    const nextDetails = updateDetailBoxCoord(
      shownDetails,
      outputKey,
      index,
      coord,
    );
    setDraft(nextDetails);
  }

  // add box fn
  function handleAddBox(coord: BoxCoord): void {
    if (saveMutation.isPending) return;
    const newBox: PdfDetail = {
      outputKey: createBoxKey(),
      overall: "NG",
      text: [],
      boxes: [{ coord, pageId: currentPage - 1 }],
      isAdded: true,
    };
    setDraft([...shownDetails, newBox]);
    setSelected({ outputKey: newBox.outputKey, index: 0 });
    setMode("view");
  }

  // delete box fn
  function handleDeleteBox(outputKey: string, index: number): void {
    if (saveMutation.isPending) return;
    const remaining = removeDetailBox(shownDetails, outputKey, index);
    setDraft(remaining);
    setSelected(null);
  }

  // click card = move to box page
  function handleSelectCard(outputKey: string): void {
    setMode("view");

    const targetDetail = shownDetails.find(
      (detail) => detail.outputKey === outputKey,
    );
    if (targetDetail && targetDetail.boxes.length > 0) {
      const targetPage = targetDetail.boxes[0].pageId + 1;
      if (
        targetPage !== currentPage &&
        targetPage >= 1 &&
        targetPage <= totalPages
      ) {
        setCurrentPage(targetPage);
      }
    }

    if (selected !== null && selected.outputKey === outputKey) {
      setSelected(null);
      return;
    }
    setSelected({ outputKey, index: 0 });
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (draft === null) {
        return;
      }

      const requests: Promise<void>[] = [];

      const runpodDetails = draft.filter((detail) => !detail.isAdded);
      for (const detail of runpodDetails) {
        const original = baseDetails.find(
          (item) => !item.isAdded && item.outputKey === detail.outputKey,
        );
        if (JSON.stringify(detail.boxes) !== JSON.stringify(original?.boxes)) {
          requests.push(
            updatePdfDetail(conversionId, detail.outputKey, detail.boxes),
          );
        }
      }

      const addedBoxes = draft.filter((detail) => detail.isAdded);
      const originalAdded = baseDetails.filter((detail) => detail.isAdded);
      if (JSON.stringify(addedBoxes) !== JSON.stringify(originalAdded)) {
        requests.push(saveAddedBoxes(conversionId, addedBoxes));
      }

      const results = await Promise.allSettled(requests);
      for (const result of results) {
        if (result.status === "rejected") {
          throw result.reason;
        }
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["pdf", "detail", conversionId],
      });
      setDraft(null);
      setSelected(null);
    },
    onError: () => {
      queryClient.invalidateQueries({
        queryKey: ["pdf", "detail", conversionId],
      });
    },
  });

  // click cancel
  function handleCancel(): void {
    setDraft(null);
    setSelected(null);
    setMode("view");
    saveMutation.reset();
  }

  return {
    currentPage,
    mode,
    zoom,
    selected,
    selectedKey,
    hoveredKey,
    shownDetails,
    listDetails,
    hasUnsavedChanges,
    isSaving: saveMutation.isPending,
    saveError: saveMutation.error,
    setSelected,
    setHoveredKey,
    goToPage,
    toggleMode,
    zoomOut,
    zoomIn,
    resetZoom,
    handleChangeBox,
    handleAddBox,
    handleDeleteBox,
    handleSelectCard,
    handleSave: () => saveMutation.mutate(),
    handleCancel,
  };
}
