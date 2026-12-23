const apiUrl = process.env.NEXT_PUBLIC_API_URL?.trim();

if (!apiUrl) {
  throw new Error("Missing environment variable: NEXT_PUBLIC_API_URL");
}

export const API_URL: string = apiUrl.replace(/\/+$/, "");
