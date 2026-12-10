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
  const [isLoading, setIsLoading] = useState(true);

  let borderClass = "";
  if (isCurrent) {
    borderClass = "border-2 border-foreground";
  }

  // dang tai: an anh, hien khung xam
  let imageClass = "block";
  if (isLoading) {
    imageClass = "hidden";
  }

  return (
    <>
      {isLoading && (
        <div
          className={`aspect-3/4 w-full animate-pulse border bg-gray-200 ${borderClass}`}
        />
      )}
      <img
        src={pdfThumbUrl(conversionId, pageNumber)}
        alt={`Page ${pageNumber}`}
        onLoad={() => setIsLoading(false)}
        onError={() => setIsLoading(false)}
        className={`w-full border bg-card ${borderClass} ${imageClass}`}
      />
    </>
  );
}
