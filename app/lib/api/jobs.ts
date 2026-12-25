import type { ShelfItem } from "@/features/shelves/types/shelf";
import { apiFetch } from "@/app/lib/api-client";
import { API_URL } from "@/app/lib/config";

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

export interface EditorImage {
  storageKey: string;
  width: number;
  height: number;
}

export interface EditorData {
  image: EditorImage;
  items: ShelfItem[];
}

export interface UpdateItemInput {
  name?: string;
  shelfDigit?: string;
  polygon?: { x: number; y: number }[];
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
  input: { name: string; description: string },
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

// --- Shelf Editor ---

export async function getJobEditor(id: string): Promise<EditorData> {
  const response = await apiFetch(`/jobs/${encodeURIComponent(id)}/editor`);
  return response.json();
}

export function jobEditorImageUrl(id: string): string {
  return `${API_URL}/jobs/${encodeURIComponent(id)}/editor/image`;
}

export async function updateJobItem(
  jobId: string,
  itemId: string,
  input: UpdateItemInput,
): Promise<ShelfItem> {
  const encodedJobId = encodeURIComponent(jobId);
  const encodedItemId = encodeURIComponent(itemId);

  const response = await apiFetch(
    `/jobs/${encodedJobId}/items/${encodedItemId}`,
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(input),
    },
  );
  return response.json();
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
    body: JSON.stringify({ name }),
  });
  return response.json();
}

export async function deleteShelf(
  jobId: string,
  shelfId: string,
): Promise<void> {
  await apiFetch(shelfPath(jobId, shelfId), { method: "DELETE" });
}
