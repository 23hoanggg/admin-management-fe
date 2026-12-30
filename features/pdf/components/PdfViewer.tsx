"use client";

import { type PdfPage, pdfPageUrl } from "../api/pdf";
import type { PdfDetail } from "../types/pdf";
import { usePdfEditor } from "../hooks/usePdfEditor";
import PdfToolbar from "./PdfToolbar";
import PageImage from "./PageImage";
import PageThumbnail from "./PageThumbnail";
import DetailList from "./DetailList";
import SaveBar from "./SaveBar";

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
  const totalPages = pages.length;
  const editor = usePdfEditor(conversionId, totalPages, details);

  if (totalPages === 0) {
    return null;
  }

  const imageUrl = pdfPageUrl(conversionId, editor.currentPage);

  return (
    <section className="panel flex min-h-0 flex-1 flex-col">
      <PdfToolbar
        currentPage={editor.currentPage}
        totalPages={totalPages}
        zoom={editor.zoom}
        mode={editor.mode}
        imageUrl={imageUrl}
        onGoToPage={editor.goToPage}
        onZoomOut={editor.zoomOut}
        onZoomIn={editor.zoomIn}
        onResetZoom={editor.resetZoom}
        onToggleMode={editor.toggleMode}
      />

      <div className="flex min-h-0 flex-1">
        {/* Danh sách ảnh thu nhỏ các trang */}
        <div className="w-24 shrink-0 space-y-2 overflow-y-auto border-r bg-muted p-2">
          {pages.map((page) => {
            return (
              <button
                key={page.pageNumber}
                type="button"
                onClick={() => {
                  editor.goToPage(page.pageNumber);
                }}
                className="block w-full text-center text-xs"
              >
                <PageThumbnail
                  conversionId={conversionId}
                  pageNumber={page.pageNumber}
                  isCurrent={page.pageNumber === editor.currentPage}
                />
                {page.pageNumber}
              </button>
            );
          })}
        </div>

        <div className="flex min-w-0 flex-1">
          <PageImage
            imageUrl={imageUrl}
            page={editor.currentPage}
            zoom={editor.zoom}
            mode={editor.mode}
            isSaving={editor.isSaving}
            details={editor.shownDetails}
            hoveredKey={editor.hoveredKey}
            selected={editor.selected}
            onHover={editor.setHoveredKey}
            onSelect={editor.setSelected}
            onChangeBox={editor.handleChangeBox}
            onAddBox={editor.handleAddBox}
            onDeleteBox={editor.handleDeleteBox}
          />

          <div className="w-72 shrink-0 space-y-2 overflow-y-auto border-l bg-card p-2 xl:w-80">
            {editor.hasUnsavedChanges && (
              <SaveBar
                isSaving={editor.isSaving}
                error={editor.saveError}
                onSave={editor.handleSave}
                onCancel={editor.handleCancel}
              />
            )}

            <DetailList
              details={editor.listDetails}
              hoveredKey={editor.hoveredKey}
              selectedKey={editor.selectedKey}
              onHover={editor.setHoveredKey}
              onSelect={editor.handleSelectCard}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
