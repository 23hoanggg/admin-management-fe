"use client";

import { useRef, useState } from "react";
import type { PointerEvent, SyntheticEvent } from "react";

interface DeleteButtonProps {
  itemName: string;
  onConfirm: () => Promise<unknown>;
  disabled?: boolean;
}

export default function DeleteButton({
  itemName,
  onConfirm,
  disabled,
}: DeleteButtonProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  function openDialog() {
    setErrorMessage("");
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) {
      dialog.showModal();
    }
  }

  function closeDialog() {
    if (isDeleting) {
      return;
    }
    const dialog = dialogRef.current;
    if (dialog && dialog.open) {
      dialog.close();
    }
  }

  function handleDialogCancel(event: SyntheticEvent<HTMLDialogElement>) {
    if (isDeleting) {
      event.preventDefault();
    }
  }

  function handleDialogPointerDown(event: PointerEvent<HTMLDialogElement>) {
    if (!isDeleting && event.target === dialogRef.current) {
      closeDialog();
    }
  }

  async function handleDelete() {
    if (isDeleting) {
      return;
    }
    setErrorMessage("");
    setIsDeleting(true);
    try {
      await onConfirm();
      const dialog = dialogRef.current;
      if (dialog && dialog.open) {
        dialog.close();
      }
    } catch (error) {
      if (error instanceof Error && error.message !== "") {
        setErrorMessage(error.message);
      } else {
        setErrorMessage("Delete failed");
      }
    } finally {
      setIsDeleting(false);
    }
  }

  let confirmButtonLabel = "Delete";
  if (isDeleting) {
    confirmButtonLabel = "Deleting…";
  }

  return (
    <>
      <button
        type="button"
        className="btn btn-sm btn-danger"
        disabled={disabled}
        onClick={openDialog}
      >
        Delete
      </button>

      <dialog
        ref={dialogRef}
        onCancel={handleDialogCancel}
        onPointerDown={handleDialogPointerDown}
        className="panel m-auto w-full max-w-sm p-0 text-left backdrop:bg-black/40"
      >
        <div className="p-5">
          <h2 className="font-semibold">Delete &quot;{itemName}&quot;?</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            This action cannot be undone.
          </p>

          {errorMessage && (
            <p className="mt-3 text-sm text-destructive">{errorMessage}</p>
          )}

          <div className="mt-5 flex justify-end gap-2">
            <button
              type="button"
              className="btn"
              onClick={closeDialog}
              disabled={isDeleting}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-danger"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {confirmButtonLabel}
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
