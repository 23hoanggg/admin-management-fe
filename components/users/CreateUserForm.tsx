"use client";

import { useEffect, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createUser } from "@/lib/api/users";
import { createUserSchema } from "@/lib/schemas/user.schema";

interface CreateUserFormProps {
  onClose: () => void;
}

export default function CreateUserForm({ onClose }: CreateUserFormProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [validationError, setValidationError] = useState("");
  const queryClient = useQueryClient();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) {
      return;
    }

    if (!dialog.open) {
      dialog.showModal();
    }

    return () => {
      if (dialog.open) {
        dialog.close();
      }
    };
  }, []);

  function handleDialogCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    if (!createMutation.isPending) {
      onClose();
    }
  }

  function handleCreateSuccess() {
    queryClient.invalidateQueries({ queryKey: ["users"] });
    onClose();
  }

  const createMutation = useMutation({
    mutationFn: createUser,
    onSuccess: handleCreateSuccess,
  });

  const errorMessage = validationError || createMutation.error?.message || "";

  let submitButtonLabel = "Create user";
  if (createMutation.isPending) {
    submitButtonLabel = "Creating…";
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (createMutation.isPending) {
      return;
    }
    setValidationError("");
    createMutation.reset();

    const formData = new FormData(event.currentTarget);
    const result = createUserSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      username: String(formData.get("username") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    });

    if (!result.success) {
      setValidationError(result.error.issues[0].message);
      return;
    }

    createMutation.mutate({
      ...result.data,
      role: "user",
    });
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleDialogCancel}
      className="panel m-auto w-[calc(100%-2rem)] max-w-sm p-0 text-left backdrop:bg-black/40"
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        <h2 className="text-lg font-semibold">New user</h2>

        <div>
          <label htmlFor="create-name" className="label">
            Full name
          </label>
          <input
            id="create-name"
            name="name"
            autoFocus
            disabled={createMutation.isPending}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="create-username" className="label">
            Username
          </label>
          <input
            id="create-username"
            name="username"
            disabled={createMutation.isPending}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="create-email" className="label">
            Email
          </label>
          <input
            id="create-email"
            name="email"
            type="email"
            disabled={createMutation.isPending}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="create-password" className="label">
            Password (min 8 characters)
          </label>
          <input
            id="create-password"
            name="password"
            type="password"
            disabled={createMutation.isPending}
            className="input"
          />
        </div>

        {errorMessage && (
          <p className="text-sm text-destructive">{errorMessage}</p>
        )}

        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            disabled={createMutation.isPending}
            className="btn"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={createMutation.isPending}
            className="btn btn-primary"
          >
            {submitButtonLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
