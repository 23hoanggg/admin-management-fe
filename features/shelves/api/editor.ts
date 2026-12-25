import { apiFetch } from "@/lib/api-client";
import { API_URL } from "@/lib/config";
import type { ShelfItem } from "../types/shelf";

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

// API danh rieng cho Shelf Editor (dat trong features/shelves de cat vong phu thuoc voi lib/api/jobs)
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
