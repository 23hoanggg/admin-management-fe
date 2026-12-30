"use client";

import { useEffect } from "react";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
}

export default function Pagination({
  page,
  pageSize,
  total,
  onPageChange,
}: PaginationProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.max(1, Math.min(page, totalPages));

  useEffect(() => {
    if (page > totalPages) {
      onPageChange(totalPages);
    }
  }, [page, totalPages, onPageChange]);

  function handlePreviousPage() {
    onPageChange(safePage - 1);
  }

  function handleNextPage() {
    onPageChange(safePage + 1);
  }

  return (
    <div className="flex items-center justify-between border-t px-4 py-2.5 text-xs text-muted-foreground">
      <span>
        Page {safePage} of {totalPages} · {total} items
      </span>

      <div className="flex gap-2">
        <button
          type="button"
          className="btn btn-sm"
          disabled={safePage <= 1}
          onClick={handlePreviousPage}
        >
          Previous
        </button>
        <button
          type="button"
          className="btn btn-sm"
          disabled={safePage >= totalPages}
          onClick={handleNextPage}
        >
          Next
        </button>
      </div>
    </div>
  );
}
