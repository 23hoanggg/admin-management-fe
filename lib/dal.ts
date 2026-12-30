import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { API_URL } from "./config";

export interface ServerSession {
  user: {
    id: string;
    name: string;
    email: string;
    username?: string | null;
    role?: string | null;
  };
  session: {
    id: string;
    userId: string;
    impersonatedBy?: string | null;
  };
}

async function fetchSession(): Promise<ServerSession | null> {
  const cookieStore = await cookies();
  const cookieHeader = cookieStore.toString();

  if (cookieHeader === "") {
    return null;
  }

  try {
    const response = await fetch(`${API_URL}/api/auth/get-session`, {
      headers: { cookie: cookieHeader },
      cache: "no-store",
    });

    if (response.ok) {
      const body = await response.json();
      if (
        body &&
        typeof body === "object" &&
        typeof body.user?.id === "string" &&
        typeof body.session?.id === "string"
      ) {
        return body;
      }
    }
  } catch {
    return null;
  }

  return null;
}

export const getOptionalSession = cache(fetchSession);

export async function verifySession(): Promise<ServerSession> {
  const session = await getOptionalSession();

  if (session === null) {
    redirect("/login");
  }

  return session;
}
