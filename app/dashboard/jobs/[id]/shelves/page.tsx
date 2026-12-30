"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ShelfEditor,
  getJobEditor,
  jobEditorImageUrl,
} from "@/features/shelves";
import { authClient } from "@/lib/auth-client";

export default function JobShelvesPage() {
  // Lấy tham số động [id] từ URL hiện tại
  const params = useParams<{ id: string }>();
  const id = params.id;
  const sessionQuery = authClient.useSession();
  const session = sessionQuery.data;
  const isAdmin = session?.user?.role === "admin";

  const editorQuery = useQuery({
    queryKey: ["jobs", id, "editor"],
    queryFn: () => {
      return getJobEditor(id);
    },
  });

  if (editorQuery.isPending) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }
  if (editorQuery.isError) {
    return (
      <p className="text-sm text-destructive">{editorQuery.error.message}</p>
    );
  }

  const editorData = editorQuery.data;

  const image = {
    src: jobEditorImageUrl(id),
    width: editorData.image.width,
    height: editorData.image.height,
  };

  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <Link
          href={`/dashboard/jobs/${id}`}
          className="text-xs text-muted-foreground hover:underline"
        >
          ← Back to job
        </Link>
        <h1 className="text-lg font-semibold">Shelf editor</h1>
      </div>

      <div className="panel min-h-0 flex-1 overflow-hidden">
        <ShelfEditor
          key={id}
          image={image}
          initialItems={editorData.items}
          jobId={id}
          canEdit={isAdmin}
        />
      </div>
    </div>
  );
}
