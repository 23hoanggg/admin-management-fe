"use client";

/* eslint-disable @next/next/no-img-element */
import Link from "next/link";
import { useState } from "react";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { getPdfConversion, pdfPageUrl } from "@/features/pdf";
import StatusBadge from "@/components/StatusBadge";

function isPdfWorking(status: string, runpodJobStatus: string): boolean {
  return (
    status === "PENDING" ||
    status === "PROCESSING" ||
    runpodJobStatus === "PENDING" ||
    runpodJobStatus === "PROCESSING"
  );
}

interface PreviewImageProps {
  src: string;
  alt: string;
}

function PreviewImage({ src, alt }: PreviewImageProps) {
  const [status, setStatus] = useState<"loading" | "loaded" | "error">(
    "loading",
  );

  if (status === "error") {
    return (
      <div className="flex min-h-60 items-center justify-center rounded border bg-muted/30 p-4">
        <p className="text-sm text-destructive">
          Failed to load preview image.
        </p>
      </div>
    );
  }

  let imageOpacityClass = "opacity-100 transition-opacity duration-200";
  if (status === "loading") {
    imageOpacityClass = "opacity-0";
  }

  return (
    <div className="relative flex min-h-60 items-center justify-center overflow-hidden rounded border bg-muted/30 p-2">
      {status === "loading" && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="h-7 w-7 animate-spin rounded-full border-4 border-gray-300 border-t-gray-600" />
        </div>
      )}

      <img
        src={src}
        alt={alt}
        onLoad={() => {
          setStatus("loaded");
        }}
        onError={() => {
          setStatus("error");
        }}
        className={`mx-auto max-h-120 w-auto object-contain ${imageOpacityClass}`}
      />
    </div>
  );
}

export default function ActivityPdfPreviewPage() {
  const params = useParams<{ id: string }>();
  const id = params.id;
  const [page, setPage] = useState(1);

  const pdfQuery = useQuery({
    queryKey: ["pdf", "detail", id],
    queryFn: () => {
      return getPdfConversion(id);
    },
    refetchInterval: (query) => {
      const data = query.state.data;
      if (data && isPdfWorking(data.status, data.runpodJobStatus)) {
        return 3000;
      }
      return false;
    },
  });
  const pdf = pdfQuery.data;

  const totalPages = pdf?.pages.length ?? 0;
  let safePage = 1;
  if (totalPages > 0) {
    safePage = Math.min(page, totalPages);
  }

  let previewTitle = "PDF preview";
  if (pdf) {
    previewTitle = pdf.originalName;
  }

  let emptyPreviewMessage = "No preview pages available yet.";
  if (pdf && (pdf.status === "PENDING" || pdf.status === "PROCESSING")) {
    emptyPreviewMessage = "Proceing PDF...";
  }

  let imageUrl = "";
  if (pdf && totalPages > 0) {
    imageUrl = pdfPageUrl(pdf.id, safePage);
  }

  return (
    <div className="flex h-full flex-col">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b bg-muted/30 px-4 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <Link href="/dashboard" className="btn btn-sm shrink-0">
            Back
          </Link>
          <h3 className="truncate text-sm font-medium">{previewTitle}</h3>
        </div>

        {pdf && (
          <Link
            href={`/dashboard/pdf/${encodeURIComponent(pdf.id)}`}
            className="btn btn-sm btn-primary shrink-0"
          >
            Open editor
          </Link>
        )}
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4">
        {pdfQuery.isPending && (
          <p className="text-sm text-muted-foreground">Loading…</p>
        )}
        {pdfQuery.isError && (
          <p className="text-sm text-destructive">{pdfQuery.error.message}</p>
        )}

        {pdf && (
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="flex items-center gap-1.5">
                Status: <StatusBadge status={pdf.status} />
              </span>
              <span className="flex items-center gap-1.5">
                Analysis: <StatusBadge status={pdf.runpodJobStatus} />
              </span>
              <span>Pages: {pdf.totalPages ?? "–"}</span>
              <span>
                Uploaded: {new Date(pdf.createdAt).toLocaleString("en-GB")}
              </span>
            </div>

            {pdf.error && (
              <p className="text-sm text-destructive">{pdf.error}</p>
            )}
            {pdf.outputError && (
              <p className="text-sm text-destructive">{pdf.outputError}</p>
            )}

            {totalPages > 0 ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>
                    Page {safePage} of {totalPages}
                  </span>
                  {totalPages > 1 && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={safePage <= 1}
                        onClick={() => {
                          setPage(safePage - 1);
                        }}
                      >
                        Prev
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={safePage >= totalPages}
                        onClick={() => {
                          setPage(safePage + 1);
                        }}
                      >
                        Next
                      </button>
                    </div>
                  )}
                </div>

                <PreviewImage
                  key={imageUrl}
                  src={imageUrl}
                  alt={`${pdf.originalName} — page ${safePage}`}
                />
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {emptyPreviewMessage}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );
}
