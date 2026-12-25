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

const JSON_HEADERS = { "Content-Type": "application/json" };

// --- Jobs ---

export async function listJobs(): Promise<Job[]> {
  const res = await apiFetch("/jobs");
  return res.json();
}

export async function getJob(id: string): Promise<Job> {
  const res = await apiFetch(`/jobs/${encodeURIComponent(id)}`);
  return res.json();
}

export async function createJob(input: CreateJobInput): Promise<Job> {
  const res = await apiFetch("/jobs", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
  return res.json();
}

export async function updateJob(
  id: string,
  input: { name: string; description: string },
): Promise<Job> {
  const res = await apiFetch(`/jobs/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify(input),
  });
  return res.json();
}

export async function deleteJob(id: string): Promise<void> {
  await apiFetch(`/jobs/${encodeURIComponent(id)}`, { method: "DELETE" });
}

// --- Shelf Editor ---

export async function getJobEditor(id: string): Promise<EditorData> {
  const res = await apiFetch(`/jobs/${encodeURIComponent(id)}/editor`);
  return res.json();
}

export function jobEditorImageUrl(id: string): string {
  return `${API_URL}/jobs/${encodeURIComponent(id)}/editor/image`;
}

export async function updateJobItem(
  jobId: string,
  itemId: string,
  input: UpdateItemInput,
): Promise<ShelfItem> {
  const res = await apiFetch(
    `/jobs/${encodeURIComponent(jobId)}/items/${encodeURIComponent(itemId)}`,
    { method: "PATCH", headers: JSON_HEADERS, body: JSON.stringify(input) },
  );
  return res.json();
}

// --- Shelves ---

function shelfPath(jobId: string, shelfId?: string): string {
  const base = `/jobs/${encodeURIComponent(jobId)}/shelves`;
  return shelfId ? `${base}/${encodeURIComponent(shelfId)}` : base;
}

export async function listShelves(jobId: string): Promise<Shelf[]> {
  const res = await apiFetch(shelfPath(jobId));
  return res.json();
}

export async function updateShelf(
  jobId: string,
  shelfId: string,
  name: string,
): Promise<Shelf> {
  const res = await apiFetch(shelfPath(jobId, shelfId), {
    method: "PATCH",
    headers: JSON_HEADERS,
    body: JSON.stringify({ name }),
  });
  return res.json();
}

export async function deleteShelf(
  jobId: string,
  shelfId: string,
): Promise<void> {
  await apiFetch(shelfPath(jobId, shelfId), { method: "DELETE" });
}
