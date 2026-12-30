import { apiFetch } from "@/lib/api-client";

export interface Product {
  key: string;
  no?: number;
  name: string;
}

export async function getProductsApi(): Promise<Product[]> {
  const response = await apiFetch("/products");
  return response.json();
}
