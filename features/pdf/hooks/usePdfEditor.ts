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

  // Ưu tiên dùng bản nháp (draft) nếu người dùng đã chỉnh sửa, ngược lại dùng dữ liệu gốc
  let shownDetails = baseDetails;
  if (draft !== null) {
    shownDetails = draft;
  }

  const listDetails = shownDetails.filter((detail) => {
    return detail.boxes.length > 0;
  });

  let selectedKey: string | null = null;
  if (selected !== null) {
    selectedKey = selected.outputKey;
  }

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

  // Cập nhật tọa độ khi kéo hoặc đổi kích thước box
  function handleChangeBox(
    outputKey: string,
    index: number,
    coord: BoxCoord,
  ): void {
    if (saveMutation.isPending) {
      return;
    }
    const nextDetails = updateDetailBoxCoord(
      shownDetails,
      outputKey,
      index,
      coord,
    );
    setDraft(nextDetails);
  }

  // Thêm một box mới do người dùng vẽ tay
  function handleAddBox(coord: BoxCoord): void {
    if (saveMutation.isPending) {
      return;
    }
    const newBox: PdfDetail = {
      outputKey: createBoxKey(),
      overall: "NG",
      text: [],
      boxes: [{ coord: coord, pageId: currentPage - 1 }],
      isAdded: true,
    };
    // Sao chép toàn bộ phần tử trong shownDetails và nối thêm newBox vào cuối mảng
    setDraft([...shownDetails, newBox]);
    setSelected({ outputKey: newBox.outputKey, index: 0 });
    setMode("view");
  }

  // Xóa một box khỏi danh sách nháp
  function handleDeleteBox(outputKey: string, index: number): void {
    if (saveMutation.isPending) {
      return;
    }
    const remaining = removeDetailBox(shownDetails, outputKey, index);
    setDraft(remaining);
    setSelected(null);
  }

  // Chọn card ở danh sách bên phải và tự động chuyển tới trang chứa box đó
  function handleSelectCard(outputKey: string): void {
    setMode("view");

    const targetDetail = shownDetails.find((detail) => {
      return detail.outputKey === outputKey;
    });
    if (targetDetail !== undefined && targetDetail.boxes.length > 0) {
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
    setSelected({ outputKey: outputKey, index: 0 });
  }

  const saveMutation = useMutation({
    mutationFn: async () => {
      if (draft === null) {
        return;
      }

      const requests: Promise<void>[] = [];

      const runpodDetails = draft.filter((detail) => {
        return !detail.isAdded;
      });
      for (const detail of runpodDetails) {
        const original = baseDetails.find((item) => {
          return !item.isAdded && item.outputKey === detail.outputKey;
        });
        let originalBoxes: PdfDetail["boxes"] | undefined = undefined;
        if (original !== undefined) {
          originalBoxes = original.boxes;
        }
        if (JSON.stringify(detail.boxes) !== JSON.stringify(originalBoxes)) {
          requests.push(
            updatePdfDetail(conversionId, detail.outputKey, detail.boxes),
          );
        }
      }

      const addedBoxes = draft.filter((detail) => {
        return detail.isAdded;
      });
      const originalAdded = baseDetails.filter((detail) => {
        return detail.isAdded;
      });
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

  // Kích hoạt lưu các thay đổi lên server
  function handleSave(): void {
    saveMutation.mutate();
  }

  // Hủy toàn bộ thay đổi chưa lưu
  function handleCancel(): void {
    setDraft(null);
    setSelected(null);
    setMode("view");
    saveMutation.reset();
  }

  return {
    currentPage: currentPage,
    mode: mode,
    zoom: zoom,
    selected: selected,
    selectedKey: selectedKey,
    hoveredKey: hoveredKey,
    shownDetails: shownDetails,
    listDetails: listDetails,
    hasUnsavedChanges: hasUnsavedChanges,
    isSaving: saveMutation.isPending,
    saveError: saveMutation.error,
    setSelected: setSelected,
    setHoveredKey: setHoveredKey,
    goToPage: goToPage,
    toggleMode: toggleMode,
    zoomOut: zoomOut,
    zoomIn: zoomIn,
    resetZoom: resetZoom,
    handleChangeBox: handleChangeBox,
    handleAddBox: handleAddBox,
    handleDeleteBox: handleDeleteBox,
    handleSelectCard: handleSelectCard,
    handleSave: handleSave,
    handleCancel: handleCancel,
  };
}
