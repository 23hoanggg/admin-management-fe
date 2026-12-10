import { API_URL } from "@/app/lib/config";
import type { PdfBox, PdfDetail } from "@/features/pdf/types/pdf";

//image page
export interface PdfPage {
  pageNumber: number;
  size: number;
}

// page detail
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

// ket qua danh sach + phan trang
export interface PdfListResponse {
  conversions: PdfConversion[];
  total: number;
  page: number;
  pageSize: number;
}

// upload + status
export interface PdfConfig {
  maxFiles: number;
  maxFileSizeMb: number;
  statuses: string[];
}

interface AddedBoxPayloadItem {
  outputKey: string;
  box: PdfBox;
}

// get be error
async function getResponseErrorMessage(
  response: Response,
  fallbackMessage: string,
): Promise<string> {
  try {
    const body: unknown = await response.json();
    if (typeof body === "object" && body !== null && "message" in body) {
      if (typeof body.message === "string" && body.message.trim() !== "") {
        return body.message;
      }
      if (Array.isArray(body.message) && body.message.length > 0) {
        return body.message.join(", ");
      }
    }
  } catch {}

  return `${fallbackMessage}: ${response.status}`;
}

// GET /pdf/config upload + status
export async function getPdfConfig(): Promise<PdfConfig> {
  const response = await fetch(`${API_URL}/pdf/config`, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Could not load PDF config: ${response.status}`);
  }

  return response.json();
}

// img url
export function pdfPageUrl(id: string, pageNumber: number): string {
  return `${API_URL}/pdf/${id}/pages/${pageNumber}`;
}

// tai pdf
export function pdfAnnotatedUrl(id: string): string {
  return `${API_URL}/pdf/${id}/annotated`;
}

// thumbnail url
export function pdfThumbUrl(id: string, pageNumber: number): string {
  return `${pdfPageUrl(id, pageNumber)}?thumb=true`;
}

// POST /pdf/to-images: upload pdf
export async function uploadPdfs(files: File[]): Promise<{ ids: string[] }> {
  const formData = new FormData();
  for (const file of files) {
    formData.append("files", file);
  }

  const response = await fetch(`${API_URL}/pdf/to-images`, {
    method: "POST",
    body: formData,
    credentials: "include",
  });

  if (!response.ok) {
    const message = await getResponseErrorMessage(response, "Upload failed");
    throw new Error(message);
  }

  return response.json();
}

// GET /pdf: danh sach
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

  const response = await fetch(`${API_URL}/pdf?${query.toString()}`, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Could not load PDF files: ${response.status}`);
  }

  return response.json();
}

// GET /pdf/:id: chi tiet
export async function getPdfConversion(id: string): Promise<PdfConversion> {
  const response = await fetch(`${API_URL}/pdf/${id}`, {
    credentials: "include",
  });

  if (!response.ok) {
    throw new Error(`Could not load PDF file: ${response.status}`);
  }

  return response.json();
}

// DELETE /pdf/:id: xoa
export async function deletePdfConversion(id: string): Promise<void> {
  const response = await fetch(`${API_URL}/pdf/${id}`, {
    method: "DELETE",
    credentials: "include",
  });

  if (!response.ok) {
    const message = await getResponseErrorMessage(response, "Delete failed");
    throw new Error(message);
  }
}

// PATCH /pdf/:id/details/:outputKey: sua box runpod
export async function updatePdfDetail(
  id: string,
  outputKey: string,
  boxes: PdfBox[],
): Promise<void> {
  const encodedKey = encodeURIComponent(outputKey);
  const response = await fetch(`${API_URL}/pdf/${id}/details/${encodedKey}`, {
    method: "PATCH",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ boxes }),
  });

  if (!response.ok) {
    const message = await getResponseErrorMessage(response, "Save failed");
    throw new Error(message);
  }
}

// PUT /pdf/:id/added-boxes: luu box them tay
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

  const response = await fetch(`${API_URL}/pdf/${id}/added-boxes`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ addedBoxes: payloadItems }),
  });

  if (!response.ok) {
    const message = await getResponseErrorMessage(response, "Save failed");
    throw new Error(message);
  }
}
