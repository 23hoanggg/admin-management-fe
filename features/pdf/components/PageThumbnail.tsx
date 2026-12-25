/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { pdfThumbUrl } from "@/app/lib/api/pdf";

interface PageThumbnailProps {
  conversionId: string;
  pageNumber: number;
  isCurrent: boolean;
}

export default function PageThumbnail({
  conversionId,
  pageNumber,
  isCurrent,
}: PageThumbnailProps) {
  const thumbUrl = pdfThumbUrl(conversionId, pageNumber);

  // Theo doi trang thai theo URL de tu reset khi doi file/trang va hien fallback khi loi
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const hasError = failedUrl === thumbUrl;
  const isLoading = loadedUrl !== thumbUrl && !hasError;

  let borderClass = "";
  if (isCurrent) {
    borderClass = "border-2 border-foreground";
  }

  let imageClass = "block";
  if (isLoading) {
    imageClass = "hidden";
  }

  if (hasError) {
    return (
      <div
        className={`flex aspect-3/4 w-full items-center justify-center border bg-muted text-[10px] text-muted-foreground ${borderClass}`}
      >
        Error
      </div>
    );
  }

  return (
    <>
      {isLoading && (
        <div
          className={`aspect-3/4 w-full animate-pulse border bg-gray-200 ${borderClass}`}
        />
      )}
      <img
        src={thumbUrl}
        alt={`Page ${pageNumber}`}
        onLoad={() => setLoadedUrl(thumbUrl)}
        onError={() => setFailedUrl(thumbUrl)}
        className={`w-full border bg-card ${borderClass} ${imageClass}`}
      />
    </>
  );
}
