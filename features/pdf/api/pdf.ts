import { apiFetch } from "@/lib/api-client";
import { API_URL } from "@/lib/config";
import type { PdfBox, PdfDetail } from "../types/pdf";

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

interface AddedBoxPayloadItem {
  outputKey: string;
  box: PdfBox;
}

interface UploadPdfsResponse {
  ids: string[];
}

export async function getPdfConfig(): Promise<PdfConfig> {
  const response = await apiFetch("/pdf/config");
  return response.json();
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

export async function uploadPdfs(files: File[]): Promise<UploadPdfsResponse> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }

  const response = await apiFetch("/pdf/to-images", {
    method: "POST",
    body: formData,
  });
  return response.json();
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

  if (status !== "") {
    query.set("status", status);
  }
  if (search !== "") {
    query.set("search", search);
  }

  const response = await apiFetch(`/pdf?${query.toString()}`);
  return response.json();
}

export async function getPdfConversion(id: string): Promise<PdfConversion> {
  const response = await apiFetch(`/pdf/${encodeURIComponent(id)}`);
  return response.json();
}

export async function deletePdfConversion(id: string): Promise<void> {
  await apiFetch(`/pdf/${encodeURIComponent(id)}`, { method: "DELETE" });
}

export async function updatePdfDetail(
  id: string,
  outputKey: string,
  boxes: PdfBox[],
): Promise<void> {
  const encodedId = encodeURIComponent(id);
  const encodedKey = encodeURIComponent(outputKey);

  await apiFetch(`/pdf/${encodedId}/details/${encodedKey}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ boxes: boxes }),
  });
}

export async function saveAddedBoxes(
  id: string,
  addedBoxes: PdfDetail[],
): Promise<void> {
  const payloadItems: AddedBoxPayloadItem[] = [];

  for (const addedBox of addedBoxes) {
    const firstBox = addedBox.boxes[0];
    if (!firstBox) {
      continue;
    }

    payloadItems.push({ outputKey: addedBox.outputKey, box: firstBox });
  }

  await apiFetch(`/pdf/${encodeURIComponent(id)}/added-boxes`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ addedBoxes: payloadItems }),
  });
}
