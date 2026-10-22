export const COMPARE_LIMIT = 3;

export function normalizeCompareIds(ids: unknown): string[] {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids.filter((id): id is string => typeof id === "string" && id.length > 0))].slice(0, COMPARE_LIMIT);
}

export function toggleCompareId(ids: string[], id: string): string[] {
  const selected = normalizeCompareIds(ids);
  if (selected.includes(id)) return selected.filter(value => value !== id);
  return normalizeCompareIds([...selected, id]);
}