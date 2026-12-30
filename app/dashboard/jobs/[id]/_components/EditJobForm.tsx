"use client";

import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { type Job, updateJob } from "@/lib/api/jobs";

interface EditJobFormProps {
  job: Job;
  // Hàm callback để component cha đóng form sau khi lưu hoặc bấm Cancel
  onDone: () => void;
}

// Form sửa tên / mô tả job (chỉ admin thấy)
export default function EditJobForm({ job, onDone }: EditJobFormProps) {
  const queryClient = useQueryClient();
  const [name, setName] = useState(job.name);
  const [description, setDescription] = useState(job.description ?? "");

  const mutation = useMutation({
    mutationFn: () => {
      return updateJob(job.id, {
        name: name.trim(),
        description: description.trim(),
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["jobs"] });
      onDone();
    },
  });

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    mutation.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="panel flex items-end gap-3 p-4">
      <div className="flex-1">
        <label htmlFor="edit-job-name" className="label">
          Name
        </label>
        <input
          id="edit-job-name"
          className="input"
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
          required
        />
      </div>
      <div className="flex-2">
        <label htmlFor="edit-job-description" className="label">
          Description
        </label>
        <input
          id="edit-job-description"
          className="input"
          value={description}
          onChange={(event) => {
            setDescription(event.target.value);
          }}
        />
      </div>
      <button
        type="submit"
        className="btn btn-primary"
        disabled={mutation.isPending || !name.trim()}
      >
        Save
      </button>
      <button type="button" className="btn" onClick={onDone}>
        Cancel
      </button>
      {mutation.isError && (
        <p className="text-sm text-destructive">{mutation.error.message}</p>
      )}
    </form>
  );
}
