"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updatePdfDetail } from "@/app/lib/api/pdf";
import { BoxCoord, PdfDetail, SelectedBox } from "../types/pdf";
import PageImage from "./PageImage";
import DetailList from "./DetailList";
import SaveBar from "./SaveBar";

interface PdfViewerProps {
  conversionId: string;
  imageUrl: string;
  page: number;
  details: PdfDetail[];
}

export default function PdfViewer({
  conversionId,
  imageUrl,
  page,
  details,
}: PdfViewerProps) {
  const queryClient = useQueryClient();
  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [selected, setSelected] = useState<SelectedBox | null>(null);
  const [draft, setDraft] = useState<PdfDetail[] | null>(null);

  let shownDetails = details;
  if (draft) shownDetails = draft;

  const hasChanges = draft !== null;

  let selectedKey: string | null = null;
  if (selected) selectedKey = selected.outputKey;

  function updateBoxCoord(outputKey: string, index: number, coord: BoxCoord) {
    const newDetails = shownDetails.map((detail) => {
      if (detail.outputKey !== outputKey) return detail;

      const boxes = [...detail.boxes];
      boxes[index] = { ...boxes[index], coord };
      return { ...detail, boxes };
    });

    setDraft(newDetails);
  }

  function selectDetail(outputKey: string) {
    if (selected && selected.outputKey === outputKey) {
      setSelected(null);
      return;
    }
    setSelected({ outputKey, index: 0 });
  }

  const saveMutation = useMutation({
    mutationFn: async (draftDetails: PdfDetail[]) => {
      for (const detail of draftDetails) {
        await updatePdfDetail(conversionId, detail.outputKey, detail.boxes);
      }
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["pdf", "detail", conversionId],
      });
      setDraft(null);
    },
  });

  function save() {
    if (!draft) return;
    saveMutation.mutate(draft);
  }

  return (
    <div className="flex min-w-0 flex-1">
      <PageImage
        imageUrl={imageUrl}
        page={page}
        details={shownDetails}
        hoveredKey={hoveredKey}
        selected={selected}
        onHover={setHoveredKey}
        onSelect={setSelected}
        onChangeBox={updateBoxCoord}
      />

      <div className="w-80 shrink-0 space-y-2 overflow-y-auto border-l bg-card p-3 lg:w-96">
        {hasChanges && (
          <SaveBar
            isSaving={saveMutation.isPending}
            error={saveMutation.error}
            onSave={save}
            onCancel={() => setDraft(null)}
          />
        )}

        <DetailList
          details={shownDetails}
          hoveredKey={hoveredKey}
          selectedKey={selectedKey}
          onHover={setHoveredKey}
          onSelect={selectDetail}
        />
      </div>
    </div>
  );
}
