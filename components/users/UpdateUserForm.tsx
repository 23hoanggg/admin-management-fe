"use client";

import { useEffect, useRef, useState } from "react";
import type { SyntheticEvent } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { updateUser, type UpdateUserInput } from "@/lib/api/users";
import { updateUserSchema } from "@/lib/schemas/user.schema";

interface UpdateUserFormUser {
  id: string;
  name: string;
  email: string;
  username?: string | null;
}

interface UpdateUserFormProps {
  user: UpdateUserFormUser;
  onClose: () => void;
}

export default function UpdateUserForm({ user, onClose }: UpdateUserFormProps) {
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
    if (!updateMutation.isPending) {
      onClose();
    }
  }

  const updateMutation = useMutation({
    mutationFn: async (data: UpdateUserInput) => {
      const payload: UpdateUserInput = {};

      if (data.name !== (user.name ?? "").trim()) {
        payload.name = data.name;
      }

      if (data.username !== (user.username ?? "").trim()) {
        payload.username = data.username;
      }

      if (data.email !== (user.email ?? "").trim()) {
        payload.email = data.email;
      }

      if (data.password !== "") {
        payload.password = data.password;
      }

      if (Object.keys(payload).length === 0) {
        return false;
      }

      await updateUser(user.id, payload);
      return true;
    },

    onSuccess: () => {
      onClose();
    },

    onSettled: (updated) => {
      if (updated === false) {
        return;
      }
      queryClient.invalidateQueries({
        queryKey: ["users"],
      });
    },
  });

  const errorMessage = validationError || updateMutation.error?.message || "";

  let submitButtonLabel = "Save";
  if (updateMutation.isPending) {
    submitButtonLabel = "Saving…";
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (updateMutation.isPending) {
      return;
    }
    setValidationError("");
    updateMutation.reset();

    const formData = new FormData(event.currentTarget);
    const result = updateUserSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      username: String(formData.get("username") ?? ""),
      email: String(formData.get("email") ?? ""),
      password: String(formData.get("password") ?? ""),
    });

    if (!result.success) {
      setValidationError(result.error.issues[0].message);
      return;
    }

    updateMutation.mutate(result.data);
  }

  return (
    <dialog
      ref={dialogRef}
      onCancel={handleDialogCancel}
      className="panel m-auto w-[calc(100%-2rem)] max-w-sm p-0 text-left backdrop:bg-black/40"
    >
      <form onSubmit={handleSubmit} className="space-y-4 p-5">
        <h2 className="text-lg font-semibold">Edit user</h2>

        <div>
          <label htmlFor="update-name" className="label">
            Full name
          </label>
          <input
            id="update-name"
            name="name"
            defaultValue={user.name ?? ""}
            autoFocus
            disabled={updateMutation.isPending}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="update-username" className="label">
            Username
          </label>
          <input
            id="update-username"
            name="username"
            defaultValue={user.username ?? ""}
            disabled={updateMutation.isPending}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="update-email" className="label">
            Email
          </label>
          <input
            id="update-email"
            name="email"
            type="email"
            defaultValue={user.email ?? ""}
            disabled={updateMutation.isPending}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="update-password" className="label">
            New password (leave blank to keep)
          </label>
          <input
            id="update-password"
            name="password"
            type="password"
            disabled={updateMutation.isPending}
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
            disabled={updateMutation.isPending}
            className="btn"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="btn btn-primary"
          >
            {submitButtonLabel}
          </button>
        </div>
      </form>
    </dialog>
  );
}
