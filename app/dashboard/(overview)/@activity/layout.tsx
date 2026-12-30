"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { stopImpersonateUser } from "@/lib/api/users";

interface ActivityLayoutProps {
  children: ReactNode;
}

export default function ActivityLayout({ children }: ActivityLayoutProps) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const sessionQuery = authClient.useSession();
  const session = sessionQuery.data;
  const isPending = sessionQuery.isPending;
  const refetchSession = sessionQuery.refetch;

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await queryClient.cancelQueries();
      const signOutResult = await authClient.signOut();
      if (signOutResult.error) {
        throw new Error(signOutResult.error.message || "Sign out failed.");
      }
    },
    onSuccess: () => {
      queryClient.clear();
      router.replace("/login");
    },
  });

  const stopImpersonateMutation = useMutation({
    mutationFn: stopImpersonateUser,
    onSuccess: async () => {
      await refetchSession();
      queryClient.removeQueries({ type: "inactive" });
      await queryClient.resetQueries({ type: "active" });
    },
  });

  const actionError = logoutMutation.error ?? stopImpersonateMutation.error;
  const isImpersonating = Boolean(session?.session.impersonatedBy);

  let signOutLabel = "Sign out";
  if (logoutMutation.isPending) {
    signOutLabel = "Signing out…";
  }

  return (
    <div className="flex h-full flex-col">
      <div className="panel-header shrink-0">
        <h2 className="panel-title">Activity</h2>

        {isPending && (
          <span className="text-xs text-muted-foreground">Loading…</span>
        )}

        {session && (
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-sm font-medium">{session.user.name}</p>
              <p className="text-xs text-muted-foreground">
                @{session.user.username ?? "guest"} ·{" "}
                {session.user.role ?? "user"}
              </p>
            </div>

            {isImpersonating && (
              <button
                type="button"
                className="btn text-warning"
                disabled={stopImpersonateMutation.isPending}
                onClick={() => {
                  stopImpersonateMutation.mutate();
                }}
              >
                Stop impersonating
              </button>
            )}

            <button
              type="button"
              className="btn"
              disabled={logoutMutation.isPending}
              onClick={() => {
                logoutMutation.mutate();
              }}
            >
              {signOutLabel}
            </button>
          </div>
        )}
      </div>

      {actionError && (
        <p className="shrink-0 border-b px-4 py-2 text-sm text-destructive">
          {actionError.message}
        </p>
      )}

      <div className="min-h-0 flex-1 overflow-y-auto">{children}</div>
    </div>
  );
}
