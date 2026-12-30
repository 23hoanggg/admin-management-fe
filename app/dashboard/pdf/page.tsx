"use client";

import Link from "next/link";
import { type SubmitEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deletePdfConversion,
  getPdfConfig,
  listPdfConversions,
  pdfAnnotatedUrl,
} from "@/features/pdf";
import Pagination from "@/components/Pagination";
import StatusBadge from "@/components/StatusBadge";
import DeleteButton from "@/components/DeleteButton";
import PdfUploader from "./_components/PdfUploader";

const PAGE_SIZE = 7;

function formatTotalPages(totalPages?: number): string {
  if (totalPages === undefined) {
    return "–";
  }
  return String(totalPages);
}

export default function PdfListPage() {
  const queryClient = useQueryClient();

  const [page, setPage] = useState(1);
  const [status, setStatus] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const configQuery = useQuery({
    queryKey: ["pdf", "config"],
    queryFn: getPdfConfig,
    staleTime: Infinity,
  });
  const config = configQuery.data;

  const pdfListQuery = useQuery({
    queryKey: ["pdf", "list", page, status, search],
    queryFn: () => {
      return listPdfConversions(page, PAGE_SIZE, status, search);
    },
    refetchInterval: (query) => {
      const listData = query.state.data;
      if (!listData) {
        return false;
      }

      const hasConvertingFile = listData.conversions.some((pdf) => {
        return pdf.status === "PENDING" || pdf.status === "PROCESSING";
      });

      if (hasConvertingFile) {
        return 1000;
      }
      return false;
    },
  });
  const data = pdfListQuery.data;

  const deleteMutation = useMutation({
    mutationFn: deletePdfConversion,
    onSuccess: () => {
      return queryClient.invalidateQueries({ queryKey: ["pdf"] });
    },
  });

  function handleSearch(event: SubmitEvent<HTMLFormElement>): void {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  }

  let availableStatuses: string[] = [];
  if (config) {
    availableStatuses = config.statuses;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-lg font-semibold">PDF to images</h1>
      </div>

      {configQuery.isError && (
        <p className="text-sm text-destructive">
          Could not load upload config: {configQuery.error.message}
        </p>
      )}

      {config && (
        <PdfUploader
          config={config}
          onUploaded={() => {
            setPage(1);
            queryClient.invalidateQueries({ queryKey: ["pdf"] });
          }}
        />
      )}

      <section className="panel">
        <div className="panel-header">
          <h2 className="panel-title">Files</h2>

          <form onSubmit={handleSearch} className="flex gap-2">
            <select
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className="input w-36"
            >
              <option value="">All statuses</option>
              {availableStatuses.map((value) => {
                return (
                  <option key={value} value={value}>
                    {value}
                  </option>
                );
              })}
            </select>
            <input
              value={searchInput}
              onChange={(event) => {
                setSearchInput(event.target.value);
              }}
              placeholder="File name"
              className="input w-48"
            />
            <button type="submit" className="btn">
              Search
            </button>
          </form>
        </div>

        {pdfListQuery.isPending && (
          <p className="p-4 text-sm text-muted-foreground">Loading…</p>
        )}
        {pdfListQuery.isError && (
          <p className="p-4 text-sm text-destructive">
            {pdfListQuery.error.message}
          </p>
        )}

        {data && (
          <table className="table">
            <thead>
              <tr>
                <th>File name</th>
                <th>Status</th>
                <th className="text-right">Pages</th>
                <th>Uploaded</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {data.conversions.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-muted-foreground"
                  >
                    No files found.
                  </td>
                </tr>
              )}

              {data.conversions.map((pdf) => {
                return (
                  <tr key={pdf.id}>
                    <td>
                      <Link
                        href={`/dashboard/pdf/${pdf.id}`}
                        className="font-medium hover:underline"
                      >
                        {pdf.originalName}
                      </Link>
                      {pdf.error && (
                        <p className="text-xs text-destructive">{pdf.error}</p>
                      )}
                    </td>
                    <td>
                      <StatusBadge status={pdf.status} />
                    </td>
                    <td className="text-right">
                      {formatTotalPages(pdf.totalPages)}
                    </td>
                    <td className="text-muted-foreground">
                      {new Date(pdf.createdAt).toLocaleString("en-GB")}
                    </td>
                    <td>
                      <div className="flex justify-end gap-1.5">
                        <Link
                          href={`/dashboard/pdf/${pdf.id}`}
                          className="btn btn-sm"
                        >
                          View
                        </Link>
                        {pdf.status === "COMPLETED" ? (
                          <a
                            href={pdfAnnotatedUrl(pdf.id)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn btn-sm"
                          >
                            Download
                          </a>
                        ) : (
                          <button type="button" className="btn btn-sm" disabled>
                            Download
                          </button>
                        )}
                        <DeleteButton
                          itemName={pdf.originalName}
                          disabled={pdf.status === "PROCESSING"}
                          onConfirm={() => {
                            return deleteMutation.mutateAsync(pdf.id);
                          }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {data && (
          <Pagination
            page={page}
            pageSize={PAGE_SIZE}
            total={data.total}
            onPageChange={setPage}
          />
        )}
      </section>
    </div>
  );
}
