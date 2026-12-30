interface SaveBarProps {
  isSaving: boolean;
  error: Error | null;
  onSave: () => void;
  onCancel: () => void;
}

// Thanh lưu hoặc hủy các thay đổi chưa được lưu
export default function SaveBar({
  isSaving,
  error,
  onSave,
  onCancel,
}: SaveBarProps) {
  let saveText = "Save";
  if (isSaving) {
    saveText = "Saving…";
  }

  return (
    <div className="space-y-2 rounded-md border p-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-sm text-muted-foreground">Unsaved changes:</span>

        <div className="flex gap-2">
          <button
            type="button"
            className="btn btn-sm"
            onClick={onCancel}
            disabled={isSaving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onSave}
            disabled={isSaving}
          >
            {saveText}
          </button>
        </div>
      </div>

      {error !== null && (
        <p className="text-sm text-destructive">{error.message}</p>
      )}
    </div>
  );
}
