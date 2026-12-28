"use client";

import { useEffect, useRef, useState } from "react";
import { ShelfItem } from "../types/shelf";

interface EditItemModalProps {
  item: ShelfItem;
  isSaving?: boolean;
  error?: string | null;
  onSave: (changes: { name: string; shelfDigit: string }) => void;
  onClose: () => void;
}

export default function EditItemModal({
  item,
  isSaving = false,
  error = null,
  onSave,
  onClose,
}: EditItemModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(item.name ?? "");
  const [shelfDigit, setShelfDigit] = useState(String(item.shelfDigit ?? ""));

  const trimmedName = name.trim();
  const trimmedShelf = shelfDigit.trim();
  const isValid = trimmedName !== "" && trimmedShelf !== "";

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (!dialog.open) {
      dialog.showModal();
    }
    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        if (!isSaving) onClose();
      }}
      onClick={(e) => {
        if (!isSaving && e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-full max-w-md rounded-lg bg-card p-0 text-card-foreground shadow-xl backdrop:bg-black/50"
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (isSaving || !isValid) return;
          onSave({ name: trimmedName, shelfDigit: trimmedShelf });
        }}
        className="flex flex-col gap-4 p-5"
      >
        <h2 className="text-lg font-bold text-foreground">Edit shelf info</h2>

        <label className="flex flex-col gap-1 text-sm font-medium text-secondary-foreground">
          Name
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
            disabled={isSaving}
            className="input"
          />
        </label>

        <label className="flex flex-col gap-1 text-sm font-medium text-secondary-foreground">
          Shelf number
          <input
            value={shelfDigit}
            onChange={(e) => setShelfDigit(e.target.value)}
            required
            disabled={isSaving}
            className="input"
          />
        </label>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={isSaving}
            onClick={onClose}
            className="btn"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSaving || !isValid}
            className="btn btn-primary"
          >
            {isSaving ? "Saving…" : "Save"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
