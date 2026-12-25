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

export const verifySession = cache(async (): Promise<ServerSession> => {
  const cookie = (await cookies()).toString();

  if (!cookie) redirect("/login");

  let session: ServerSession | null = null;

  try {
    const response = await fetch(`${API_URL}/api/auth/get-session`, {
      headers: { cookie },
      cache: "no-store",
    });

    if (response.ok) {
      session = await response.json();
    }
  } catch {
    session = null;
  }

  if (!session?.user?.id || !session?.session?.id) {
    redirect("/login");
  }

  return session;
});
