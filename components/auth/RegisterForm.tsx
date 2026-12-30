"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import {
  createUserSchema,
  type CreateUserInput,
} from "@/lib/schemas/user.schema";

export default function RegisterForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [validationError, setValidationError] = useState("");

  function handleRegisterSuccess() {
    queryClient.clear();
    router.replace("/dashboard");
  }

  const registerMutation = useMutation({
    mutationFn: async (data: CreateUserInput) => {
      const signUpResult = await authClient.signUp.email(data);
      if (signUpResult.error) {
        throw new Error(signUpResult.error.message ?? "Registration failed.");
      }
    },
    onSuccess: handleRegisterSuccess,
  });

  const errorMessage = validationError || registerMutation.error?.message || "";

  let submitButtonLabel = "Create account";
  if (registerMutation.isPending) {
    submitButtonLabel = "Creating account…";
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError("");
    registerMutation.reset();

    const formData = new FormData(event.currentTarget);
    const result = createUserSchema.safeParse({
      name: String(formData.get("name") ?? ""),
      email: String(formData.get("email") ?? ""),
      username: String(formData.get("username") ?? ""),
      password: String(formData.get("password") ?? ""),
    });

    if (!result.success) {
      setValidationError(result.error.issues[0].message);
      return;
    }

    registerMutation.mutate(result.data);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-lg font-semibold">Create account</h2>

      <div>
        <label htmlFor="register-name" className="label">
          Full name
        </label>
        <input
          id="register-name"
          name="name"
          className="input"
          disabled={registerMutation.isPending}
        />
      </div>

      <div>
        <label htmlFor="register-email" className="label">
          Email
        </label>
        <input
          id="register-email"
          name="email"
          type="email"
          className="input"
          disabled={registerMutation.isPending}
        />
      </div>

      <div>
        <label htmlFor="register-username" className="label">
          Username
        </label>
        <input
          id="register-username"
          name="username"
          className="input"
          disabled={registerMutation.isPending}
        />
      </div>

      <div>
        <label htmlFor="register-password" className="label">
          Password (min 8 characters)
        </label>
        <input
          id="register-password"
          name="password"
          type="password"
          className="input"
          disabled={registerMutation.isPending}
        />
      </div>

      {errorMessage && (
        <p className="text-sm text-destructive">{errorMessage}</p>
      )}

      <button
        type="submit"
        disabled={registerMutation.isPending}
        className="btn btn-primary w-full"
      >
        {submitButtonLabel}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" replace className="text-foreground underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
