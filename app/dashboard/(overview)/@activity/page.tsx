"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/app/lib/auth-client";
import { stopImpersonateUser } from "@/app/lib/api/users";
import { listPdfConversions } from "@/app/lib/api/pdf";
import StatusBadge from "@/app/components/StatusBadge";

export default function ActivitySlot() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const {
    data: session,
    isPending,
    refetch: refetchSession,
  } = authClient.useSession();

  const recentPdfs = useQuery({
    queryKey: ["pdf", "recent"],
    queryFn: () => listPdfConversions(1, 5),
    enabled: !!session,
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      await queryClient.cancelQueries();
      const { error } = await authClient.signOut();
      if (error) {
        throw new Error(error.message || "Sign out failed.");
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
  const isImpersonating = !!session?.session.impersonatedBy;

  return (
    <div>
      <div className="panel-header">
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
                onClick={() => stopImpersonateMutation.mutate()}
              >
                Stop impersonating
              </button>
            )}

            <button
              type="button"
              className="btn"
              disabled={logoutMutation.isPending}
              onClick={() => logoutMutation.mutate()}
            >
              {logoutMutation.isPending ? "Signing out…" : "Sign out"}
            </button>
          </div>
        )}
      </div>

      {actionError && (
        <p className="border-b px-4 py-2 text-sm text-destructive">
          {actionError.message}
        </p>
      )}

      <div className="p-4">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-sm font-medium">Recent PDF files</h3>
          <Link
            href="/dashboard/pdf"
            className="text-xs text-muted-foreground hover:underline"
          >
            View all
          </Link>
        </div>

        {recentPdfs.isError && (
          <p className="text-sm text-destructive">{recentPdfs.error.message}</p>
        )}

        {recentPdfs.data && (
          <table className="table rounded-md border">
            <thead>
              <tr>
                <th>File</th>
                <th>Status</th>
                <th>Uploaded</th>
              </tr>
            </thead>
            <tbody>
              {recentPdfs.data.conversions.length === 0 && (
                <tr>
                  <td colSpan={3} className="text-center text-muted-foreground">
                    No files yet.
                  </td>
                </tr>
              )}
              {recentPdfs.data.conversions.map((pdf) => (
                <tr key={pdf.id}>
                  <td>
                    <Link
                      href={`/dashboard/pdf/${pdf.id}`}
                      className="hover:underline"
                    >
                      {pdf.originalName}
                    </Link>
                  </td>
                  <td>
                    <StatusBadge status={pdf.status} />
                  </td>
                  <td className="text-muted-foreground">
                    {new Date(pdf.createdAt).toLocaleString("en-GB")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
