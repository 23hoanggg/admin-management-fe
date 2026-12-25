import { apiFetch } from "@/app/lib/api-client";

export interface Product {
  key: string;
  no?: number;
  name: string;
}

export async function getProductsApi(): Promise<Product[]> {
  const res = await apiFetch("/products");
  return res.json();
}
