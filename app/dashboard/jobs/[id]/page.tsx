"use client";

import Link from "next/link";
import { useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { deleteJob, getJob } from "@/lib/api/jobs";
import { authClient } from "@/lib/auth-client";
import StatusBadge from "@/components/StatusBadge";
import DeleteButton from "@/components/DeleteButton";
import EditJobForm from "./_components/EditJobForm";
import ShelvesSection from "./_components/ShelvesSection";

export default function JobDetailPage() {
  // Lấy tham số động [id] từ URL hiện tại
  const params = useParams<{ id: string }>();
  const id = params.id;
  const router = useRouter();
  const queryClient = useQueryClient();
  const sessionQuery = authClient.useSession();
  const session = sessionQuery.data;
  const isAdmin = session?.user?.role === "admin"; // chỉ admin sửa / xoá
  const [isEditing, setIsEditing] = useState(false);

  const jobQuery = useQuery({
    queryKey: ["jobs", id],
    queryFn: () => {
      return getJob(id);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => {
      return deleteJob(id);
    },
    onSuccess: () => {
      queryClient.removeQueries({ queryKey: ["jobs", id] });
      queryClient.invalidateQueries({ queryKey: ["jobs"], exact: true });
      router.push("/dashboard/jobs");
    },
  });

  if (jobQuery.isPending) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }
  if (jobQuery.isError) {
    return <p className="text-sm text-destructive">{jobQuery.error.message}</p>;
  }

  const job = jobQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <Link
            href="/dashboard/jobs"
            className="text-xs text-muted-foreground hover:underline"
          >
            ← Jobs
          </Link>
          <h1 className="text-lg font-semibold">{job.name}</h1>
          <p className="text-sm text-muted-foreground">
            {job.description || "No description"}
          </p>
        </div>
        <div className="flex gap-2">
          {isAdmin && (
            <>
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setIsEditing(true);
                }}
              >
                Edit
              </button>
              <DeleteButton
                itemName={job.name}
                onConfirm={() => {
                  return deleteMutation.mutateAsync();
                }}
              />
            </>
          )}
          <Link
            href={`/dashboard/jobs/${job.id}/shelves`}
            className="btn btn-primary"
          >
            Open shelf editor
          </Link>
        </div>
      </div>

      {isAdmin && isEditing && (
        <EditJobForm
          job={job}
          onDone={() => {
            setIsEditing(false);
          }}
        />
      )}

      <section className="panel">
        <table className="table">
          <tbody>
            <tr>
              <td className="w-40 text-muted-foreground">Status</td>
              <td>
                <StatusBadge status={job.status} />
              </td>
            </tr>
            <tr>
              <td className="text-muted-foreground">Shelves</td>
              <td>{job.shelfCount}</td>
            </tr>
            <tr>
              <td className="text-muted-foreground">Created</td>
              <td>{new Date(job.createdAt).toLocaleString("en-GB")}</td>
            </tr>
            <tr>
              <td className="text-muted-foreground">Updated</td>
              <td>{new Date(job.updatedAt).toLocaleString("en-GB")}</td>
            </tr>
            <tr>
              <td className="text-muted-foreground">ID</td>
              <td className="font-mono text-xs">{job.id}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <ShelvesSection jobId={job.id} isAdmin={isAdmin} />
    </div>
  );
}
