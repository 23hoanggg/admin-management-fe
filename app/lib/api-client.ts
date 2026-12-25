import { API_URL } from "./config";

export function redirectToLogin(): void {
  if (typeof window !== "undefined" && window.location.pathname !== "/login") {
    window.location.replace("/login");
  }
}

export async function apiFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const res = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
  });

  if (res.status === 401) {
    redirectToLogin();
    throw new Error("Unauthorized");
  }

  if (!res.ok) {
    const body: { message?: string | string[] } | null = await res
      .json()
      .catch(() => null);
    throw new Error(String(body?.message || `Request failed: ${res.status}`));
  }

  return res;
}
