"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  type PdfPage,
  pdfPageUrl,
  saveAddedBoxes,
  updatePdfDetail,
} from "@/app/lib/api/pdf";
import type { BoxCoord, PdfDetail, SelectedBox } from "../types/pdf";
import {
  createBoxKey,
  getEditableDetails,
  removeDetailBox,
  updateDetailBoxCoord,
} from "../utils/details";
import PageImage from "./PageImage";
import PageThumbnail from "./PageThumbnail";
import DetailList from "./DetailList";
import SaveBar from "./SaveBar";

const MAX_ZOOM = 300;
const MIN_ZOOM = 50;
const ZOOM_STEP = 25;

interface PdfViewerProps {
  conversionId: string;
  pages: PdfPage[];
  details: PdfDetail[];
}

export default function PdfViewer({
  conversionId,
  pages,
  details,
}: PdfViewerProps) {
  const queryClient = useQueryClient();

  const [currentPage, setCurrentPage] = useState(1);
  const [isDrawing, setIsDrawing] = useState(false);
  const [selected, setSelected] = useState<SelectedBox | null>(null);
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [draft, setDraft] = useState<PdfDetail[] | null>(null);
  const [zoom, setZoom] = useState(100);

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

  const baseDetails = getEditableDetails(details);

  let shownDetails = baseDetails;
  if (draft !== null) {
    shownDetails = draft;
  }

  // cot list
  const listDetails = shownDetails.filter((detail) => detail.boxes.length > 0);

  let selectedKey: string | null = null;
  if (selected !== null) {
    selectedKey = selected.outputKey;
  }

  const hasUnsavedChanges = draft !== null;

  function goToPage(nextPage: number): void {
    if (nextPage < 1 || nextPage > pages.length) {
      return;
    }
    setCurrentPage(nextPage);
    setIsDrawing(false);
    setSelected(null);
    setHoveredKey(null);
  }

  function toggleDrawing(): void {
    const nextDrawing = !isDrawing;
    setIsDrawing(nextDrawing);
    if (nextDrawing) {
      setSelected(null);
    }
  }

  // keo / resize 1 box
  function handleChangeBox(
    outputKey: string,
    index: number,
    coord: BoxCoord,
  ): void {
    const nextDetails = updateDetailBoxCoord(
      shownDetails,
      outputKey,
      index,
      coord,
    );
    setDraft(nextDetails);
  }

  // draw box
  function handleAddBox(coord: BoxCoord): void {
    const newBox: PdfDetail = {
      outputKey: createBoxKey(),
      overall: "NG",
      text: [],
      boxes: [{ coord, pageId: currentPage - 1 }],
      isAdded: true,
    };
    setDraft([...shownDetails, newBox]);
    setSelected({ outputKey: newBox.outputKey, index: 0 });
    setIsDrawing(false);
  }

  // delete box
  function handleDeleteBox(outputKey: string, index: number): void {
    const remaining = removeDetailBox(shownDetails, outputKey, index);
    setDraft(remaining);
    setSelected(null);
  }

  // click card
  function handleSelectCard(outputKey: string): void {
    setIsDrawing(false);

    const targetDetail = shownDetails.find(
      (detail) => detail.outputKey === outputKey,
    );
    if (targetDetail && targetDetail.boxes.length > 0) {
      const targetPage = targetDetail.boxes[0].pageId + 1;
      if (
        targetPage !== currentPage &&
        targetPage >= 1 &&
        targetPage <= pages.length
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

  // save
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (draft === null) {
        return;
      }

      // box runpod
      const runpodDetails = draft.filter((detail) => !detail.isAdded);
      for (const detail of runpodDetails) {
        await updatePdfDetail(conversionId, detail.outputKey, detail.boxes);
      }

      // box added
      const addedBoxes = draft.filter((detail) => detail.isAdded);
      await saveAddedBoxes(conversionId, addedBoxes);
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["pdf", "detail", conversionId],
      });
      setDraft(null);
      setSelected(null);
    },
  });

  // click cancel
  function handleCancel(): void {
    setDraft(null);
    setSelected(null);
    setIsDrawing(false);
    saveMutation.reset();
  }

  const totalPages = pages.length;
  if (totalPages === 0) {
    return null;
  }

  const imageUrl = pdfPageUrl(conversionId, currentPage);

  let drawButtonText = "Add Box";
  if (isDrawing) {
    drawButtonText = "Cancel";
  }

  return (
    <section className="panel flex min-h-0 flex-1 flex-col">
      <div className="panel-header">
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn btn-sm"
            disabled={currentPage === 1}
            onClick={() => goToPage(currentPage - 1)}
          >
            Previous
          </button>
          <span className="text-sm">
            Page {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            className="btn btn-sm"
            disabled={currentPage === totalPages}
            onClick={() => goToPage(currentPage + 1)}
          >
            Next
          </button>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            className="btn btn-sm"
            disabled={zoom <= MIN_ZOOM}
            onClick={zoomOut}
          >
            -
          </button>
          <button
            type="button"
            className="btn btn-sm min-w-14"
            onClick={() => setZoom(100)}
          >
            {zoom}%
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={zoom >= MAX_ZOOM}
            onClick={zoomIn}
          >
            +
          </button>
        </div>

        <div className="flex gap-2">
          <a
            href={imageUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-sm"
          >
            Open full size
          </a>
          <button type="button" className="btn btn-sm" onClick={toggleDrawing}>
            {drawButtonText}
          </button>
        </div>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* thumbnail */}
        <div className="w-24 shrink-0 space-y-2 overflow-y-auto border-r bg-muted p-2">
          {pages.map((page) => (
            <button
              key={page.pageNumber}
              type="button"
              onClick={() => goToPage(page.pageNumber)}
              className="block w-full text-center text-xs"
            >
              <PageThumbnail
                conversionId={conversionId}
                pageNumber={page.pageNumber}
                isCurrent={page.pageNumber === currentPage}
              />
              {page.pageNumber}
            </button>
          ))}
        </div>

        <div className="flex min-w-0 flex-1">
          <PageImage
            imageUrl={imageUrl}
            page={currentPage}
            details={shownDetails}
            hoveredKey={hoveredKey}
            selected={selected}
            onHover={setHoveredKey}
            onSelect={setSelected}
            onChangeBox={handleChangeBox}
            isDrawing={isDrawing}
            onAddBox={handleAddBox}
            onDeleteBox={handleDeleteBox}
            zoom={zoom}
          />

          <div className="w-72 shrink-0 space-y-2 overflow-y-auto border-l bg-card p-2 xl:w-80">
            {hasUnsavedChanges && (
              <SaveBar
                isSaving={saveMutation.isPending}
                error={saveMutation.error}
                onSave={() => saveMutation.mutate()}
                onCancel={handleCancel}
              />
            )}

            <DetailList
              details={listDetails}
              hoveredKey={hoveredKey}
              selectedKey={selectedKey}
              onHover={setHoveredKey}
              onSelect={handleSelectCard}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
