"use client";

import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { uploadPdfs, type PdfConfig } from "@/features/pdf";

interface PdfUploaderProps {
  config: PdfConfig;
  onUploaded: () => void;
}

function validateSelectedFiles(files: File[], config: PdfConfig): string {
  if (files.length > config.maxFiles) {
    return `You can upload at most ${config.maxFiles} files at once.`;
  }

  const maxSizeBytes = config.maxFileSizeMb * 1024 * 1024;
  for (const file of files) {
    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    if (!isPdf) {
      return `${file.name} is not a PDF file.`;
    }
    if (file.size > maxSizeBytes) {
      return `${file.name} is larger than ${config.maxFileSizeMb} MB.`;
    }
  }

  return "";
}

export default function PdfUploader({ config, onUploaded }: PdfUploaderProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [message, setMessage] = useState("");

  const uploadMutation = useMutation({
    mutationFn: uploadPdfs,
    onSuccess: (result) => {
      setFiles([]);
      setMessage(`Uploaded ${result.ids.length} file(s). Converting…`);
      onUploaded();
    },
  });

  function addFiles(fileList: FileList | null): void {
    if (fileList === null || uploadMutation.isPending) {
      return;
    }
    setFiles((previousFiles) => {
      // Giữ các file đã chọn trước đó và nối thêm file mới
      return [...previousFiles, ...Array.from(fileList)];
    });
    setMessage("");
  }

  function removeFileAt(indexToRemove: number): void {
    setFiles((previousFiles) => {
      return previousFiles.filter((_file, currentIndex) => {
        return currentIndex !== indexToRemove;
      });
    });
  }

  const validationError = validateSelectedFiles(files, config);

  let uploadText = `Upload ${files.length} file(s)`;
  if (uploadMutation.isPending) {
    uploadText = "Uploading…";
  }

  return (
    <section className="panel">
      <div className="panel-header">
        <h2 className="panel-title">Upload PDF</h2>
        <span className="text-xs text-muted-foreground">
          Max {config.maxFiles} files, {config.maxFileSizeMb} MB each
        </span>
      </div>

      <div className="space-y-3 p-4">
        <label
          onDragOver={(event) => {
            event.preventDefault();
          }}
          onDrop={(event) => {
            event.preventDefault();
            addFiles(event.dataTransfer.files);
          }}
          className="block cursor-pointer rounded-md border border-dashed border-input px-4 py-6 text-center text-sm hover:bg-muted"
        >
          PDF file
          <input
            type="file"
            accept="application/pdf"
            multiple
            disabled={uploadMutation.isPending}
            className="hidden"
            onChange={(event) => {
              addFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </label>

        {files.length > 0 && (
          <ul className="divide-y rounded-md border">
            {files.map((file, index) => {
              return (
                <li
                  key={`${file.name}-${index}`}
                  className="flex items-center justify-between px-3 py-2 text-sm"
                >
                  <span>{file.name}</span>
                  <span className="flex items-center gap-3 text-xs text-muted-foreground">
                    {(file.size / 1024 / 1024).toFixed(1)} MB
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={uploadMutation.isPending}
                      onClick={() => {
                        removeFileAt(index);
                      }}
                    >
                      Remove
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        )}

        {validationError !== "" && (
          <p className="text-sm text-destructive">{validationError}</p>
        )}
        {uploadMutation.isError && (
          <p className="text-sm text-destructive">
            {uploadMutation.error.message}
          </p>
        )}
        {message !== "" && <p className="text-sm text-success">{message}</p>}

        {files.length > 0 && (
          <div className="flex justify-end gap-2">
            <button
              type="button"
              className="btn"
              disabled={uploadMutation.isPending}
              onClick={() => {
                setFiles([]);
              }}
            >
              Clear
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={validationError !== "" || uploadMutation.isPending}
              onClick={() => {
                uploadMutation.mutate(files);
              }}
            >
              {uploadText}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
