"use client";

import { type SubmitEvent, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  deleteShelf,
  listShelves,
  type Shelf,
  updateShelf,
} from "@/lib/api/jobs";
import DeleteButton from "@/components/DeleteButton";
import StatusBadge from "@/components/StatusBadge";

interface ShelvesSectionProps {
  jobId: string;
  isAdmin: boolean;
}

interface ShelfRowProps {
  jobId: string;
  shelf: Shelf;
  isAdmin: boolean;
}

// Danh sách kệ của 1 job
export default function ShelvesSection({
  jobId,
  isAdmin,
}: ShelvesSectionProps) {
  const shelvesQuery = useQuery({
    queryKey: ["jobs", jobId, "shelves"],
    queryFn: () => {
      return listShelves(jobId);
    },
  });
  const shelves = shelvesQuery.data;

  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="text-sm font-semibold">Shelves</h2>
      </div>

      {shelvesQuery.isPending && (
        <p className="p-4 text-sm text-muted-foreground">Loading…</p>
      )}
      {shelvesQuery.isError && (
        <p className="p-4 text-sm text-destructive">
          {shelvesQuery.error.message}
        </p>
      )}

      {shelves && shelves.length === 0 && (
        <p className="p-4 text-sm text-muted-foreground">No shelves yet</p>
      )}

      {shelves && shelves.length > 0 && (
        <table className="table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Status</th>
              <th>Created</th>
              {isAdmin && <th />}
            </tr>
          </thead>
          <tbody>
            {shelves.map((shelf) => {
              return (
                <ShelfRow
                  key={shelf.id}
                  jobId={jobId}
                  shelf={shelf}
                  isAdmin={isAdmin}
                />
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}

// 1 dòng kệ
function ShelfRow({ jobId, shelf, isAdmin }: ShelfRowProps) {
  const queryClient = useQueryClient();
  const [isEditing, setIsEditing] = useState(false);
  const [name, setName] = useState(shelf.name);

  const formId = `rename-shelf-${shelf.id}`;

  function refresh() {
    return queryClient.invalidateQueries({ queryKey: ["jobs"] });
  }

  const renameMutation = useMutation({
    mutationFn: () => {
      return updateShelf(jobId, shelf.id, name.trim());
    },
    onSuccess: () => {
      setIsEditing(false);
      refresh();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      return deleteShelf(jobId, shelf.id);
    },
    onSuccess: refresh,
  });

  function handleRenameSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (renameMutation.isPending || !name.trim()) {
      return;
    }
    renameMutation.mutate();
  }

  return (
    <tr>
      <td>
        {isEditing ? (
          <form id={formId} onSubmit={handleRenameSubmit}>
            <input
              className="input"
              value={name}
              disabled={renameMutation.isPending}
              onChange={(event) => {
                setName(event.target.value);
              }}
              autoFocus
            />
          </form>
        ) : (
          shelf.name
        )}
        {renameMutation.isError && (
          <p className="text-xs text-destructive">
            {renameMutation.error.message}
          </p>
        )}
      </td>
      <td>
        <StatusBadge status={shelf.status} />
      </td>
      <td className="text-muted-foreground">
        {new Date(shelf.createdAt).toLocaleString("en-GB")}
      </td>

      {isAdmin && (
        <td>
          <div className="flex justify-end gap-2">
            {isEditing ? (
              <>
                <button
                  type="submit"
                  form={formId}
                  className="btn btn-sm btn-primary"
                  disabled={renameMutation.isPending || !name.trim()}
                >
                  Save
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={renameMutation.isPending}
                  onClick={() => {
                    setName(shelf.name);
                    renameMutation.reset();
                    setIsEditing(false);
                  }}
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  // Đồng bộ lại tên mới nhất từ server trước khi mở form sửa
                  setName(shelf.name);
                  renameMutation.reset();
                  setIsEditing(true);
                }}
              >
                Rename
              </button>
            )}
            <DeleteButton
              itemName={shelf.name}
              onConfirm={() => {
                return deleteMutation.mutateAsync();
              }}
            />
          </div>
        </td>
      )}
    </tr>
  );
}
