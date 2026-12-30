/* eslint-disable @next/next/no-img-element */
import { useCallback, useState } from "react";
import { pdfThumbUrl } from "../api/pdf";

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

  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  const hasError = failedUrl === thumbUrl;
  const isLoading = loadedUrl !== thumbUrl && !hasError;

  // Kiểm tra ảnh đã nằm sẵn trong cache trình duyệt hay chưa ngay khi gắn vào DOM
  const handleImgRef = useCallback(
    (imageElement: HTMLImageElement | null) => {
      if (imageElement === null || !imageElement.complete) {
        return;
      }

      if (imageElement.naturalWidth > 0) {
        setLoadedUrl(thumbUrl);
      } else {
        setFailedUrl(thumbUrl);
      }
    },
    [thumbUrl],
  );

  let borderClass = "";
  if (isCurrent) {
    borderClass = "border-2 border-foreground";
  }

  let imageClass = "block opacity-100";
  if (isLoading) {
    imageClass = "absolute inset-0 opacity-0";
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
    <div className="relative w-full">
      {isLoading && (
        <div
          className={`aspect-3/4 w-full animate-pulse border bg-gray-200 ${borderClass}`}
        />
      )}
      <img
        ref={handleImgRef}
        src={thumbUrl}
        alt={`Page ${pageNumber}`}
        onLoad={() => {
          setLoadedUrl(thumbUrl);
        }}
        onError={() => {
          setFailedUrl(thumbUrl);
        }}
        className={`w-full border bg-card ${borderClass} ${imageClass}`}
      />
    </div>
  );
}
