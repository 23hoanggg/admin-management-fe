import { apiFetch } from "@/app/lib/api-client";
import { API_URL } from "@/app/lib/config";
import type { PdfBox, PdfDetail } from "@/features/pdf/types/pdf";

export interface PdfPage {
  pageNumber: number;
  size: number;
}

export interface PdfConversion {
  id: string;
  originalName: string;
  status: string;
  totalPages?: number;
  error?: string;
  createdAt: string;
  updatedAt: string;
  pages: PdfPage[];
  runpodJobStatus: string;
  fileOverall?: string;
  outputError?: string;
  details: PdfDetail[];
}

export interface PdfListResponse {
  conversions: PdfConversion[];
  total: number;
  page: number;
  pageSize: number;
}

export interface PdfConfig {
  maxFiles: number;
  maxFileSizeMb: number;
  statuses: string[];
}

const JSON_HEADERS = { "Content-Type": "application/json" };

export async function getPdfConfig(): Promise<PdfConfig> {
  const res = await apiFetch("/pdf/config");
  return res.json();
}

export function pdfPageUrl(id: string, pageNumber: number): string {
  return `${API_URL}/pdf/${encodeURIComponent(id)}/pages/${pageNumber}`;
}

export function pdfAnnotatedUrl(id: string): string {
  return `${API_URL}/pdf/${encodeURIComponent(id)}/annotated`;
}

export function pdfThumbUrl(id: string, pageNumber: number): string {
  return `${pdfPageUrl(id, pageNumber)}?thumb=true`;
}

export async function uploadPdfs(files: File[]): Promise<{ ids: string[] }> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }

  const res = await apiFetch("/pdf/to-images", {
    method: "POST",
    body: formData,
  });
  return res.json();
}

export async function listPdfConversions(
  page: number,
  pageSize: number,
  status = "",
  search = "",
): Promise<PdfListResponse> {
  const query = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (status) query.set("status", status);
  if (search) query.set("search", search);

  const res = await apiFetch(`/pdf?${query.toString()}`);
  return res.json();
}

export async function getPdfConversion(id: string): Promise<PdfConversion> {
  const res = await apiFetch(`/pdf/${encodeURIComponent(id)}`);
  return res.json();
}

export async function deletePdfConversion(id: string): Promise<void> {
  await apiFetch(`/pdf/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function updatePdfDetail(
  id: string,
  outputKey: string,
  boxes: PdfBox[],
): Promise<void> {
  await apiFetch(
    `/pdf/${encodeURIComponent(id)}/details/${encodeURIComponent(outputKey)}`,
    {
      method: "PATCH",
      headers: JSON_HEADERS,
      body: JSON.stringify({ boxes }),
    },
  );
}

export async function saveAddedBoxes(
  id: string,
  addedBoxes: PdfDetail[],
): Promise<void> {
  const payloadItems = addedBoxes
    .filter((item) => item.boxes[0])
    .map((item) => ({ outputKey: item.outputKey, box: item.boxes[0] }));

  await apiFetch(`/pdf/${encodeURIComponent(id)}/added-boxes`, {
    method: "PUT",
    headers: JSON_HEADERS,
    body: JSON.stringify({ addedBoxes: payloadItems }),
  });
}
