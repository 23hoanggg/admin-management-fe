"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { listPdfConversions } from "@/features/pdf";
import StatusBadge from "@/components/StatusBadge";

export default function ActivitySlot() {
  const sessionQuery = authClient.useSession();
  const session = sessionQuery.data;

  const recentPdfs = useQuery({
    queryKey: ["pdf", "recent"],
    queryFn: () => {
      return listPdfConversions(1, 5);
    },
    enabled: Boolean(session),
  });

  return (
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
            {recentPdfs.data.conversions.map((pdf) => {
              return (
                <tr key={pdf.id}>
                  <td>
                    <Link
                      href={`/dashboard/preview/${encodeURIComponent(pdf.id)}`}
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
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
