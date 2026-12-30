"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { loginSchema, type LoginInput } from "@/lib/schemas/auth.schema";

export default function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [validationError, setValidationError] = useState("");

  function goToDashboard() {
    queryClient.clear();
    router.replace("/dashboard");
  }

  const signInMutation = useMutation({
    mutationFn: async (credentials: LoginInput) => {
      const signInResult = await authClient.signIn.username(credentials);
      if (signInResult.error) {
        throw new Error(signInResult.error.message ?? "Sign in failed.");
      }
    },
    onSuccess: goToDashboard,
  });

  const guestMutation = useMutation({
    mutationFn: async () => {
      const guestResult = await authClient.signIn.anonymous();
      if (guestResult.error) {
        throw new Error(guestResult.error.message ?? "Sign in failed.");
      }
    },
    onSuccess: goToDashboard,
  });

  const isPending = signInMutation.isPending || guestMutation.isPending;
  const errorMessage =
    validationError ||
    signInMutation.error?.message ||
    guestMutation.error?.message ||
    "";

  let signInButtonLabel = "Sign in";
  if (signInMutation.isPending) {
    signInButtonLabel = "Signing in…";
  }

  let guestButtonLabel = "Continue as guest";
  if (guestMutation.isPending) {
    guestButtonLabel = "Signing in…";
  }

  function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError("");
    signInMutation.reset();
    guestMutation.reset();

    const formData = new FormData(event.currentTarget);
    const result = loginSchema.safeParse({
      username: String(formData.get("username") ?? ""),
      password: String(formData.get("password") ?? ""),
    });

    if (!result.success) {
      setValidationError(result.error.issues[0].message);
      return;
    }

    signInMutation.mutate(result.data);
  }

  function handleGuestLogin() {
    setValidationError("");
    signInMutation.reset();
    guestMutation.mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <h2 className="text-lg font-semibold">Sign in</h2>

      <div>
        <label htmlFor="login-username" className="label">
          Username
        </label>
        <input
          id="login-username"
          name="username"
          className="input"
          disabled={isPending}
        />
      </div>

      <div>
        <label htmlFor="login-password" className="label">
          Password
        </label>
        <input
          id="login-password"
          name="password"
          type="password"
          className="input"
          disabled={isPending}
        />
      </div>

      {errorMessage && (
        <p className="text-sm text-destructive">{errorMessage}</p>
      )}

      <button
        type="submit"
        disabled={isPending}
        className="btn btn-primary w-full"
      >
        {signInButtonLabel}
      </button>
      <button
        type="button"
        disabled={isPending}
        onClick={handleGuestLogin}
        className="btn w-full"
      >
        {guestButtonLabel}
      </button>

      <p className="text-center text-xs text-muted-foreground">
        No account?{" "}
        <Link href="/register" replace className="text-foreground underline">
          Register
        </Link>
      </p>
    </form>
  );
}
