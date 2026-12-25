"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/app/lib/auth-client";
import { loginSchema } from "@/app/lib/schemas/auth.schema";

export default function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  async function handleSubmit(event: React.SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    const result = loginSchema.safeParse({ username, password });
    if (!result.success) {
      setErrorMessage(result.error.issues[0].message);
      return;
    }

    setIsLoading(true);
    try {
      const { error } = await authClient.signIn.username(result.data);
      if (error) {
        setErrorMessage(error.message ?? "Sign in failed.");
        return;
      }

      // Xoa cache phien cu roi chuyen sang dashboard bang Next.js router (khong reload)
      queryClient.clear();
      router.replace("/dashboard");
    } catch {
      setErrorMessage("Could not connect to server. Please try again.");
    } finally {
      setIsLoading(false);
    }
  }

  async function handleGuestLogin() {
    setErrorMessage("");
    setIsLoading(true);
    try {
      const { error } = await authClient.signIn.anonymous();
      if (error) {
        setErrorMessage(error.message ?? "Sign in failed.");
        return;
      }

      queryClient.clear();
      router.replace("/dashboard");
    } catch {
      setErrorMessage("Could not connect to server. Please try again.");
    } finally {
      setIsLoading(false);
    }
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
          className="input"
          value={username}
          onChange={(event) => setUsername(event.target.value)}
          disabled={isLoading}
        />
      </div>

      <div>
        <label htmlFor="login-password" className="label">
          Password
        </label>
        <input
          id="login-password"
          type="password"
          className="input"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          disabled={isLoading}
        />
      </div>

      {errorMessage && (
        <p className="text-sm text-destructive">{errorMessage}</p>
      )}

      <button
        type="submit"
        disabled={isLoading}
        className="btn btn-primary w-full"
      >
        {isLoading ? "Signing in…" : "Sign in"}
      </button>
      <button
        type="button"
        disabled={isLoading}
        onClick={handleGuestLogin}
        className="btn w-full"
      >
        Continue as guest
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
