import { API_URL } from "./config";

let isRedirectingToLogin = false;

export function redirectToLogin(): void {
  if (typeof window === "undefined") {
    return;
  }

  if (isRedirectingToLogin || window.location.pathname === "/login") {
    return;
  }

  isRedirectingToLogin = true;
  window.location.replace("/login");
}

async function getErrorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();

    if (typeof body?.message === "string" && body.message !== "") {
      return body.message;
    }

    if (Array.isArray(body?.message) && body.message.length > 0) {
      return body.message.join(", ");
    }
  } catch {}

  return `Request failed: ${response.status}`;
}

export async function apiFetch(
  path: string,
  init?: RequestInit,
): Promise<Response> {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    credentials: "include",
  });

  if (response.status === 401) {
    redirectToLogin();
    throw new Error("Unauthorized");
  }

  if (!response.ok) {
    const message = await getErrorMessage(response);
    throw new Error(message);
  }

  return response;
}
