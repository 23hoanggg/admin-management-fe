"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deletePdfConversion, getPdfConversion } from "@/app/lib/api/pdf";
import StatusBadge from "@/app/components/StatusBadge";
import DeleteButton from "@/app/components/DeleteButton";
import { PdfViewer } from "@/features/pdf";

function formatTotalPages(totalPages?: number): string {
  if (totalPages === undefined) {
    return "–";
  }
  return String(totalPages);
}

// detail page
export default function PdfDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();

  const {
    data: pdf,
    isPending,
    isError,
    error,
  } = useQuery({
    queryKey: ["pdf", "detail", id],
    queryFn: () => getPdfConversion(id),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (!data) {
        return false;
      }

      const isWorking =
        data.status === "PENDING" ||
        data.status === "PROCESSING" ||
        data.runpodJobStatus === "PENDING" ||
        data.runpodJobStatus === "PROCESSING";

      if (isWorking) {
        return 3000;
      }
      return false;
    },
  });

  // delete file
  const deleteMutation = useMutation({
    mutationFn: () => deletePdfConversion(id),
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["pdf", "detail", id] });
      queryClient.invalidateQueries({ queryKey: ["pdf", "list"] });
      queryClient.invalidateQueries({ queryKey: ["pdf", "recent"] });
      queryClient.invalidateQueries({ queryKey: ["pdf", "count"] });
      router.push("/dashboard/pdf");
    },
  });

  if (isPending) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }

  if (isError) {
    return <p className="text-sm text-destructive">{error.message}</p>;
  }

  const isProcessing =
    pdf.status === "PROCESSING" || pdf.runpodJobStatus === "PROCESSING";

  return (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-end justify-between gap-4">
        <div>
          <Link
            href="/dashboard/pdf"
            className="text-xs text-muted-foreground hover:underline"
          >
            ← PDF to images
          </Link>
          <h1 className="text-lg font-semibold">{pdf.originalName}</h1>
        </div>

        <DeleteButton
          itemName={pdf.originalName}
          disabled={isProcessing}
          onConfirm={() => deleteMutation.mutateAsync()}
        />
      </div>

      {/* thong tin file */}
      <section className="panel grid grid-cols-5 divide-x">
        <div className="px-3 py-1.5">
          <p className="text-xs text-muted-foreground">Status</p>
          <StatusBadge status={pdf.status} />
        </div>
        <div className="px-3 py-1.5">
          <p className="text-xs text-muted-foreground">Pages</p>
          <p className="text-sm font-medium">
            {formatTotalPages(pdf.totalPages)}
          </p>
        </div>
        <div className="px-3 py-1.5">
          <p className="text-xs text-muted-foreground">Uploaded</p>
          <p className="text-sm font-medium">
            {new Date(pdf.createdAt).toLocaleString("en-GB")}
          </p>
        </div>
        <div className="px-3 py-1.5">
          <p className="text-xs text-muted-foreground">Updated</p>
          <p className="text-sm font-medium">
            {new Date(pdf.updatedAt).toLocaleString("en-GB")}
          </p>
        </div>
        <div className="px-3 py-1.5">
          <p className="text-xs text-muted-foreground">Analysis</p>
          <StatusBadge status={pdf.runpodJobStatus} />
          {pdf.fileOverall && (
            <span className="ml-2 text-sm font-medium">{pdf.fileOverall}</span>
          )}
        </div>
      </section>

      {pdf.error && <p className="text-sm text-destructive">{pdf.error}</p>}
      {pdf.outputError && (
        <p className="text-sm text-destructive">{pdf.outputError}</p>
      )}

      <PdfViewer
        conversionId={pdf.id}
        pages={pdf.pages}
        details={pdf.details}
      />
    </div>
  );
}
