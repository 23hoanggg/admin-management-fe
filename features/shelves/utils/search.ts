import { ShelfItem } from "../types/shelf";

export function normalize(value: unknown): string {
  return String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

export function getMatchedIds(
  items: ShelfItem[],
  query: string,
): Set<string> | null {
  const normalizedQuery = normalize(query);
  if (!normalizedQuery) {
    return null;
  }

  const matchedIds = new Set<string>();
  for (const item of items) {
    const matchesName = normalize(item.name).includes(normalizedQuery);
    const matchesShelfDigit = normalize(item.shelfDigit).includes(
      normalizedQuery,
    );

    if (matchesName || matchesShelfDigit) {
      matchedIds.add(item.id);
    }
  }

  return matchedIds;
}
