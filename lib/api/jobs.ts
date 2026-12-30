import { apiFetch } from "@/lib/api-client";

export interface Job {
  id: string;
  name: string;
  description?: string;
  status: "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
  createdAt: string;
  updatedAt: string;
  shelfCount: number;
}

export interface CreateJobInput {
  name: string;
  description?: string;
}

interface UpdateJobInput {
  name: string;
  description: string;
}

export interface Shelf {
  id: string;
  name: string;
  status: string;
  jobId: string;
  createdAt: string;
  updatedAt: string;
}

// --- Jobs ---

export async function listJobs(): Promise<Job[]> {
  const response = await apiFetch("/jobs");
  return response.json();
}

export async function getJob(id: string): Promise<Job> {
  const response = await apiFetch(`/jobs/${encodeURIComponent(id)}`);
  return response.json();
}

export async function createJob(input: CreateJobInput): Promise<Job> {
  const response = await apiFetch("/jobs", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return response.json();
}

export async function updateJob(
  id: string,
  input: UpdateJobInput,
): Promise<Job> {
  const response = await apiFetch(`/jobs/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return response.json();
}

export async function deleteJob(id: string): Promise<void> {
  await apiFetch(`/jobs/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// --- Shelves ---

function shelfPath(jobId: string, shelfId?: string): string {
  const base = `/jobs/${encodeURIComponent(jobId)}/shelves`;
  if (shelfId) {
    return `${base}/${encodeURIComponent(shelfId)}`;
  }
  return base;
}

export async function listShelves(jobId: string): Promise<Shelf[]> {
  const response = await apiFetch(shelfPath(jobId));
  return response.json();
}

export async function updateShelf(
  jobId: string,
  shelfId: string,
  name: string,
): Promise<Shelf> {
  const response = await apiFetch(shelfPath(jobId, shelfId), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ name: name }),
  });
  return response.json();
}

export async function deleteShelf(
  jobId: string,
  shelfId: string,
): Promise<void> {
  await apiFetch(shelfPath(jobId, shelfId), { method: "DELETE" });
}
